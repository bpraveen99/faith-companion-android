/**
 * Reading Plans local persistence, calendar pacing, selective reminders, and
 * guest-friendly Firestore plan rating/feedback submission.
 *
 * Storage schema (localStorage key: 'fc_reading_plans_progress'):
 * {
 *   version: 2,
 *   activePlans: {
 *     [planId]: {
 *       started: boolean,
 *       startedDate: 'YYYY-MM-DD',
 *       preferredLanguage: 'en' | ...,
 *       currentDay: number,
 *       completedDays: number[],
 *       checkedSteps: { [dayNumber]: { devotional?: boolean, scripture?: boolean, reflection?: boolean } },
 *       reminder: { enabled: boolean, hour: number, minute: number },
 *     }
 *   },
 *   savedIds: string[],
 *   completedArchive: {
 *     [planId]: {
 *       finishedAt: string (ISO),
 *       timesCompleted: number,
 *       daysTotal: number,
 *       titleSnapshot?: string,
 *       coverUrlSnapshot?: string,
 *       rating?: number (1..5),
 *       tags?: string[],
 *       feedback?: string,
 *       ratedAt?: string (ISO),
 *       feedbackSynced?: boolean,
 *     }
 *   },
 *   notesByPlanDay: {
 *     [`${planId}:${dayNumber}`]: { text: string, updatedAt: string (ISO), title?: string }
 *   },
 *   readerPrefs: {
 *     paper: 'auto' | 'light' | 'parchment' | 'dark',
 *     fontScale: 'sm' | 'md' | 'lg',
 *   }
 * }
 */
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { signInAnonymously } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../../config/firebase';

export const PLANS_STORAGE_KEY = 'fc_reading_plans_progress';
const PLAN_NOTIF_BASE_ID = 2000;
const PLAN_NOTIF_DAYS_AHEAD = 14;

export const getTodayDateKey = (date = new Date()) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const addDaysToDateKey = (dateKey, offsetDays) => {
  const [y, m, d] = String(dateKey || getTodayDateKey())
    .split('-')
    .map((n) => parseInt(n, 10));
  const dt = new Date(y, (m || 1) - 1, (d || 1) + offsetDays);
  return getTodayDateKey(dt);
};

export const formatShortCalendarDate = (dateKey) => {
  if (!dateKey) return '';
  const [y, m, d] = String(dateKey).split('-').map((n) => parseInt(n, 10));
  if (!y || !m || !d) return '';
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

export const daysBetweenDateKeys = (fromKey, toKey = getTodayDateKey()) => {
  const [fy, fm, fd] = String(fromKey || toKey).split('-').map((n) => parseInt(n, 10));
  const [ty, tm, td] = String(toKey).split('-').map((n) => parseInt(n, 10));
  const fromUtc = Date.UTC(fy, (fm || 1) - 1, fd || 1);
  const toUtc = Date.UTC(ty, (tm || 1) - 1, td || 1);
  return Math.round((toUtc - fromUtc) / 86400000);
};

const createEmptyState = () => ({
  version: 2,
  activePlans: {},
  savedIds: [],
  completedArchive: {},
  notesByPlanDay: {},
  readerPrefs: {
    lightPaper: 'light',
    darkPaper: 'dark',
    fontSize: 16,
  },
});

export const loadPlansState = () => {
  try {
    const raw = localStorage.getItem(PLANS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 2 && parsed.activePlans && typeof parsed.activePlans === 'object') {
        const prevPrefs = parsed.readerPrefs || {};
        const migratedLight =
          prevPrefs.lightPaper ||
          (prevPrefs.paper === 'parchment' ? 'parchment' : 'light');
        const migratedDark =
          prevPrefs.darkPaper ||
          (prevPrefs.paper === 'midnight' ? 'midnight' : 'dark');
        return {
          ...createEmptyState(),
          ...parsed,
          activePlans: parsed.activePlans || {},
          savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
          completedArchive: parsed.completedArchive || {},
          notesByPlanDay: parsed.notesByPlanDay || {},
          readerPrefs: {
            lightPaper: migratedLight,
            darkPaper: migratedDark,
            fontSize: 16,
            ...prevPrefs,
          },
        };
      }
      // Reset any pre-release flat v1 object cleanly
      const fresh = createEmptyState();
      localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
  } catch {
    // Ignore storage read errors
  }
  return createEmptyState();
};

export const savePlansState = (nextState) => {
  try {
    localStorage.setItem(PLANS_STORAGE_KEY, JSON.stringify(nextState));
    window.dispatchEvent(new CustomEvent('fc:plans_updated'));
  } catch {
    // Ignore quota errors
  }
  return nextState;
};

/**
 * Compute scheduled calendar pacing for an active plan.
 * Returns { expectedDayToday, nextUnreadDay, missedDaysCount, isBehind }.
 */
export const computePlanScheduleStats = (planEntry, daysTotal) => {
  if (!planEntry?.started) {
    return { expectedDayToday: 1, nextUnreadDay: 1, missedDaysCount: 0, isBehind: false };
  }
  const completedSet = new Set(planEntry.completedDays || []);
  let nextUnreadDay = daysTotal;
  for (let d = 1; d <= daysTotal; d += 1) {
    if (!completedSet.has(d)) {
      nextUnreadDay = d;
      break;
    }
  }
  if (completedSet.size >= daysTotal) {
    return { expectedDayToday: daysTotal, nextUnreadDay: daysTotal, missedDaysCount: 0, isBehind: false };
  }

  const elapsedDays = Math.max(0, daysBetweenDateKeys(planEntry.startedDate, getTodayDateKey()));
  const expectedDayToday = Math.min(daysTotal, elapsedDays + 1);
  let missedDaysCount = 0;
  for (let d = 1; d < expectedDayToday; d += 1) {
    if (!completedSet.has(d)) missedDaysCount += 1;
  }

  return {
    expectedDayToday,
    nextUnreadDay,
    missedDaysCount,
    isBehind: missedDaysCount >= 1 && nextUnreadDay < expectedDayToday,
  };
};

/**
 * Shifts startedDate forward so the next unread day falls on Today ("Catch Me Up").
 */
export const shiftPlanToToday = (state, planId, daysTotal) => {
  const entry = state.activePlans?.[planId];
  if (!entry) return state;
  const { nextUnreadDay } = computePlanScheduleStats(entry, daysTotal);
  const newStartedDate = addDaysToDateKey(getTodayDateKey(), -(nextUnreadDay - 1));
  return savePlansState({
    ...state,
    activePlans: {
      ...state.activePlans,
      [planId]: {
        ...entry,
        startedDate: newStartedDate,
        currentDay: nextUnreadDay,
      },
    },
  });
};

export const startOrResumePlanState = (state, planId, lang = 'en') => {
  const existing = state.activePlans?.[planId];
  const nextActive = {
    ...(state.activePlans || {}),
    [planId]: {
      started: true,
      startedDate: existing?.startedDate || getTodayDateKey(),
      preferredLanguage: lang || existing?.preferredLanguage || 'en',
      currentDay: Math.max(1, Number(existing?.currentDay || 1)),
      completedDays: Array.isArray(existing?.completedDays) ? existing.completedDays : [],
      checkedSteps: existing?.checkedSteps || {},
      reminder: existing?.reminder || { enabled: false, hour: 7, minute: 0 },
    },
  };
  // Automatically unsave from "Saved" queue when started? Keep Saved toggle explicit OR remove from Saved so My Plans / Saved stay distinct
  const nextSaved = (state.savedIds || []).filter((id) => id !== planId);
  return savePlansState({
    ...state,
    activePlans: nextActive,
    savedIds: nextSaved,
  });
};

export const restartPlanState = (state, planId, lang = 'en') => {
  const existing = state.activePlans?.[planId];
  return savePlansState({
    ...state,
    activePlans: {
      ...(state.activePlans || {}),
      [planId]: {
        started: true,
        startedDate: getTodayDateKey(),
        preferredLanguage: lang || existing?.preferredLanguage || 'en',
        currentDay: 1,
        completedDays: [],
        checkedSteps: {},
        reminder: existing?.reminder || { enabled: false, hour: 7, minute: 0 },
      },
    },
  });
};

export const stopPlanState = (state, planId) => {
  const nextActive = { ...(state.activePlans || {}) };
  delete nextActive[planId];
  return savePlansState({
    ...state,
    activePlans: nextActive,
  });
};

export const toggleSavedPlanState = (state, planId) => {
  const list = state.savedIds || [];
  const exists = list.includes(planId);
  const nextSaved = exists ? list.filter((id) => id !== planId) : [planId, ...list];
  const nextState = savePlansState({
    ...state,
    savedIds: nextSaved,
  });
  return { state: nextState, saved: !exists };
};

const findNextUnreadDay = (completedSet, daysTotal) => {
  const total = Math.max(1, Number(daysTotal || 1));
  for (let d = 1; d <= total; d += 1) {
    if (!completedSet.has(d)) return d;
  }
  return total;
};

const applyArchiveOnFinish = (completedArchive, plan, daysTotal) => {
  const prevArch = completedArchive?.[plan.id];
  return {
    ...(completedArchive || {}),
    [plan.id]: {
      ...(prevArch || {}),
      finishedAt: new Date().toISOString(),
      timesCompleted: (prevArch?.timesCompleted || 0) + 1,
      daysTotal,
      titleSnapshot: plan.title || prevArch?.titleSnapshot,
      coverUrlSnapshot: plan.coverUrl || prevArch?.coverUrlSnapshot,
    },
  };
};

export const setStepCheckedState = (
  state,
  planOrId,
  dayNumber,
  stepKey,
  checked = true,
  daysTotalOverride = null
) => {
  const planObj = typeof planOrId === 'object' && planOrId ? planOrId : { id: planOrId };
  const planId = planObj.id;
  const entry = state.activePlans?.[planId];
  if (!entry) return { state, justCompletedDay: false, justFinishedPlan: false };

  const daysTotal = Math.max(
    1,
    Number(daysTotalOverride || planObj.daysTotal || entry.currentDay || dayNumber || 1)
  );
  const prevDaySteps = entry.checkedSteps?.[dayNumber] || {};
  const nextDaySteps = {
    ...prevDaySteps,
    [stepKey]: checked,
  };

  const completedSet = new Set(entry.completedDays || []);
  const wasDayCompleted = completedSet.has(dayNumber);
  const wasPlanFinished = completedSet.size >= daysTotal;
  const allThreeDone =
    Boolean(nextDaySteps.devotional) &&
    Boolean(nextDaySteps.scripture) &&
    Boolean(nextDaySteps.reflection);

  if (!checked) {
    completedSet.delete(dayNumber);
  } else if (allThreeDone) {
    completedSet.add(dayNumber);
  }

  const completedDays = Array.from(completedSet).sort((a, b) => a - b);
  const nextCurrentDay = findNextUnreadDay(completedSet, daysTotal);
  const justCompletedDay = Boolean(checked && allThreeDone && !wasDayCompleted);
  const justFinishedPlan = Boolean(checked && allThreeDone && !wasPlanFinished && completedDays.length >= daysTotal);

  const nextArchive = justFinishedPlan
    ? applyArchiveOnFinish(state.completedArchive, planObj, daysTotal)
    : state.completedArchive || {};

  const nextState = savePlansState({
    ...state,
    activePlans: {
      ...state.activePlans,
      [planId]: {
        ...entry,
        currentDay: nextCurrentDay,
        completedDays,
        checkedSteps: {
          ...(entry.checkedSteps || {}),
          [dayNumber]: nextDaySteps,
        },
      },
    },
    completedArchive: nextArchive,
  });

  return { state: nextState, justCompletedDay, justFinishedPlan };
};

export const setPlanDayNoteState = (state, planId, dayNumber, text, dayTitle = '') => {
  const key = `${planId}:${dayNumber}`;
  const trimmed = String(text || '');
  const nextNotes = { ...(state.notesByPlanDay || {}) };
  if (!trimmed.trim()) {
    delete nextNotes[key];
  } else {
    nextNotes[key] = {
      text: trimmed,
      updatedAt: new Date().toISOString(),
      title: dayTitle || nextNotes[key]?.title || `Day ${dayNumber}`,
    };
  }
  return savePlansState({
    ...state,
    notesByPlanDay: nextNotes,
  });
};

export const completePlanDayState = (state, plan, dayNumber) => {
  const planId = plan.id;
  const daysTotal = Number(plan.daysTotal || 1);
  const entry = state.activePlans?.[planId];
  if (!entry) return { state, justFinishedPlan: false };

  const completedSet = new Set(entry.completedDays || []);
  completedSet.add(dayNumber);
  const completedDays = Array.from(completedSet).sort((a, b) => a - b);

  // Determine next unread day
  const nextDay = findNextUnreadDay(completedSet, daysTotal);

  const prevDaySteps = entry.checkedSteps?.[dayNumber] || {};
  const justFinishedPlan = completedDays.length >= daysTotal;

  const nextArchive = justFinishedPlan
    ? applyArchiveOnFinish(state.completedArchive, plan, daysTotal)
    : state.completedArchive || {};

  const nextState = savePlansState({
    ...state,
    activePlans: {
      ...state.activePlans,
      [planId]: {
        ...entry,
        currentDay: nextDay,
        completedDays,
        checkedSteps: {
          ...(entry.checkedSteps || {}),
          [dayNumber]: {
            ...prevDaySteps,
            devotional: true,
            scripture: true,
            reflection: true,
          },
        },
      },
    },
    completedArchive: nextArchive,
  });

  return { state: nextState, justFinishedPlan };
};

export const updatePlanArchiveRatingLocal = (state, planId, { rating, tags = [], feedback = '', feedbackSynced = false }) => {
  const prev = state.completedArchive?.[planId] || {};
  return savePlansState({
    ...state,
    completedArchive: {
      ...(state.completedArchive || {}),
      [planId]: {
        ...prev,
        rating,
        tags,
        feedback,
        ratedAt: new Date().toISOString(),
        feedbackSynced,
      },
    },
  });
};

export const setReaderPrefsState = (state, patch) =>
  savePlansState({
    ...state,
    readerPrefs: {
      ...(state.readerPrefs || { lightPaper: 'light', darkPaper: 'dark', fontSize: 16 }),
      ...patch,
    },
  });

/**
 * Guest-friendly Firestore feedback submission.
 * Ensures an anonymous Firebase UID exists (unless user is already signed in),
 * then writes to planFeedback/{planId}_{uid} matching Firestore security rules.
 */
export const submitPlanFeedbackRemote = async ({
  planId,
  language = 'en',
  rating,
  tags = [],
  feedback = '',
  daysTotal = 0,
}) => {
  const cleanRating = Math.min(5, Math.max(1, Math.round(Number(rating || 0))));
  if (!cleanRating || !planId) {
    throw new Error('Rating between 1 and 5 is required.');
  }

  let user = auth.currentUser;
  if (!user) {
    const cred = await signInAnonymously(auth);
    user = cred.user;
  }
  if (!user?.uid) {
    throw new Error('Unable to authenticate guest feedback.');
  }

  const cleanTags = Array.isArray(tags) ? tags.slice(0, 6).map((t) => String(t).slice(0, 40)) : [];
  const cleanFeedback = String(feedback || '').trim().slice(0, 500);

  const docRef = doc(db, 'planFeedback', `${planId}_${user.uid}`);
  await setDoc(
    docRef,
    {
      planId,
      language,
      uid: user.uid,
      isAnonymous: Boolean(user.isAnonymous),
      rating: cleanRating,
      tags: cleanTags,
      feedback: cleanFeedback,
      daysTotal: Number(daysTotal || 0),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  return { uid: user.uid };
};

/**
 * Selective local notification scheduling for Reading Plan daily reminders.
 * Uses IDs >= 2000 so it never clears or collides with Daily Verse reminders (100..113).
 */
export const cancelPlanRemindersNative = async () => {
  if (!Capacitor.isNativePlatform()) return;
  try {
    const pending = await LocalNotifications.getPending();
    const toCancel = (pending?.notifications || [])
      .filter((n) => Number(n.id) >= PLAN_NOTIF_BASE_ID && Number(n.id) < 3000)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }
  } catch {
    // Ignore native cancel failures
  }
};

export const schedulePlanReminderNative = async (planTitle, hour = 7, minute = 0) => {
  if (!Capacitor.isNativePlatform()) return { scheduled: true, simulated: true };

  let perm = await LocalNotifications.checkPermissions();
  if (perm.display !== 'granted') {
    perm = await LocalNotifications.requestPermissions();
  }
  if (perm.display !== 'granted') {
    return { scheduled: false, permissionDenied: true };
  }

  await cancelPlanRemindersNative();

  const now = new Date();
  const notifications = [];
  for (let i = 0; i < PLAN_NOTIF_DAYS_AHEAD; i += 1) {
    const triggerAt = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + i,
      Number(hour),
      Number(minute),
      0
    );
    if (triggerAt.getTime() <= now.getTime() + 10000) {
      triggerAt.setDate(triggerAt.getDate() + 1);
    }
    notifications.push({
      id: PLAN_NOTIF_BASE_ID + i,
      title: `📖 ${planTitle || 'Reading Plan'}`,
      body: 'Your daily scripture reading and devotional are ready.',
      schedule: { at: triggerAt, allowWhileIdle: true },
      smallIcon: 'ic_stat_icon_config_sample',
    });
  }

  await LocalNotifications.schedule({ notifications });
  return { scheduled: true };
};
