/**
 * Cloudflare Pages Same-Origin Worker (v12-precision)
 * Routes:
 *   GET  /api/health    -> Health & version check
 *   POST /api/factcheck -> Hardened DeepSeek-V3 JSON proxy (Edge Cache + enum guardrail)
 *   GET  /api/articles  -> Relevance-filtered authoritative single-article search (Serper)
 *   *                   -> Static Pages assets via env.ASSETS.fetch(request)
 */

const WORKER_VERSION = 'v12-precision';
const MAX_PROMPT_CHARS = 1600;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 50;
const ipHits = new Map();

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, GET, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Expose-Headers': 'X-FactCheck-Cache, X-Worker-Version',
};

const STOP_WORDS_RE =
  /(老年人|中老年人|高血压|糖尿病|患者|人群|的人|到底|真的|是不是|能不能|可不可以|可以|能够|应该|必须|最好|容易|经常|每天|天天|一直|期间|时候|同时|一起|搭配|配合|请问|怎么办|有用吗|好不好|行不行|靠谱吗|科学吗|安全吗|有害吗|致癌吗|怎么|为什么|哪些|什么|没有|不要|不能|不会|会有|有没有|还是|或者|以及|并且|而且|虽然|但是|如果|只要|就是|吃|喝|用|配|打|做|看|说|让|把|被|给|在|对|和|与|跟|能|会|要|的|了|吗|呢|呀|吧|啊|嘛|么)/g;

const GENERIC_TITLE_RE =
  /^(序言|采购文件|招标|公告|通知|首页|频道|专题|食物放大镜|丁香医生\s*[|｜\-]|健康频道|新闻中心)/;

function isRateLimited(ip) {
  const now = Date.now();
  const recent = (ipHits.get(ip) || []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

async function hashCacheKey(raw) {
  const data = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function isAllowedAuthorityHost(host) {
  if (
    host === 'dxy.com' ||
    host.endsWith('.dxy.com') ||
    host === 'dxy.cn' ||
    host.endsWith('.dxy.cn') ||
    host.endsWith('.cctv.com') ||
    host === 'cctv.com' ||
    host.endsWith('.cntv.cn') ||
    host.endsWith('.kepuchina.cn') ||
    host === 'kepuchina.cn' ||
    host.endsWith('.piyao.org.cn') ||
    host === 'piyao.org.cn' ||
    host.endsWith('.nhc.gov.cn') ||
    host === 'nhc.gov.cn' ||
    host.endsWith('.chinacdc.cn') ||
    host === 'chinacdc.cn' ||
    host.endsWith('.people.com.cn') ||
    host.endsWith('.xinhuanet.com') ||
    host.endsWith('.news.cn') ||
    host === 'mp.weixin.qq.com' ||
    host.endsWith('.thepaper.cn') ||
    host === 'thepaper.cn'
  ) {
    return true;
  }
  if (
    host.endsWith('.gov.cn') &&
    (host.includes('wjw.') || host.includes('wsjkw.') || host.includes('cdc.') || host.includes('nhc.'))
  ) {
    return true;
  }
  return false;
}

function isDirectArticleUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    const path = (u.pathname || '').toLowerCase();
    if (!isAllowedAuthorityHost(host)) return false;
    if (host.includes('weixin.sogou.com')) return false;
    if (!path || path === '/' || path.includes('/index_') || path.endsWith('/index.html') || path.endsWith('/index.shtml')) {
      return false;
    }
    if (path.endsWith('.pdf') || path.includes('/channel/') || path.includes('/special/') || path.includes('/search') || path.includes('rumorlist')) {
      return false;
    }
    // Reject ancient unrelated CCTV video clips (pre-2018)
    if (host === 'tv.cctv.com' && /\/201[0-7]\//.test(path)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function inferOrgFromUrl(rawUrl) {
  try {
    const host = new URL(rawUrl).hostname.toLowerCase();
    if (host.includes('mp.weixin.qq.com')) return '微信公众号推文';
    if (host.includes('dxy.com') || host.includes('dxy.cn')) return '丁香医生';
    if (host.includes('cctv.com') || host.includes('cntv.cn')) return '央视网';
    if (host.includes('piyao.org.cn')) return '中国互联网联合辟谣平台';
    if (host.includes('kepuchina.cn')) return '科普中国';
    if (host.includes('nhc.gov.cn')) return '国家卫健委官网';
    if (host.includes('wjw.') || host.includes('wsjkw.')) return '省市卫健委官网';
    if (host.includes('chinacdc.cn') || host.includes('cdc.')) return '疾控中心官网';
    if (host.includes('people.com.cn')) return '人民网';
    if (host.includes('xinhuanet.com') || host.includes('news.cn')) return '新华网';
    if (host.includes('thepaper.cn')) return '澎湃新闻';
    return host.replace(/^www\./, '');
  } catch {
    return '权威科普平台';
  }
}

function extractQueryEntities(query) {
  const cleaned = String(query || '')
    .replace(/[？?！!。，“”"《》、（）()：:；;,\s]+/g, ' ')
    .trim();
  const specificRaw = cleaned.replace(STOP_WORDS_RE, ' ');
  const chunks = specificRaw
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const terms = new Set();
  for (const chunk of chunks) {
    terms.add(chunk.toLowerCase());
    if (chunk.length >= 4) {
      for (let i = 0; i <= chunk.length - 2; i += 1) {
        const bg = chunk.slice(i, i + 2).toLowerCase();
        if (bg.length === 2) terms.add(bg);
      }
    }
  }
  // Fallback: if all stripped (e.g. "高血压能喝水吗"), keep 2-char medical words
  if (terms.size === 0) {
    const rawChunks = cleaned.split(/\s+/).filter((s) => s.length >= 2);
    for (const c of rawChunks) terms.add(c.toLowerCase());
  }
  return Array.from(terms).slice(0, 14);
}

function scoreArticleRelevance(title, snippet, entities) {
  if (!entities.length) return 1;
  const t = String(title || '').toLowerCase();
  const s = String(snippet || '').toLowerCase();
  let score = 0;
  let titleHits = 0;
  let snippetOnlyHits = 0;
  for (const term of entities) {
    const inTitle = t.includes(term);
    const inSnippet = s.includes(term);
    if (inTitle) {
      score += term.length >= 3 ? 6 : 3;
      titleHits += 1;
    } else if (inSnippet) {
      score += term.length >= 3 ? 2 : 1;
      snippetOnlyHits += 1;
    }
  }
  // Must hit query entity in title, OR hit >= 2 distinct >=3-char entities in snippet (prevents off-topic articles like "花生7大功效")
  const strongSnippetHits = entities.filter((term) => term.length >= 3 && s.includes(term)).length;
  if (titleHits === 0 && strongSnippetHits < 2) return 0;
  void snippetOnlyHits;
  return score;
}

async function fetchDirectArticles(query, serperKey) {
  if (!serperKey) return [];
  const cleanQ = String(query || '').replace(/[？?！!。，“”"《》]/g, ' ').trim().slice(0, 40);
  if (!cleanQ) return [];
  const entities = extractQueryEntities(cleanQ);

  const runSearch = async (q) => {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const resp = await fetch('https://google.serper.dev/search', {
        method: 'POST',
        headers: { 'X-API-KEY': serperKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ q, gl: 'cn', hl: 'zh-cn', num: 10 }),
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!resp.ok) return [];
      const data = await resp.json();
      return Array.isArray(data.organic) ? data.organic : [];
    } catch {
      return [];
    }
  };

  const [r1, r2] = await Promise.all([
    runSearch(cleanQ + ' site:dxy.com OR site:cctv.com OR site:kepuchina.cn OR site:piyao.org.cn'),
    runSearch(cleanQ + ' 科普 辟谣 site:nhc.gov.cn OR site:chinacdc.cn OR site:people.com.cn OR site:mp.weixin.qq.com'),
  ]);

  const combined = [...r1, ...r2];
  const scored = [];
  const seenUrls = new Set();

  for (const item of combined) {
    const link = String(item.link || '').trim();
    const rawTitle = String(item.title || '')
      .replace(/^文章详情\s*[|｜\-]\s*/, '')
      .replace(/\s+[-–—|｜]\s+.*$/, '')
      .trim()
      .slice(0, 36);
    const snippet = String(item.snippet || '').trim().slice(0, 130);

    if (!isDirectArticleUrl(link) || seenUrls.has(link)) continue;
    if (!rawTitle || rawTitle.length < 4 || GENERIC_TITLE_RE.test(rawTitle)) continue;

    const relScore = scoreArticleRelevance(rawTitle, snippet, entities);
    if (relScore <= 0) continue;

    seenUrls.add(link);
    const host = new URL(link).hostname.toLowerCase();
    const org = inferOrgFromUrl(link);
    scored.push({
      relScore,
      host,
      article: {
        id: 0,
        title: rawTitle,
        organization: org,
        year: '2026',
        tag: org.includes('微信') ? '直达推文' : '直达原文',
        keyMetric: org.includes('微信') ? '公众号单篇直达' : '权威单篇直达',
        snippet: snippet || '经实时相关性校验的权威单篇科普文章，点击可直达正文。',
        url: link,
      },
    });
  }

  scored.sort((a, b) => b.relScore - a.relScore);

  const picked = [];
  const seenHosts = new Set();
  for (const entry of scored) {
    if (!seenHosts.has(entry.host)) {
      seenHosts.add(entry.host);
      picked.push({ ...entry.article, id: picked.length + 1 });
      if (picked.length >= 3) break;
    }
  }
  if (picked.length < 3) {
    for (const entry of scored) {
      if (picked.some((p) => p.url === entry.article.url)) continue;
      picked.push({ ...entry.article, id: picked.length + 1 });
      if (picked.length >= 3) break;
    }
  }
  return picked;
}

function normalizeLlmJsonPayload(rawText) {
  try {
    const outer = JSON.parse(rawText);
    const content = outer?.choices?.[0]?.message?.content;
    if (typeof content !== 'string') return rawText;
    const match = content.match(/\{[\s\S]*\}/);
    if (!match) return rawText;
    const inner = JSON.parse(match[0]);
    const rawV = String(inner.v || '').toLowerCase().trim();
    if (rawV === 'misleading' || rawV === 'false' || rawV === 'danger') {
      inner.v = 'rumor';
    } else if (rawV === 'true' || rawV === 'valid') {
      inner.v = 'science';
    } else if (rawV !== 'rumor' && rawV !== 'science' && rawV !== 'uncertain') {
      inner.v = 'uncertain';
    }
    outer.choices[0].message.content = JSON.stringify(inner);
    return JSON.stringify(outer);
  } catch {
    return rawText;
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if (url.pathname.startsWith('/api/')) {
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
      }

      if (request.method === 'GET' && url.pathname === '/api/health') {
        return new Response(
          JSON.stringify({ ok: true, service: 'hmc-pages-same-origin', version: WORKER_VERSION }),
          {
            status: 200,
            headers: {
              ...CORS_HEADERS,
              'Content-Type': 'application/json',
              'Cache-Control': 'no-store',
              'X-Worker-Version': WORKER_VERSION,
            },
          },
        );
      }

      if (request.method === 'GET' && url.pathname === '/api/articles') {
        const q = (url.searchParams.get('q') || '').trim();
        if (!q || q.length > 100) {
          return new Response(JSON.stringify({ articles: [] }), {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          });
        }
        const cacheKeyHash = await hashCacheKey('articles-v12b:' + q.toLowerCase());
        const cacheReq = new Request('https://factcheck-cache.internal/' + cacheKeyHash, { method: 'GET' });
        const cache = caches.default;
        if (cache) {
          const cached = await cache.match(cacheReq);
          if (cached) {
            return new Response(cached.body, {
              status: 200,
              headers: {
                ...CORS_HEADERS,
                'Content-Type': 'application/json',
                'X-FactCheck-Cache': 'HIT',
                'X-Worker-Version': WORKER_VERSION,
              },
            });
          }
        }
        const articles = await fetchDirectArticles(q, env.SERPER_API_KEY);
        const res = new Response(JSON.stringify({ articles }), {
          status: 200,
          headers: {
            ...CORS_HEADERS,
            'Content-Type': 'application/json',
            'Cache-Control': articles.length > 0 ? 'public, s-maxage=604800, max-age=300' : 'no-store',
            'X-FactCheck-Cache': 'MISS',
            'X-Worker-Version': WORKER_VERSION,
          },
        });
        if (articles.length > 0 && cache) {
          ctx.waitUntil(cache.put(cacheReq, res.clone()));
        }
        return res;
      }

      if (request.method === 'POST' && url.pathname === '/api/factcheck') {
        const apiKey = env.DEEPSEEK_API_KEY || env.LLM_API_KEY;
        if (!apiKey) {
          return new Response(JSON.stringify({ error: 'Server key not configured' }), {
            status: 501,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          });
        }

        const clientIp =
          request.headers.get('CF-Connecting-IP') ||
          request.headers.get('X-Forwarded-For') ||
          'unknown';

        if (isRateLimited(clientIp)) {
          return new Response(JSON.stringify({ error: '请求过于频繁，请稍后再试' }), {
            status: 429,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          });
        }

        let body;
        try {
          body = await request.json();
        } catch {
          return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          });
        }

        if (!body.systemPrompt || !body.userPrompt) {
          return new Response(JSON.stringify({ error: 'Missing prompts' }), {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          });
        }
        if (body.userPrompt.length > MAX_PROMPT_CHARS) {
          return new Response(JSON.stringify({ error: '输入内容过长，请精简至 500 字以内' }), {
            status: 400,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          });
        }

        const baseUrl = (env.LLM_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
        const model = env.LLM_MODEL || body.model || 'deepseek-chat';
        const rawQuery = (body.cacheQuery || body.userPrompt).trim();

        const cacheKeyHash = await hashCacheKey('v12:' + model + ':' + rawQuery.toLowerCase());
        const cacheReq = new Request('https://factcheck-cache.internal/' + cacheKeyHash, { method: 'GET' });
        const cache = caches.default;

        if (cache) {
          const cached = await cache.match(cacheReq);
          if (cached) {
            return new Response(cached.body, {
              status: 200,
              headers: {
                ...CORS_HEADERS,
                'Content-Type': 'application/json',
                'X-FactCheck-Cache': 'HIT',
                'X-Worker-Version': WORKER_VERSION,
              },
            });
          }
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 9500);
        let upstream;
        try {
          upstream = await fetch(baseUrl + '/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: 'Bearer ' + apiKey,
            },
            body: JSON.stringify({
              model,
              temperature: 0.15,
              max_tokens: 380,
              response_format: { type: 'json_object' },
              messages: [
                { role: 'system', content: body.systemPrompt },
                { role: 'user', content: body.userPrompt },
              ],
            }),
            signal: controller.signal,
          });
        } catch {
          return new Response(JSON.stringify({ error: 'upstream_timeout' }), {
            status: 504,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
          });
        } finally {
          clearTimeout(timer);
        }

        const rawText = await upstream.text();
        const safeText = upstream.ok ? normalizeLlmJsonPayload(rawText) : rawText;
        const res = new Response(safeText, {
          status: upstream.status,
          headers: {
            ...CORS_HEADERS,
            'Content-Type': 'application/json',
            'Cache-Control': upstream.ok ? 'public, s-maxage=86400, max-age=86400' : 'no-store',
            'X-FactCheck-Cache': 'MISS',
            'X-Worker-Version': WORKER_VERSION,
          },
        });

        if (upstream.ok && cache) {
          ctx.waitUntil(cache.put(cacheReq, res.clone()));
        }

        return res;
      }

      return new Response(JSON.stringify({ error: 'Not Found' }), {
        status: 404,
        headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
      });
    }

    // All non-API routes serve static Cloudflare Pages assets
    return env.ASSETS.fetch(request);
  },
};
