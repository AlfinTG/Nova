// Captures the README screenshots from the live app with a real browser.
// Run by .github/workflows/assets.yml, or locally:
//   npm i --no-save playwright sharp && npx playwright install chromium
//   node scripts/capture-screenshots.mjs            (uses the public URL below)
//   SHOT_URL=http://localhost:3000 node scripts/capture-screenshots.mjs
import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdirSync, readdirSync, statSync, unlinkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'docs', 'screenshots');
mkdirSync(outDir, { recursive: true });
const URL_ = process.env.SHOT_URL || 'https://nova-4bcp1b.freebuff.site';

// The site keeps a live connection open for its edge analytics, so wait for the DOM
// and then for app selectors instead of waiting for the network to go idle.
const goto = (url) => page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 } });
const page = await context.newPage();

// Build a calm sample profile so the charts, heatmap and notes are not empty.
async function seedDemo() {
  console.log('seeding sample data');
  await goto(URL_);
  await page.waitForSelector('.screen-title', { timeout: 30000 });
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('nova.v1'));
    const p = s.profiles[s.active];
    const key = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const today = new Date();
    const notes = [
      'Cold walk to class, then a quiet library hour.',
      'DBMS lab finally made sense today.',
      'Slept late but still showed up.',
      'Studied with friends at the canteen.',
      'Phone stayed in the bag all evening.',
      'Small win: finished the record early.',
      'Slow day. Tea and one chapter.',
      'Morning run before the first lecture.',
    ];
    const subjects = ['DSA', 'DBMS', 'Maths', 'OS', 'Physics'];
    for (let i = 1; i <= 34; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const k = key(d);
      if (i % 5 === 4) { p.days[k] = {}; continue; }
      const wave = Math.abs(Math.sin(i * 0.9));
      p.days[k] = {
        water: Math.max(2, Math.min(8, 8 - (i % 4))),
        sleep: Math.min(9, Math.round((6.2 + 1.3 * wave + (i % 3) * 0.3) * 2) / 2),
        steps: 3200 + ((i * 731) % 5200),
        habits: {},
      };
      p.habits.forEach((h, hi) => {
        if (hi === 0) p.days[k].habits[h.id] = i % 5 !== 0;
        if (hi === 1) p.days[k].habits[h.id] = i % 3 !== 0;
        if (hi === 2) p.days[k].habits[h.id] = i % 7 < 4;
      });
      if (i % 8 === 2) { delete p.days[k]; continue; }
      p.checkins[k] = { energy: 5 + (i % 4), mood: 5 + ((i + 1) % 4), focus: 4 + (i % 5), read: 4 + (i % 3) };
      if (i % 3 !== 0) p.journal[k] = notes[i % notes.length];
      if (i % 2 === 0) p.sessions.push({ id: 'seed' + i, date: k, subject: subjects[i % subjects.length], minutes: 25 + (i % 4) * 15 });
    }
    // today
    p.days[key(today)] = { water: 5, sleep: 7.5, steps: 5700, habits: {} };
    p.habits.forEach((h, hi) => { if (hi < 2) p.days[key(today)].habits[h.id] = true; });
    p.checkins[key(today)] = { energy: 7, mood: 8, focus: 6, read: 6 };
    p.journal[key(today)] = 'Finished the DBMS lab record and walked home in the cold. Good day.';
    p.sessions.push({ id: 'seeda', date: key(today), subject: 'DSA', minutes: 120 });
    p.sessions.push({ id: 'seedb', date: key(today), subject: 'Maths', minutes: 45 });
    p.slipDates = [];
    p.goals.push({ id: 'g1', title: 'Finish GATE maths', due: '2027-03-31', done: false });
    p.exams.push({ id: 'e1', title: 'DBMS', subject: 'DBMS', date: '2027-01-12' });
    p.exams.push({ id: 'e2', title: 'OS mid semester', subject: 'OS', date: '2027-01-08' });
    p.assignments.push({ id: 'a1', title: 'DBMS lab record', subject: 'DBMS', due: key(today), done: false });
    p.timetable = [
      { id: 't1', day: 4, start: '10:00', end: '11:00', subject: 'DBMS' },
      { id: 't2', day: 4, start: '11:15', end: '12:15', subject: 'Operating Systems' },
    ];
    p.attendance = { DBMS: { attended: 12, missed: 3 }, Physics: { attended: 9, missed: 2 }, Maths: { attended: 11, missed: 1 } };
    p.lifeWheel = { Body: 7, Mind: 6, Work: 7, Money: 3, Love: 4, Family: 8, Fun: 6, Growth: 7 };
    p.areaGoals = { Body: 'Walk 30 minutes daily', Mind: 'Sleep by 11 and read', Work: 'One DSA set a day', Money: 'Save 1000 a month', Love: 'Call friends on Sunday', Family: 'Call home twice a week', Fun: 'One movie night', Growth: 'Read 12 books' };
    p.bubbles = p.bubbles.filter((b) => b.label !== 'Savings' && b.label !== 'College');
    p.bubbles.push({ id: 'bX', label: 'College life', x: 51, y: 47 }, { id: 'bY', label: 'Internships', x: 62, y: 36 });
    p.reading = { book: 'Atomic Habits', pages: 120 };
    p.chat = [];
    localStorage.setItem('nova.v1', JSON.stringify(s));
  });
  await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
  await page.waitForSelector('.screen-title', { timeout: 30000 });
  console.log('sample data ready');
}

async function pickTheme(themeName) {
  await page.locator('.tab:has-text("Me"):visible, .bnav:has-text("Me"):visible').first().click();
  await page.locator(`.theme-tile:has-text("${themeName}")`).click();
  await page.locator('.tab:has-text("Today"):visible, .bnav:has-text("Today"):visible').first().click();
  await page.waitForSelector('.screen-title');
  await page.waitForTimeout(400);
}

async function openChat(text) {
  await page.locator('.dock').click();
  await page.waitForSelector('.chat-form input');
  const before = await page.locator('.msg.buffy').count();
  await page.fill('.chat-form input', text);
  await page.press('.chat-form input', 'Enter');
  await page.waitForFunction((b) => document.querySelectorAll('.msg.buffy').length > b && !document.querySelector('.typing'), before, { timeout: 15000 });
  await page.waitForTimeout(500);
}

async function shot(name, laptop) {
  const png = join(outDir, name + '.png');
  const webp = join(outDir, name + '.webp');
  await page.screenshot({ path: png });
  let img = sharp(png);
  if (laptop) img = img.resize({ width: 1000 });
  await img.webp({ quality: laptop ? 60 : 70, effort: 6 }).toFile(webp);
  unlinkSync(png);
  console.log(name + '.webp', Math.round(statSync(webp).size / 1024) + 'KB');
}

const nav = async (label) => {
  // Desktop tabs and phone bottom nav both exist in the DOM; click whichever is visible.
  await page.locator(`.tab:has-text("${label}"):visible, .bnav:has-text("${label}"):visible`).first().click();
  await page.waitForTimeout(350);
};

// fresh profile
console.log('opening', URL_);
await goto(URL_);
await page.evaluate(() => localStorage.removeItem('nova.v1'));
await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForSelector('#setup-name', { timeout: 30000 });
console.log('setup screen ready');
await page.fill('#setup-name', 'Aditi Sharma');
await page.fill('#setup-goal', 'Finish second year with strong grades and build one real project');
await page.click('button[type=submit]');
await page.waitForSelector('.screen-title');
await seedDemo();

// ---------- laptop ----------
await page.setViewportSize({ width: 1440, height: 1000 });
await pickTheme('Lavender Dark');
await page.waitForTimeout(500);
await shot('today-laptop-lavender', true);
await nav('Study');
await shot('study-laptop-lavender', true);
await nav('Year');
await shot('year-laptop-lavender', true);
await nav('Today');
await page.waitForSelector('.dock');
await openChat('plan my evening');
await shot('buffy-chat-laptop', true);
await page.keyboard.press('Escape');
await pickTheme('Midnight Ocean');
await shot('today-laptop-ocean', true);

// ---------- phone ----------
await page.setViewportSize({ width: 390, height: 844 });
await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 });
await page.waitForSelector('.screen-title', { timeout: 30000 });
// The phone shots start in the default theme, so switch back from the ocean theme used above.
await pickTheme('Lavender Dark');
await page.waitForTimeout(500);
await shot('today-phone-lavender', false);
await nav('Study');
await shot('study-phone-lavender', false);
await nav('Year');
await shot('year-phone-lavender', false);
await nav('Today');
await page.waitForSelector('.dock');
await openChat('what are my deadlines this week');
await shot('buffy-chat-phone', false);
await page.keyboard.press('Escape');
await page.locator('.bnav:has-text("Me")').click();
await page.locator('.theme-tile:has-text("Midnight Ocean")').click();
await page.locator('.bnav:has-text("Today")').click();
await page.waitForTimeout(500);
await shot('today-phone-ocean', false);

await browser.close();
console.log('screenshots:', readdirSync(outDir).filter((f) => f.endsWith('.webp')).length, 'files in docs/screenshots');
