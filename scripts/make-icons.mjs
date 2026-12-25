// Generates the Nova app icons as PNG files with a tiny pure-Node renderer.
// Run with: node scripts/make-icons.mjs
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'client', 'public', 'icons');
mkdirSync(outDir, { recursive: true });

const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function encodePng(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const mix = (a, b, t) => a + (b - a) * Math.max(0, Math.min(1, t));
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const smooth = (e0, e1, x) => {
  const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
function sdRoundRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

// Draw one icon. `safe` shrinks the mark for maskable icons.
function renderIcon(size, safe = 1, rounded = true) {
  const SS = 3;
  const W = size * SS;
  const buf = Buffer.alloc(W * W * 4);
  const bgTop = hex('#1a1636');
  const bgBot = hex('#0b0a15');
  const lav = hex('#b9a2ff');
  const lavDeep = hex('#7556f0');
  const gold = hex('#f4c97a');
  const M = (v) => (v - 0.5) * safe + 0.5;

  for (let y = 0; y < W; y++) {
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / W;
      const v = (y + 0.5) / W;
      const i = (y * W + x) * 4;

      // background: vertical gradient + two soft glows
      let col = [mix(bgTop[0], bgBot[0], v), mix(bgTop[1], bgBot[1], v), mix(bgTop[2], bgBot[2], v)];
      const g1 = Math.max(0, 1 - Math.hypot(u - 0.78, v - 0.12) / 0.75);
      const g2 = Math.max(0, 1 - Math.hypot(u - 0.12, v - 0.95) / 0.6);
      col = [
        col[0] + (lavDeep[0] - col[0]) * 0.45 * g1 * g1 + (gold[0] - col[0]) * 0.10 * g2 * g2,
        col[1] + (lavDeep[1] - col[1]) * 0.45 * g1 * g1 + (gold[1] - col[1]) * 0.10 * g2 * g2,
        col[2] + (lavDeep[2] - col[2]) * 0.45 * g1 * g1 + (gold[2] - col[2]) * 0.10 * g2 * g2,
      ];

      // crescent: large lavender disc minus an offset background disc
      const cx = M(0.47), cy = M(0.53), r = 0.235 * safe;
      const dMain = Math.hypot(u - cx, v - cy) - r;
      const glow = Math.exp(-Math.max(0, dMain) * 22 * (1 / safe)) * 0.35;
      col = [col[0] + (lav[0] - col[0]) * glow, col[1] + (lav[1] - col[1]) * glow, col[2] + (lav[2] - col[2]) * glow];

      const dCut = Math.hypot(u - M(0.565), v - M(0.475)) - 0.205 * safe;
      const crescent = Math.min(1, Math.max(0, 0.5 - dMain * W * 0.9)) * Math.min(1, Math.max(0, 0.5 + dCut * W * 0.9));
      if (crescent > 0) {
        const t = Math.max(0, Math.min(1, ((u - (cx - r)) / (2 * r)) * 0.6 + ((v - (cy - r)) / (2 * r)) * 0.4));
        const mc = [mix(lav[0], lavDeep[0], t), mix(lav[1], lavDeep[1], t), mix(lav[2], lavDeep[2], t)];
        col = [mix(col[0], mc[0], crescent), mix(col[1], mc[1], crescent), mix(col[2], mc[2], crescent)];
      }

      // small warm gold star dot
      const dGold = Math.hypot(u - M(0.70), v - M(0.31)) - 0.052 * safe;
      const gm = Math.min(1, Math.max(0, 0.5 - dGold * W * 0.9));
      if (gm > 0) {
        const gg = Math.exp(-Math.max(0, dGold) * 30) * 0.3;
        col = [mix(col[0], gold[0], Math.min(1, gm + gg)), mix(col[1], gold[1], Math.min(1, gm + gg)), mix(col[2], gold[2], Math.min(1, gm + gg))];
      }

      const alpha = rounded ? 1 - smooth(-0.002, 0.002, sdRoundRect(u, v, 0.5, 0.5, 0.5, 0.5, 0.225)) : 1;
      buf[i] = Math.round(col[0]);
      buf[i + 1] = Math.round(col[1]);
      buf[i + 2] = Math.round(col[2]);
      buf[i + 3] = Math.round(alpha * 255);
    }
  }

  // downsample
  const out = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let dy = 0; dy < SS; dy++) {
        for (let dx = 0; dx < SS; dx++) {
          const j = ((y * SS + dy) * W + (x * SS + dx)) * 4;
          const pa = buf[j + 3] / 255;
          r += buf[j] * pa;
          g += buf[j + 1] * pa;
          b += buf[j + 2] * pa;
          a += pa;
        }
      }
      const k = (y * size + x) * 4;
      const n = SS * SS;
      const avgA = a / n;
      out[k] = avgA > 0 ? Math.round(r / a) : 0;
      out[k + 1] = avgA > 0 ? Math.round(g / a) : 0;
      out[k + 2] = avgA > 0 ? Math.round(b / a) : 0;
      out[k + 3] = Math.round(avgA * 255);
    }
  }
  return encodePng(size, size, out);
}

const targets = [
  ['icon-192.png', 192, 1, true],
  ['icon-512.png', 512, 1, true],
  ['icon-maskable-512.png', 512, 0.82, false],
  ['apple-touch-icon.png', 180, 1, false],
  ['favicon-32.png', 32, 1, true],
];
for (const [name, size, safe, rounded] of targets) {
  writeFileSync(join(outDir, name), renderIcon(size, safe, rounded));
  console.log('wrote', name);
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a1636"/><stop offset="1" stop-color="#0b0a15"/></linearGradient>
    <linearGradient id="mk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9a2ff"/><stop offset="1" stop-color="#7556f0"/></linearGradient>
    <mask id="cut"><rect width="64" height="64" fill="#fff"/><circle cx="36.2" cy="30.4" r="13.1" fill="#000"/></mask>
  </defs>
  <rect width="64" height="64" rx="14.5" fill="url(#bg)"/>
  <circle cx="30.1" cy="33.9" r="15" fill="url(#mk)" mask="url(#cut)"/>
  <circle cx="44.8" cy="19.8" r="3.3" fill="#f4c97a"/>
</svg>
`;
writeFileSync(join(outDir, '..', 'favicon.svg'), svg);
console.log('wrote favicon.svg');
