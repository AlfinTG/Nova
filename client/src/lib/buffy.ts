import type { Action, CheckField, Profile, ThemeId } from './types';
import { AREAS, THEMES, WEEKDAYS } from './types';
import { formatFull, formatMinutes, todayKey, weekdayMon } from './date';
import { attendancePct, dayOf, habitDone, loggedDates, streaks, weakestArea, weekStudy } from './actions';
import { parseLocal, type BuffyResult } from './buffyLocal';

/** A small, readable picture of the student for Buffy. Sent only to the same-origin proxy. */
export function compactState(p: Profile) {
  const today = todayKey();
  const d = dayOf(p, today);
  const logged = loggedDates(p);
  const st = streaks(p, today);
  const w = weakestArea(p);
  return {
    name: p.name,
    mainGoal: p.mainGoal,
    yearTheme: p.yearTheme,
    theme: p.theme,
    today: `${formatFull(today)}, ${WEEKDAYS[weekdayMon(today)]}`,
    water: `${d.water || 0} of 8 glasses`,
    sleepHours: d.sleep || 0,
    steps: d.steps || 0,
    habits: p.habits.map((h) => ({ name: h.name, done: !!habitDone(p, h.id, today) })),
    goals: p.goals.map((g) => ({ title: g.title, due: g.due || null, done: g.done })),
    exams: p.exams.map((e) => ({ title: e.title, date: formatFull(e.date) })),
    assignments: p.assignments.map((a) => ({ title: a.title, due: formatFull(a.due), done: a.done })),
    timetableToday: p.timetable.filter((s) => s.day === weekdayMon(today)).map((s) => `${s.subject} ${s.start} to ${s.end}`),
    attendance: Object.entries(p.attendance).map(([k, v]) => ({ subject: k, attended: v.attended, missed: v.missed, percent: attendancePct(v) })),
    studyThisWeek: formatMinutes(weekStudy(p, today).reduce((s, x) => s + x.minutes, 0)),
    reading: p.reading,
    checkin: p.checkins[today] || {},
    lifeWheel: p.lifeWheel,
    areaGoals: p.areaGoals,
    lowestArea: `${w.area} at ${w.value} of 10`,
    mapBubbles: p.bubbles.map((b) => b.label),
    streak: st,
    loggedDaysThisYear: [...logged].filter((k) => k.startsWith('2027')).length,
  };
}

const THEME_IDS = THEMES.map((t) => t.id) as string[];
const CHECK_FIELDS: CheckField[] = ['energy', 'mood', 'focus', 'read'];

const s = (v: unknown, max = 120): string => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : NaN);
const dateStr = (v: unknown): string => {
  const x = typeof v === 'string' ? v.trim() : '';
  return /^\d{4}-\d{2}-\d{2}$/.test(x) ? x : '';
};

/** Keeps only well formed actions, so Buffy can never write junk into student data. */
export function sanitizeActions(raw: unknown): Action[] {
  if (!Array.isArray(raw)) return [];
  const out: Action[] = [];
  for (const item of raw.slice(0, 12)) {
    if (!item || typeof item !== 'object') continue;
    const a = item as Record<string, unknown>;
    const type = s(a.type, 40);
    switch (type) {
      case 'profile.setName':
        if (s(a.name)) out.push({ type, name: s(a.name, 40) });
        break;
      case 'profile.setGoal':
        if (s(a.goal)) out.push({ type, goal: s(a.goal, 140) });
        break;
      case 'theme.set':
        if (THEME_IDS.includes(s(a.theme))) out.push({ type, theme: s(a.theme) as ThemeId });
        break;
      case 'year.setWord':
        if (s(a.word)) out.push({ type, word: s(a.word, 24) });
        break;
      case 'habit.add':
        if (s(a.name)) out.push({ type, name: s(a.name, 48) });
        break;
      case 'habit.remove':
        if (s(a.name)) out.push({ type, name: s(a.name) });
        break;
      case 'habit.set':
        if (s(a.name)) out.push({ type, name: s(a.name), done: a.done !== false });
        break;
      case 'water.add':
      case 'water.set':
        if (!Number.isNaN(n(a.glasses))) out.push({ type, glasses: n(a.glasses) });
        break;
      case 'sleep.set':
        if (!Number.isNaN(n(a.hours))) out.push({ type, hours: n(a.hours) });
        break;
      case 'steps.set':
      case 'steps.add':
        if (!Number.isNaN(n(a.steps))) out.push({ type, steps: n(a.steps) });
        break;
      case 'checkin.set':
        if (CHECK_FIELDS.includes(s(a.field) as CheckField) && !Number.isNaN(n(a.value))) out.push({ type, field: s(a.field) as CheckField, value: n(a.value) });
        break;
      case 'reading.setBook':
        if (s(a.book)) out.push({ type, book: s(a.book, 80) });
        break;
      case 'reading.addPages':
        if (!Number.isNaN(n(a.pages))) out.push({ type, pages: n(a.pages) });
        break;
      case 'journal.set':
        if (s(a.text)) out.push({ type, text: s(a.text, 400) });
        break;
      case 'study.log':
        if (!Number.isNaN(n(a.minutes)) && n(a.minutes) > 0) out.push({ type, subject: s(a.subject, 40) || 'Study', minutes: n(a.minutes) });
        break;
      case 'session.remove':
        break;
      case 'exam.add': {
        const date = dateStr(a.date);
        if (s(a.title) && date) out.push({ type, title: s(a.title, 80), subject: s(a.subject, 40), date });
        break;
      }
      case 'exam.remove':
        if (s(a.title)) out.push({ type, title: s(a.title) });
        break;
      case 'assignment.add': {
        const due = dateStr(a.due);
        if (s(a.title) && due) out.push({ type, title: s(a.title, 80), subject: s(a.subject, 40), due });
        break;
      }
      case 'assignment.done':
        if (s(a.title)) out.push({ type, title: s(a.title), done: a.done !== false });
        break;
      case 'assignment.remove':
        if (s(a.title)) out.push({ type, title: s(a.title) });
        break;
      case 'attendance.add':
        if (s(a.subject) && (a.status === 'attended' || a.status === 'missed')) out.push({ type, subject: s(a.subject, 40), status: a.status });
        break;
      case 'timetable.add':
        if (s(a.subject) && !Number.isNaN(n(a.day)) && s(a.start) && s(a.end)) {
          out.push({ type, subject: s(a.subject, 40), day: Math.max(0, Math.min(6, Math.round(n(a.day)))), start: s(a.start, 5), end: s(a.end, 5) });
        }
        break;
      case 'goal.add':
        if (s(a.title)) out.push({ type: 'goal.add', title: s(a.title, 100), due: dateStr(a.due) || undefined, area: s(a.area, 20) || undefined });
        break;
      case 'goal.done':
        if (s(a.title)) out.push({ type, title: s(a.title), done: a.done !== false });
        break;
      case 'goal.remove':
        if (s(a.title)) out.push({ type, title: s(a.title) });
        break;
      case 'lifewheel.set': {
        const area = AREAS.find((x) => x.toLowerCase() === s(a.area).toLowerCase());
        if (area && !Number.isNaN(n(a.value))) out.push({ type, area, value: n(a.value) });
        break;
      }
      case 'areagoal.set': {
        const area = AREAS.find((x) => x.toLowerCase() === s(a.area).toLowerCase());
        if (area && s(a.text)) out.push({ type, area, text: s(a.text, 90) });
        break;
      }
      case 'map.add':
        if (s(a.label)) out.push({ type, label: s(a.label, 28) });
        break;
      case 'map.rename':
        if (s(a.from) && s(a.to)) out.push({ type, from: s(a.from), to: s(a.to, 28) });
        break;
      case 'map.remove':
        if (s(a.label)) out.push({ type, label: s(a.label) });
        break;
      case 'slip':
        out.push({ type: 'slip' });
        break;
      default:
        break;
    }
  }
  return out;
}

/**
 * Ask Buffy. The browser only calls its own origin (/api/buffy); the key never
 * reaches the client. If the server has no key, is offline, or fails, the local
 * parser answers with the same actions.
 */
export async function askBuffy(profile: Profile, message: string): Promise<BuffyResult> {
  const local = parseLocal(profile, message);
  try {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 9000);
    const res = await fetch('/api/buffy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: ctrl.signal,
      body: JSON.stringify({
        message,
        state: compactState(profile),
        history: profile.chat.slice(-8).map((m) => ({ role: m.role === 'buffy' ? 'model' : 'user', text: m.text })),
      }),
    });
    clearTimeout(timer);
    if (!res.ok) return local;
    const data = (await res.json()) as { reply?: unknown; actions?: unknown };
    const reply = typeof data.reply === 'string' ? data.reply.trim() : '';
    if (!reply) return local;
    const actions = sanitizeActions(data.actions);
    // If the model answered but asked for no change while the message is a clear
    // local command, trust the local command so "drank 3 glasses" always works.
    if (!actions.length && local.actions.length) return local;
    return { reply, actions };
  } catch {
    return local;
  }
}
