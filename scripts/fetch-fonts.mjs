// Downloads the two self-hosted fonts (latin subset) into client/public/fonts.
// They are not committed to keep the repo small; the build runs this script.
// If the download fails, the app still works with the system font fallbacks.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'client', 'public', 'fonts');
mkdirSync(outDir, { recursive: true });

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

const fonts = [
  { name: 'fraunces.woff2', query: 'Fraunces:wght@500;600' },
  { name: 'inter.woff2', query: 'Inter:wght@400;500;600' },
];

async function fetchLatin(query) {
  const cssRes = await fetch(`https://fonts.googleapis.com/css2?family=${query}&display=swap`, {
    headers: { 'User-Agent': UA },
    signal: AbortSignal.timeout(15000),
  });
  if (!cssRes.ok) throw new Error(`css ${cssRes.status}`);
  const css = await cssRes.text();
  const blocks = css.split('/*').filter((b) => b.trim().startsWith('latin */'));
  const block = blocks[blocks.length - 1] || css;
  const url = block.match(/https:\/\/[^)]+\.woff2/);
  if (!url) throw new Error('no font url');
  const fontRes = await fetch(url[0], { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(15000) });
  if (!fontRes.ok) throw new Error(`font ${fontRes.status}`);
  return Buffer.from(await fontRes.arrayBuffer());
}

for (const f of fonts) {
  const dest = join(outDir, f.name);
  if (existsSync(dest)) {
    console.log('font already present:', f.name);
    continue;
  }
  try {
    const buf = await fetchLatin(f.query);
    writeFileSync(dest, buf);
    console.log('downloaded', f.name, `${Math.round(buf.length / 1024)} KB`);
  } catch (err) {
    console.warn(`could not download ${f.name} (${err.message}). The system font fallback will be used.`);
  }
}
