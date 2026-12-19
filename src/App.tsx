import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { Cloud, LogIn, LogOut, Moon, Sun } from 'lucide-react';
import type {
  AppView,
  CompletionMap,
  Habit,
  HabitDraft,
  ThemeMode,
  TrendRange,
  UserPreferences,
  WeekStart,
} from './types/habit';
import { formatDisplayDate, getMonthKey, getTodayKey } from './utils/dates';
import {
  buildHabitLeaderboard,
  buildHeatmapData,
  calculateCompletionTrends,
  calculateOverallStreaks,
  calculatePeriodCompletionRate,
  calculateWeekdayStats,
  groupLogsByMonth,
  setLogCount,
} from './utils/habitEngine';
import { generateSeedData } from './utils/seedData';
import { createHabitId } from './utils/validation';
import { auth, googleProvider, testConnection } from './lib/firebase';
import {
  createHabitRemote,
  deleteHabitRemote,
  ensureUserProfile,
  fetchRemoteWorkspace,
  importWorkspaceToCloud,
  saveMonthLogRemote,
  updateHabitRemote,
  updateUserPreferences,
} from './lib/habitService';
import { TopBar } from './components/TopBar';
import { ContributionHeatmap } from './components/ContributionHeatmap';
import { DailyChecklist } from './components/DailyChecklist';
import { TrendsCharts } from './components/TrendsCharts';
import { HabitsView } from './components/HabitsView';
import { HabitModal } from './components/HabitModal';
import { HABIT_COLOR_MAP } from './utils/colorPalette';

const STORAGE_KEY = 'cadence_workspace_v2';

interface LocalWorkspace {
  habits: Habit[];
  logs: CompletionMap;
  preferences: UserPreferences;
}

function loadInitialLocalWorkspace(todayKey: string): LocalWorkspace {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalWorkspace>;
      if (Array.isArray(parsed.habits) && parsed.logs && typeof parsed.logs === 'object') {
        return {
          habits: parsed.habits,
          logs: parsed.logs,
          preferences: {
            theme: parsed.preferences?.theme === 'dark' ? 'dark' : 'light',
            weekStart: parsed.preferences?.weekStart === 'sun' ? 'sun' : 'mon',
          },
        };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to deterministic seed
  }
  const seed = generateSeedData(todayKey);
  return {
    habits: seed.habits,
    logs: seed.logs,
    preferences: { theme: 'light', weekStart: 'mon' },
  };
}

export default function App() {
  const todayKey = useMemo(() => getTodayKey(), []);
  const initialLocal = useMemo(() => loadInitialLocalWorkspace(todayKey), [todayKey]);

  const [habits, setHabits] = useState<Habit[]>(initialLocal.habits);
  const [logs, setLogs] = useState<CompletionMap>(initialLocal.logs);
  const [theme, setTheme] = useState<ThemeMode>(initialLocal.preferences.theme);
  const [weekStart, setWeekStart] = useState<WeekStart>(initialLocal.preferences.weekStart);

  const [activeView, setActiveView] = useState<AppView>('overview');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const [filterHabitId, setFilterHabitId] = useState<string | null>(null);
  const [trendRange, setTrendRange] = useState<TrendRange>('30d');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<Habit | null>(null);

  // Firebase Auth & Sync state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [cloudReady, setCloudReady] = useState(false);
  const [needsCloudChoice, setNeedsCloudChoice] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [isBusyAuth, setIsBusyAuth] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const noticeTimerRef = useRef<number | null>(null);

  const showNotice = useCallback((msg: string) => {
    setSyncMessage(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setSyncMessage(null), 3500);
  }, []);

  // Sync Tailwind dark mode class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Persist local workspace when not actively bound to a cloud account
  useEffect(() => {
    if (user && cloudReady) return;
    try {
      const payload: LocalWorkspace = {
        habits,
        logs,
        preferences: { theme, weekStart },
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors in restricted browsing modes
    }
  }, [habits, logs, theme, weekStart, user, cloudReady]);

  // Test Firestore connectivity once and subscribe to Auth state
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load user's Firestore data once signed in
  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setCloudReady(false);
      setNeedsCloudChoice(false);
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const remote = await fetchRemoteWorkspace(user.uid);
        if (cancelled) return;

        if (remote.preferences) {
          setTheme(remote.preferences.theme);
          setWeekStart(remote.preferences.weekStart);
        }

        if (!remote.profileExists || remote.habits.length === 0) {
          setNeedsCloudChoice(true);
          setCloudReady(false);
        } else {
          setHabits(remote.habits);
          setLogs(remote.logs);
          setNeedsCloudChoice(false);
          setCloudReady(true);
          showNotice('Synced from cloud');
        }
      } catch (err) {
        if (!cancelled) {
          console.error('Failed loading cloud workspace:', err);
          showNotice('Could not load cloud data. Working locally.');
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, user, showNotice]);

  // Computed active habits & analytics
  const activeHabits = useMemo(
    () => habits.filter((h) => !h.archived).sort((a, b) => a.sortOrder - b.sortOrder),
    [habits]
  );

  // Clear filter if the filtered habit was archived or deleted
  useEffect(() => {
    if (filterHabitId && !activeHabits.some((h) => h.id === filterHabitId)) {
      setFilterHabitId(null);
    }
  }, [activeHabits, filterHabitId]);

  const selectedHabit = useMemo(
    () => (filterHabitId ? activeHabits.find((h) => h.id === filterHabitId) || null : null),
    [activeHabits, filterHabitId]
  );

  const heatmapAccentColor = selectedHabit ? selectedHabit.color : 'emerald';
  const filterLabel = selectedHabit ? selectedHabit.title : 'All active habits';

  const heatmapData = useMemo(
    () => buildHeatmapData(activeHabits, logs, todayKey, weekStart, filterHabitId),
    [activeHabits, logs, todayKey, weekStart, filterHabitId]
  );

  const streaks = useMemo(
    () => calculateOverallStreaks(activeHabits, logs, todayKey, filterHabitId, weekStart),
    [activeHabits, logs, todayKey, filterHabitId, weekStart]
  );

  const rate30d = useMemo(
    () => calculatePeriodCompletionRate(activeHabits, logs, todayKey, 30, filterHabitId, weekStart),
    [activeHabits, logs, todayKey, filterHabitId, weekStart]
  );

  const trendPoints = useMemo(
    () => calculateCompletionTrends(activeHabits, logs, todayKey, trendRange, filterHabitId),
    [activeHabits, logs, todayKey, trendRange, filterHabitId]
  );

  const weekdayStats = useMemo(
    () => calculateWeekdayStats(activeHabits, logs, todayKey, filterHabitId, 90, weekStart),
    [activeHabits, logs, todayKey, filterHabitId, weekStart]
  );

  const leaderboard = useMemo(
    () => buildHabitLeaderboard(activeHabits, logs, todayKey, weekStart),
    [activeHabits, logs, todayKey, weekStart]
  );

  // Handlers
  const handleSignIn = async () => {
    if (isBusyAuth) return;
    setIsBusyAuth(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
          ? err.code
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showNotice('Sign-in canceled.');
      } else if (code === 'auth/popup-blocked') {
        showNotice('Pop-up blocked. Please allow pop-ups to sign in.');
      } else if (code === 'auth/unauthorized-domain') {
        showNotice('This domain is not authorized for sign-in.');
      } else {
        console.error('Google sign-in failed:', err);
        showNotice('Could not complete sign-in. Please try again.');
      }
    } finally {
      setIsBusyAuth(false);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    const local = loadInitialLocalWorkspace(todayKey);
    setHabits(local.habits);
    setLogs(local.logs);
    setTheme(local.preferences.theme);
    setWeekStart(local.preferences.weekStart);
    setCloudReady(false);
    setNeedsCloudChoice(false);
    showNotice('Signed out · viewing local workspace');
  };

  const handleImportPreviewToCloud = async () => {
    if (!user) return;
    try {
      showNotice('Saving habits to cloud…');
      await importWorkspaceToCloud(
        user.uid,
        user.displayName || 'Cadence User',
        { theme, weekStart },
        habits,
        logs
      );
      setNeedsCloudChoice(false);
      setCloudReady(true);
      showNotice('Saved to cloud');
    } catch (err) {
      console.error('Cloud import error:', err);
      showNotice('Could not save to cloud.');
    }
  };

  const handleStartBlankCloud = async () => {
    if (!user) return;
    try {
      await ensureUserProfile(user.uid, user.displayName || 'Cadence User', { theme, weekStart });
      setHabits([]);
      setLogs({});
      setNeedsCloudChoice(false);
      setCloudReady(true);
      showNotice('Cloud workspace ready');
    } catch (err) {
      console.error('Cloud init error:', err);
      showNotice('Could not initialize cloud workspace.');
    }
  };

  const handleToggleTheme = () => {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (user && cloudReady) {
      updateUserPreferences(user.uid, { theme: next }).catch(() => {
        showNotice('Theme updated locally.');
      });
    }
  };

  const handleChangeWeekStart = (next: WeekStart) => {
    setWeekStart(next);
    if (user && cloudReady) {
      updateUserPreferences(user.uid, { weekStart: next }).catch(() => {
        showNotice('Week start updated locally.');
      });
    }
  };

  const handleSetCount = (dateKey: string, habitId: string, nextCount: number) => {
    const updatedLogs = setLogCount(logs, dateKey, habitId, nextCount);
    setLogs(updatedLogs);

    if (user && cloudReady) {
      const monthKey = getMonthKey(dateKey);
      const monthBuckets = groupLogsByMonth(updatedLogs);
      const monthEntries = monthBuckets[monthKey] || {};
      saveMonthLogRemote(user.uid, monthKey, monthEntries).catch(() => {
        showNotice('Could not sync check-in to cloud.');
      });
    }
  };

  const handleSaveHabit = (draft: HabitDraft, editingId: string | null) => {
    const nowIso = new Date().toISOString();

    if (editingId) {
      const existing = habits.find((h) => h.id === editingId);
      if (!existing) return;
      const updated: Habit = {
        ...existing,
        ...draft,
        updatedAt: nowIso,
      };
      setHabits((prev) => prev.map((h) => (h.id === editingId ? updated : h)));
      if (user && cloudReady) {
        updateHabitRemote(user.uid, updated)
          .then(() => showNotice(`Updated "${updated.title}"`))
          .catch(() => showNotice('Saved locally; cloud sync failed.'));
      } else {
        showNotice(`Updated "${updated.title}"`);
      }
      return;
    }

    const nextOrder = habits.reduce((max, h) => Math.max(max, h.sortOrder), -1) + 1;
    const newHabit: Habit = {
      id: createHabitId(draft.title),
      userId: user?.uid,
      ...draft,
      archived: false,
      sortOrder: nextOrder,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setHabits((prev) => [...prev, newHabit]);
    if (user && cloudReady) {
      createHabitRemote(user.uid, newHabit)
        .then(() => showNotice(`Added "${newHabit.title}"`))
        .catch(() => showNotice('Saved locally; cloud sync failed.'));
    } else {
      showNotice(`Added "${newHabit.title}"`);
    }
  };

  const handleToggleArchive = (habit: Habit) => {
    const updated: Habit = {
      ...habit,
      archived: !habit.archived,
      updatedAt: new Date().toISOString(),
    };
    setHabits((prev) => prev.map((h) => (h.id === habit.id ? updated : h)));
    if (user && cloudReady) {
      updateHabitRemote(user.uid, updated).catch(() => showNotice('Could not update cloud.'));
    }
    showNotice(updated.archived ? `Archived "${habit.title}"` : `Restored "${habit.title}"`);
  };

  const handleDeleteHabit = (habitId: string) => {
    const target = habits.find((h) => h.id === habitId);
    setHabits((prev) => prev.filter((h) => h.id !== habitId));
    if (user && cloudReady) {
      deleteHabitRemote(user.uid, habitId).catch(() => showNotice('Could not delete from cloud.'));
    }
    if (target) showNotice(`Deleted "${target.title}"`);
  };

  const handleReorderHabit = (habitId: string, direction: 'up' | 'down') => {
    const sorted = [...activeHabits];
    const index = sorted.findIndex((h) => h.id === habitId);
    const swapIdx = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || swapIdx < 0 || swapIdx >= sorted.length) return;

    const a = sorted[index];
    const b = sorted[swapIdx];
    const nowIso = new Date().toISOString();
    const updatedA = { ...a, sortOrder: swapIdx, updatedAt: nowIso };
    const updatedB = { ...b, sortOrder: index, updatedAt: nowIso };

    setHabits((prev) =>
      prev.map((h) => (h.id === a.id ? updatedA : h.id === b.id ? updatedB : h))
    );

    if (user && cloudReady) {
      Promise.all([updateHabitRemote(user.uid, updatedA), updateHabitRemote(user.uid, updatedB)]).catch(
        () => showNotice('Reorder saved locally.')
      );
    }
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ habits, logs, preferences: { theme, weekStart } }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-habits-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice('Exported JSON backup');
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Partial<LocalWorkspace>;
      if (!Array.isArray(parsed.habits) || !parsed.logs || typeof parsed.logs !== 'object') {
        showNotice('Invalid backup file format.');
        return;
      }
      setHabits(parsed.habits);
      setLogs(parsed.logs);
      if (parsed.preferences?.weekStart === 'sun' || parsed.preferences?.weekStart === 'mon') {
        setWeekStart(parsed.preferences.weekStart);
      }
      showNotice(`Imported ${parsed.habits.length} habits`);
    } catch {
      showNotice('Could not read JSON file.');
    }
  };

  const handleResetDemo = () => {
    const seed = generateSeedData(todayKey);
    setHabits(seed.habits);
    setLogs(seed.logs);
    setFilterHabitId(null);
    setSelectedDateKey(todayKey);
    setConfirmReset(false);
    showNotice('Demo history reset');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F6F3] dark:bg-[#0D1110] text-[#17191A] dark:text-[#EEF2F0]">
      <TopBar
        activeView={activeView}
        onViewChange={setActiveView}
        onNewHabit={() => {
          setEditingHabit(null);
          setModalOpen(true);
        }}
      />

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
        {/* Workspace heading + utility row */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-[26px] font-bold tracking-tight text-[#17191A] dark:text-[#EEF2F0]">
              {activeView === 'overview'
                ? 'Daily consistency'
                : activeView === 'habits'
                ? 'Manage habits'
                : 'Completion trends'}
            </h1>
            <p className="mt-1 text-xs text-[#5C6260] dark:text-[#96A09B] tabular-nums">
              <span>{formatDisplayDate(todayKey)}</span>
              <span aria-hidden="true" className="mx-1.5">·</span>
              <span>
                {activeHabits.length} active {activeHabits.length === 1 ? 'habit' : 'habits'}
              </span>
              {syncMessage ? (
                <>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span className="text-[#18704A] dark:text-[#5AD09B]">{syncMessage}</span>
                </>
              ) : user && cloudReady ? (
                <>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span>Cloud sync on</span>
                </>
              ) : (
                <>
                  <span aria-hidden="true" className="mx-1.5">·</span>
                  <span>Local workspace</span>
                </>
              )}
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#D8DCD7] dark:border-[#2A332F] bg-white dark:bg-[#141A18] text-[#454A48] dark:text-[#B4BEB9] hover:bg-[#F3F4F1] dark:hover:bg-[#1C2421] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-2 h-9 rounded-lg border border-[#D8DCD7] dark:border-[#2A332F] bg-white dark:bg-[#141A18] px-3 text-xs font-medium text-[#17191A] dark:text-[#EEF2F0] hover:bg-[#F3F4F1] dark:hover:bg-[#1C2421] transition-colors cursor-pointer whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5 text-[#5C6260] dark:text-[#96A09B]" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{user.displayName || 'Sign out'}</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={isBusyAuth}
                onClick={handleSignIn}
                className="inline-flex items-center gap-1.5 h-9 rounded-lg border border-[#D8DCD7] dark:border-[#2A332F] bg-white dark:bg-[#141A18] px-3 text-xs font-medium text-[#17191A] dark:text-[#EEF2F0] hover:bg-[#F3F4F1] dark:hover:bg-[#1C2421] transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
              >
                <LogIn className="h-3.5 w-3.5 text-[#5C6260] dark:text-[#96A09B]" aria-hidden="true" />
                <span>Sign in to sync</span>
              </button>
            )}
          </div>
        </div>

        {/* One-time prompt for freshly authenticated cloud accounts */}
        {needsCloudChoice && user && (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C6E2D2] dark:border-[#1F4A36] bg-[#EFF7F2] dark:bg-[#12261D] px-5 py-3.5">
            <div className="flex items-start gap-3">
              <Cloud className="h-4 w-4 mt-0.5 text-[#18704A] dark:text-[#5AD09B] shrink-0" aria-hidden="true" />
              <div>
                <p className="text-sm font-medium text-[#17191A] dark:text-[#EEF2F0]">
                  Connect your cloud workspace
                </p>
                <p className="text-xs text-[#4C5A53] dark:text-[#A3B8AE]">
                  Your Google account has no saved habits yet. Save your current workspace to sync across devices, or start fresh.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleStartBlankCloud}
                className="rounded-lg border border-[#BDD1C5] dark:border-[#2A4C3C] px-3 py-1.5 text-xs font-medium text-[#17191A] dark:text-[#EEF2F0] hover:bg-white/60 dark:hover:bg-white/5 cursor-pointer"
              >
                Start blank
              </button>
              <button
                type="button"
                onClick={handleImportPreviewToCloud}
                className="rounded-lg bg-[#1F8A5B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#19724B] cursor-pointer"
              >
                Save to cloud
              </button>
            </div>
          </div>
        )}

        {/* Shared KPI Summary Strip (Overview & Trends) */}
        {(activeView === 'overview' || activeView === 'trends') && (
          <section
            aria-label="Key metrics"
            className="grid grid-cols-2 lg:grid-cols-4 rounded-xl border border-[#E2E4E0] dark:border-[#232A27] bg-white dark:bg-[#141A18]"
          >
            <div className="p-5 sm:px-6 border-b border-r lg:border-b-0 border-[#ECEEEB] dark:border-[#202724]">
              <p className="text-xs text-[#5C6260] dark:text-[#96A09B]">Current streak</p>
              <p
                data-testid="kpi-current-streak"
                className="mt-1.5 font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#17191A] dark:text-[#EEF2F0] tabular-nums"
              >
                {streaks.currentStreak}
                <span className="ml-1.5 font-sans text-xs font-normal text-[#6B726F] dark:text-[#8E9893]">
                  {streaks.unit}
                </span>
              </p>
            </div>

            <div className="p-5 sm:px-6 border-b lg:border-b-0 lg:border-r border-[#ECEEEB] dark:border-[#202724]">
              <p className="text-xs text-[#5C6260] dark:text-[#96A09B]">Best streak</p>
              <p
                data-testid="kpi-best-streak"
                className="mt-1.5 font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#17191A] dark:text-[#EEF2F0] tabular-nums"
              >
                {streaks.bestStreak}
                <span className="ml-1.5 font-sans text-xs font-normal text-[#6B726F] dark:text-[#8E9893]">
                  {streaks.unit}
                </span>
              </p>
            </div>

            <div className="p-5 sm:px-6 border-r border-[#ECEEEB] dark:border-[#202724]">
              <p className="text-xs text-[#5C6260] dark:text-[#96A09B]">30-day goal rate</p>
              <p
                data-testid="kpi-30d-rate"
                className="mt-1.5 font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#17191A] dark:text-[#EEF2F0] tabular-nums"
              >
                {rate30d.rate}%
                <span className="ml-2 font-mono text-[11px] font-normal text-[#6B726F] dark:text-[#8E9893]">
                  {rate30d.completed}/{rate30d.possible}
                </span>
              </p>
            </div>

            <div className="p-5 sm:px-6">
              <p className="text-xs text-[#5C6260] dark:text-[#96A09B]">Year check-ins</p>
              <p
                data-testid="kpi-year-checkins"
                className="mt-1.5 font-display text-2xl sm:text-[28px] font-semibold tracking-tight text-[#17191A] dark:text-[#EEF2F0] tabular-nums"
              >
                {heatmapData.totalCheckIns.toLocaleString()}
                <span className="ml-2 font-sans text-xs font-normal text-[#6B726F] dark:text-[#8E9893]">
                  {heatmapData.activeDays}d active
                </span>
              </p>
            </div>
          </section>
        )}

        {/* Interactive habit filter bar */}
        {(activeView === 'overview' || activeView === 'trends') && activeHabits.length > 0 && (
          <div
            role="group"
            aria-label="Filter metrics by habit"
            className="flex items-center gap-1.5 overflow-x-auto pb-1 heatmap-scroll"
          >
            <button
              type="button"
              aria-pressed={filterHabitId === null}
              onClick={() => setFilterHabitId(null)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filterHabitId === null
                  ? 'bg-[#17191A] dark:bg-[#EEF2F0] text-white dark:text-[#0D1110]'
                  : 'bg-[#ECEEEB] dark:bg-[#1A211E] text-[#4C524F] dark:text-[#A4AEA9] hover:text-[#17191A] dark:hover:text-[#EEF2F0]'
              }`}
            >
              All habits
            </button>
            {activeHabits.map((habit) => {
              const active = filterHabitId === habit.id;
              const c = HABIT_COLOR_MAP[habit.color] || HABIT_COLOR_MAP.emerald;
              return (
                <button
                  key={habit.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilterHabitId(active ? null : habit.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#17191A] dark:bg-[#EEF2F0] text-white dark:text-[#0D1110]'
                      : 'bg-[#ECEEEB] dark:bg-[#1A211E] text-[#4C524F] dark:text-[#A4AEA9] hover:text-[#17191A] dark:hover:text-[#EEF2F0]'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${active ? 'bg-current opacity-85' : c.dot}`}
                    aria-hidden="true"
                  />
                  <span>{habit.title}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Active View Content */}
        {activeView === 'overview' && (
          <div className="space-y-6">
            <ContributionHeatmap
              data={heatmapData}
              habits={activeHabits}
              weekStart={weekStart}
              selectedDateKey={selectedDateKey}
              onSelectDate={setSelectedDateKey}
              accentColor={heatmapAccentColor}
              isDark={theme === 'dark'}
              filterLabel={filterLabel}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6">
                <DailyChecklist
                  habits={activeHabits}
                  logs={logs}
                  selectedDateKey={selectedDateKey}
                  todayKey={todayKey}
                  weekStart={weekStart}
                  onSetCount={handleSetCount}
                  onResetToToday={() => setSelectedDateKey(todayKey)}
                  onOpenNewHabit={() => {
                    setEditingHabit(null);
                    setModalOpen(true);
                  }}
                  onEditHabit={(h) => {
                    setEditingHabit(h);
                    setModalOpen(true);
                  }}
                />
              </div>

              <div className="lg:col-span-6">
                <TrendsCharts
                  points={trendPoints}
                  range={trendRange}
                  onRangeChange={setTrendRange}
                  weekdayStats={weekdayStats}
                  accentColor={heatmapAccentColor}
                  isDark={theme === 'dark'}
                  compact
                  selectedHabit={selectedHabit}
                />
              </div>
            </div>
          </div>
        )}

        {activeView === 'habits' && (
          <HabitsView
            habits={habits}
            logs={logs}
            todayKey={todayKey}
            weekStart={weekStart}
            onChangeWeekStart={handleChangeWeekStart}
            onNewHabit={() => {
              setEditingHabit(null);
              setModalOpen(true);
            }}
            onEditHabit={(h) => {
              setEditingHabit(h);
              setModalOpen(true);
            }}
            onToggleArchive={handleToggleArchive}
            onDeleteHabit={handleDeleteHabit}
            onReorderHabit={handleReorderHabit}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onInspectHabitHeatmap={(habitId) => {
              setFilterHabitId(habitId);
              setActiveView('overview');
            }}
          />
        )}

        {activeView === 'trends' && (
          <TrendsCharts
            points={trendPoints}
            range={trendRange}
            onRangeChange={setTrendRange}
            weekdayStats={weekdayStats}
            leaderboard={leaderboard}
            accentColor={heatmapAccentColor}
            isDark={theme === 'dark'}
            selectedHabit={selectedHabit}
            onSelectHabitFilter={(habitId) => {
              setFilterHabitId(habitId);
              setActiveView('overview');
            }}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-[#E2E4E0] dark:border-[#232A27]">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-5 text-xs text-[#6B726F] dark:text-[#8E9893]">
          <span>Cadence · Daily & weekly habit tracking</span>
          {!user && (
            <div className="flex items-center gap-2">
              {confirmReset ? (
                <>
                  <span>Restore sample year?</span>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="font-medium text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="hover:text-[#17191A] dark:hover:text-[#EEF2F0] cursor-pointer"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="hover:text-[#17191A] dark:hover:text-[#EEF2F0] transition-colors cursor-pointer"
                >
                  Reset sample data
                </button>
              )}
            </div>
          )}
        </div>
      </footer>

      <HabitModal
        open={modalOpen}
        editingHabit={editingHabit}
        onClose={() => {
          setModalOpen(false);
          setEditingHabit(null);
        }}
        onSave={handleSaveHabit}
      />
    </div>
  );
}
