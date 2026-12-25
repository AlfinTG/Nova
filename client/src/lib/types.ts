export type ThemeId = 'lavender' | 'ocean' | 'paper' | 'stone' | 'forest' | 'ember';

export const THEMES: { id: ThemeId; name: string; hint: string }[] = [
  { id: 'lavender', name: 'Lavender Dark', hint: 'Midnight and lavender' },
  { id: 'ocean', name: 'Midnight Ocean', hint: 'Deep teal and blue' },
  { id: 'paper', name: 'Paper Light', hint: 'Bright and clear' },
  { id: 'stone', name: 'Warm Stone', hint: 'Soft neutral light' },
  { id: 'forest', name: 'Forest', hint: 'Deep green and calm' },
  { id: 'ember', name: 'Ember', hint: 'Warm brown and amber' },
];

export const AREAS = ['Body', 'Mind', 'Work', 'Money', 'Love', 'Family', 'Fun', 'Growth'] as const;
export type Area = (typeof AREAS)[number];

export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export type Day = {
  water?: number;
  sleep?: number;
  steps?: number;
  habits?: Record<string, boolean>;
};

export type Checkin = { energy?: number; mood?: number; focus?: number; read?: number };
export type CheckField = 'energy' | 'mood' | 'focus' | 'read';

export type Habit = { id: string; name: string };
export type Goal = { id: string; title: string; due?: string; area?: string; done: boolean };
export type Exam = { id: string; title: string; subject: string; date: string };
export type Assignment = { id: string; title: string; subject: string; due: string; done: boolean };
export type Slot = { id: string; day: number; start: string; end: string; subject: string };
export type StudySession = { id: string; date: string; subject: string; minutes: number };
export type Attendance = { attended: number; missed: number };
export type Bubble = { id: string; label: string; x: number; y: number };
export type ChatMsg = { role: 'user' | 'buffy'; text: string; at: number };

export type Profile = {
  id: string;
  name: string;
  mainGoal: string;
  theme: ThemeId;
  yearTheme: string;
  createdAt: string;
  days: Record<string, Day>;
  checkins: Record<string, Checkin>;
  journal: Record<string, string>;
  habits: Habit[];
  goals: Goal[];
  exams: Exam[];
  assignments: Assignment[];
  timetable: Slot[];
  attendance: Record<string, Attendance>;
  sessions: StudySession[];
  reading: { book: string; pages: number };
  lifeWheel: Record<string, number>;
  areaGoals: Record<string, string>;
  bubbles: Bubble[];
  slipDates: string[];
  chat: ChatMsg[];
};

export type Action =
  | { type: 'profile.setName'; name: string }
  | { type: 'profile.setGoal'; goal: string }
  | { type: 'theme.set'; theme: ThemeId }
  | { type: 'year.setWord'; word: string }
  | { type: 'habit.add'; name: string }
  | { type: 'habit.remove'; name: string }
  | { type: 'habit.set'; name: string; done: boolean; date?: string }
  | { type: 'water.add'; glasses: number; date?: string }
  | { type: 'water.set'; glasses: number; date?: string }
  | { type: 'sleep.set'; hours: number; date?: string }
  | { type: 'steps.set'; steps: number; date?: string }
  | { type: 'steps.add'; steps: number; date?: string }
  | { type: 'checkin.set'; field: CheckField; value: number; date?: string }
  | { type: 'reading.setBook'; book: string }
  | { type: 'reading.addPages'; pages: number }
  | { type: 'journal.set'; text: string; date?: string }
  | { type: 'study.log'; subject: string; minutes: number; date?: string }
  | { type: 'session.remove'; id: string }
  | { type: 'exam.add'; title: string; subject?: string; date: string }
  | { type: 'exam.remove'; title: string }
  | { type: 'assignment.add'; title: string; subject?: string; due: string }
  | { type: 'assignment.done'; title: string; done?: boolean }
  | { type: 'assignment.remove'; title: string }
  | { type: 'attendance.add'; subject: string; status: 'attended' | 'missed' }
  | { type: 'timetable.add'; day: number; start: string; end: string; subject: string }
  | { type: 'timetable.remove'; id: string }
  | { type: 'goal.add'; title: string; due?: string; area?: string }
  | { type: 'goal.done'; title: string; done?: boolean }
  | { type: 'goal.remove'; title: string }
  | { type: 'lifewheel.set'; area: string; value: number }
  | { type: 'areagoal.set'; area: string; text: string }
  | { type: 'map.add'; label: string }
  | { type: 'map.rename'; from: string; to: string }
  | { type: 'map.remove'; label: string }
  | { type: 'map.move'; label: string; x: number; y: number }
  | { type: 'slip' }
  | { type: 'chat.push'; msg: ChatMsg }
  | { type: 'chat.clear' };
