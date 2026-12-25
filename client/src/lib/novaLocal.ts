import type { Action, CheckField, Profile, ThemeId } from './types';
import { addDays, daysBetween, formatDay, formatFull, formatMinutes, keyOf, parseKey, relativeDays, todayKey } from './date';
import { AREA_STEP, attendancePct, dayOf, habitDone, streaks, upcoming, weakestArea, weekStudy } from './actions';
import { WATER_GOAL } from './defaults';

export type NovaResult = { reply: string; actions: Action[] };

const result = (reply: string, actions: Action[] = []): NovaResult => ({ reply, actions });
const norm = (s: string) => s.toLowerCase().trim().replace(/\s+/g, ' ');
const cap = (s: string) => (s ? (/^[A-Z0-9]+[A-Z0-9 .+-]*$/.test(s) && s.length <= 16 ? s : s.charAt(0).toUpperCase() + s.slice(1)) : s);
const clean = (s: string) => s.replace(/^[\s,.:;-]+|[\s,.;:-]+$/g, '').replace(/\s+/g, ' ');

const THEME_WORDS: [RegExp, ThemeId, string][] = [
  [/\b(lavender|midnight)\b/, 'lavender', 'Lavender Dark'],
  [/\b(ocean|teal|blue|midnight ocean)\b/, 'ocean', 'Midnight Ocean'],
  [/\b(paper|light)\b/, 'paper', 'Paper Light'],
  [/\b(stone|warm stone|neutral)\b/, 'stone', 'Warm Stone'],
  [/\b(forest|green)\b/, 'forest', 'Forest'],
  [/\b(ember|amber|brown)\b/, 'ember', 'Ember'],
];

const MONTH_PREFIX = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const WD = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

function monthFromWord(w: string): number {
  return Math.max(0, MONTH_PREFIX.indexOf(w.toLowerCase().slice(0, 3)));
}
function keyFor(y: number, m0: number, d: number): string {
  const last = new Date(y, m0 + 1, 0).getDate();
  return keyOf(new Date(y, m0, Math.min(Math.max(1, d), last)));
}
function resolveDate(m0: number, d: number, year: number | undefined, today: string): string {
  if (year) return keyFor(year, m0, d);
  const y = parseKey(today).getFullYear();
  const first = keyFor(y, m0, d);
  return first < today ? keyFor(y + 1, m0, d) : first;
}

const DAY_MONTH = /\b(?:on|by|due|before|for|from)?\s*(\d{1,2})(?:st|nd|rd|th)?\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{4}))?\b/i;
const MONTH_DAY = /\b(?:on|by|due|before|for|from)?\s*(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:\s+(\d{4}))?\b/i;
const WEEKDAY_RE = /\b(?:on|by|due|before|next|this)?\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday|sun|mon|tues?|wed|thurs?|fri|sat)\b/i;

/** Finds a date in free text and returns the text with the date removed. */
export function extractDate(input: string, today: string): { date: string | null; text: string } {
  let text = input;
  let date: string | null = null;
  const cut = (m: RegExpMatchArray) => {
    const i = m.index ?? 0;
    text = (text.slice(0, i) + ' ' + text.slice(i + m[0].length)).replace(/\s+/g, ' ').trim();
  };
  if (!date) {
    const m = text.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
    if (m) {
      date = m[0];
      cut(m);
    }
  }
  if (!date) {
    const m = text.match(/\b(?:day after tomorrow)\b/i);
    if (m) {
      date = addDays(today, 2);
      cut(m);
    }
  }
  if (!date) {
    const m = text.match(/\b(?:tomorrow)\b/i);
    if (m) {
      date = addDays(today, 1);
      cut(m);
    }
  }
  if (!date) {
    const m = text.match(/\b(?:today|tonight)\b/i);
    if (m) {
      date = today;
      cut(m);
    }
  }
  if (!date) {
    const m = text.match(/\bnext week\b/i);
    if (m) {
      date = addDays(today, 7);
      cut(m);
    }
  }
  if (!date) {
    const m = text.match(DAY_MONTH);
    if (m) {
      date = resolveDate(monthFromWord(m[2]), Number(m[1]), m[3] ? Number(m[3]) : undefined, today);
      cut(m);
    }
  }
  if (!date) {
    const m = text.match(MONTH_DAY);
    if (m) {
      date = resolveDate(monthFromWord(m[1]), Number(m[2]), m[3] ? Number(m[3]) : undefined, today);
      cut(m);
    }
  }
  if (!date) {
    const m = text.match(WEEKDAY_RE);
    if (m) {
      const w = m[1].toLowerCase();
      const idx = WD.findIndex((d) => d === w || d.startsWith(w.slice(0, 3)));
      if (idx >= 0) {
        const todayIdx = parseKey(today).getDay();
        const delta = (idx - todayIdx + 7) % 7;
        date = addDays(today, delta);
        cut(m);
      }
    }
  }
  return { date, text: clean(text) };
}

/** "by March" style due dates: the last day of that month. */
function extractMonthDue(input: string, today: string): { date: string | null; text: string } {
  const m = input.match(/\b(?:by|before|in|due|from)\s+(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:\s+(\d{4}))?\b/i);
  if (!m) return { date: null, text: input };
  const m0 = monthFromWord(m[1]);
  const y = m[2] ? Number(m[2]) : parseKey(today).getFullYear();
  let date = keyFor(y, m0, 31);
  if (!m[2] && date < today) date = keyFor(y + 1, m0, 31);
  const i = m.index ?? 0;
  return { date, text: clean(input.slice(0, i) + ' ' + input.slice(i + m[0].length)) };
}

function findHabit(p: Profile, q: string) {
  const n = norm(q);
  if (!n) return undefined;
  return p.habits.find((h) => norm(h.name) === n) || p.habits.find((h) => norm(h.name).includes(n)) || p.habits.find((h) => n.includes(norm(h.name)) && norm(h.name).length >= 3);
}
function findAssignment(p: Profile, q: string) {
  const n = norm(q).replace(/^(the|my)\s+/, '');
  return p.assignments.find((a) => norm(a.title) === n) || p.assignments.find((a) => norm(a.title).includes(n)) || p.assignments.find((a) => n.includes(norm(a.title)) && norm(a.title).length >= 3);
}
function findGoal(p: Profile, q: string) {
  const n = norm(q).replace(/^(the|my)\s+/, '');
  return p.goals.find((g) => norm(g.title) === n) || p.goals.find((g) => norm(g.title).includes(n)) || p.goals.find((g) => n.includes(norm(g.title)) && norm(g.title).length >= 3);
}

function to24(h: number, m: number, ampm?: string): string {
  let hh = h;
  if (ampm === 'pm' && hh < 12) hh += 12;
  if (ampm === 'am' && hh === 12) hh = 0;
  if (!ampm && hh < 8) hh += 12; // "at 5" on a timetable usually means 5 pm
  return `${String(Math.min(23, hh)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function habitListToday(p: Profile, today: string) {
  const done = p.habits.filter((h) => habitDone(p, h.id, today)).length;
  return { done, total: p.habits.length };
}

function nextDeadlineText(p: Profile, today: string): string | null {
  const next = upcoming(p, today, 60)[0];
  if (!next) return null;
  const left = daysBetween(today, next.date);
  return `${next.title} ${next.kind === 'exam' ? 'exam' : 'assignment'} on ${formatDay(next.date)}, ${relativeDays(left)}`;
}

function eveningPlan(p: Profile, today: string, first: string): string {
  const d = dayOf(p, today);
  const steps: string[] = [];
  const waterLeft = Math.max(0, WATER_GOAL - (d.water || 0));
  const pending = p.habits.filter((h) => !habitDone(p, h.id, today));
  if (waterLeft > 0) steps.push(`Drink ${waterLeft} more ${waterLeft === 1 ? 'glass' : 'glasses'} of water.`);
  if (pending.length) steps.push(`Do "${pending[0].name}" before bed.`);
  const next = upcoming(p, today, 21)[0];
  if (next) {
    const left = daysBetween(today, next.date);
    steps.push(`Give 25 focused minutes to ${next.title} (${left === 0 ? 'due today' : `due ${formatDay(next.date)}, ${relativeDays(left)}`}).`);
  }
  if (!steps.length) steps.push(`Read 10 pages of ${p.reading.book}.`);
  return `Here is a calm evening, ${first}. ${steps.join(' ')} Start with the smallest one.`;
}

/** The built-in Nova: understands plain student language and changes the app through actions. */
export function parseLocal(profile: Profile, raw: string, today = todayKey()): NovaResult {
  const text = raw.trim();
  const t = norm(text);
  const p = profile;
  const first = p.name.split(' ')[0] || p.name;

  if (!t) return result(`Tell me what happened today, ${first}, or ask me to plan your evening.`);

  // greetings, help, thanks
  if (/^(hi|hey|hello|yo|namaste|hola|good (morning|afternoon|evening)|sup)\b[\s!,.?]*$/.test(t)) {
    return result(`Hey ${first}. What is one thing you want to move today? Try "plan my evening" or "drank 3 glasses of water".`);
  }
  if (/^(help|what can you do|commands|how do i use (this|you))\b/.test(t)) {
    return result(
      `I can update your whole year for you, ${first}. Try: "drank 3 glasses of water", "slept 7 hours", "add habit jog 15 min", "mark read done", "my mood is 7", "set a goal to finish GATE maths by March", "add exam DBMS on 12 Jan", "log study 2 hours DSA", "what are my deadlines this week", "plan my evening", "what is my weakest area", or "switch to ocean theme".`,
    );
  }
  if (/^(thanks|thank you|thx|ty)\b/.test(t) && t.length < 24) {
    return result(`Anytime, ${first}. One small step at a time.`);
  }

  // theme
  const themeCmd = t.match(/\b(?:switch|change|set|use|make it|go|apply|turn on)\s+(?:to\s+|the\s+)?(.+?)(?:\s+theme)?$/);
  if (themeCmd || /^(lavender|ocean|paper|stone|forest|ember)(\s+theme)?$/.test(t)) {
    const words = themeCmd ? themeCmd[1] : t.replace(/\s+theme$/, '');
    for (const [re, id, label] of THEME_WORDS) {
      if (re.test(words)) {
        return result(`Theme set to ${label}.`, [{ type: 'theme.set', theme: id }]);
      }
    }
  }

  // name
  const nameM = t.match(/^(?:call me|my name is)\s+(.+)$/);
  if (nameM) {
    const n = clean(text.slice(text.toLowerCase().indexOf(nameM[1])));
    if (n) return result(`Nice to meet you, ${n.split(' ')[0]}.`, [{ type: 'profile.setName', name: cap(n) }]);
  }

  // year theme word
  const wordM = text.match(/^(?:set\s+)?(?:my\s+)?(?:year\s+|2027\s+)?(?:theme word|word for (?:the )?year|year word)\s*(?:is|to|:|=)?\s*(.+)$/i);
  if (wordM) {
    const w = clean(wordM[1]);
    if (w) return result(`Your word for the year is ${cap(w)}.`, [{ type: 'year.setWord', word: cap(w) }]);
  }

  // main goal for the year
  const mainGoal = text.match(/^(?:my\s+)?main goal(?: for (?:the |this )?year)?\s*(?:is|:|=)\s*(.+)$/i);
  if (mainGoal) {
    const g = clean(mainGoal[1]);
    if (g) return result(`Got it, ${first}. Your main goal for this year is now "${cap(g)}".`, [{ type: 'profile.setGoal', goal: cap(g) }]);
  }

  // summary
  if (/^(how am i doing|summary|my progress|progress|overview|how is my week)\b/.test(t)) {
    const d = dayOf(p, today);
    const h = habitListToday(p, today);
    const week = weekStudy(p, today);
    const total = week.reduce((s, x) => s + x.minutes, 0);
    const { current, best } = streaks(p, today);
    const wk = Math.round((week.reduce((s, x) => s + x.minutes, 0) / 7) * 10) / 10;
    return result(
      `${first}, today: ${d.water || 0} of ${WATER_GOAL} glasses of water, ${h.done} of ${h.total} habits done. This week: ${formatMinutes(total)} of study (about ${wk} min a day). Streak: ${current} ${current === 1 ? 'day' : 'days'}, best ${best}. ${h.done < h.total ? 'One small step: pick the easiest habit left today.' : 'Good day. Keep the evening calm.'}`,
    );
  }

  // deadlines this week
  if (/(deadline|due|submission|submit|exam|assignment)/.test(t) && /(this week|next|upcoming|what|when|any|list|show|my)\b/.test(t)) {
    const due = upcoming(p, today, 7);
    if (due.length) {
      const parts = due.map((d) => `${d.title} ${d.kind === 'exam' ? 'exam' : 'assignment'} on ${formatDay(d.date)}, ${relativeDays(daysBetween(today, d.date))}`);
      return result(`Due in the next 7 days: ${parts.join('. ')}. Start with ${due[0].title} for 25 minutes today.`);
    }
    const next = upcoming(p, today, 90)[0];
    if (next) {
      return result(`Nothing is due in the next 7 days, ${first}. Next up: ${nextDeadlineText(p, today)}. A calm week to get ahead.`);
    }
    return result(`Nothing is due in the next 7 days, ${first}. If an exam or assignment is coming, tell me like this: "add exam DBMS on 12 Jan".`);
  }

  // weakest area
  if (/(weakest|lowest|weak area|where am i (low|weak))/.test(t)) {
    const w = weakestArea(p);
    return result(`Your lowest area is ${w.area} at ${w.value} of 10. Start there with one small step: ${AREA_STEP[w.area]}`);
  }

  // plan my evening
  if (/(plan (my )?(evening|night|day|tomorrow)|what should i (do|study)( now| next| tonight)?|help me plan)/.test(t)) {
    return result(eveningPlan(p, today, first));
  }

  // water
  let m = t.match(/(?:drank|drink|had|took|log|logged|add)\s+(\d+(?:\.\d+)?)\s*(?:glass|glasses|cup|cups)\b(?:\s+of\s+water)?/) || t.match(/^drank\s+(\d+)\s*$/);
  if (m && (/(water|glass|glasses|cup|cups)/.test(t) || /^drank\s+\d+\s*$/.test(t))) {
    const n = Math.max(1, Math.round(Number(m[1])));
    const cur = dayOf(p, today).water || 0;
    const nextW = Math.min(WATER_GOAL, cur + n);
    return result(
      nextW >= WATER_GOAL ? `Logged. That is all ${WATER_GOAL} glasses for today, ${first}.` : `Logged. You are at ${nextW} of ${WATER_GOAL} glasses today.`,
      [{ type: 'water.add', glasses: n }],
    );
  }
  m = t.match(/^(?:set\s+|log\s+)?water\s*(?:is|to|=|:)?\s*(\d+)(?:\s*(?:\/|of)\s*8)?(?:\s*glasses)?\s*$/);
  if (m) {
    const n = Math.min(WATER_GOAL, Math.max(0, Number(m[1])));
    return result(`Water set to ${n} of ${WATER_GOAL} glasses today.`, [{ type: 'water.set', glasses: n }]);
  }

  // sleep
  m = t.match(/(?:slept|sleep|got)\s*(?:for\s+)?(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?)\b/) || t.match(/^sleep\s*(?:is|to|=|:)?\s*(\d+(?:\.\d+)?)\s*(?:h|hrs?|hours?)?\s*$/);
  if (m) {
    const h = Math.min(16, Math.max(0, Number(m[1])));
    return result(
      h >= 7 ? `Logged ${h} hours of sleep. That is a solid night, ${first}.` : `Logged ${h} hours of sleep. Try lights out 30 minutes earlier tonight, ${first}.`,
      [{ type: 'sleep.set', hours: h }],
    );
  }

  // steps
  m = t.match(/(walked|ran|did|got|steps?|add|log)\s*(\d+)\s*(?:steps?)\b/) || t.match(/^steps?\s*(?:is|to|=|:)?\s*(\d+)\s*$/);
  if (m) {
    const n = Math.min(100000, Math.max(0, Number(m[2] ?? m[1])));
    const add = /\b(add|more|another)\b/.test(t);
    const cur = dayOf(p, today).steps || 0;
    const nextS = add ? cur + n : n;
    return result(`Steps set to ${nextS.toLocaleString('en-IN')} today.`, [{ type: add ? 'steps.add' : 'steps.set', steps: n }]);
  }

  // mood, energy, focus
  m = t.match(/(?:my\s+)?(mood|energy|focus)\s*(?:is|was|at|:|=)?\s*(\d{1,2})(?:\s*(?:\/|out of)\s*10)?\b/);
  if (m) {
    const field = m[1] as CheckField;
    const v = Math.min(10, Math.max(1, Number(m[2])));
    const note = v <= 3 ? 'Low days are part of the year. One small step: two minutes of slow breathing, then a glass of water.' : v >= 8 ? 'Good to hear. Note what helped, so you can repeat it.' : 'Noted. Keep the next step small.';
    return result(`${cap(field)} logged at ${v} of 10. ${note}`, [{ type: 'checkin.set', field, value: v }]);
  }
  if (/\b(i (feel|am feeling|am) (tired|low|sad|stressed|anxious|drained|exhausted|lost)|feeling (low|tired|stressed|sad|anxious))\b/.test(t)) {
    return result(`Thanks for saying that, ${first}. Low days are part of the year. One small step: two minutes of slow breathing, then a glass of water. Want me to plan a light evening?`);
  }

  // reading
  m = t.match(/(?:read|finished|logged|did)\s+(\d+)\s*(?:pages?|pg)\b/);
  if (m) {
    const n = Math.max(0, Number(m[1]));
    return result(`Logged ${n} pages of ${p.reading.book}. Total is now ${p.reading.pages + n} pages.`, [{ type: 'reading.addPages', pages: n }]);
  }
  m = text.match(/^(?:my\s+)?(?:book|reading)\s+(?:is|to|:|=)\s*(.+)$/i) || text.match(/(?:set|change|start|begin)\s+(?:my\s+)?(?:book|reading)\s+(?:to\s+)?(.+)$/i) || text.match(/^i(?:'m| am) reading\s+(.+)$/i);
  if (m && !/pages?/.test(t)) {
    const book = clean(m[1]).replace(/^["']|["']$/g, '');
    if (book) return result(`Book set to "${book}".`, [{ type: 'reading.setBook', book }]);
  }

  // habits: add, remove, mark done
  m = text.match(/^(?:add|new|create|track)\s+(?:a\s+)?habit\s+(?:called\s+|named\s+|to\s+)?(.+)$/i);
  if (m) {
    const name = cap(clean(m[1]));
    if (!name) return result(`Tell me the habit name, like "add habit jog 15 min".`);
    return result(`Added "${name}" to your habits.`, [{ type: 'habit.add', name }]);
  }
  m = text.match(/^(?:remove|delete|drop)\s+(?:the\s+)?habit\s+(.+)$/i);
  if (m) {
    const h = findHabit(p, clean(m[1]));
    if (!h) return result(`I could not find a habit called "${clean(m[1])}". Your habits are: ${p.habits.map((x) => x.name).join(', ')}.`);
    return result(`Removed "${h.name}" from your habits.`, [{ type: 'habit.remove', name: h.name }]);
  }
  const undoM = t.match(/^(?:mark|check|tick|set)\s+(.+?)\s+(?:as\s+)?(?:not done|undone|not complete)$/) || t.match(/^(?:undo|uncheck)\s+(.+)$/);
  if (undoM) {
    const q = clean(undoM[1]);
    const h = q.startsWith('habit ') || q.startsWith('goal ') || q.startsWith('assignment ') ? undefined : findHabit(p, q);
    const targetH = findHabit(p, q.replace(/^(habit|goal|assignment)\s+/, ''));
    if (h) return result(`Marked "${h.name}" as not done today.`, [{ type: 'habit.set', name: h.name, done: false }]);
    const g = findGoal(p, q.replace(/^(goal|habit|assignment)\s+/, ''));
    if (g && (q.startsWith('goal') || !targetH)) return result(`Reopened goal "${g.title}".`, [{ type: 'goal.done', title: g.title, done: false }]);
    const a = findAssignment(p, q.replace(/^(goal|habit|assignment)\s+/, ''));
    if (a && q.startsWith('assignment')) return result(`Reopened assignment "${a.title}".`, [{ type: 'assignment.done', title: a.title, done: false }]);
    return result(`I could not find "${q}" in your habits.`);
  }
  const doneM =
    t.match(/^(?:mark|check|tick|set|log)\s+(.+?)\s+(?:as\s+)?(?:done|complete|completed|finished)$/) ||
    t.match(/^(?:done|did|completed|finished)\s+(.+)$/) ||
    t.match(/^(.+?)\s+(?:is\s+)?done$/) ||
    t.match(/^i\s+(?:did|finished|completed)\s+(.+)$/);
  if (doneM) {
    let q = clean(doneM[1]);
    let kind = '';
    if (q.startsWith('goal ')) {
      kind = 'goal';
      q = clean(q.slice(5));
    } else if (q.startsWith('assignment ')) {
      kind = 'assignment';
      q = clean(q.slice(11));
    } else if (q.startsWith('habit ')) {
      kind = 'habit';
      q = clean(q.slice(6));
    }
    const h = kind && kind !== 'habit' ? undefined : findHabit(p, q);
    if (h) {
      const total = p.habits.length;
      const done = p.habits.filter((x) => (x.id === h.id ? true : habitDone(p, x.id, today))).length;
      return result(`Done: ${h.name}. ${done} of ${total} habits today.${done === total ? ' Clean sweep.' : ''}`, [{ type: 'habit.set', name: h.name, done: true }]);
    }
    const a = kind && kind !== 'assignment' ? undefined : findAssignment(p, q);
    if (a && (kind === 'assignment' || !findGoal(p, q))) {
      return result(`Done: ${a.title}. That assignment is off your list.`, [{ type: 'assignment.done', title: a.title }]);
    }
    const g = kind && kind !== 'goal' ? undefined : findGoal(p, q);
    if (g) return result(`Goal complete: ${g.title}. Well earned, ${first}.`, [{ type: 'goal.done', title: g.title }]);
    return result(`I could not find "${q}" in your habits, goals or assignments.`);
  }

  // goals: add, list, remove
  m = text.match(/^(?:set|make|add|create|new)\s+(?:a\s+|my\s+)?goal\s+(?:to\s+|:|\-)?\s*(.+)$/i);
  if (m) {
    let rest = clean(m[1]);
    const byMonth = extractMonthDue(rest, today);
    let title = byMonth.text;
    let due = byMonth.date;
    if (!due) {
      const d = extractDate(rest, today);
      title = d.text;
      due = d.date;
    }
    title = cap(clean(title.replace(/^(to|that|of)\s+/i, '').replace(/\s+(by|on|due|before)$/i, '')));
    if (!title) return result(`Tell me the goal, like "set a goal to finish GATE maths by March".`);
    return result(due ? `Goal added: ${title}, due ${formatFull(due)}. One small step this week.` : `Goal added: ${title}. One small step this week.`, [
      { type: 'goal.add', title, due: due ?? undefined },
    ]);
  }
  if (/^(?:my\s+)?goals\??$|^(?:what are|show|list|tell me)\s+(?:me\s+)?(?:my\s+)?goals|^how are my goals/.test(t)) {
    if (!p.goals.length) return result(`You have no goals yet, ${first}. Try "set a goal to finish GATE maths by March".`);
    const parts = p.goals.map((g) => `${g.title}${g.done ? ' (done)' : g.due ? ` (by ${formatDay(g.due)})` : ''}`);
    return result(`Your goals: ${parts.join('. ')}.`);
  }
  m = text.match(/^(?:remove|delete)\s+goal\s+(.+)$/i);
  if (m) {
    const g = findGoal(p, clean(m[1]));
    if (!g) return result(`I could not find a goal called "${clean(m[1])}".`);
    return result(`Removed goal "${g.title}".`, [{ type: 'goal.remove', title: g.title }]);
  }

  // assignments: add, remove
  m = text.match(/^(?:add|new|create|log)\s+(?:an?\s+)?assignment\s+(?:for\s+)?(.+)$/i) || text.match(/^assignment\s+(.+)$/i);
  if (m) {
    const d = extractDate(m[1], today);
    let title = cap(clean(d.text.replace(/\b(due|on|by|for|of|to)\b/gi, ' ')));
    if (!title) return result(`Tell me the assignment, like "add assignment DBMS record due Friday".`);
    const due = d.date ?? addDays(today, 7);
    const extra = d.date ? `due ${formatDay(due)}, ${relativeDays(daysBetween(today, due))}` : `I set it for ${formatDay(due)}. Change it in Study if you like`;
    return result(`Assignment added: ${title}, ${extra}.`, [{ type: 'assignment.add', title, due }]);
  }
  m = text.match(/^(?:remove|delete)\s+assignment\s+(.+)$/i);
  if (m) {
    const a = findAssignment(p, clean(m[1]));
    if (!a) return result(`I could not find an assignment called "${clean(m[1])}".`);
    return result(`Removed assignment "${a.title}".`, [{ type: 'assignment.remove', title: a.title }]);
  }

  // exams: add, remove
  m = text.match(/^(?:add|schedule|log|new)\s+(?:an?\s+)?exam\s+(?:for\s+|of\s+|on\s+)?(.+)$/i) || text.match(/^exam\s+(.+)$/i);
  if (m) {
    const d = extractDate(m[1], today);
    if (!d.date) return result(`When is the exam? Try "add exam DBMS on 12 Jan".`);
    const title = cap(clean(d.text));
    if (!title) return result(`Which exam is it? Try "add exam DBMS on 12 Jan".`);
    return result(`Exam added: ${title} on ${formatFull(d.date)}, ${relativeDays(daysBetween(today, d.date))}.`, [{ type: 'exam.add', title, subject: title, date: d.date }]);
  }
  m = text.match(/^(?:remove|delete)\s+exam\s+(.+)$/i);
  if (m) {
    const q = norm(clean(m[1]));
    const e = p.exams.find((x) => norm(x.title) === q) || p.exams.find((x) => norm(x.title).includes(q) || q.includes(norm(x.title)));
    if (!e) return result(`I could not find an exam called "${clean(m[1])}".`);
    return result(`Removed exam "${e.title}".`, [{ type: 'exam.remove', title: e.title }]);
  }

  // study log
  const unitMinutes = (v: number, unit?: string) => (/^(h|hr|hrs|hour|hours)$/.test(unit || '') ? Math.round(v * 60) : Math.round(v));
  m = t.match(/^studied\s+(.+?)\s+for\s+(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/);
  if (m) {
    const subjText = clean(m[1]).replace(/^(for|on|of)\s+/i, '');
    const minutes = unitMinutes(Number(m[2]), m[3]);
    return studyReply(p, today, cap(subjText || 'Study'), minutes, first);
  }
  m = t.match(/^(?:log|add|record|study|studied)\s+(?:study\s+)?(\d+(?:\.\d+)?)\s*(hours?|hrs?|h|minutes?|mins?|m)?\s*(?:of\s+)?(?:study\s+)?(.*)$/);
  if (m && (/\b(study|studied|studying|hours?|hrs?|minutes?|mins?|log)\b/.test(t) && (/\b(log|studied|study)\b/.test(t) || /hours?|hrs?|minutes?|mins?/.test(t)))) {
    const minutes = unitMinutes(Number(m[1]), m[2]);
    let subject = cap(clean(m[3] || '') || 'Study');
    if (!subject || /^(for|today|now)$/.test(subject.toLowerCase())) subject = 'Study';
    if (minutes > 0) return studyReply(p, today, subject, minutes, first);
  }

  // attendance
  m = t.match(/^(?:attended|i attended|present in|present for|went to)\s+(.+?)(?:\s+class(?:es)?)?$/);
  if (m && !/^(attended|present)$/.test(t)) {
    const subject = clean(text.replace(/^(?:attended|i attended|present in|present for|went to)\s+/i, '').replace(/\s+class(?:es)?\s*$/i, ''));
    if (subject && subject.length < 40) {
      const key = matchAttendanceKey(p, subject);
      const cur = key ? p.attendance[key] : { attended: 0, missed: 0 };
      const next = { attended: cur.attended + 1, missed: cur.missed };
      const pct = attendancePct(next);
      return result(`Attendance updated for ${key || cap(subject)}: ${next.attended} of ${next.attended + next.missed} classes, ${pct}%.`, [
        { type: 'attendance.add', subject: key || subject, status: 'attended' },
      ]);
    }
  }
  m = t.match(/^(?:i\s+)?(?:missed|bunked|skipped)\s+(.+?)(?:\s+class(?:es)?)?$/);
  if (m) {
    const subject = clean(text.replace(/^(?:i\s+)?(?:missed|bunked|skipped)\s+/i, '').replace(/\s+class(?:es)?\s*$/i, ''));
    if (subject && subject.length < 40 && !/goal|habit|assignment|exam|exam/.test(subject.toLowerCase())) {
      const key = matchAttendanceKey(p, subject);
      const cur = key ? p.attendance[key] : { attended: 0, missed: 0 };
      const next = { attended: cur.attended, missed: cur.missed + 1 };
      const pct = attendancePct(next);
      return result(`Attendance updated for ${key || cap(subject)}: ${next.attended} of ${next.attended + next.missed} classes, ${pct}%.`, [
        { type: 'attendance.add', subject: key || subject, status: 'missed' },
      ]);
    }
  }

  // timetable: add class DBMS on Monday at 10 am
  m = text.match(/^add\s+class\s+(.+?)\s+on\s+(monday|tuesday|wednesday|thursday|friday|saturday|sunday|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\s+at\s+(\d{1,2})(?::(\d{2}))?\s*(am|pm)?(?:\s*(?:to|-|until)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?)?/i);
  if (m) {
    const subject = cap(clean(m[1]));
    const w = m[2].toLowerCase();
    const day = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'].findIndex((d) => d === w || d.startsWith(w.slice(0, 3)));
    const start = to24(Number(m[3]), Number(m[4] || 0), m[5]);
    let end: string;
    if (m[6]) end = to24(Number(m[6]), Number(m[7] || 0), m[8] || m[5]);
    else {
      const [hh, mm] = start.split(':').map(Number);
      end = `${String(Math.min(23, hh + 1)).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
    return result(`Class added: ${subject} on ${cap(w)}, ${start} to ${end}.`, [{ type: 'timetable.add', day: Math.max(0, day), start, end, subject }]);
  }

  // life wheel scores
  m = t.match(/^(?:set\s+|score\s+|my\s+)?(body|mind|work|money|love|family|fun|growth)\s*(?:to|is|at|=|:|score)?\s*(\d{1,2})(?:\s*(?:\/|out of)\s*10)?\s*$/);
  if (m) {
    const area = cap(m[1]);
    const v = Math.min(10, Math.max(1, Number(m[2])));
    const w = weakestArea(p);
    return result(`${area} is now ${v} of 10.${w.value < 5 ? ` Lowest area right now: ${w.area} at ${w.value}.` : ''}`, [{ type: 'lifewheel.set', area, value: v }]);
  }
  m = text.match(/^(?:goal|focus|one line)\s+for\s+(body|mind|work|money|love|family|fun|growth)\s*(?:is|to|:|=)?\s*(.+)$/i);
  if (m) {
    const area = cap(m[1].toLowerCase());
    const line = clean(m[2]);
    return result(`Saved your ${area} goal: ${line}`, [{ type: 'areagoal.set', area, text: line }]);
  }

  // map bubbles
  m = text.match(/^(?:add|new|create)\s+(?:a\s+)?bubble\s+(?:called\s+|for\s+|to\s+)?(.+)$/i);
  if (m) {
    const label = cap(clean(m[1]));
    if (!label) return result(`Tell me the bubble name, like "add bubble Internships".`);
    return result(`Added bubble "${label}" to your map.`, [{ type: 'map.add', label }]);
  }
  m = text.match(/^rename\s+bubble\s+(.+?)\s+to\s+(.+)$/i);
  if (m) {
    const from = clean(m[1]);
    const to = cap(clean(m[2]));
    if (!p.bubbles.some((b) => norm(b.label) === norm(from))) return result(`I could not find a bubble called "${from}". Your bubbles are: ${p.bubbles.map((b) => b.label).join(', ')}.`);
    return result(`Renamed bubble "${from}" to "${to}".`, [{ type: 'map.rename', from, to }]);
  }
  m = text.match(/^(?:remove|delete)\s+bubble\s+(.+)$/i);
  if (m) {
    const label = clean(m[1]);
    if (!p.bubbles.some((b) => norm(b.label) === norm(label))) return result(`I could not find a bubble called "${label}".`);
    return result(`Removed bubble "${label}".`, [{ type: 'map.remove', label }]);
  }

  // journal
  m = text.match(/^(?:journal|note)\s*[:\-]\s*(.+)$/i) || text.match(/^one line(?: a day)?\s*[:\-]?\s*(.+)$/i);
  if (m) {
    const line = clean(m[1]);
    if (line) return result(`Saved today's line: "${line}"`, [{ type: 'journal.set', text: line }]);
  }

  // slip
  if (/^(?:i\s+)?slipped?(?:\s+today)?$|^reset (?:my )?streak$|^i broke my streak$/.test(t)) {
    return result(`Thanks for being honest, ${first}. Today is a fresh start. Pick one small habit and do it now.`, [{ type: 'slip' }]);
  }

  return result(
    `I did not catch that one, ${first}. Try "drank 3 glasses of water", "add habit jog 15 min", "plan my evening" or "switch to ocean theme".`,
  );
}

function studyReply(p: Profile, today: string, subject: string, minutes: number, first: string): NovaResult {
  const week = weekStudy(p, today).reduce((s, x) => s + x.minutes, 0) + minutes;
  return result(`Logged ${formatMinutes(minutes)} of ${subject}. That is ${formatMinutes(week)} this week, ${first}.`, [
    { type: 'study.log', subject, minutes },
  ]);
}

function matchAttendanceKey(p: Profile, subject: string): string | undefined {
  const n = norm(subject);
  return Object.keys(p.attendance).find((k) => norm(k) === n) || Object.keys(p.attendance).find((k) => norm(k).includes(n) || n.includes(norm(k)));
}
