import type { WeekStart } from '../types/habit';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const SHORT_DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const FULL_DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function getTodayKey(now: Date = new Date()): string {
  return formatDateKey(now);
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}

export function addDays(dateKey: string, delta: number): string {
  const dt = parseDateKey(dateKey);
  dt.setDate(dt.getDate() + delta);
  return formatDateKey(dt);
}

export function diffDays(fromKey: string, toKey: string): number {
  const a = parseDateKey(fromKey);
  const b = parseDateKey(toKey);
  const msPerDay = 86_400_000;
  return Math.round((b.getTime() - a.getTime()) / msPerDay);
}

export function getDayOfWeek(dateKey: string): number {
  return parseDateKey(dateKey).getDay();
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7);
}

export function getWeekStartKey(dateKey: string, weekStart: WeekStart = 'mon'): string {
  const dow = getDayOfWeek(dateKey);
  const offset = weekStart === 'mon' ? (dow === 0 ? -6 : 1 - dow) : -dow;
  return addDays(dateKey, offset);
}

export function getWeekDays(dateKey: string, weekStart: WeekStart = 'mon'): string[] {
  const start = getWeekStartKey(dateKey, weekStart);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}

export function getMonthLabel(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return MONTH_NAMES[dt.getMonth()];
}

export function formatShortDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return `${MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}`;
}

export function formatDisplayDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return `${SHORT_DAY_NAMES[dt.getDay()]}, ${MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}, ${dt.getFullYear()}`;
}

export function formatLongDate(dateKey: string): string {
  const dt = parseDateKey(dateKey);
  return `${FULL_DAY_NAMES[dt.getDay()]}, ${FULL_MONTH_NAMES[dt.getMonth()]} ${dt.getDate()}`;
}

export function getRecentDateKeys(endDateKey: string, count: number): string[] {
  const start = addDays(endDateKey, -(count - 1));
  return Array.from({ length: count }, (_, i) => addDays(start, i));
}

export function getRecentMonthKeys(endDateKey: string, monthCount: number): string[] {
  const end = parseDateKey(endDateKey);
  const keys: string[] = [];
  for (let i = monthCount - 1; i >= 0; i--) {
    const d = new Date(end.getFullYear(), end.getMonth() - i, 1, 12, 0, 0, 0);
    keys.push(`${d.getFullYear()}-${pad2(d.getMonth() + 1)}`);
  }
  return keys;
}

export function getOrderedDayIndices(weekStart: WeekStart): number[] {
  return weekStart === 'mon' ? [1, 2, 3, 4, 5, 6, 0] : [0, 1, 2, 3, 4, 5, 6];
}

export function getShortDayLabel(dayIndex: number): string {
  return SHORT_DAY_NAMES[dayIndex] || '';
}

export function getFullDayLabel(dayIndex: number): string {
  return FULL_DAY_NAMES[dayIndex] || '';
}
