import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import type {
  GoalType,
  Habit,
  HabitCategory,
  HabitColor,
  HabitDraft,
  ValidationErrors,
} from '../types/habit';
import {
  HABIT_CATEGORIES,
  HABIT_COLORS,
  MAX_DAILY_TARGET,
  MAX_HABIT_TITLE_LENGTH,
  MAX_UNIT_LENGTH,
  MAX_WEEKLY_TARGET,
  sanitizeHabitDraft,
  validateHabitDraft,
} from '../utils/validation';
import { HABIT_COLOR_MAP } from '../utils/colorPalette';

interface HabitModalProps {
  open: boolean;
  editingHabit: Habit | null;
  onClose: () => void;
  onSave: (draft: HabitDraft, editingId: string | null) => void;
}

const DEFAULT_DRAFT: HabitDraft = {
  title: '',
  category: 'Focus',
  goalType: 'daily',
  targetPerPeriod: 1,
  unit: 'session',
  color: 'emerald',
};

export function HabitModal({ open, editingHabit, onClose, onSave }: HabitModalProps) {
  const [draft, setDraft] = useState<HabitDraft>(DEFAULT_DRAFT);
  const [errors, setErrors] = useState<ValidationErrors>({});

  useEffect(() => {
    if (!open) return;
    if (editingHabit) {
      setDraft({
        title: editingHabit.title,
        category: editingHabit.category,
        goalType: editingHabit.goalType,
        targetPerPeriod: editingHabit.targetPerPeriod,
        unit: editingHabit.unit,
        color: editingHabit.color,
      });
    } else {
      setDraft(DEFAULT_DRAFT);
    }
    setErrors({});
  }, [open, editingHabit]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const maxTarget = draft.goalType === 'daily' ? MAX_DAILY_TARGET : MAX_WEEKLY_TARGET;

  const handleGoalTypeChange = (nextType: GoalType) => {
    setDraft((prev) => ({
      ...prev,
      goalType: nextType,
      targetPerPeriod:
        nextType === 'weekly'
          ? Math.min(MAX_WEEKLY_TARGET, Math.max(1, prev.targetPerPeriod === 1 ? 4 : prev.targetPerPeriod))
          : Math.min(MAX_DAILY_TARGET, Math.max(1, prev.targetPerPeriod)),
      unit: nextType === 'weekly' && prev.unit === 'session' ? 'sessions' : prev.unit,
    }));
    setErrors((prev) => ({ ...prev, targetPerPeriod: undefined }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validateHabitDraft(draft);
    if (Object.keys(validation).length > 0) {
      setErrors(validation);
      return;
    }
    onSave(sanitizeHabitDraft(draft), editingHabit ? editingHabit.id : null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-[2px]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="habit-modal-title"
        className="w-full max-w-md rounded-2xl border border-[#E2E4E0] dark:border-[#242B28] bg-white dark:bg-[#141A18] p-6 shadow-xl"
      >
        <div className="flex items-center justify-between mb-5">
          <h2
            id="habit-modal-title"
            className="font-display text-lg font-semibold text-[#17191A] dark:text-[#EEF2F0]"
          >
            {editingHabit ? 'Edit habit' : 'New habit'}
          </h2>
          <button
            type="button"
            aria-label="Close modal"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C6260] dark:text-[#96A09B] hover:bg-[#F3F4F1] dark:hover:bg-[#1E2623] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Habit title */}
          <div>
            <label
              htmlFor="habit-title-input"
              className="block text-xs font-medium text-[#454A48] dark:text-[#B4BEB9] mb-1.5"
            >
              Habit name
            </label>
            <input
              id="habit-title-input"
              type="text"
              autoFocus
              maxLength={MAX_HABIT_TITLE_LENGTH}
              value={draft.title}
              onChange={(e) => {
                setDraft((prev) => ({ ...prev, title: e.target.value }));
                if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
              }}
              placeholder="e.g., Morning run, Read 20 pages"
              className="w-full rounded-lg border border-[#D4D8D3] dark:border-[#2E3834] bg-[#FAFBF9] dark:bg-[#0F1412] px-3.5 py-2 text-sm text-[#17191A] dark:text-[#EEF2F0] placeholder:text-[#8E9591] focus:border-[#1F8A5B] focus:outline-none focus:ring-2 focus:ring-[#1F8A5B]/20"
            />
            {errors.title && (
              <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                {errors.title}
              </p>
            )}
          </div>

          {/* Goal cadence toggle */}
          <div>
            <span className="block text-xs font-medium text-[#454A48] dark:text-[#B4BEB9] mb-1.5">
              Goal schedule
            </span>
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#ECEEEB] dark:bg-[#1B221F] p-1">
              {(['daily', 'weekly'] as GoalType[]).map((type) => {
                const active = draft.goalType === type;
                return (
                  <button
                    key={type}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleGoalTypeChange(type)}
                    className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#2A3430] text-[#17191A] dark:text-[#EEF2F0] shadow-xs'
                        : 'text-[#5C6260] dark:text-[#96A09B] hover:text-[#17191A] dark:hover:text-[#EEF2F0]'
                    }`}
                  >
                    {type === 'daily' ? 'Daily goal' : 'Weekly goal'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target and unit */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="habit-target-input"
                className="block text-xs font-medium text-[#454A48] dark:text-[#B4BEB9] mb-1.5"
              >
                {draft.goalType === 'daily' ? 'Target per day' : 'Days per week'}
              </label>
              <input
                id="habit-target-input"
                type="number"
                min={1}
                max={maxTarget}
                step={1}
                value={draft.targetPerPeriod}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  setDraft((prev) => ({ ...prev, targetPerPeriod: Number.isNaN(val) ? 0 : val }));
                  if (errors.targetPerPeriod) setErrors((prev) => ({ ...prev, targetPerPeriod: undefined }));
                }}
                className="w-full rounded-lg border border-[#D4D8D3] dark:border-[#2E3834] bg-[#FAFBF9] dark:bg-[#0F1412] px-3.5 py-2 font-mono text-sm text-[#17191A] dark:text-[#EEF2F0] tabular-nums focus:border-[#1F8A5B] focus:outline-none focus:ring-2 focus:ring-[#1F8A5B]/20"
              />
              {errors.targetPerPeriod && (
                <p role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                  {errors.targetPerPeriod}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="habit-unit-input"
                className="block text-xs font-medium text-[#454A48] dark:text-[#B4BEB9] mb-1.5"
              >
                Unit label
              </label>
              <input
                id="habit-unit-input"
                type="text"
                maxLength={MAX_UNIT_LENGTH}
                value={draft.unit}
                onChange={(e) => {
                  setDraft((prev) => ({ ...prev, unit: e.target.value }));
                  if (errors.unit) setErrors((prev) => ({ ...prev, unit: undefined }));
                }}
                placeholder={draft.goalType === 'daily' ? 'glasses, pages' : 'sessions'}
                className="w-full rounded-lg border border-[#D4D8D3] dark:border-[#2E3834] bg-[#FAFBF9] dark:bg-[#0F1412] px-3.5 py-2 text-sm text-[#17191A] dark:text-[#EEF2F0] placeholder:text-[#8E9591] focus:border-[#1F8A5B] focus:outline-none focus:ring-2 focus:ring-[#1F8A5B]/20"
              />
            </div>
          </div>

          {/* Category */}
          <div>
            <label
              htmlFor="habit-category-select"
              className="block text-xs font-medium text-[#454A48] dark:text-[#B4BEB9] mb-1.5"
            >
              Category
            </label>
            <select
              id="habit-category-select"
              value={draft.category}
              onChange={(e) => setDraft((prev) => ({ ...prev, category: e.target.value as HabitCategory }))}
              className="w-full rounded-lg border border-[#D4D8D3] dark:border-[#2E3834] bg-[#FAFBF9] dark:bg-[#0F1412] px-3.5 py-2 text-sm text-[#17191A] dark:text-[#EEF2F0] focus:border-[#1F8A5B] focus:outline-none focus:ring-2 focus:ring-[#1F8A5B]/20"
            >
              {HABIT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Accent color */}
          <div>
            <span className="block text-xs font-medium text-[#454A48] dark:text-[#B4BEB9] mb-2">
              Color accent
            </span>
            <div className="flex items-center gap-2.5">
              {HABIT_COLORS.map((colorId: HabitColor) => {
                const entry = HABIT_COLOR_MAP[colorId];
                const selected = draft.color === colorId;
                return (
                  <button
                    key={colorId}
                    type="button"
                    aria-label={`${entry.name} color`}
                    aria-pressed={selected}
                    onClick={() => setDraft((prev) => ({ ...prev, color: colorId }))}
                    className={`flex h-8 w-8 items-center justify-center rounded-full transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#17191A] dark:focus-visible:ring-[#EEF2F0] dark:focus-visible:ring-offset-[#141A18] ${entry.dot} ${
                      selected ? 'scale-110 ring-2 ring-offset-2 ring-[#17191A]/40 dark:ring-[#EEF2F0]/50 dark:ring-offset-[#141A18]' : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    {selected && <Check className="h-3.5 w-3.5 text-white" strokeWidth={2.5} aria-hidden="true" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#ECEEEB] dark:border-[#202724]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[#D4D8D3] dark:border-[#2E3834] px-4 py-2 text-xs font-medium text-[#454A48] dark:text-[#B4BEB9] hover:bg-[#F3F4F1] dark:hover:bg-[#1E2623] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#17191A] dark:bg-[#EEF2F0] px-4 py-2 text-xs font-semibold text-white dark:text-[#0D1110] hover:opacity-90 transition-opacity cursor-pointer"
            >
              {editingHabit ? 'Save changes' : 'Add habit'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
