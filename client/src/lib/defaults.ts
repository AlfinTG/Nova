import {
  AREAS,
  THEMES,
  type Assignment,
  type Bubble,
  type ChatMsg,
  type Checkin,
  type Day,
  type Exam,
  type Goal,
  type Habit,
  type Profile,
  type Slot,
  type StudySession,
  type ThemeId,
} from './types';
import { todayKey } from './date';

export const DEFAULT_HABITS = ['Move 30 min', 'Read before bed', 'Phone down by 10', 'Plan tomorrow'];
export const DEFAULT_BOOK = 'Atomic Habits';
export const DEFAULT_WORD = 'Steady';
export const STEPS_GOAL = 6000;
export const WATER_GOAL = 8;
export const SLEEP_GOAL = 8;
export const DEFAULT_SEEDS: { label: string; x: number; y: number }[] = [
  { label: 'Exams', x: 25, y: 26 },
  { label: 'Hackathons', x: 73, y: 22 },
  { label: 'College', x: 51, y: 47 },
  { label: 'Projects', x: 23, y: 71 },
  { label: 'Health', x: 77, y: 70 },
  { label: 'Savings', x: 51, y: 82 },
];

export function newId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}

export function newProfile(name: string, goal = '', theme: ThemeId = 'lavender'): Profile {
  const lifeWheel: Record<string, number> = {};
  const areaGoals: Record<string, string> = {};
  for (const a of AREAS) {
    lifeWheel[a] = 5;
    areaGoals[a] = '';
  }
  return {
    id: newId(),
    name: name.trim() || 'Friend',
    mainGoal: goal.trim(),
    theme,
    yearTheme: DEFAULT_WORD,
    createdAt: todayKey(),
    days: {},
    checkins: {},
    journal: {},
    habits: DEFAULT_HABITS.map((n) => ({ id: newId(), name: n })),
    goals: [],
    exams: [],
    assignments: [],
    timetable: [],
    attendance: {},
    sessions: [],
    reading: { book: DEFAULT_BOOK, pages: 0 },
    lifeWheel,
    areaGoals,
    bubbles: DEFAULT_SEEDS.map((b) => ({ id: newId(), ...b })),
    slipDates: [],
    chat: [],
  };
}

/** Turns unknown data (localStorage or an imported file) into a safe Profile. */
export function hydrateProfile(raw: unknown): Profile | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.name !== 'string' || !r.name.trim()) return null;
  const theme: ThemeId = THEMES.some((t) => t.id === r.theme) ? (r.theme as ThemeId) : 'lavender';
  const base = newProfile(r.name, typeof r.mainGoal === 'string' ? r.mainGoal : '', theme);
  const list = <T,>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);
  const obj = <T,>(v: unknown): Record<string, T> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, T>) : {});
  const str = (v: unknown, fallback: string) => (typeof v === 'string' ? v : fallback);

  const lifeWheel: Record<string, number> = { ...base.lifeWheel };
  const rawWheel = obj<number>(r.lifeWheel);
  for (const a of AREAS) {
    const v = rawWheel[a];
    if (typeof v === 'number' && v >= 1 && v <= 10) lifeWheel[a] = Math.round(v);
  }
  const areaGoals: Record<string, string> = { ...base.areaGoals };
  const rawAreaGoals = obj<string>(r.areaGoals);
  for (const a of AREAS) if (typeof rawAreaGoals[a] === 'string') areaGoals[a] = rawAreaGoals[a].slice(0, 90);

  return {
    ...base,
    id: str(r.id, base.id),
    createdAt: str(r.createdAt, base.createdAt),
    yearTheme: str(r.yearTheme, base.yearTheme) || base.yearTheme,
    days: obj<Day>(r.days),
    checkins: obj<Checkin>(r.checkins),
    journal: obj<string>(r.journal),
    habits: list<Habit>(r.habits).filter((h) => h && typeof h === 'object' && typeof h.id === 'string' && typeof h.name === 'string'),
    goals: list<Goal>(r.goals).filter((g) => g && typeof g === 'object' && typeof g.id === 'string'),
    exams: list<Exam>(r.exams).filter((g) => g && typeof g === 'object' && typeof g.id === 'string'),
    assignments: list<Assignment>(r.assignments).filter((g) => g && typeof g === 'object' && typeof g.id === 'string'),
    timetable: list<Slot>(r.timetable).filter((g) => g && typeof g === 'object' && typeof g.id === 'string'),
    attendance: obj(r.attendance),
    sessions: list<StudySession>(r.sessions).filter((g) => g && typeof g === 'object' && typeof g.id === 'string'),
    reading: {
      book: str(obj<unknown>(r.reading).book, base.reading.book) || base.reading.book,
      pages: typeof obj<unknown>(r.reading).pages === 'number' ? (obj<unknown>(r.reading).pages as number) : 0,
    },
    lifeWheel,
    areaGoals,
    bubbles: list<Bubble>(r.bubbles).length ? list<Bubble>(r.bubbles).filter((b) => b && typeof b === 'object' && typeof b.id === 'string') : base.bubbles,
    slipDates: list<string>(r.slipDates).filter((x) => typeof x === 'string'),
    // Older profiles may use the assistant's old role name; map every non user message to "nova".
    chat: list<ChatMsg>(r.chat)
      .filter((c) => c && typeof c === 'object' && typeof c.text === 'string')
      .map((c) => ({ ...c, role: (c as { role?: unknown }).role === 'user' ? ('user' as const) : ('nova' as const) })),
  };
}
