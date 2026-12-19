import type { HabitCategory, HabitColor, HabitDraft, ValidationErrors } from '../types/habit';

// Constants synchronized verbatim with firebase-blueprint.json and firestore.rules
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const MONTH_KEY_PATTERN = /^[0-9]{4}-(0[1-9]|1[0-2])$/;
export const DATE_KEY_PATTERN = /^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/;

export const MAX_ID_LENGTH = 64;
export const MAX_HABIT_TITLE_LENGTH = 60;
export const MAX_UNIT_LENGTH = 20;
export const MAX_DISPLAY_NAME_LENGTH = 80;
export const MAX_DAILY_TARGET = 10;
export const MAX_WEEKLY_TARGET = 7;
export const MAX_SORT_ORDER = 10000;
export const MAX_MONTH_ENTRIES = 31;

export const HABIT_CATEGORIES: readonly HabitCategory[] = [
  'Health',
  'Focus',
  'Mind',
  'Craft',
  'Move',
  'Other',
];

export const HABIT_COLORS: readonly HabitColor[] = [
  'emerald',
  'teal',
  'sky',
  'indigo',
  'amber',
  'rose',
];

export function validateHabitDraft(draft: HabitDraft): ValidationErrors {
  const errors: ValidationErrors = {};
  const trimmedTitle = draft.title.trim();

  if (!trimmedTitle) {
    errors.title = 'Enter a habit name.';
  } else if (trimmedTitle.length > MAX_HABIT_TITLE_LENGTH) {
    errors.title = `Keep the name under ${MAX_HABIT_TITLE_LENGTH} characters.`;
  }

  const maxTarget = draft.goalType === 'daily' ? MAX_DAILY_TARGET : MAX_WEEKLY_TARGET;
  if (
    !Number.isInteger(draft.targetPerPeriod) ||
    draft.targetPerPeriod < 1 ||
    draft.targetPerPeriod > maxTarget
  ) {
    errors.targetPerPeriod =
      draft.goalType === 'daily'
        ? `Choose a daily target from 1 to ${MAX_DAILY_TARGET}.`
        : `Choose a weekly goal from 1 to ${MAX_WEEKLY_TARGET} days.`;
  }

  const trimmedUnit = draft.unit.trim();
  if (trimmedUnit.length > MAX_UNIT_LENGTH) {
    errors.unit = `Keep the unit under ${MAX_UNIT_LENGTH} characters.`;
  }

  return errors;
}

export function sanitizeHabitDraft(draft: HabitDraft): HabitDraft {
  const maxTarget = draft.goalType === 'daily' ? MAX_DAILY_TARGET : MAX_WEEKLY_TARGET;
  const clampedTarget = Math.min(maxTarget, Math.max(1, Math.round(draft.targetPerPeriod || 1)));
  const category = HABIT_CATEGORIES.includes(draft.category) ? draft.category : 'Other';
  const color = HABIT_COLORS.includes(draft.color) ? draft.color : 'emerald';

  return {
    title: draft.title.trim().slice(0, MAX_HABIT_TITLE_LENGTH),
    category,
    goalType: draft.goalType === 'weekly' ? 'weekly' : 'daily',
    targetPerPeriod: clampedTarget,
    unit: draft.unit.trim().slice(0, MAX_UNIT_LENGTH) || (draft.goalType === 'weekly' ? 'days' : 'check-in'),
    color,
  };
}

export function createHabitId(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 28);
  const rand = Math.random().toString(36).slice(2, 8);
  const id = `h_${slug || 'habit'}_${rand}`;
  return id.slice(0, MAX_ID_LENGTH);
}

export function sanitizeLogValue(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1000, Math.max(0, Math.round(value)));
}
