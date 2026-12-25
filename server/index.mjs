// Nova server: serves the built client and proxies the assistant's model call.
// Env vars (names only): GEMINI_API_KEY (optional), GEMINI_MODEL (optional), PORT (optional).
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildBody, parseModelReply } from './nova-core.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, '..');

// Tiny .env loader for local runs. Real environment variables always win.
for (const envPath of [path.join(root, '.env'), path.join(here, '.env')]) {
  try {
    if (!fs.existsSync(envPath)) continue;
    for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  } catch {
    // ignore a bad .env file; the app still runs without a key
  }
}

const PORT = Number(process.env.PORT || 8787);
const API_KEY = process.env.GEMINI_API_KEY || '';
const MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

async function askModel(message, state, history) {
  if (!API_KEY) return null;
  try {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': API_KEY },
      body: JSON.stringify(buildBody(message, state, history)),
      signal: AbortSignal.timeout(14000),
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

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '64kb' }));

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

app.post('/api/nova', async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 800) : '';
  if (!message) {
    res.status(400).json({ fallback: true });
    return;
  }
  const result = await askModel(message, req.body?.state, req.body?.history);
  // When the model is not available the client uses its local Nova parser.
  if (!result) {
    res.json({ fallback: true });
    return;
  }
  res.json({ reply: result.reply, actions: result.actions });
});

const dist = path.join(root, 'client', 'dist');
if (fs.existsSync(dist)) {
  app.use(
    '/assets',
    express.static(path.join(dist, 'assets'), { immutable: true, maxAge: '1y' }),
  );
  app.use(express.static(dist, { index: false, maxAge: '1h' }));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(dist, 'index.html'));
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Nova server on http://localhost:${PORT} (live model: ${API_KEY ? 'on' : 'off, using local parser'})`);
});
