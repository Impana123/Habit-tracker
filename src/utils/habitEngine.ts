import type {
  CompletionMap,
  Habit,
  HabitLeaderboardItem,
  HeatmapCell,
  HeatmapData,
  HeatmapMonthLabel,
  StreakInfo,
  TrendPoint,
  TrendRange,
  WeekdayStat,
  WeeklyProgress,
  WeekStart,
} from '../types/habit';
import {
  addDays,
  formatShortDate,
  getDayOfWeek,
  getFullDayLabel,
  getMonthKey,
  getMonthLabel,
  getRecentDateKeys,
  getShortDayLabel,
  getWeekDays,
  getWeekStartKey,
} from './dates';
import { DATE_KEY_PATTERN } from './validation';

export function getLogCount(logs: CompletionMap, dateKey: string, habitId: string): number {
  const day = logs[dateKey];
  if (!day) return 0;
  const val = day[habitId];
  return typeof val === 'number' && val > 0 ? val : 0;
}

export function setLogCount(
  logs: CompletionMap,
  dateKey: string,
  habitId: string,
  count: number
): CompletionMap {
  const clamped = Math.max(0, Math.min(1000, Math.round(count)));
  const currentDay = logs[dateKey] ? { ...logs[dateKey] } : {};

  if (clamped === 0) {
    delete currentDay[habitId];
  } else {
    currentDay[habitId] = clamped;
  }

  const next: CompletionMap = { ...logs };
  if (Object.keys(currentDay).length === 0) {
    delete next[dateKey];
  } else {
    next[dateKey] = currentDay;
  }
  return next;
}

export function isHabitDoneOnDate(habit: Habit, logs: CompletionMap, dateKey: string): boolean {
  const count = getLogCount(logs, dateKey, habit.id);
  if (habit.goalType === 'weekly') {
    return count >= 1;
  }
  return count >= habit.targetPerPeriod;
}

export function getHabitDayRatio(habit: Habit, logs: CompletionMap, dateKey: string): number {
  const count = getLogCount(logs, dateKey, habit.id);
  if (habit.goalType === 'weekly') {
    return count >= 1 ? 1 : 0;
  }
  return Math.min(1, count / Math.max(1, habit.targetPerPeriod));
}

export function getWeeklyProgress(
  habit: Habit,
  logs: CompletionMap,
  refDateKey: string,
  weekStart: WeekStart = 'mon'
): WeeklyProgress {
  const weekDays = getWeekDays(refDateKey, weekStart);
  const targetDays = habit.goalType === 'weekly' ? habit.targetPerPeriod : 7;
  let completedDays = 0;

  for (const dayKey of weekDays) {
    if (isHabitDoneOnDate(habit, logs, dayKey)) {
      completedDays += 1;
    }
  }

  return {
    completedDays,
    targetDays,
    ratio: Math.min(1, completedDays / Math.max(1, targetDays)),
    isMet: completedDays >= targetDays,
    weekStartKey: weekDays[0],
    weekEndKey: weekDays[6],
  };
}

export function getAllLoggedDateKeysSorted(logs: CompletionMap, maxDateKey: string): string[] {
  return Object.keys(logs)
    .filter((k) => DATE_KEY_PATTERN.test(k) && k <= maxDateKey)
    .sort();
}

export function calculateHabitStreaks(
  habit: Habit,
  logs: CompletionMap,
  todayKey: string,
  weekStart: WeekStart = 'mon',
  lookbackDays = 400
): StreakInfo {
  if (habit.goalType === 'weekly') {
    const totalWeeks = Math.ceil(lookbackDays / 7);
    const currentWeekStart = getWeekStartKey(todayKey, weekStart);

    // Evaluate weeks from oldest to newest
    const weekMet: boolean[] = [];
    for (let i = totalWeeks - 1; i >= 0; i--) {
      const ws = addDays(currentWeekStart, -i * 7);
      weekMet.push(getWeeklyProgress(habit, logs, ws, weekStart).isMet);
    }

    let bestStreak = 0;
    let running = 0;
    for (const met of weekMet) {
      if (met) {
        running += 1;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    }

    // Current streak allows current week to still be in progress
    let currentStreak = 0;
    const lastIdx = weekMet.length - 1;
    let idx = weekMet[lastIdx] ? lastIdx : lastIdx - 1;
    while (idx >= 0 && weekMet[idx]) {
      currentStreak += 1;
      idx -= 1;
    }

    return { currentStreak, bestStreak, unit: 'weeks' };
  }

  // Daily habit streak
  let bestStreak = 0;
  let running = 0;
  const startKey = addDays(todayKey, -(lookbackDays - 1));

  for (let i = 0; i < lookbackDays; i++) {
    const dayKey = addDays(startKey, i);
    if (isHabitDoneOnDate(habit, logs, dayKey)) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  // Grace rule: if today is not yet completed, keep counting backwards from yesterday
  let currentStreak = 0;
  let cursor = isHabitDoneOnDate(habit, logs, todayKey) ? todayKey : addDays(todayKey, -1);
  while (cursor >= startKey && isHabitDoneOnDate(habit, logs, cursor)) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return { currentStreak, bestStreak, unit: 'days' };
}

export function getDayCompletionSummary(
  activeHabits: Habit[],
  logs: CompletionMap,
  dateKey: string,
  filterHabitId: string | null = null
): {
  completedCount: number;
  totalTargets: number;
  ratio: number;
  completedHabitIds: string[];
} {
  const scopedHabits = filterHabitId
    ? activeHabits.filter((h) => h.id === filterHabitId)
    : activeHabits;

  if (scopedHabits.length === 0) {
    return { completedCount: 0, totalTargets: 0, ratio: 0, completedHabitIds: [] };
  }

  // If inspecting a single habit, measure its direct progress on that day
  if (filterHabitId && scopedHabits.length === 1) {
    const habit = scopedHabits[0];
    const count = getLogCount(logs, dateKey, habit.id);
    const target = habit.goalType === 'weekly' ? 1 : habit.targetPerPeriod;
    const ratio = Math.min(1, count / Math.max(1, target));
    const done = count >= target;
    return {
      completedCount: Math.min(count, target),
      totalTargets: target,
      ratio,
      completedHabitIds: done ? [habit.id] : [],
    };
  }

  let completedCount = 0;
  const completedHabitIds: string[] = [];

  for (const habit of scopedHabits) {
    if (isHabitDoneOnDate(habit, logs, dateKey)) {
      completedCount += 1;
      completedHabitIds.push(habit.id);
    }
  }

  const ratio = completedCount / scopedHabits.length;
  return {
    completedCount,
    totalTargets: scopedHabits.length,
    ratio,
    completedHabitIds,
  };
}

export function ratioToLevel(ratio: number, hasActivity: boolean): 0 | 1 | 2 | 3 | 4 {
  if (!hasActivity || ratio <= 0) return 0;
  if (ratio < 0.34) return 1;
  if (ratio < 0.67) return 2;
  if (ratio < 0.99) return 3;
  return 4;
}

export function calculateOverallStreaks(
  activeHabits: Habit[],
  logs: CompletionMap,
  todayKey: string,
  filterHabitId: string | null = null,
  weekStart: WeekStart = 'mon',
  lookbackDays = 400
): StreakInfo {
  if (filterHabitId) {
    const target = activeHabits.find((h) => h.id === filterHabitId);
    if (target) {
      return calculateHabitStreaks(target, logs, todayKey, weekStart, lookbackDays);
    }
  }

  if (activeHabits.length === 0) {
    return { currentStreak: 0, bestStreak: 0, unit: 'days' };
  }

  // Overall consistency streak counts consecutive days with at least one completed habit
  const startKey = addDays(todayKey, -(lookbackDays - 1));
  let bestStreak = 0;
  let running = 0;

  for (let i = 0; i < lookbackDays; i++) {
    const dayKey = addDays(startKey, i);
    const { completedCount } = getDayCompletionSummary(activeHabits, logs, dayKey);
    if (completedCount > 0) {
      running += 1;
      if (running > bestStreak) bestStreak = running;
    } else {
      running = 0;
    }
  }

  let currentStreak = 0;
  const todayHasOne = getDayCompletionSummary(activeHabits, logs, todayKey).completedCount > 0;
  let cursor = todayHasOne ? todayKey : addDays(todayKey, -1);
  while (cursor >= startKey && getDayCompletionSummary(activeHabits, logs, cursor).completedCount > 0) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return { currentStreak, bestStreak, unit: 'days' };
}

export function buildHeatmapData(
  activeHabits: Habit[],
  logs: CompletionMap,
  todayKey: string,
  weekStart: WeekStart = 'mon',
  filterHabitId: string | null = null
): HeatmapData {
  // Show a full 53-week GitHub-style rolling calendar ending on the week containing todayKey
  const endWeekStart = getWeekStartKey(todayKey, weekStart);
  const startDateKey = addDays(endWeekStart, -52 * 7);

  const weeks: HeatmapCell[][] = [];
  const monthLabels: HeatmapMonthLabel[] = [];
  let lastMonthSeen = '';
  let totalCheckIns = 0;
  let activeDays = 0;
  let perfectDays = 0;

  for (let w = 0; w < 53; w++) {
    const weekCells: HeatmapCell[] = [];
    const weekFirstDate = addDays(startDateKey, w * 7);
    // Label a month when its 1st day falls inside this column (or on column 0)
    let labelMonthKey = '';
    for (let d = 0; d < 7; d++) {
      const candidate = addDays(weekFirstDate, d);
      if (candidate.endsWith('-01')) {
        labelMonthKey = candidate.slice(0, 7);
        break;
      }
    }
    if (!labelMonthKey && w === 0) {
      labelMonthKey = weekFirstDate.slice(0, 7);
    }
    if (labelMonthKey && labelMonthKey !== lastMonthSeen) {
      // Avoid cramming a label on col 0 if col 1 immediately starts a new month
      if (!(w === 1 && monthLabels.length === 1 && monthLabels[0].weekIndex === 0)) {
        monthLabels.push({
          label: getMonthLabel(`${labelMonthKey}-01`),
          weekIndex: w,
        });
      } else {
        monthLabels[0] = {
          label: getMonthLabel(`${labelMonthKey}-01`),
          weekIndex: w,
        };
      }
      lastMonthSeen = labelMonthKey;
    }

    for (let d = 0; d < 7; d++) {
      const dateKey = addDays(weekFirstDate, d);
      const inFuture = dateKey > todayKey;
      const summary = inFuture
        ? { completedCount: 0, totalTargets: 0, ratio: 0, completedHabitIds: [] }
        : getDayCompletionSummary(activeHabits, logs, dateKey, filterHabitId);

      const level = inFuture ? 0 : ratioToLevel(summary.ratio, summary.completedCount > 0);

      if (!inFuture) {
        totalCheckIns += summary.completedCount;
        if (summary.completedCount > 0) activeDays += 1;
        if (summary.totalTargets > 0 && summary.ratio >= 0.99) perfectDays += 1;
      }

      weekCells.push({
        dateKey,
        dayOfWeek: getDayOfWeek(dateKey),
        inFuture,
        completedCount: summary.completedCount,
        totalTargets: summary.totalTargets,
        ratio: summary.ratio,
        level,
        isToday: dateKey === todayKey,
        completedHabitIds: summary.completedHabitIds,
      });
    }
    weeks.push(weekCells);
  }

  return {
    weeks,
    monthLabels,
    totalCheckIns,
    activeDays,
    perfectDays,
    startDateKey,
    endDateKey: todayKey,
  };
}

export function calculatePeriodCompletionRate(
  activeHabits: Habit[],
  logs: CompletionMap,
  todayKey: string,
  days: number,
  filterHabitId: string | null = null,
  weekStart: WeekStart = 'mon'
): { rate: number; completed: number; possible: number } {
  const scoped = filterHabitId
    ? activeHabits.filter((h) => h.id === filterHabitId)
    : activeHabits;

  if (scoped.length === 0) {
    return { rate: 0, completed: 0, possible: 0 };
  }

  const dateKeys = getRecentDateKeys(todayKey, days);
  let completed = 0;
  let possible = 0;

  for (const habit of scoped) {
    if (habit.goalType === 'daily') {
      for (const dk of dateKeys) {
        possible += 1;
        if (isHabitDoneOnDate(habit, logs, dk)) {
          completed += 1;
        }
      }
    } else {
      // Evaluate weekly goals across the weeks overlapping this period
      const weekStarts = new Set(dateKeys.map((dk) => getWeekStartKey(dk, weekStart)));
      for (const ws of weekStarts) {
        const progress = getWeeklyProgress(habit, logs, ws, weekStart);
        possible += habit.targetPerPeriod;
        completed += Math.min(progress.completedDays, habit.targetPerPeriod);
      }
    }
  }

  const rate = possible > 0 ? Math.round((completed / possible) * 100) : 0;
  return { rate, completed, possible };
}

export function calculateCompletionTrends(
  activeHabits: Habit[],
  logs: CompletionMap,
  todayKey: string,
  range: TrendRange,
  filterHabitId: string | null = null
): TrendPoint[] {
  const scoped = filterHabitId
    ? activeHabits.filter((h) => h.id === filterHabitId)
    : activeHabits;

  if (scoped.length === 0) return [];

  if (range === '30d') {
    const keys = getRecentDateKeys(todayKey, 30);
    const raw = keys.map((dk) => {
      const s = getDayCompletionSummary(scoped, logs, dk, filterHabitId);
      const rate = s.totalTargets > 0 ? Math.round(s.ratio * 100) : 0;
      return {
        key: dk,
        label: formatShortDate(dk),
        fullLabel: formatShortDate(dk),
        rate,
        completed: s.completedCount,
        possible: s.totalTargets,
      };
    });

    return raw.map((pt, idx) => {
      const slice = raw.slice(Math.max(0, idx - 6), idx + 1);
      const avg = Math.round(slice.reduce((acc, x) => acc + x.rate, 0) / slice.length);
      return { ...pt, movingAvg: avg };
    });
  }

  if (range === '90d') {
    // Group into 13 weekly buckets
    const endStart = getWeekStartKey(todayKey, 'mon');
    const raw: Array<Omit<TrendPoint, 'movingAvg'>> = [];

    for (let w = 12; w >= 0; w--) {
      const ws = addDays(endStart, -w * 7);
      let completed = 0;
      let possible = 0;
      for (let d = 0; d < 7; d++) {
        const dk = addDays(ws, d);
        if (dk > todayKey) continue;
        const s = getDayCompletionSummary(scoped, logs, dk, filterHabitId);
        completed += s.completedCount;
        possible += s.totalTargets;
      }
      const rate = possible > 0 ? Math.round((completed / possible) * 100) : 0;
      raw.push({
        key: ws,
        label: formatShortDate(ws),
        fullLabel: `Week of ${formatShortDate(ws)}`,
        rate,
        completed,
        possible,
      });
    }

    return raw.map((pt, idx) => {
      const slice = raw.slice(Math.max(0, idx - 2), idx + 1);
      const avg = Math.round(slice.reduce((acc, x) => acc + x.rate, 0) / slice.length);
      return { ...pt, movingAvg: avg };
    });
  }

  // 1y: Group into 12 calendar month buckets
  const monthBuckets = new Map<string, { completed: number; possible: number }>();
  const yearKeys = getRecentDateKeys(todayKey, 365);

  for (const dk of yearKeys) {
    const mk = getMonthKey(dk);
    const s = getDayCompletionSummary(scoped, logs, dk, filterHabitId);
    const prev = monthBuckets.get(mk) || { completed: 0, possible: 0 };
    monthBuckets.set(mk, {
      completed: prev.completed + s.completedCount,
      possible: prev.possible + s.totalTargets,
    });
  }

  const raw: Array<Omit<TrendPoint, 'movingAvg'>> = Array.from(monthBuckets.entries()).map(
    ([mk, totals]) => ({
      key: mk,
      label: getMonthLabel(`${mk}-01`),
      fullLabel: `${getMonthLabel(`${mk}-01`)} ${mk.slice(0, 4)}`,
      rate: totals.possible > 0 ? Math.round((totals.completed / totals.possible) * 100) : 0,
      completed: totals.completed,
      possible: totals.possible,
    })
  );

  return raw.map((pt, idx) => {
    const slice = raw.slice(Math.max(0, idx - 2), idx + 1);
    const avg = Math.round(slice.reduce((acc, x) => acc + x.rate, 0) / slice.length);
    return { ...pt, movingAvg: avg };
  });
}

export function calculateWeekdayStats(
  activeHabits: Habit[],
  logs: CompletionMap,
  todayKey: string,
  filterHabitId: string | null = null,
  lookbackDays = 90,
  weekStart: WeekStart = 'mon'
): WeekdayStat[] {
  const buckets = Array.from({ length: 7 }, () => ({ completed: 0, possible: 0 }));
  const keys = getRecentDateKeys(todayKey, lookbackDays);

  for (const dk of keys) {
    const dow = getDayOfWeek(dk);
    const s = getDayCompletionSummary(activeHabits, logs, dk, filterHabitId);
    buckets[dow].completed += s.completedCount;
    buckets[dow].possible += s.totalTargets;
  }

  const order = weekStart === 'mon' ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
  return order.map((dayIndex) => {
    const b = buckets[dayIndex];
    return {
      dayIndex,
      label: getFullDayLabel(dayIndex),
      shortLabel: getShortDayLabel(dayIndex),
      rate: b.possible > 0 ? Math.round((b.completed / b.possible) * 100) : 0,
      completed: b.completed,
      possible: b.possible,
    };
  });
}

export function buildHabitLeaderboard(
  activeHabits: Habit[],
  logs: CompletionMap,
  todayKey: string,
  weekStart: WeekStart = 'mon'
): HabitLeaderboardItem[] {
  return activeHabits
    .map((habit) => {
      const streaks = calculateHabitStreaks(habit, logs, todayKey, weekStart);
      const { rate } = calculatePeriodCompletionRate([habit], logs, todayKey, 30, habit.id, weekStart);
      const recent90 = getRecentDateKeys(todayKey, 90);
      let totalLogged90d = 0;
      for (const dk of recent90) {
        if (isHabitDoneOnDate(habit, logs, dk)) {
          totalLogged90d += 1;
        }
      }
      return {
        habit,
        currentStreak: streaks.currentStreak,
        bestStreak: streaks.bestStreak,
        streakUnit: streaks.unit,
        rate30d: rate,
        totalLogged90d,
        weeklyProgress: getWeeklyProgress(habit, logs, todayKey, weekStart),
      };
    })
    .sort((a, b) => b.rate30d - a.rate30d || b.currentStreak - a.currentStreak);
}

export function groupLogsByMonth(logs: CompletionMap): Record<string, CompletionMap> {
  const grouped: Record<string, CompletionMap> = {};
  for (const [dateKey, habitCounts] of Object.entries(logs)) {
    if (!DATE_KEY_PATTERN.test(dateKey)) continue;
    const mk = getMonthKey(dateKey);
    if (!grouped[mk]) grouped[mk] = {};
    grouped[mk][dateKey] = habitCounts;
  }
  return grouped;
}

export function mergeMonthDocsIntoLogs(docs: Array<{ entries: CompletionMap }>): CompletionMap {
  const merged: CompletionMap = {};
  for (const d of docs) {
    if (!d.entries || typeof d.entries !== 'object') continue;
    for (const [dateKey, counts] of Object.entries(d.entries)) {
      if (!DATE_KEY_PATTERN.test(dateKey) || !counts || typeof counts !== 'object') continue;
      merged[dateKey] = { ...counts };
    }
  }
  return merged;
}
