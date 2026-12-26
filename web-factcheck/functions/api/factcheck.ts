/**
 * Cloudflare Pages Function: POST /api/factcheck
 * Hardened with:
 *   1. Hidden server-side DEEPSEEK_API_KEY / LLM_API_KEY (zero client exposure)
 *   2. Input length guard (prevents token-drain abuse)
 *   3. Per-IP sliding-window rate limiter (15 req / 10 min per isolate)
 *   4. Edge Cache API deduplication (same query served in ~50ms at 0 token cost!)
 */

interface Env {
  LLM_API_KEY?: string;
  DEEPSEEK_API_KEY?: string;
  LLM_BASE_URL?: string;
  LLM_MODEL?: string;
}

const MAX_PROMPT_CHARS = 1600;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;
const ipHits = new Map<string, number[]>();

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (ipHits.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    ipHits.set(ip, recent);
    return true;
  }
  recent.push(now);
  ipHits.set(ip, recent);
  return false;
}

async function hashCacheKey(raw: string): Promise<string> {
  const data = new TextEncoder().encode(raw);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const apiKey = context.env.LLM_API_KEY || context.env.DEEPSEEK_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'Server LLM_API_KEY not configured' }),
      { status: 501, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const clientIp =
    context.request.headers.get('CF-Connecting-IP') ||
    context.request.headers.get('X-Forwarded-For') ||
    'unknown';

  if (isRateLimited(clientIp)) {
    return new Response(
      JSON.stringify({ error: '请求过于频繁，请稍后再试（已触发防刷保护）' }),
      { status: 429, headers: { 'Content-Type': 'application/json' } },
    );
  }

  let body: { systemPrompt?: string; userPrompt?: string; cacheQuery?: string; model?: string };
  try {
    body = (await context.request.json()) as {
      systemPrompt?: string;
      userPrompt?: string;
      cacheQuery?: string;
      model?: string;
    };
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid JSON body' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (!body.systemPrompt || !body.userPrompt) {
    return new Response(JSON.stringify({ error: 'Missing prompts' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (body.userPrompt.length > MAX_PROMPT_CHARS) {
    return new Response(
      JSON.stringify({ error: '输入内容过长，请精简至 500 字以内' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } },
    );
  }

  const baseUrl = (context.env.LLM_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
  const model = context.env.LLM_MODEL || body.model || 'deepseek-chat';

  // Edge Cache lookup for identical obscure queries (saves API tokens & responds in <100ms!)
  const normalizedQuery = (body.cacheQuery || body.userPrompt).trim().toLowerCase();
  const cacheKeyHash = await hashCacheKey(`v2:${model}:${normalizedQuery}`);
  const cacheUrl = new URL(`https://factcheck-cache.internal/${cacheKeyHash}`);
  const cacheReq = new Request(cacheUrl.toString(), { method: 'GET' });
  const cfCaches = (globalThis as unknown as { caches?: { default?: Cache } }).caches?.default;

  if (cfCaches) {
    const cached = await cfCaches.match(cacheReq);
    if (cached) {
      return new Response(cached.body, {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'X-FactCheck-Cache': 'HIT',
        },
      });
    }
  }

  const upstream = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      max_tokens: 720,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: body.systemPrompt },
        { role: 'user', content: body.userPrompt },
      ],
    }),
  });

  const text = await upstream.text();
  const res = new Response(text, {
    status: upstream.status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': upstream.ok ? 'public, max-age=86400' : 'no-store',
      'X-FactCheck-Cache': 'MISS',
    },
  });

  if (upstream.ok && cfCaches) {
    await cfCaches.put(cacheReq, res.clone());
  }

  return res;
}
