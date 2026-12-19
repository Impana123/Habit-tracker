import type { HabitColor } from '../types/habit';

export interface ColorPaletteEntry {
  name: string;
  dot: string;
  checkBg: string;
  checkBorder: string;
  barFill: string;
  text: string;
  ringStroke: string;
  heatmapLevelsLight: [string, string, string, string, string];
  heatmapLevelsDark: [string, string, string, string, string];
}

export const HABIT_COLOR_MAP: Record<HabitColor, ColorPaletteEntry> = {
  emerald: {
    name: 'Emerald',
    dot: 'bg-[#1F8A5B]',
    checkBg: 'bg-[#1F8A5B] text-white',
    checkBorder: 'border-[#1F8A5B]',
    barFill: 'bg-[#1F8A5B]',
    text: 'text-[#18704A] dark:text-[#5AD09B]',
    ringStroke: '#1F8A5B',
    heatmapLevelsLight: ['#EBEDE9', '#CBEAD7', '#86CFAA', '#35A470', '#16653E'],
    heatmapLevelsDark: ['#1D2421', '#143A28', '#1C5F40', '#298F5F', '#4EC98D'],
  },
  teal: {
    name: 'Teal',
    dot: 'bg-[#0F766E]',
    checkBg: 'bg-[#0F766E] text-white',
    checkBorder: 'border-[#0F766E]',
    barFill: 'bg-[#0F766E]',
    text: 'text-[#0F766E] dark:text-[#5EEAD4]',
    ringStroke: '#0F766E',
    heatmapLevelsLight: ['#EBEDE9', '#C3ECE7', '#75D2C8', '#229C90', '#115E59'],
    heatmapLevelsDark: ['#1D2421', '#133736', '#185A57', '#218882', '#4AD0C6'],
  },
  sky: {
    name: 'Sky',
    dot: 'bg-[#0369A1]',
    checkBg: 'bg-[#0369A1] text-white',
    checkBorder: 'border-[#0369A1]',
    barFill: 'bg-[#0369A1]',
    text: 'text-[#0369A1] dark:text-[#7DD3FC]',
    ringStroke: '#0284C7',
    heatmapLevelsLight: ['#EBEDE9', '#C9E6F8', '#7DC0EB', '#1F88C9', '#0C4A6E'],
    heatmapLevelsDark: ['#1D2421', '#113048', '#165078', '#207BB8', '#52B4F0'],
  },
  indigo: {
    name: 'Indigo',
    dot: 'bg-[#4338CA]',
    checkBg: 'bg-[#4338CA] text-white',
    checkBorder: 'border-[#4338CA]',
    barFill: 'bg-[#4338CA]',
    text: 'text-[#4338CA] dark:text-[#A5B4FC]',
    ringStroke: '#4F46E5',
    heatmapLevelsLight: ['#EBEDE9', '#D6D9FA', '#9FA6F1', '#5D66DC', '#3730A3'],
    heatmapLevelsDark: ['#1D2421', '#1F214A', '#31357E', '#4F56C7', '#8B92F2'],
  },
  amber: {
    name: 'Amber',
    dot: 'bg-[#B45309]',
    checkBg: 'bg-[#B45309] text-white',
    checkBorder: 'border-[#B45309]',
    barFill: 'bg-[#B45309]',
    text: 'text-[#92400E] dark:text-[#FCD34D]',
    ringStroke: '#D97706',
    heatmapLevelsLight: ['#EBEDE9', '#FDE7BC', '#F4C165', '#D9851E', '#92400E'],
    heatmapLevelsDark: ['#1D2421', '#422B12', '#6E4514', '#B56E18', '#EBB047'],
  },
  rose: {
    name: 'Rose',
    dot: 'bg-[#BE123C]',
    checkBg: 'bg-[#BE123C] text-white',
    checkBorder: 'border-[#BE123C]',
    barFill: 'bg-[#BE123C]',
    text: 'text-[#BE123C] dark:text-[#FDA4AF]',
    ringStroke: '#E11D48',
    heatmapLevelsLight: ['#EBEDE9', '#FAD4DC', '#EE96A9', '#D14266', '#9F1239'],
    heatmapLevelsDark: ['#1D2421', '#431825', '#73233B', '#B83459', '#EA7896'],
  },
};

export function getHeatmapScale(color: HabitColor, isDark: boolean): [string, string, string, string, string] {
  const entry = HABIT_COLOR_MAP[color] || HABIT_COLOR_MAP.emerald;
  return isDark ? entry.heatmapLevelsDark : entry.heatmapLevelsLight;
}
