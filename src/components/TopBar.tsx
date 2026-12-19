import { Plus } from 'lucide-react';
import type { AppView } from '../types/habit';

interface TopBarProps {
  activeView: AppView;
  onViewChange: (view: AppView) => void;
  onNewHabit: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'habits', label: 'Habits' },
  { id: 'trends', label: 'Trends' },
];

export function TopBar({ activeView, onViewChange, onNewHabit }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E4E0] dark:border-[#232A27] bg-[#F6F6F3]/95 dark:bg-[#0D1110]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-14 max-w-[1200px] items-center justify-between gap-3 sm:gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onViewChange('overview')}
          className="font-display text-lg font-bold tracking-tight text-[#17191A] dark:text-[#EEF2F0] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F8A5B] rounded"
        >
          Cadence
        </button>

        {/* Zone 2: Clean single-line text navigation links */}
        <nav aria-label="Primary" className="flex items-center gap-4 sm:gap-8 min-w-0">
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onViewChange(item.id)}
                className={`relative py-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F8A5B] rounded ${
                  isActive
                    ? 'text-[#17191A] dark:text-[#EEF2F0]'
                    : 'text-[#5C6260] hover:text-[#17191A] dark:text-[#96A09B] dark:hover:text-[#EEF2F0]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#1F8A5B] dark:bg-[#4EC98D]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            aria-label="New habit"
            onClick={onNewHabit}
            className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:h-auto sm:w-auto rounded-lg bg-[#17191A] dark:bg-[#EEF2F0] sm:px-3.5 sm:py-2 text-xs font-semibold text-white dark:text-[#0D1110] hover:bg-[#2B2F31] dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F8A5B] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#0D1110]"
          >
            <Plus className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">New habit</span>
          </button>
        </div>
      </div>
    </header>
  );
}
