/**
 * Cloudflare Pages Function: POST /api/factcheck
 * Keeps DEEPSEEK_API_KEY (or ZHIPU_API_KEY) 100% hidden on the server side.
 * Deploy `web-factcheck/` on Cloudflare Pages and set environment variables:
 *   - LLM_API_KEY (required, e.g. your DeepSeek or Zhipu key)
 *   - LLM_BASE_URL (optional, default: https://api.deepseek.com/v1)
 *   - LLM_MODEL (optional, default: deepseek-chat)
 */

interface Env {
  LLM_API_KEY?: string;
  DEEPSEEK_API_KEY?: string;
  LLM_BASE_URL?: string;
  LLM_MODEL?: string;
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

  let body: { systemPrompt?: string; userPrompt?: string; model?: string };
  try {
    body = (await context.request.json()) as {
      systemPrompt?: string;
      userPrompt?: string;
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

  const baseUrl = (context.env.LLM_BASE_URL || 'https://api.deepseek.com/v1').replace(/\/+$/, '');
  const model = context.env.LLM_MODEL || body.model || 'deepseek-chat';

  const upstream = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: 0.25,
      messages: [
        { role: 'system', content: body.systemPrompt },
        { role: 'user', content: body.userPrompt },
      ],
    }),
  });

  const text = await upstream.text();
  return new Response(text, {
    status: upstream.status,
    headers: { 'Content-Type': 'application/json' },
  });
}
