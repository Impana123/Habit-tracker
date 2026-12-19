import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
} from 'firebase/firestore';
import type { CompletionMap, Habit, ThemeMode, UserPreferences, WeekStart } from '../types/habit';
import { groupLogsByMonth, mergeMonthDocsIntoLogs } from '../utils/habitEngine';
import {
  MAX_DISPLAY_NAME_LENGTH,
  MAX_HABIT_TITLE_LENGTH,
  MAX_SORT_ORDER,
  MAX_UNIT_LENGTH,
} from '../utils/validation';
import { db, handleFirestoreError, OperationType } from './firebase';

function timestampToIso(ts: unknown): string {
  if (ts && typeof ts === 'object' && 'toDate' in ts && typeof (ts as Timestamp).toDate === 'function') {
    return (ts as Timestamp).toDate().toISOString();
  }
  if (typeof ts === 'string') return ts;
  return new Date().toISOString();
}

export interface RemoteWorkspace {
  profileExists: boolean;
  preferences: UserPreferences | null;
  habits: Habit[];
  logs: CompletionMap;
}

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  preferences: UserPreferences
): Promise<UserPreferences> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const data = snap.data();
      return {
        theme: data.theme === 'dark' ? 'dark' : 'light',
        weekStart: data.weekStart === 'sun' ? 'sun' : 'mon',
      };
    }
    const safeName = (displayName || 'Habit Tracker User').trim().slice(0, MAX_DISPLAY_NAME_LENGTH);
    await setDoc(ref, {
      userId: uid,
      displayName: safeName,
      theme: preferences.theme,
      weekStart: preferences.weekStart,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return preferences;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateUserPreferences(
  uid: string,
  patch: Partial<{ theme: ThemeMode; weekStart: WeekStart; displayName: string }>
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.theme === 'light' || patch.theme === 'dark') payload.theme = patch.theme;
  if (patch.weekStart === 'sun' || patch.weekStart === 'mon') payload.weekStart = patch.weekStart;
  if (typeof patch.displayName === 'string') {
    payload.displayName = patch.displayName.trim().slice(0, MAX_DISPLAY_NAME_LENGTH) || 'Habit Tracker User';
  }
  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchRemoteWorkspace(uid: string): Promise<RemoteWorkspace> {
  const profilePath = `users/${uid}`;
  let profileExists = false;
  let preferences: UserPreferences | null = null;

  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    if (profileSnap.exists()) {
      profileExists = true;
      const d = profileSnap.data();
      preferences = {
        theme: d.theme === 'dark' ? 'dark' : 'light',
        weekStart: d.weekStart === 'sun' ? 'sun' : 'mon',
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  const habitsPath = `users/${uid}/habits`;
  let habits: Habit[] = [];
  try {
    const habitsQuery = query(
      collection(db, 'users', uid, 'habits'),
      where('userId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(habitsQuery);
    habits = snap.docs
      .map((docSnap) => {
        const d = docSnap.data();
        return {
          id: docSnap.id,
          userId: String(d.userId || uid),
          title: String(d.title || ''),
          category: d.category,
          goalType: d.goalType === 'weekly' ? 'weekly' : 'daily',
          targetPerPeriod: Number(d.targetPerPeriod || 1),
          unit: String(d.unit || 'check-in'),
          color: d.color || 'emerald',
          archived: Boolean(d.archived),
          sortOrder: Number(d.sortOrder ?? 0),
          createdAt: timestampToIso(d.createdAt),
          updatedAt: timestampToIso(d.updatedAt),
        } as Habit;
      })
      .sort((a, b) => a.sortOrder - b.sortOrder);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, habitsPath);
  }

  const monthsPath = `users/${uid}/months`;
  let logs: CompletionMap = {};
  try {
    const monthsQuery = query(
      collection(db, 'users', uid, 'months'),
      where('userId', '==', uid),
      limit(24)
    );
    const snap = await getDocs(monthsQuery);
    const monthDocs = snap.docs.map((docSnap) => {
      const d = docSnap.data();
      return { entries: (d.entries || {}) as CompletionMap };
    });
    logs = mergeMonthDocsIntoLogs(monthDocs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, monthsPath);
  }

  return { profileExists, preferences, habits, logs };
}

export async function createHabitRemote(uid: string, habit: Habit): Promise<void> {
  const path = `users/${uid}/habits/${habit.id}`;
  try {
    await setDoc(doc(db, 'users', uid, 'habits', habit.id), {
      id: habit.id,
      userId: uid,
      title: habit.title.trim().slice(0, MAX_HABIT_TITLE_LENGTH),
      category: habit.category,
      goalType: habit.goalType,
      targetPerPeriod: habit.targetPerPeriod,
      unit: habit.unit.trim().slice(0, MAX_UNIT_LENGTH) || 'check-in',
      color: habit.color,
      archived: Boolean(habit.archived),
      sortOrder: Math.min(MAX_SORT_ORDER, Math.max(0, Math.round(habit.sortOrder))),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateHabitRemote(uid: string, habit: Habit): Promise<void> {
  const path = `users/${uid}/habits/${habit.id}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'habits', habit.id), {
      title: habit.title.trim().slice(0, MAX_HABIT_TITLE_LENGTH),
      category: habit.category,
      goalType: habit.goalType,
      targetPerPeriod: habit.targetPerPeriod,
      unit: habit.unit.trim().slice(0, MAX_UNIT_LENGTH) || 'check-in',
      color: habit.color,
      archived: Boolean(habit.archived),
      sortOrder: Math.min(MAX_SORT_ORDER, Math.max(0, Math.round(habit.sortOrder))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteHabitRemote(uid: string, habitId: string): Promise<void> {
  const path = `users/${uid}/habits/${habitId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'habits', habitId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveMonthLogRemote(
  uid: string,
  monthKey: string,
  entries: CompletionMap
): Promise<void> {
  const path = `users/${uid}/months/${monthKey}`;
  try {
    await setDoc(doc(db, 'users', uid, 'months', monthKey), {
      monthKey,
      userId: uid,
      entries,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function importWorkspaceToCloud(
  uid: string,
  displayName: string,
  preferences: UserPreferences,
  habits: Habit[],
  logs: CompletionMap
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await ensureUserProfile(uid, displayName, preferences);
    const batch = writeBatch(db);

    for (const habit of habits.slice(0, 50)) {
      const ref = doc(db, 'users', uid, 'habits', habit.id);
      batch.set(ref, {
        id: habit.id,
        userId: uid,
        title: habit.title.trim().slice(0, MAX_HABIT_TITLE_LENGTH),
        category: habit.category,
        goalType: habit.goalType,
        targetPerPeriod: habit.targetPerPeriod,
        unit: habit.unit.trim().slice(0, MAX_UNIT_LENGTH) || 'check-in',
        color: habit.color,
        archived: Boolean(habit.archived),
        sortOrder: Math.min(MAX_SORT_ORDER, Math.max(0, Math.round(habit.sortOrder))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    const monthly = groupLogsByMonth(logs);
    const monthEntries = Object.entries(monthly).sort().slice(-14);
    for (const [monthKey, entries] of monthEntries) {
      const ref = doc(db, 'users', uid, 'months', monthKey);
      batch.set(ref, {
        monthKey,
        userId: uid,
        entries,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
