export type GoalType = 'daily' | 'weekly';

export type HabitCategory = 'Health' | 'Focus' | 'Mind' | 'Craft' | 'Move' | 'Other';

export type HabitColor = 'emerald' | 'teal' | 'sky' | 'indigo' | 'amber' | 'rose';

export type WeekStart = 'sun' | 'mon';

export type ThemeMode = 'light' | 'dark';

export type AppView = 'overview' | 'habits' | 'trends';

export type TrendRange = '30d' | '90d' | '1y';

export interface Habit {
  id: string;
  userId?: string;
  title: string;
  category: HabitCategory;
  goalType: GoalType;
  /** For daily habits: count required each day (1–10). For weekly habits: days per week (1–7). */
  targetPerPeriod: number;
  unit: string;
  color: HabitColor;
  archived: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export interface HabitDraft {
  title: string;
  category: HabitCategory;
  goalType: GoalType;
  targetPerPeriod: number;
  unit: string;
  color: HabitColor;
}

/**
 * Nested log structure: dateKey ('YYYY-MM-DD') -> habitId -> completed count (number >= 0).
 */
export type CompletionMap = Record<string, Record<string, number>>;

export interface MonthLogDocument {
  monthKey: string;
  userId: string;
  entries: CompletionMap;
}

export interface StreakInfo {
  currentStreak: number;
  bestStreak: number;
  unit: 'days' | 'weeks';
}

export interface WeeklyProgress {
  completedDays: number;
  targetDays: number;
  ratio: number;
  isMet: boolean;
  weekStartKey: string;
  weekEndKey: string;
}

export interface HeatmapCell {
  dateKey: string;
  dayOfWeek: number; // 0 = Sun .. 6 = Sat
  inFuture: boolean;
  completedCount: number;
  totalTargets: number;
  ratio: number;
  level: 0 | 1 | 2 | 3 | 4;
  isToday: boolean;
  completedHabitIds: string[];
}

export interface HeatmapMonthLabel {
  label: string;
  weekIndex: number;
}

export interface HeatmapData {
  weeks: HeatmapCell[][];
  monthLabels: HeatmapMonthLabel[];
  totalCheckIns: number;
  activeDays: number;
  perfectDays: number;
  startDateKey: string;
  endDateKey: string;
}

export interface TrendPoint {
  key: string;
  label: string;
  fullLabel: string;
  rate: number; // 0..100
  movingAvg: number; // 0..100
  completed: number;
  possible: number;
}

export interface WeekdayStat {
  dayIndex: number; // 0 = Sun .. 6 = Sat
  label: string;
  shortLabel: string;
  rate: number; // 0..100
  completed: number;
  possible: number;
}

export interface HabitLeaderboardItem {
  habit: Habit;
  currentStreak: number;
  bestStreak: number;
  streakUnit: 'days' | 'weeks';
  rate30d: number;
  totalLogged90d: number;
  weeklyProgress: WeeklyProgress;
}

export interface UserPreferences {
  theme: ThemeMode;
  weekStart: WeekStart;
}

export type ValidationErrors = Partial<Record<'title' | 'targetPerPeriod' | 'unit', string>>;
