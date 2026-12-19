import { useEffect, useMemo, useRef, useState } from 'react';
import type { Habit, HabitColor, HeatmapCell, HeatmapData, WeekStart } from '../types/habit';
import { formatDisplayDate, getOrderedDayIndices, getShortDayLabel } from '../utils/dates';
import { getHeatmapScale } from '../utils/colorPalette';

interface ContributionHeatmapProps {
  data: HeatmapData;
  habits: Habit[];
  weekStart: WeekStart;
  selectedDateKey: string;
  onSelectDate: (dateKey: string) => void;
  accentColor: HabitColor;
  isDark: boolean;
  filterLabel: string;
}

export function ContributionHeatmap({
  data,
  habits,
  weekStart,
  selectedDateKey,
  onSelectDate,
  accentColor,
  isDark,
  filterLabel,
}: ContributionHeatmapProps) {
  const [hovered, setHovered] = useState<{
    cell: HeatmapCell;
    left: number;
    top: number;
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const scale = useMemo(() => getHeatmapScale(accentColor, isDark), [accentColor, isDark]);
  const habitById = useMemo(() => {
    const map = new Map<string, Habit>();
    for (const h of habits) map.set(h.id, h);
    return map;
  }, [habits]);

  const orderedDays = useMemo(() => getOrderedDayIndices(weekStart), [weekStart]);

  // Auto-scroll to the most recent weeks on narrow screens so today is immediately visible
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    if (el.scrollWidth > el.clientWidth) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [data.endDateKey, weekStart]);

  const handlePointerEnter = (
    event: React.MouseEvent<HTMLButtonElement> | React.FocusEvent<HTMLButtonElement>,
    cell: HeatmapCell
  ) => {
    const btn = event.currentTarget;
    const container = btn.closest('[data-heatmap-stage]') as HTMLElement | null;
    if (!container) return;
    const btnRect = btn.getBoundingClientRect();
    const contRect = container.getBoundingClientRect();
    setHovered({
      cell,
      left: btnRect.left - contRect.left + btnRect.width / 2,
      top: btnRect.top - contRect.top,
    });
  };

  const monthPct = (weekIndex: number) => `${(weekIndex / data.weeks.length) * 100}%`;

  return (
    <section
      aria-labelledby="heatmap-heading"
      className="rounded-xl border border-[#E2E4E0] dark:border-[#232A27] bg-white dark:bg-[#141A18] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-3 mb-5">
        <div>
          <h2
            id="heatmap-heading"
            className="font-display text-base font-semibold text-[#17191A] dark:text-[#EEF2F0]"
          >
            Contribution heatmap
          </h2>
          <p className="mt-0.5 text-xs text-[#5C6260] dark:text-[#96A09B] tabular-nums">
            {data.totalCheckIns.toLocaleString()} completions across {data.activeDays} active days
            <span aria-hidden="true" className="mx-1.5">·</span>
            {data.perfectDays} perfect days
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{filterLabel}</span>
          </p>
        </div>

        {/* Quiet inline legend */}
        <div className="flex items-center gap-1.5 text-xs text-[#5C6260] dark:text-[#96A09B]" aria-hidden="true">
          <span>Less</span>
          <div className="flex items-center gap-[3px]">
            {scale.map((hex, idx) => (
              <span
                key={idx}
                className="inline-block h-[11px] w-[11px] rounded-[2px] border border-black/5 dark:border-white/5"
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>
          <span>More</span>
        </div>
      </div>

      <div
        data-heatmap-stage=""
        className="relative"
        onMouseLeave={() => setHovered(null)}
      >
        <div ref={scrollRef} className="heatmap-scroll overflow-x-auto pb-2">
          {/* Fluid full-width on desktop, horizontal scroll preserving crisp square cells on mobile */}
          <div className="w-full min-w-[780px]">
            {/* Month labels aligned by column percentage */}
            <div className="relative h-5 ml-9 mb-1">
              {data.monthLabels.map((m) => (
                <span
                  key={`${m.label}-${m.weekIndex}`}
                  className="absolute top-0 text-[11px] text-[#6B726F] dark:text-[#8E9893] whitespace-nowrap"
                  style={{ left: monthPct(m.weekIndex) }}
                >
                  {m.label}
                </span>
              ))}
            </div>

            {/* Day labels + 53-week fluid CSS grid */}
            <div className="flex items-stretch gap-2">
              <div
                className="grid grid-rows-7 gap-[4px] shrink-0 w-7 pr-0.5 text-right select-none"
                aria-hidden="true"
              >
                {orderedDays.map((dayIdx, rowIdx) => (
                  <span
                    key={dayIdx}
                    className="flex items-center justify-end text-[10px] leading-none text-[#6B726F] dark:text-[#8E9893]"
                  >
                    {rowIdx === 0 || rowIdx === 2 || rowIdx === 4
                      ? getShortDayLabel(dayIdx)
                      : ''}
                  </span>
                ))}
              </div>

              <div
                role="grid"
                aria-label={`Full-year habit completion heatmap for ${filterLabel}`}
                data-testid="contribution-heatmap"
                className="grid flex-1 gap-[4px]"
                style={{ gridTemplateColumns: `repeat(${data.weeks.length}, minmax(0, 1fr))` }}
              >
                {data.weeks.map((week, wIdx) => (
                  <div key={wIdx} role="row" className="grid grid-rows-7 gap-[4px]">
                    {week.map((cell) => {
                      const isSelected = cell.dateKey === selectedDateKey;
                      const pct = Math.round(cell.ratio * 100);
                      const bg = cell.inFuture ? 'transparent' : scale[cell.level];

                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          role="gridcell"
                          disabled={cell.inFuture}
                          aria-selected={isSelected}
                          data-date={cell.dateKey}
                          data-level={cell.level}
                          aria-label={
                            cell.inFuture
                              ? `${formatDisplayDate(cell.dateKey)} (upcoming)`
                              : `${formatDisplayDate(cell.dateKey)}: ${cell.completedCount} of ${cell.totalTargets} completed (${pct}%)`
                          }
                          onClick={() => onSelectDate(cell.dateKey)}
                          onMouseEnter={(e) => !cell.inFuture && handlePointerEnter(e, cell)}
                          onFocus={(e) => !cell.inFuture && handlePointerEnter(e, cell)}
                          onBlur={() => setHovered(null)}
                          className={`block w-full aspect-square rounded-[3px] transition-transform duration-150 focus-visible:outline-none ${
                            cell.inFuture
                              ? 'cursor-default border border-dashed border-[#E2E4E0]/70 dark:border-[#242B28]/70'
                              : 'cursor-pointer border border-black/[0.04] dark:border-white/[0.04] hover:scale-[1.2] hover:z-10'
                          } ${
                            isSelected
                              ? 'ring-2 ring-[#17191A] dark:ring-[#EEF2F0] ring-offset-1 ring-offset-white dark:ring-offset-[#141A18] z-10'
                              : cell.isToday
                              ? 'ring-1 ring-[#1F8A5B] dark:ring-[#4EC98D]'
                              : ''
                          }`}
                          style={{ backgroundColor: bg }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Crisp floating tooltip */}
        {hovered && (
          <div
            role="tooltip"
            className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-[calc(100%+10px)] rounded-lg border border-[#2C3330] bg-[#17191A] px-3 py-2 text-xs text-[#F3F5F4] shadow-lg whitespace-nowrap"
            style={{
              left: Math.max(100, Math.min(hovered.left, 980)),
              top: Math.max(8, hovered.top),
            }}
          >
            <div className="font-medium">{formatDisplayDate(hovered.cell.dateKey)}</div>
            <div className="mt-0.5 font-mono text-[11px] text-[#B7C0BC] tabular-nums">
              {hovered.cell.totalTargets === 0
                ? 'No active habits'
                : `${hovered.cell.completedCount} / ${hovered.cell.totalTargets} · ${Math.round(hovered.cell.ratio * 100)}%`}
            </div>
            {hovered.cell.completedHabitIds.length > 0 && (
              <div className="mt-1 max-w-[210px] truncate text-[11px] text-[#86CFAA]">
                {hovered.cell.completedHabitIds
                  .map((id) => habitById.get(id)?.title)
                  .filter(Boolean)
                  .join(', ')}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-[11px] text-[#6B726F] dark:text-[#8E9893]">
        <span>Select any day square to inspect or update check-ins.</span>
        <span className="font-mono tabular-nums whitespace-nowrap">
          {formatDisplayDate(data.startDateKey).split(', ').slice(1).join(', ')} –{' '}
          {formatDisplayDate(data.endDateKey).split(', ').slice(1).join(', ')}
        </span>
      </div>
    </section>
  );
}
