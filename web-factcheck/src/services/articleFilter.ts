/**
 * Pure, testable authoritative URL & query-entity relevance filter.
 * Mirrors the exact guardrail logic executed inside Cloudflare Pages `public/_worker.js`.
 */

const STOP_WORDS_RE =
  /(老年人|中老年人|高血压|糖尿病|患者|人群|的人|到底|真的|是不是|能不能|可不可以|可以|能够|应该|必须|最好|容易|经常|每天|天天|一直|期间|时候|同时|一起|搭配|配合|请问|怎么办|有用吗|好不好|行不行|靠谱吗|科学吗|安全吗|有害吗|致癌吗|怎么|为什么|哪些|什么|没有|不要|不能|不会|会有|有没有|还是|或者|以及|并且|而且|虽然|但是|如果|只要|就是|吃|喝|用|配|打|做|看|说|让|把|被|给|在|对|和|与|跟|能|会|要|的|了|吗|呢|呀|吧|啊|嘛|么)/g;

const GENERIC_TITLE_RE =
  /^(序言|采购文件|招标|公告|通知|首页|频道|专题|食物放大镜|丁香医生\s*[|｜\-]|健康频道|新闻中心)/;

export function isAllowedAuthorityHost(host: string): boolean {
  const h = host.toLowerCase();
  if (
    h === 'dxy.com' ||
    h.endsWith('.dxy.com') ||
    h === 'dxy.cn' ||
    h.endsWith('.dxy.cn') ||
    h.endsWith('.cctv.com') ||
    h === 'cctv.com' ||
    h.endsWith('.cntv.cn') ||
    h.endsWith('.kepuchina.cn') ||
    h === 'kepuchina.cn' ||
    h.endsWith('.piyao.org.cn') ||
    h === 'piyao.org.cn' ||
    h.endsWith('.nhc.gov.cn') ||
    h === 'nhc.gov.cn' ||
    h.endsWith('.chinacdc.cn') ||
    h === 'chinacdc.cn' ||
    h.endsWith('.people.com.cn') ||
    h.endsWith('.xinhuanet.com') ||
    h.endsWith('.news.cn') ||
    h === 'mp.weixin.qq.com' ||
    h.endsWith('.thepaper.cn') ||
    h === 'thepaper.cn'
  ) {
    return true;
  }
  if (
    h.endsWith('.gov.cn') &&
    (h.includes('wjw.') || h.includes('wsjkw.') || h.includes('cdc.') || h.includes('nhc.'))
  ) {
    return true;
  }
  return false;
}

export function isDirectAuthorityArticleUrl(rawUrl: string): boolean {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    const host = u.hostname.toLowerCase();
    const path = (u.pathname || '').toLowerCase();
    if (!isAllowedAuthorityHost(host)) return false;
    if (host.includes('weixin.sogou.com')) return false;
    if (
      !path ||
      path === '/' ||
      path.includes('/index_') ||
      path.endsWith('/index.html') ||
      path.endsWith('/index.shtml')
    ) {
      return false;
    }
    if (
      path.endsWith('.pdf') ||
      path.includes('/channel/') ||
      path.includes('/special/') ||
      path.includes('/search') ||
      path.includes('rumorlist')
    ) {
      return false;
    }
    if (host === 'tv.cctv.com' && /\/201[0-7]\//.test(path)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function extractQueryEntities(query: string): string[] {
  const cleaned = String(query || '')
    .replace(/[？?！!。，“”"《》、（）()：:；;,\s]+/g, ' ')
    .trim();
  const specificRaw = cleaned.replace(STOP_WORDS_RE, ' ');
  const chunks = specificRaw
    .split(/\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const terms = new Set<string>();
  for (const chunk of chunks) {
    terms.add(chunk.toLowerCase());
    if (chunk.length >= 4) {
      for (let i = 0; i <= chunk.length - 2; i += 1) {
        const bg = chunk.slice(i, i + 2).toLowerCase();
        if (bg.length === 2) terms.add(bg);
      }
    }
  }
  if (terms.size === 0) {
    const rawChunks = cleaned.split(/\s+/).filter((s) => s.length >= 2);
    for (const c of rawChunks) terms.add(c.toLowerCase());
  }
  return Array.from(terms).slice(0, 14);
}

export function scoreArticleRelevance(
  title: string,
  snippet: string,
  entities: string[],
): number {
  if (!entities.length) return 1;
  const cleanTitle = String(title || '').trim();
  if (!cleanTitle || cleanTitle.length < 4 || GENERIC_TITLE_RE.test(cleanTitle)) return 0;

  const t = cleanTitle.toLowerCase();
  const s = String(snippet || '').toLowerCase();
  let score = 0;
  let titleHits = 0;
  for (const term of entities) {
    const inTitle = t.includes(term);
    const inSnippet = s.includes(term);
    if (inTitle) {
      score += term.length >= 3 ? 6 : 3;
      titleHits += 1;
    } else if (inSnippet) {
      score += term.length >= 3 ? 2 : 1;
    }
  }
  const strongSnippetHits = entities.filter((term) => term.length >= 3 && s.includes(term)).length;
  if (titleHits === 0 && strongSnippetHits < 2) return 0;
  return score;
}
