import { Check, Minus, Plus, RotateCcw } from 'lucide-react';
import type { CompletionMap, Habit, WeekStart } from '../types/habit';
import { formatLongDate } from '../utils/dates';
import {
  calculateHabitStreaks,
  getLogCount,
  getWeeklyProgress,
  isHabitDoneOnDate,
} from '../utils/habitEngine';
import { HABIT_COLOR_MAP } from '../utils/colorPalette';

interface DailyChecklistProps {
  habits: Habit[];
  logs: CompletionMap;
  selectedDateKey: string;
  todayKey: string;
  weekStart: WeekStart;
  onSetCount: (dateKey: string, habitId: string, nextCount: number) => void;
  onResetToToday: () => void;
  onOpenNewHabit: () => void;
  onEditHabit: (habit: Habit) => void;
}

export function DailyChecklist({
  habits,
  logs,
  selectedDateKey,
  todayKey,
  weekStart,
  onSetCount,
  onResetToToday,
  onOpenNewHabit,
  onEditHabit,
}: DailyChecklistProps) {
  const isToday = selectedDateKey === todayKey;

  const completedToday = habits.filter((h) => isHabitDoneOnDate(h, logs, selectedDateKey)).length;
  const pct = habits.length > 0 ? Math.round((completedToday / habits.length) * 100) : 0;

  return (
    <section
      aria-labelledby="checklist-heading"
      className="rounded-xl border border-[#E2E4E0] dark:border-[#232A27] bg-white dark:bg-[#141A18] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 pb-4 border-b border-[#ECEEEB] dark:border-[#202724]">
        <div>
          <h2
            id="checklist-heading"
            className="font-display text-base font-semibold text-[#17191A] dark:text-[#EEF2F0]"
          >
            {isToday ? 'Today’s habits' : formatLongDate(selectedDateKey)}
          </h2>
          <p className="mt-0.5 text-xs text-[#5C6260] dark:text-[#96A09B] tabular-nums">
            {completedToday} of {habits.length} completed ({pct}%)
            {!isToday && (
              <>
                <span aria-hidden="true" className="mx-1.5">·</span>
                <span>Past date view</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {!isToday && (
            <button
              type="button"
              onClick={onResetToToday}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#18704A] dark:text-[#5AD09B] hover:underline cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Back to today
            </button>
          )}
          <div
            className="h-1.5 w-24 rounded-full bg-[#ECEEEB] dark:bg-[#202724] overflow-hidden"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Daily completion progress"
          >
            <div
              className="h-full bg-[#1F8A5B] dark:bg-[#4EC98D] transition-[width] duration-200"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {habits.length === 0 ? (
        <div className="py-10 text-center">
          <p className="text-sm font-medium text-[#17191A] dark:text-[#EEF2F0]">
            No active habits yet
          </p>
          <p className="mt-1 text-xs text-[#5C6260] dark:text-[#96A09B]">
            Add a daily or weekly habit goal to start building your heatmap and streak.
          </p>
          <button
            type="button"
            onClick={onOpenNewHabit}
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#17191A] dark:bg-[#EEF2F0] px-4 py-2 text-xs font-semibold text-white dark:text-[#0D1110] hover:opacity-90 transition-opacity cursor-pointer"
          >
            Create first habit
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-[#ECEEEB] dark:divide-[#202724]">
          {habits.map((habit) => {
            const color = HABIT_COLOR_MAP[habit.color] || HABIT_COLOR_MAP.emerald;
            const count = getLogCount(logs, selectedDateKey, habit.id);
            const done = isHabitDoneOnDate(habit, logs, selectedDateKey);
            const isMultiUnit = habit.goalType === 'daily' && habit.targetPerPeriod > 1;
            const weekly = getWeeklyProgress(habit, logs, selectedDateKey, weekStart);
            const streak = calculateHabitStreaks(habit, logs, todayKey, weekStart);

            return (
              <li
                key={habit.id}
                className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 py-3.5 group"
              >
                <div className="flex items-center gap-3.5 min-w-0 flex-1">
                  <button
                    type="button"
                    aria-pressed={done}
                    aria-label={
                      done
                        ? `Mark ${habit.title} incomplete`
                        : `Mark ${habit.title} complete`
                    }
                    onClick={() => {
                      const target = habit.goalType === 'weekly' ? 1 : habit.targetPerPeriod;
                      onSetCount(selectedDateKey, habit.id, done ? 0 : target);
                    }}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F8A5B] ${
                      done
                        ? `${color.checkBg} ${color.checkBorder}`
                        : 'border-[#D1D5D0] dark:border-[#333D39] bg-transparent hover:border-[#8C9490] dark:hover:border-[#5D6963]'
                    }`}
                  >
                    <Check
                      className={`h-4 w-4 transition-opacity ${done ? 'opacity-100' : 'opacity-0'}`}
                      strokeWidth={2.5}
                      aria-hidden="true"
                    />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() => onEditHabit(habit)}
                        className={`text-sm font-medium text-left truncate hover:underline cursor-pointer ${
                          done
                            ? 'text-[#5C6260] dark:text-[#96A09B]'
                            : 'text-[#17191A] dark:text-[#EEF2F0]'
                        }`}
                      >
                        {habit.title}
                      </button>
                    </div>
                    <p className="mt-0.5 text-xs text-[#6B726F] dark:text-[#8E9893] tabular-nums truncate">
                      <span>{habit.category}</span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>
                        {habit.goalType === 'daily'
                          ? habit.targetPerPeriod > 1
                            ? `${habit.targetPerPeriod} ${habit.unit}/day`
                            : 'Daily'
                          : `${weekly.completedDays}/${weekly.targetDays} this week`}
                      </span>
                      <span aria-hidden="true" className="mx-1.5">·</span>
                      <span>
                        {streak.currentStreak} {streak.unit === 'days' ? 'd' : 'w'} streak
                      </span>
                    </p>
                  </div>
                </div>

                {/* Right control: stepper for multi-unit daily habits, or crisp completion readout */}
                <div className="flex items-center gap-2 shrink-0 pl-12 sm:pl-0">
                  {isMultiUnit ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`Decrease ${habit.title}`}
                        disabled={count <= 0}
                        onClick={() => onSetCount(selectedDateKey, habit.id, Math.max(0, count - 1))}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E4E0] dark:border-[#2A332F] text-[#454A48] dark:text-[#B4BEB9] hover:bg-[#F3F4F1] dark:hover:bg-[#1E2623] disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed transition-colors"
                      >
                        <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <span className="min-w-[52px] text-center font-mono text-xs font-medium text-[#17191A] dark:text-[#EEF2F0] tabular-nums">
                        {count} / {habit.targetPerPeriod}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${habit.title}`}
                        disabled={count >= habit.targetPerPeriod + 4}
                        onClick={() => onSetCount(selectedDateKey, habit.id, count + 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-md border border-[#E2E4E0] dark:border-[#2A332F] text-[#454A48] dark:text-[#B4BEB9] hover:bg-[#F3F4F1] dark:hover:bg-[#1E2623] disabled:opacity-35 cursor-pointer transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ) : habit.goalType === 'weekly' ? (
                    <div className="flex items-center gap-2.5">
                      <div
                        className="hidden sm:flex items-center gap-1"
                        aria-hidden="true"
                      >
                        {Array.from({ length: habit.targetPerPeriod }, (_, idx) => (
                          <span
                            key={idx}
                            className={`h-2 w-2 rounded-full ${
                              idx < weekly.completedDays
                                ? color.dot
                                : 'bg-[#E2E4E0] dark:bg-[#27302C]'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="font-mono text-xs text-[#5C6260] dark:text-[#96A09B] tabular-nums w-10 text-right">
                        {weekly.isMet ? 'Met' : done ? 'Done' : `${weekly.completedDays}/${weekly.targetDays}`}
                      </span>
                    </div>
                  ) : (
                    <span className="font-mono text-xs text-[#5C6260] dark:text-[#96A09B] tabular-nums">
                      {done ? 'Done' : 'Pending'}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
