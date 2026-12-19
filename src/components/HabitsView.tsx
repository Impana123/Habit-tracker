import { useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowDown,
  ArrowUp,
  Download,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CompletionMap, Habit, WeekStart } from '../types/habit';
import { calculateHabitStreaks, calculatePeriodCompletionRate, getWeeklyProgress } from '../utils/habitEngine';
import { HABIT_COLOR_MAP } from '../utils/colorPalette';

interface HabitsViewProps {
  habits: Habit[];
  logs: CompletionMap;
  todayKey: string;
  weekStart: WeekStart;
  onChangeWeekStart: (ws: WeekStart) => void;
  onNewHabit: () => void;
  onEditHabit: (habit: Habit) => void;
  onToggleArchive: (habit: Habit) => void;
  onDeleteHabit: (habitId: string) => void;
  onReorderHabit: (habitId: string, direction: 'up' | 'down') => void;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onInspectHabitHeatmap: (habitId: string) => void;
}

export function HabitsView({
  habits,
  logs,
  todayKey,
  weekStart,
  onChangeWeekStart,
  onNewHabit,
  onEditHabit,
  onToggleArchive,
  onDeleteHabit,
  onReorderHabit,
  onExportJson,
  onImportJson,
  onInspectHabitHeatmap,
}: HabitsViewProps) {
  const [showArchived, setShowArchived] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const activeHabits = habits.filter((h) => !h.archived).sort((a, b) => a.sortOrder - b.sortOrder);
  const archivedHabits = habits.filter((h) => h.archived);
  const visible = showArchived ? archivedHabits : activeHabits;

  return (
    <div className="space-y-6">
      {/* Header row with segmented Active/Archived tabs and week start preference */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center rounded-lg bg-[#ECEEEB] dark:bg-[#1B221F] p-0.5" role="group" aria-label="Habit list view">
          <button
            type="button"
            aria-pressed={!showArchived}
            onClick={() => setShowArchived(false)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              !showArchived
                ? 'bg-white dark:bg-[#29332F] text-[#17191A] dark:text-[#EEF2F0] shadow-xs'
                : 'text-[#5C6260] dark:text-[#96A09B]'
            }`}
          >
            Active ({activeHabits.length})
          </button>
          <button
            type="button"
            aria-pressed={showArchived}
            onClick={() => setShowArchived(true)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              showArchived
                ? 'bg-white dark:bg-[#29332F] text-[#17191A] dark:text-[#EEF2F0] shadow-xs'
                : 'text-[#5C6260] dark:text-[#96A09B]'
            }`}
          >
            Archived ({archivedHabits.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs text-[#5C6260] dark:text-[#96A09B]">
            <span>Week starts</span>
            <div className="inline-flex rounded-md bg-[#ECEEEB] dark:bg-[#1B221F] p-0.5" role="group" aria-label="Week start day">
              {(['mon', 'sun'] as WeekStart[]).map((ws) => (
                <button
                  key={ws}
                  type="button"
                  aria-pressed={weekStart === ws}
                  onClick={() => onChangeWeekStart(ws)}
                  className={`rounded px-2 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    weekStart === ws
                      ? 'bg-white dark:bg-[#29332F] text-[#17191A] dark:text-[#EEF2F0] shadow-xs'
                      : 'text-[#5C6260] dark:text-[#96A09B]'
                  }`}
                >
                  {ws === 'mon' ? 'Mon' : 'Sun'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8DCD7] dark:border-[#2A332F] bg-white dark:bg-[#141A18] px-3 py-1.5 text-xs font-medium text-[#17191A] dark:text-[#EEF2F0] hover:bg-[#F3F4F1] dark:hover:bg-[#1C2421] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export JSON
          </button>

          <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#D8DCD7] dark:border-[#2A332F] bg-white dark:bg-[#141A18] px-3 py-1.5 text-xs font-medium text-[#17191A] dark:text-[#EEF2F0] hover:bg-[#F3F4F1] dark:hover:bg-[#1C2421] transition-colors cursor-pointer whitespace-nowrap">
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import JSON
            <input
              type="file"
              accept="application/json"
              className="sr-only"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onImportJson(file);
                e.currentTarget.value = '';
              }}
            />
          </label>
        </div>
      </div>

      {/* Habit definitions list */}
      <section className="rounded-xl border border-[#E2E4E0] dark:border-[#232A27] bg-white dark:bg-[#141A18]">
        {visible.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-[#17191A] dark:text-[#EEF2F0]">
              {showArchived ? 'No archived habits' : 'No active habits'}
            </p>
            <p className="mt-1 text-xs text-[#5C6260] dark:text-[#96A09B]">
              {showArchived
                ? 'Habits you pause or finish will appear here with their full history preserved.'
                : 'Create a daily or weekly goal to begin tracking.'}
            </p>
            {!showArchived && (
              <button
                type="button"
                onClick={onNewHabit}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#17191A] dark:bg-[#EEF2F0] px-4 py-2 text-xs font-semibold text-white dark:text-[#0D1110] hover:opacity-90 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                New habit
              </button>
            )}
          </div>
        ) : (
          <ul className="divide-y divide-[#ECEEEB] dark:divide-[#202724]">
            {visible.map((habit, idx) => {
              const color = HABIT_COLOR_MAP[habit.color] || HABIT_COLOR_MAP.emerald;
              const streaks = calculateHabitStreaks(habit, logs, todayKey, weekStart);
              const { rate } = calculatePeriodCompletionRate([habit], logs, todayKey, 30, habit.id, weekStart);
              const weekly = getWeeklyProgress(habit, logs, todayKey, weekStart);
              const confirmingDelete = confirmDeleteId === habit.id;

              return (
                <li
                  key={habit.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 px-5 py-4"
                >
                  <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1">
                    <span className={`mt-1.5 sm:mt-0 h-2.5 w-2.5 rounded-full shrink-0 ${color.dot}`} aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => onInspectHabitHeatmap(habit.id)}
                        className="text-sm font-semibold text-[#17191A] dark:text-[#EEF2F0] hover:underline cursor-pointer text-left"
                      >
                        {habit.title}
                      </button>
                      <p className="mt-0.5 text-xs text-[#6B726F] dark:text-[#8E9893] tabular-nums">
                        <span>{habit.category}</span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>
                          {habit.goalType === 'daily'
                            ? `${habit.targetPerPeriod} ${habit.unit}/day`
                            : `${habit.targetPerPeriod} days/week (${weekly.completedDays}/${weekly.targetDays} this week)`}
                        </span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>
                          {streaks.currentStreak} {streaks.unit} streak
                        </span>
                        <span aria-hidden="true" className="mx-1.5">·</span>
                        <span>{rate}% last 30d</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0 pl-6 sm:pl-0">
                    {confirmingDelete ? (
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-rose-600 dark:text-rose-400">Delete?</span>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteHabit(habit.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-md bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md border border-[#D8DCD7] dark:border-[#2A332F] px-2.5 py-1 text-xs font-medium text-[#5C6260] dark:text-[#96A09B] hover:text-[#17191A] dark:hover:text-[#EEF2F0] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <>
                        {!showArchived && (
                          <>
                            <button
                              type="button"
                              aria-label={`Move ${habit.title} up`}
                              disabled={idx === 0}
                              onClick={() => onReorderHabit(habit.id, 'up')}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-[#5C6260] dark:text-[#96A09B] hover:bg-[#F3F4F1] dark:hover:bg-[#1E2623] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${habit.title} down`}
                              disabled={idx === visible.length - 1}
                              onClick={() => onReorderHabit(habit.id, 'down')}
                              className="flex h-8 w-8 items-center justify-center rounded-md text-[#5C6260] dark:text-[#96A09B] hover:bg-[#F3F4F1] dark:hover:bg-[#1E2623] disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed"
                            >
                              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          aria-label={`Edit ${habit.title}`}
                          onClick={() => onEditHabit(habit)}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#5C6260] dark:text-[#96A09B] hover:bg-[#F3F4F1] dark:hover:bg-[#1E2623] hover:text-[#17191A] dark:hover:text-[#EEF2F0] cursor-pointer"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          aria-label={habit.archived ? `Restore ${habit.title}` : `Archive ${habit.title}`}
                          onClick={() => onToggleArchive(habit)}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#5C6260] dark:text-[#96A09B] hover:bg-[#F3F4F1] dark:hover:bg-[#1E2623] hover:text-[#17191A] dark:hover:text-[#EEF2F0] cursor-pointer"
                        >
                          {habit.archived ? (
                            <ArchiveRestore className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${habit.title}`}
                          onClick={() => setConfirmDeleteId(habit.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#5C6260] dark:text-[#96A09B] hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
