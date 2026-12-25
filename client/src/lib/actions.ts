import { AREAS, type Action, type Area, type Day, type Profile } from './types';
import { addDays, daysBetween, startOfWeek, todayKey, weekdayMon } from './date';
import { WATER_GOAL, newId } from './defaults';

const clone = (p: Profile): Profile => JSON.parse(JSON.stringify(p));
const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ');
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function ensureDay(p: Profile, key: string): Day {
  if (!p.days[key]) p.days[key] = {};
  return p.days[key];
}

function matchName<T>(items: T[], q: string, pick: (t: T) => string): T | undefined {
  const nq = norm(q);
  if (!nq) return undefined;
  const exact = items.find((t) => norm(pick(t)) === nq);
  if (exact) return exact;
  return (
    items.find((t) => norm(pick(t)).includes(nq)) ||
    items.find((t) => nq.includes(norm(pick(t))) && norm(pick(t)).length >= 3)
  );
}

function canonicalArea(a: string): Area | undefined {
  return AREAS.find((x) => x.toLowerCase() === norm(a));
}

/** The single action layer. UI buttons and Nova both go through this. */
export function applyAction(profile: Profile, action: Action): Profile {
  const p = clone(profile);
  switch (action.type) {
    case 'profile.setName': {
      const n = action.name.trim().slice(0, 40);
      if (n) p.name = n;
      break;
    }
    case 'profile.setGoal':
      p.mainGoal = action.goal.trim().slice(0, 140);
      break;
    case 'theme.set':
      p.theme = action.theme;
      break;
    case 'year.setWord':
      p.yearTheme = action.word.trim().slice(0, 24) || p.yearTheme;
      break;
    case 'habit.add': {
      const name = action.name.trim().slice(0, 48);
      if (name && !p.habits.some((h) => norm(h.name) === norm(name))) p.habits.push({ id: newId(), name });
      break;
    }
    case 'habit.remove': {
      const h = matchName(p.habits, action.name, (x) => x.name);
      if (h) p.habits = p.habits.filter((x) => x.id !== h.id);
      break;
    }
    case 'habit.set': {
      const h = matchName(p.habits, action.name, (x) => x.name);
      if (h) {
        const d = ensureDay(p, action.date ?? todayKey());
        d.habits = { ...(d.habits || {}), [h.id]: action.done };
      }
      break;
    }
    case 'water.add':
    case 'water.set': {
      const d = ensureDay(p, action.date ?? todayKey());
      const base = action.type === 'water.add' ? d.water ?? 0 : 0;
      d.water = clamp(Math.round(base + action.glasses), 0, WATER_GOAL);
      break;
    }
    case 'sleep.set': {
      const d = ensureDay(p, action.date ?? todayKey());
      d.sleep = clamp(Math.round(action.hours * 10) / 10, 0, 16);
      break;
    }
    case 'steps.set':
    case 'steps.add': {
      const d = ensureDay(p, action.date ?? todayKey());
      const base = action.type === 'steps.add' ? d.steps ?? 0 : 0;
      d.steps = clamp(Math.round(base + action.steps), 0, 100000);
      break;
    }
    case 'checkin.set': {
      const key = action.date ?? todayKey();
      const c = { ...(p.checkins[key] || {}) };
      c[action.field] = clamp(Math.round(action.value), 1, 10);
      p.checkins[key] = c;
      break;
    }
    case 'reading.setBook': {
      const b = action.book.trim().slice(0, 80);
      if (b) p.reading.book = b;
      break;
    }
    case 'reading.addPages':
      p.reading.pages = clamp(Math.round(p.reading.pages + action.pages), 0, 100000);
      break;
    case 'journal.set': {
      const key = action.date ?? todayKey();
      const text = action.text.trim().slice(0, 400);
      if (text) p.journal[key] = text;
      else delete p.journal[key];
      break;
    }
    case 'study.log': {
      const minutes = clamp(Math.round(action.minutes), 1, 900);
      p.sessions.push({
        id: newId(),
        date: action.date ?? todayKey(),
        subject: action.subject.trim().slice(0, 40) || 'Study',
        minutes,
      });
      break;
    }
    case 'session.remove':
      p.sessions = p.sessions.filter((s) => s.id !== action.id);
      break;
    case 'exam.add': {
      const title = action.title.trim().slice(0, 80);
      if (title) p.exams.push({ id: newId(), title, subject: action.subject?.trim().slice(0, 40) || '', date: action.date });
      break;
    }
    case 'exam.remove': {
      const e = matchName(p.exams, action.title, (x) => x.title);
      if (e) p.exams = p.exams.filter((x) => x.id !== e.id);
      break;
    }
    case 'assignment.add': {
      const title = action.title.trim().slice(0, 80);
      if (title)
        p.assignments.push({
          id: newId(),
          title,
          subject: action.subject?.trim().slice(0, 40) || '',
          due: action.due,
          done: false,
        });
      break;
    }
    case 'assignment.done': {
      const a = matchName(p.assignments, action.title, (x) => x.title);
      if (a) a.done = action.done ?? true;
      break;
    }
    case 'assignment.remove': {
      const a = matchName(p.assignments, action.title, (x) => x.title);
      if (a) p.assignments = p.assignments.filter((x) => x.id !== a.id);
      break;
    }
    case 'attendance.add': {
      const nq = norm(action.subject);
      if (!nq) break;
      let key = Object.keys(p.attendance).find((k) => norm(k) === nq);
      if (key) {
        // keep the existing spelling
      } else {
        const existing = Object.keys(p.attendance).find((k) => norm(k).includes(nq) || nq.includes(norm(k)));
        if (existing && action.subject.length <= existing.length) key = existing;
      }
      if (!key) {
        const title = action.subject.trim().replace(/\b\w/g, (c) => c.toUpperCase()).slice(0, 40);
        key = title;
        p.attendance[key] = { attended: 0, missed: 0 };
      }
      if (action.status === 'attended') p.attendance[key].attended += 1;
      else p.attendance[key].missed += 1;
      break;
    }
    case 'timetable.add': {
      const subject = action.subject.trim().slice(0, 40);
      if (subject) p.timetable.push({ id: newId(), day: action.day, start: action.start, end: action.end, subject });
      break;
    }
    case 'timetable.remove':
      p.timetable = p.timetable.filter((s) => s.id !== action.id);
      break;
    case 'goal.add': {
      const title = action.title.trim().slice(0, 100);
      if (title) p.goals.push({ id: newId(), title, due: action.due, area: action.area, done: false });
      break;
    }
    case 'goal.done': {
      const g = matchName(p.goals, action.title, (x) => x.title);
      if (g) g.done = action.done ?? true;
      break;
    }
    case 'goal.remove': {
      const g = matchName(p.goals, action.title, (x) => x.title);
      if (g) p.goals = p.goals.filter((x) => x.id !== g.id);
      break;
    }
    case 'lifewheel.set': {
      const area = canonicalArea(action.area);
      if (area) p.lifeWheel[area] = clamp(Math.round(action.value), 1, 10);
      break;
    }
    case 'areagoal.set': {
      const area = canonicalArea(action.area);
      if (area) p.areaGoals[area] = action.text.trim().slice(0, 90);
      break;
    }
    case 'map.add': {
      const label = action.label.trim().slice(0, 28);
      if (label && !p.bubbles.some((b) => norm(b.label) === norm(label))) {
        const n = p.bubbles.length;
        p.bubbles.push({
          id: newId(),
          label,
          x: clamp(Math.round(50 + 26 * Math.cos(n * 1.9)), 14, 86),
          y: clamp(Math.round(50 + 24 * Math.sin(n * 1.9)), 14, 86),
        });
      }
      break;
    }
    case 'map.rename': {
      const b = p.bubbles.find((x) => norm(x.label) === norm(action.from)) || matchName(p.bubbles, action.from, (x) => x.label);
      const to = action.to.trim().slice(0, 28);
      if (b && to) b.label = to;
      break;
    }
    case 'map.remove': {
      const b = p.bubbles.find((x) => norm(x.label) === norm(action.label)) || matchName(p.bubbles, action.label, (x) => x.label);
      if (b) p.bubbles = p.bubbles.filter((x) => x.id !== b.id);
      break;
    }
    case 'map.move': {
      const b = matchName(p.bubbles, action.label, (x) => x.label);
      if (b) {
        b.x = clamp(action.x, 6, 94);
        b.y = clamp(action.y, 8, 92);
      }
      break;
    }
    case 'slip': {
      const key = todayKey();
      if (!p.slipDates.includes(key)) p.slipDates.push(key);
      break;
    }
    case 'chat.push':
      p.chat = [...p.chat, action.msg].slice(-80);
      break;
    case 'chat.clear':
      p.chat = [];
      break;
  }
  return p;
}

export function applyActions(profile: Profile, actions: Action[]): Profile {
  return actions.reduce((p, a) => applyAction(p, a), profile);
}

/* ---------- read helpers shared by the UI and Nova ---------- */

export function dayOf(p: Profile, key: string): Day {
  return p.days[key] || {};
}

export function habitDone(p: Profile, habitId: string, key: string): boolean {
  return !!dayOf(p, key).habits?.[habitId];
}

/** Dates where the student logged anything, plus slipped days as resets. */
export function loggedDates(p: Profile): Set<string> {
  const dates = new Set<string>();
  for (const [k, d] of Object.entries(p.days)) {
    const anyHabit = d.habits && Object.values(d.habits).some(Boolean);
    if ((d.water || 0) > 0 || (d.sleep || 0) > 0 || (d.steps || 0) > 0 || anyHabit) dates.add(k);
  }
  for (const [k, c] of Object.entries(p.checkins)) {
    if (c.energy || c.mood || c.focus || c.read) dates.add(k);
  }
  for (const k of Object.keys(p.journal)) if (p.journal[k].trim()) dates.add(k);
  for (const s of p.sessions) if (s.minutes > 0) dates.add(s.date);
  return dates;
}

export function streaks(p: Profile, today = todayKey()): { current: number; best: number } {
  const logged = loggedDates(p);
  const slips = new Set(p.slipDates);
  // best streak across all logged days
  let best = 0;
  let run = 0;
  const all = [...new Set([...logged, ...slips])].sort();
  if (all.length) {
    let cursor = all[0];
    const last = all[all.length - 1] > today ? all[all.length - 1] : today;
    while (cursor <= last) {
      if (slips.has(cursor)) run = 0;
      else if (logged.has(cursor)) {
        run += 1;
        if (run > best) best = run;
      } else run = 0;
      cursor = addDays(cursor, 1);
    }
  }
  // current streak: today or yesterday must be logged, no gap and no slip
  let current = 0;
  let c = logged.has(today) && !slips.has(today) ? today : addDays(today, -1);
  if (logged.has(c) && !slips.has(c)) {
    while (logged.has(c) && !slips.has(c)) {
      current += 1;
      c = addDays(c, -1);
    }
  }
  return { current, best: Math.max(best, current) };
}

export function weekStudy(p: Profile, today = todayKey()): { key: string; minutes: number }[] {
  const start = startOfWeek(today);
  const out: { key: string; minutes: number }[] = [];
  for (let i = 0; i < 7; i++) {
    const k = addDays(start, i);
    out.push({ key: k, minutes: p.sessions.filter((s) => s.date === k).reduce((t, s) => t + s.minutes, 0) });
  }
  return out;
}

export function weakestArea(p: Profile): { area: Area; value: number } {
  let area: Area = AREAS[0];
  let value = 11;
  for (const a of AREAS) {
    const v = p.lifeWheel[a] ?? 5;
    if (v < value) {
      value = v;
      area = a;
    }
  }
  return { area, value };
}

export const AREA_STEP: Record<Area, string> = {
  Body: 'a 10 minute walk after class and two extra glasses of water.',
  Mind: 'ten quiet minutes with no screen before bed.',
  Work: 'one 25 minute focus block on the task you keep avoiding.',
  Money: 'write down what you spent today and set aside a small amount.',
  Love: 'send one honest message to someone you care about.',
  Family: 'call home for five minutes tonight.',
  Fun: 'put one small thing you enjoy on this week.',
  Growth: 'read five pages of your book tonight.',
};

export type Deadline = {
  kind: 'exam' | 'assignment';
  id: string;
  title: string;
  subject: string;
  date: string;
  done: boolean;
};

export function allDeadlines(p: Profile): Deadline[] {
  const a: Deadline[] = p.assignments.map((x) => ({ kind: 'assignment', id: x.id, title: x.title, subject: x.subject, date: x.due, done: x.done }));
  const e: Deadline[] = p.exams.map((x) => ({ kind: 'exam', id: x.id, title: x.title, subject: x.subject, date: x.date, done: false }));
  return [...a, ...e].sort((x, y) => x.date.localeCompare(y.date));
}

export function upcoming(p: Profile, today: string, withinDays: number): Deadline[] {
  return allDeadlines(p).filter((d) => !d.done && daysBetween(today, d.date) >= 0 && daysBetween(today, d.date) <= withinDays);
}

export function attendancePct(a: { attended: number; missed: number }): number | null {
  const total = a.attended + a.missed;
  if (!total) return null;
  return Math.round((a.attended / total) * 100);
}

export function todayClasses(p: Profile, today: string) {
  const day = weekdayMon(today);
  return p.timetable.filter((s) => s.day === day).sort((a, b) => a.start.localeCompare(b.start));
}
