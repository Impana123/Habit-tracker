import test from 'node:test';
import assert from 'node:assert/strict';
import type { CompletionMap, Habit } from '../types/habit';
import { addDays, getWeekDays, getWeekStartKey } from './dates';
import {
  buildHeatmapData,
  calculateCompletionTrends,
  calculateHabitStreaks,
  calculateOverallStreaks,
  calculatePeriodCompletionRate,
  calculateWeekdayStats,
  getWeeklyProgress,
  groupLogsByMonth,
  isHabitDoneOnDate,
  setLogCount,
} from './habitEngine';
import { sanitizeHabitDraft, validateHabitDraft } from './validation';

const makeHabit = (overrides: Partial<Habit>): Habit => ({
  id: 'h_test',
  title: 'Test Habit',
  category: 'Focus',
  goalType: 'daily',
  targetPerPeriod: 1,
  unit: 'session',
  color: 'emerald',
  archived: false,
  sortOrder: 0,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...overrides,
});

test('date utilities handle Monday and Sunday week starts cleanly', () => {
  // 2026-12-19 is a Saturday
  assert.equal(getWeekStartKey('2026-12-19', 'mon'), '2026-12-14');
  assert.equal(getWeekStartKey('2026-12-19', 'sun'), '2026-12-13');
  assert.equal(getWeekDays('2026-12-19', 'mon').length, 7);
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('daily habit respects multi-unit target threshold', () => {
  const water = makeHabit({ id: 'h_water', goalType: 'daily', targetPerPeriod: 6, unit: 'glasses' });
  let logs: CompletionMap = {};
  logs = setLogCount(logs, '2026-12-19', 'h_water', 5);
  assert.equal(isHabitDoneOnDate(water, logs, '2026-12-19'), false);
  logs = setLogCount(logs, '2026-12-19', 'h_water', 6);
  assert.equal(isHabitDoneOnDate(water, logs, '2026-12-19'), true);
});

test('daily streak uses grace rule when today is pending', () => {
  const read = makeHabit({ id: 'h_read', goalType: 'daily', targetPerPeriod: 1 });
  const today = '2026-12-19';
  let logs: CompletionMap = {};

  // 4 consecutive days ending yesterday
  for (let i = 1; i <= 4; i++) {
    logs = setLogCount(logs, addDays(today, -i), 'h_read', 1);
  }
  // Older 6-day best streak
  for (let i = 10; i <= 15; i++) {
    logs = setLogCount(logs, addDays(today, -i), 'h_read', 1);
  }

  const pendingToday = calculateHabitStreaks(read, logs, today);
  assert.equal(pendingToday.currentStreak, 4);
  assert.equal(pendingToday.bestStreak, 6);
  assert.equal(pendingToday.unit, 'days');

  // Complete today -> current streak becomes 5
  logs = setLogCount(logs, today, 'h_read', 1);
  const doneToday = calculateHabitStreaks(read, logs, today);
  assert.equal(doneToday.currentStreak, 5);
  assert.equal(doneToday.bestStreak, 6);
});

test('weekly habit calculates week progress and weekly streaks', () => {
  const gym = makeHabit({ id: 'h_gym', goalType: 'weekly', targetPerPeriod: 3 });
  const today = '2026-12-19'; // Sat of week 2026-12-14..2026-12-20
  let logs: CompletionMap = {};

  // Previous week (2026-12-07..13): 3 sessions -> met
  logs = setLogCount(logs, '2026-12-07', 'h_gym', 1);
  logs = setLogCount(logs, '2026-12-09', 'h_gym', 1);
  logs = setLogCount(logs, '2026-12-11', 'h_gym', 1);

  // Two weeks ago (2026-11-30..12-06): 4 sessions -> met
  logs = setLogCount(logs, '2026-11-30', 'h_gym', 1);
  logs = setLogCount(logs, '2026-12-02', 'h_gym', 1);
  logs = setLogCount(logs, '2026-12-04', 'h_gym', 1);
  logs = setLogCount(logs, '2026-12-06', 'h_gym', 1);

  // Current week: 2 of 3 sessions so far
  logs = setLogCount(logs, '2026-12-15', 'h_gym', 1);
  logs = setLogCount(logs, '2026-12-17', 'h_gym', 1);

  const progress = getWeeklyProgress(gym, logs, today, 'mon');
  assert.equal(progress.completedDays, 2);
  assert.equal(progress.targetDays, 3);
  assert.equal(progress.isMet, false);

  const streakInProgress = calculateHabitStreaks(gym, logs, today, 'mon');
  assert.equal(streakInProgress.currentStreak, 2);
  assert.equal(streakInProgress.bestStreak, 2);
  assert.equal(streakInProgress.unit, 'weeks');

  logs = setLogCount(logs, today, 'h_gym', 1);
  const streakAfterMet = calculateHabitStreaks(gym, logs, today, 'mon');
  assert.equal(streakAfterMet.currentStreak, 3);
  assert.equal(streakAfterMet.bestStreak, 3);
});

test('heatmap builds 53 full weeks and counts active and perfect days', () => {
  const h1 = makeHabit({ id: 'h_a', goalType: 'daily', targetPerPeriod: 1 });
  const h2 = makeHabit({ id: 'h_b', goalType: 'daily', targetPerPeriod: 1 });
  const today = '2026-12-19';
  let logs: CompletionMap = {};
  logs = setLogCount(logs, today, 'h_a', 1);
  logs = setLogCount(logs, today, 'h_b', 1);
  logs = setLogCount(logs, addDays(today, -1), 'h_a', 1);

  const heatmap = buildHeatmapData([h1, h2], logs, today, 'mon');
  assert.equal(heatmap.weeks.length, 53);
  assert.equal(heatmap.weeks[0].length, 7);
  assert.equal(heatmap.activeDays, 2);
  assert.equal(heatmap.perfectDays, 1);
  assert.equal(heatmap.totalCheckIns, 3);
});

test('trends, overall streak, weekday stats, and period rate produce valid bounds', () => {
  const h1 = makeHabit({ id: 'h_a', goalType: 'daily', targetPerPeriod: 1 });
  const today = '2026-12-19';
  let logs: CompletionMap = {};
  for (let i = 0; i < 10; i++) {
    logs = setLogCount(logs, addDays(today, -i), 'h_a', 1);
  }

  assert.equal(calculateOverallStreaks([h1], logs, today).currentStreak, 10);
  const rate30 = calculatePeriodCompletionRate([h1], logs, today, 30);
  assert.equal(rate30.completed, 10);
  assert.equal(rate30.possible, 30);
  assert.equal(rate30.rate, 33);

  assert.equal(calculateCompletionTrends([h1], logs, today, '30d').length, 30);
  assert.equal(calculateCompletionTrends([h1], logs, today, '90d').length, 13);
  assert.equal(calculateCompletionTrends([h1], logs, today, '1y').length >= 12, true);
  assert.equal(calculateWeekdayStats([h1], logs, today).length, 7);
});

test('groupLogsByMonth partitions logs by YYYY-MM', () => {
  const logs: CompletionMap = {
    '2026-11-30': { h_a: 1 },
    '2026-12-01': { h_a: 2 },
    '2026-12-19': { h_b: 1 },
  };
  const grouped = groupLogsByMonth(logs);
  assert.deepEqual(Object.keys(grouped).sort(), ['2026-11', '2026-12']);
  assert.equal(Object.keys(grouped['2026-12']).length, 2);
});

test('validation rejects empty title and out-of-range targets', () => {
  const bad = validateHabitDraft({
    title: '   ',
    category: 'Health',
    goalType: 'weekly',
    targetPerPeriod: 9,
    unit: 'sessions',
    color: 'emerald',
  });
  assert.ok(bad.title);
  assert.ok(bad.targetPerPeriod);

  const sanitized = sanitizeHabitDraft({
    title: '  Stretch  ',
    category: 'Move',
    goalType: 'weekly',
    targetPerPeriod: 99,
    unit: '  ',
    color: 'teal',
  });
  assert.equal(sanitized.title, 'Stretch');
  assert.equal(sanitized.targetPerPeriod, 7);
  assert.equal(sanitized.unit, 'days');
});
