import { useMemo, useState } from 'react';
import type {
  Habit,
  HabitColor,
  HabitLeaderboardItem,
  TrendPoint,
  TrendRange,
  WeekdayStat,
} from '../types/habit';
import { HABIT_COLOR_MAP } from '../utils/colorPalette';

interface TrendsChartsProps {
  points: TrendPoint[];
  range: TrendRange;
  onRangeChange: (range: TrendRange) => void;
  weekdayStats: WeekdayStat[];
  leaderboard?: HabitLeaderboardItem[];
  accentColor: HabitColor;
  isDark: boolean;
  onSelectHabitFilter?: (habitId: string) => void;
  compact?: boolean;
  selectedHabit?: Habit | null;
}

const RANGE_OPTIONS: Array<{ id: TrendRange; label: string }> = [
  { id: '30d', label: '30 days' },
  { id: '90d', label: '90 days' },
  { id: '1y', label: '1 year' },
];

export function TrendsCharts({
  points,
  range,
  onRangeChange,
  weekdayStats,
  leaderboard,
  accentColor,
  isDark,
  onSelectHabitFilter,
  compact = false,
  selectedHabit = null,
}: TrendsChartsProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const colorEntry = HABIT_COLOR_MAP[accentColor] || HABIT_COLOR_MAP.emerald;
  const strokeHex = isDark ? colorEntry.heatmapLevelsDark[4] : colorEntry.ringStroke;

  const avgRate = useMemo(() => {
    if (points.length === 0) return 0;
    return Math.round(points.reduce((sum, p) => sum + p.rate, 0) / points.length);
  }, [points]);

  // SVG chart dimensions scaled proportionally so axis type stays crisp across compact and full views
  const width = compact ? 580 : 960;
  const height = compact ? 200 : 250;
  const padLeft = 40;
  const padRight = 18;
  const padTop = 16;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const coords = useMemo(() => {
    if (points.length === 0) return [];
    return points.map((pt, idx) => {
      const x =
        points.length === 1
          ? padLeft + plotW / 2
          : padLeft + (idx / (points.length - 1)) * plotW;
      const y = padTop + plotH - (pt.rate / 100) * plotH;
      const yAvg = padTop + plotH - (pt.movingAvg / 100) * plotH;
      return { x, y, yAvg, pt };
    });
  }, [points, plotW, plotH]);

  const ratePath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');
  const avgPath = coords
    .map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.yAvg.toFixed(1)}`)
    .join(' ');
  const areaPath =
    coords.length > 1
      ? `${ratePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const labelStep = range === '30d' ? (compact ? 6 : 5) : range === '90d' ? 2 : 1;
  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;
  const bestDay = useMemo(() => {
    if (weekdayStats.length === 0) return null;
    return weekdayStats.reduce((best, cur) => (cur.rate > best.rate ? cur : best), weekdayStats[0]);
  }, [weekdayStats]);

  return (
    <div className="space-y-6">
      {/* Main Completion Rate Trend */}
      <section
        aria-labelledby="trend-heading"
        className="rounded-xl border border-[#E2E4E0] dark:border-[#232A27] bg-white dark:bg-[#141A18] p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2
              id="trend-heading"
              className="font-display text-base font-semibold text-[#17191A] dark:text-[#EEF2F0]"
            >
              Completion rate trend
            </h2>
            <p className="mt-0.5 text-xs text-[#5C6260] dark:text-[#96A09B] tabular-nums">
              {selectedHabit ? selectedHabit.title : 'Daily check-in share'}
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>{avgRate}% average</span>
              {activePoint && (
                <>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="font-mono text-[#17191A] dark:text-[#EEF2F0]">
                    {activePoint.pt.fullLabel}: {activePoint.pt.rate}% ({activePoint.pt.completed}/{activePoint.pt.possible})
                  </span>
                </>
              )}
            </p>
          </div>

          <div
            role="group"
            aria-label="Trend time range"
            className="inline-flex items-center rounded-lg bg-[#F0F2EE] dark:bg-[#1C2320] p-0.5"
          >
            {RANGE_OPTIONS.map((opt) => {
              const active = range === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onRangeChange(opt.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white dark:bg-[#2B3531] text-[#17191A] dark:text-[#EEF2F0] shadow-xs'
                      : 'text-[#5C6260] dark:text-[#96A09B] hover:text-[#17191A] dark:hover:text-[#EEF2F0]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {points.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#5C6260] dark:text-[#96A09B]">
            Add a habit to visualize completion rate trends over time.
          </div>
        ) : (
          <div className="w-full">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="w-full h-auto overflow-visible"
              role="img"
              aria-label={`Completion rate trend chart showing ${avgRate}% average over ${range}`}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <defs>
                <linearGradient id={`trendFill-${accentColor}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeHex} stopOpacity={isDark ? '0.26' : '0.18'} />
                  <stop offset="100%" stopColor={strokeHex} stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {/* Horizontal gridlines */}
              {[0, 25, 50, 75, 100].map((val) => {
                const y = padTop + plotH - (val / 100) * plotH;
                return (
                  <g key={val}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke={isDark ? '#232A27' : '#ECEEEB'}
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      className="fill-[#6B726F] dark:fill-[#8E9893] text-[10px] font-mono tabular-nums"
                    >
                      {val}%
                    </text>
                  </g>
                );
              })}

              {/* Area fill */}
              {areaPath && (
                <path d={areaPath} fill={`url(#trendFill-${accentColor})`} />
              )}

              {/* Raw rate subtle line */}
              {ratePath && (
                <path
                  d={ratePath}
                  fill="none"
                  stroke={strokeHex}
                  strokeOpacity="0.45"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* Moving average solid line */}
              {avgPath && (
                <path
                  d={avgPath}
                  fill="none"
                  stroke={strokeHex}
                  strokeWidth="2.25"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {/* X-axis labels */}
              {coords.map((c, idx) => {
                const showLabel = idx === 0 || idx === coords.length - 1 || idx % labelStep === 0;
                if (!showLabel) return null;
                return (
                  <text
                    key={c.pt.key}
                    x={c.x}
                    y={height - 8}
                    textAnchor={idx === 0 ? 'start' : idx === coords.length - 1 ? 'end' : 'middle'}
                    className="fill-[#6B726F] dark:fill-[#8E9893] text-[10px] font-mono tabular-nums"
                  >
                    {c.pt.label}
                  </text>
                );
              })}

              {/* Hover crosshair */}
              {activePoint && (
                <g>
                  <line
                    x1={activePoint.x}
                    y1={padTop}
                    x2={activePoint.x}
                    y2={padTop + plotH}
                    stroke={isDark ? '#4B5752' : '#B7BDB9'}
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={activePoint.x}
                    cy={activePoint.y}
                    r="4"
                    fill={isDark ? '#141A18' : '#FFFFFF'}
                    stroke={strokeHex}
                    strokeWidth="2"
                  />
                </g>
              )}

              {/* Hit targets */}
              {coords.map((c, idx) => {
                const hitW = coords.length > 1 ? plotW / (coords.length - 1) : plotW;
                return (
                  <rect
                    key={`hit-${c.pt.key}`}
                    x={Math.max(padLeft, c.x - hitW / 2)}
                    y={padTop}
                    width={hitW}
                    height={plotH}
                    fill="transparent"
                    className="cursor-crosshair"
                    onMouseEnter={() => setHoveredIdx(idx)}
                  />
                );
              })}
            </svg>

            <div className="mt-2 flex items-center gap-4 text-[11px] text-[#6B726F] dark:text-[#8E9893]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-[2px] w-4 rounded-full" style={{ backgroundColor: strokeHex }} />
                Rolling average
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-[2px] w-4 rounded-full opacity-45" style={{ backgroundColor: strokeHex }} />
                Period completion rate
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Secondary analytics: Weekday rhythm + Habit consistency leaderboard */}
      {!compact && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <section
            aria-labelledby="weekday-heading"
            className="lg:col-span-5 rounded-xl border border-[#E2E4E0] dark:border-[#232A27] bg-white dark:bg-[#141A18] p-5 sm:p-6 flex flex-col"
          >
            <div className="mb-5">
              <h3
                id="weekday-heading"
                className="font-display text-base font-semibold text-[#17191A] dark:text-[#EEF2F0]"
              >
                Day-of-week pattern
              </h3>
              <p className="mt-0.5 text-xs text-[#5C6260] dark:text-[#96A09B]">
                Last 90 days
                {bestDay && bestDay.possible > 0 && (
                  <>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    <span>Strongest on {bestDay.label} ({bestDay.rate}%)</span>
                  </>
                )}
              </p>
            </div>

            <div className="flex-1 flex items-end justify-between gap-2.5 min-h-[170px] pt-4">
              {weekdayStats.map((day) => {
                const isBest = bestDay && day.dayIndex === bestDay.dayIndex && day.rate > 0;
                return (
                  <div
                    key={day.dayIndex}
                    className="flex flex-col items-center justify-end flex-1 h-full gap-2"
                  >
                    <span className="font-mono text-[11px] text-[#5C6260] dark:text-[#96A09B] tabular-nums">
                      {day.rate}%
                    </span>
                    <div className="relative w-full max-w-[34px] h-[120px] rounded-t-md bg-[#F0F2EE] dark:bg-[#1C2320] overflow-hidden flex items-end">
                      <div
                        className="w-full rounded-t-md transition-[height] duration-300"
                        style={{
                          height: `${Math.max(day.rate > 0 ? 4 : 0, day.rate)}%`,
                          backgroundColor: isBest
                            ? strokeHex
                            : isDark
                            ? '#374640'
                            : '#B8CEC3',
                        }}
                      />
                    </div>
                    <span className="text-[11px] font-medium text-[#5C6260] dark:text-[#96A09B]">
                      {day.shortLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </section>

          {leaderboard && (
            <section
              aria-labelledby="leaderboard-heading"
              className="lg:col-span-7 rounded-xl border border-[#E2E4E0] dark:border-[#232A27] bg-white dark:bg-[#141A18] p-5 sm:p-6"
            >
              <div className="mb-4">
                <h3
                  id="leaderboard-heading"
                  className="font-display text-base font-semibold text-[#17191A] dark:text-[#EEF2F0]"
                >
                  Habit consistency
                </h3>
                <p className="mt-0.5 text-xs text-[#5C6260] dark:text-[#96A09B]">
                  30-day completion rate, current streak, and personal best
                </p>
              </div>

              {leaderboard.length === 0 ? (
                <p className="py-8 text-center text-xs text-[#5C6260] dark:text-[#96A09B]">
                  No habits to rank yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#ECEEEB] dark:border-[#202724] text-[11px] font-medium text-[#6B726F] dark:text-[#8E9893]">
                        <th className="py-2 pr-3 font-medium">Habit</th>
                        <th className="py-2 px-3 font-medium text-right">Streak</th>
                        <th className="py-2 px-3 font-medium text-right">Best</th>
                        <th className="py-2 pl-3 font-medium text-right">30-day rate</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#ECEEEB] dark:divide-[#202724]">
                      {leaderboard.map((item) => {
                        const c = HABIT_COLOR_MAP[item.habit.color] || HABIT_COLOR_MAP.emerald;
                        return (
                          <tr
                            key={item.habit.id}
                            className="hover:bg-[#F9FAF8] dark:hover:bg-[#18201D] transition-colors"
                          >
                            <td className="py-3 pr-3">
                              <button
                                type="button"
                                onClick={() => onSelectHabitFilter?.(item.habit.id)}
                                className="flex items-center gap-2.5 text-left cursor-pointer group"
                              >
                                <span className={`h-2 w-2 rounded-full shrink-0 ${c.dot}`} aria-hidden="true" />
                                <span className="text-sm font-medium text-[#17191A] dark:text-[#EEF2F0] group-hover:underline">
                                  {item.habit.title}
                                </span>
                                <span className="hidden sm:inline text-xs text-[#6B726F] dark:text-[#8E9893]">
                                  {item.habit.goalType === 'daily'
                                    ? 'Daily'
                                    : `${item.habit.targetPerPeriod}×/wk`}
                                </span>
                              </button>
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-xs text-[#17191A] dark:text-[#EEF2F0] tabular-nums whitespace-nowrap">
                              {item.currentStreak} {item.streakUnit === 'days' ? 'd' : 'w'}
                            </td>
                            <td className="py-3 px-3 text-right font-mono text-xs text-[#6B726F] dark:text-[#8E9893] tabular-nums whitespace-nowrap">
                              {item.bestStreak} {item.streakUnit === 'days' ? 'd' : 'w'}
                            </td>
                            <td className="py-3 pl-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2.5">
                                <div className="hidden sm:block h-1.5 w-16 rounded-full bg-[#ECEEEB] dark:bg-[#222A27] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${c.barFill}`}
                                    style={{ width: `${item.rate30d}%` }}
                                  />
                                </div>
                                <span className="font-mono text-xs font-medium text-[#17191A] dark:text-[#EEF2F0] tabular-nums w-9 text-right">
                                  {item.rate30d}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
