// Checks body text contrast for every Nova theme. Run: node scripts/check-contrast.mjs
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(root, 'client', 'src', 'styles.css'), 'utf8');

function parseColor(v) {
  v = v.trim();
  if (v.startsWith('#')) {
    const h = v.slice(1);
    const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    return { r: parseInt(n.slice(0, 2), 16), g: parseInt(n.slice(2, 4), 16), b: parseInt(n.slice(4, 6), 16), a: 1 };
  }
  const m = v.match(/rgba?\(([^)]+)\)/);
  if (!m) throw new Error(`bad colour ${v}`);
  const p = m[1].split(',').map((x) => Number(x.trim()));
  return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 };
}
const over = (top, bottom) => ({
  r: top.r * top.a + bottom.r * (1 - top.a),
  g: top.g * top.a + bottom.g * (1 - top.a),
  b: top.b * top.a + bottom.b * (1 - top.a),
  a: 1,
});
const lum = (c) => {
  const f = (x) => {
    const s = x / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b);
};
const ratio = (a, b) => {
  const la = lum(a);
  const lb = lum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
};

const themes = [...css.matchAll(/\[data-theme='([a-z]+)'\]\s*\{([^}]+)\}/g)].map((m) => {
  const vars = {};
  for (const line of m[2].split(';')) {
    const mm = line.match(/--([a-z0-9-]+)\s*:\s*([^;]+)/);
    if (mm) vars[mm[1]] = mm[2].trim();
  }
  return { name: m[1], vars };
});

let failed = 0;
for (const t of themes) {
  const v = t.vars;
  const bg = parseColor(v.bg);
  const card = over(parseColor(v.card), bg);
  const panel = over(parseColor(v.panel), bg);
  const nav = over(parseColor(v.nav), bg);
  const accent = parseColor(v.accent);
  const pairs = [
    ['text on bg', parseColor(v.text), bg, 4.5],
    ['muted on bg', parseColor(v.muted), bg, 4.5],
    ['accent on bg', accent, bg, 4.5],
    ['text on card', parseColor(v.text), card, 4.5],
    ['muted on card', parseColor(v.muted), card, 4.5],
    ['accent on card', accent, card, 4.5],
    ['highlight on card', parseColor(v.highlight), card, 4.5],
    ['text on panel', parseColor(v.text), panel, 4.5],
    ['muted on panel', parseColor(v.muted), panel, 4.5],
    ['text on nav', parseColor(v.text), nav, 4.5],
    ['on-accent on accent', parseColor(v['on-accent']), accent, 4.5],
    ['text on accent-soft card', parseColor(v.text), over(parseColor(v['accent-soft']), card), 4.5],
  ];
  const lines = [];
  for (const [label, a, b, min] of pairs) {
    const r = ratio(a, b);
    const ok = r >= min;
    if (!ok) failed++;
    lines.push(`  ${ok ? 'ok  ' : 'FAIL'} ${label}: ${r.toFixed(2)}`);
  }
  console.log(`${t.name}\n${lines.join('\n')}`);
}
console.log(failed ? `\n${failed} contrast check(s) failed` : '\nAll themes pass body text contrast (4.5:1 or better).');
process.exit(failed ? 1 : 0);
