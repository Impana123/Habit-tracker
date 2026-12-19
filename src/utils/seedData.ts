import type { CompletionMap, Habit } from '../types/habit';
import { addDays, getDayOfWeek } from './dates';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateSeedData(todayKey: string): { habits: Habit[]; logs: CompletionMap } {
  const created = `${addDays(todayKey, -380)}T08:00:00.000Z`;

  const habits: Habit[] = [
    {
      id: 'h_deep_reading',
      title: 'Deep reading',
      category: 'Focus',
      goalType: 'daily',
      targetPerPeriod: 1,
      unit: 'session',
      color: 'emerald',
      archived: false,
      sortOrder: 0,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: 'h_hydration',
      title: 'Drink water',
      category: 'Health',
      goalType: 'daily',
      targetPerPeriod: 6,
      unit: 'glasses',
      color: 'sky',
      archived: false,
      sortOrder: 1,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: 'h_morning_walk',
      title: 'Morning walk',
      category: 'Move',
      goalType: 'daily',
      targetPerPeriod: 1,
      unit: 'walk',
      color: 'teal',
      archived: false,
      sortOrder: 2,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: 'h_strength_training',
      title: 'Strength training',
      category: 'Move',
      goalType: 'weekly',
      targetPerPeriod: 4,
      unit: 'sessions',
      color: 'amber',
      archived: false,
      sortOrder: 3,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: 'h_mindful_pause',
      title: 'Quiet meditation',
      category: 'Mind',
      goalType: 'daily',
      targetPerPeriod: 1,
      unit: '10 min',
      color: 'indigo',
      archived: false,
      sortOrder: 4,
      createdAt: created,
      updatedAt: created,
    },
    {
      id: 'h_evening_journal',
      title: 'Evening journal',
      category: 'Craft',
      goalType: 'weekly',
      targetPerPeriod: 5,
      unit: 'entries',
      color: 'rose',
      archived: false,
      sortOrder: 5,
      createdAt: created,
      updatedAt: created,
    },
  ];

  const rand = mulberry32(20261219);
  const logs: CompletionMap = {};
  const totalDays = 370;

  for (let i = totalDays; i >= 0; i--) {
    const dateKey = addDays(todayKey, -i);
    const dow = getDayOfWeek(dateKey);
    const isWeekend = dow === 0 || dow === 6;

    // Gentle upward momentum over the year with a realistic summer dip
    const progress = 1 - i / totalDays;
    const seasonalDip = i > 130 && i < 165 ? -0.18 : 0;
    const momentum = 0.54 + progress * 0.25 + seasonalDip;

    const dayEntries: Record<string, number> = {};

    // Today stays partially completed so the user has crisp, inviting check-ins ready
    if (i === 0) {
      dayEntries.h_hydration = 4;
      dayEntries.h_morning_walk = 1;
      dayEntries.h_deep_reading = 1;
      logs[dateKey] = dayEntries;
      continue;
    }

    // Natural occasional rest days so streaks feel realistic (current streak: 14 days)
    if (i === 14 || i === 53 || i === 142 || i === 143 || i === 230 || i === 301) {
      continue;
    }

    // Preserve a strong active streak leading up to yesterday
    const forceStreak = i <= 11;

    // Deep reading (daily, strong habit)
    if (forceStreak || rand() < Math.min(0.92, momentum + 0.14)) {
      dayEntries.h_deep_reading = 1;
    }

    // Drink water (daily, target 6 glasses)
    const waterChance = forceStreak ? 1 : momentum + 0.1;
    if (rand() < waterChance) {
      dayEntries.h_hydration = 6;
    } else if (rand() < 0.7) {
      dayEntries.h_hydration = 3 + Math.floor(rand() * 3);
    }

    // Morning walk (daily, slightly stronger on weekends)
    const walkProb = forceStreak && i <= 6 ? 1 : momentum + (isWeekend ? 0.1 : 0.02);
    if (rand() < walkProb) {
      dayEntries.h_morning_walk = 1;
    }

    // Strength training (weekly 4x, tends toward Mon/Wed/Fri/Sat)
    const strengthPreferred = dow === 1 || dow === 3 || dow === 5 || dow === 6;
    if (strengthPreferred ? rand() < Math.min(0.84, momentum + 0.1) : rand() < 0.14) {
      dayEntries.h_strength_training = 1;
    }

    // Quiet meditation (daily)
    if (rand() < Math.min(0.85, momentum - 0.02)) {
      dayEntries.h_mindful_pause = 1;
    }

    // Evening journal (weekly 5x)
    if (rand() < (isWeekend ? momentum - 0.1 : momentum + 0.08)) {
      dayEntries.h_evening_journal = 1;
    }

    if (Object.keys(dayEntries).length > 0) {
      logs[dateKey] = dayEntries;
    }
  }

  return { habits, logs };
}
