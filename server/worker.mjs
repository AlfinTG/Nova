// Nova edge worker: serves the built client as static assets and proxies /api/buffy.
// Secrets (names only): GEMINI_API_KEY (optional), GEMINI_MODEL (optional).
// Without a key it answers {"fallback":true} and the client uses its local parser.
import { buildBody, parseModelReply } from './buffy-core.mjs';

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });

async function askModel(env, message, state, history) {
  const key = env.GEMINI_API_KEY;
  if (!key) return null;
  const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(buildBody(message, state, history)),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts.map((p) => (typeof p.text === 'string' ? p.text : '')).join('');
    return parseModelReply(text);
  } catch {
    return null;
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') return json({ ok: true });

    if (url.pathname === '/api/buffy') {
      if (request.method !== 'POST') return json({ fallback: true }, 405);
      let body = {};
      try {
        body = await request.json();
      } catch {
        return json({ fallback: true }, 400);
      }
      const message = typeof body?.message === 'string' ? body.message.trim().slice(0, 800) : '';
      if (!message) return json({ fallback: true }, 400);
      const result = await askModel(env, message, body?.state, body?.history);
      if (!result) return json({ fallback: true });
      return json({ reply: result.reply, actions: result.actions });
    }

    if (url.pathname.startsWith('/api/')) return json({ error: 'not found' }, 404);

    return env.ASSETS.fetch(request);
  },
};
