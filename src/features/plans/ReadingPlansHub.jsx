/**
 * Reading Plans Hub — Orchestrates online-first catalog sync (Firestore + R2),
 * offline plan bundle caching, 4 landing tabs, Plan Overview (2A/2B),
 * 3-step Reader, and Day/Plan Completion screens.
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchPlansCatalog,
  getCachedPlansCatalogSnapshot,
  resolvePlanLocale,
} from './plansCatalogService';
import { ensurePlanDownloaded, readCachedPlanPayload } from './planDownloadManager';
import {
  cancelPlanRemindersNative,
  completePlanDayState,
  loadPlansState,
  restartPlanState,
  savePlansState,
  schedulePlanReminderNative,
  setPlanDayNoteState,
  setReaderPrefsState,
  setStepCheckedState,
  shiftPlanToToday,
  startOrResumePlanState,
  stopPlanState,
  toggleSavedPlanState,
} from './plansStorage';
import PlansLandingView from './PlansLandingView';
import PlanOverviewView from './PlanOverviewView';
import PlanReaderView from './PlanReaderView';
import PlanCompletionView from './PlanCompletionView';

const ReadingPlansHub = ({ isOpen, initialPlanId = null, initialLandingTab = null, onClose, onReadVerseInBible }) => {
  const [plansState, setPlansState] = useState(() => loadPlansState());
  const [catalog, setCatalog] = useState(() => getCachedPlansCatalogSnapshot());
  const [isRefreshingCatalog, setIsRefreshingCatalog] = useState(false);

  // Navigation stack state inside the hub
  const [view, setView] = useState('landing'); // 'landing' | 'overview' | 'reader' | 'completion'
  const [landingTab, setLandingTab] = useState(() =>
    Object.values(loadPlansState().activePlans || {}).some((e) => e?.started) ? 'my' : 'find'
  );
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [selectedDay, setSelectedDay] = useState(1);
  const [readerStep, setReaderStep] = useState(1);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [completionInfo, setCompletionInfo] = useState(null);

  // Cached downloaded plan payloads keyed by `${planId}_${lang}`
  const [payloadMap, setPayloadMap] = useState({});
  const [downloadingKey, setDownloadingKey] = useState(null);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadError, setDownloadError] = useState('');

  // Sync catalog + load state when opened
  useEffect(() => {
    if (!isOpen) return;
    const latest = loadPlansState();
    setPlansState(latest);

    let alive = true;
    fetchPlansCatalog({ forceRefresh: false }).then((snap) => {
      if (alive && snap) setCatalog(snap);
    });

    if (initialPlanId) {
      setSelectedPlanId(initialPlanId);
      const entry = latest.activePlans?.[initialPlanId];
      setSelectedDay(Math.max(1, Number(entry?.currentDay || 1)));
      setView('overview');
    } else {
      setView('landing');
      if (initialLandingTab === 'find' || initialLandingTab === 'my') {
        setLandingTab(initialLandingTab);
      } else {
        const hasActive = Object.values(latest.activePlans || {}).some((e) => e?.started);
        setLandingTab(hasActive ? 'my' : 'find');
      }
    }

    return () => {
      alive = false;
    };
  }, [isOpen, initialPlanId, initialLandingTab]);

  const [isAppLight, setIsAppLight] = useState(
    () =>
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-mode') === 'light'
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    const syncMode = () => {
      setIsAppLight(document.documentElement.getAttribute('data-mode') === 'light');
    };
    syncMode();
    const observer = new MutationObserver(syncMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode'],
    });
    return () => observer.disconnect();
  }, []);

  const rawSelectedPlan = useMemo(
    () => (catalog?.plansList || []).find((p) => p.id === selectedPlanId) || null,
    [catalog?.plansList, selectedPlanId]
  );

  const selectedPlanEntry = selectedPlanId ? plansState.activePlans?.[selectedPlanId] || null : null;

  const resolvedSelectedPlan = useMemo(() => {
    if (!rawSelectedPlan) return null;
    const loc = resolvePlanLocale(rawSelectedPlan, selectedPlanEntry?.preferredLanguage);
    return { ...rawSelectedPlan, ...loc };
  }, [rawSelectedPlan, selectedPlanEntry?.preferredLanguage]);

  const payloadKey = resolvedSelectedPlan
    ? `${resolvedSelectedPlan.id}_${resolvedSelectedPlan.language}`
    : null;
  const activePayload = payloadKey ? payloadMap[payloadKey] || null : null;

  const loadOrDownloadPlanBundle = useCallback(async (rawPlan, preferredLang, allowNetwork = true) => {
    if (!rawPlan) return null;
    const loc = resolvePlanLocale(rawPlan, preferredLang);
    const key = `${rawPlan.id}_${loc.language}`;

    // Try fast local cache first
    const cached = await readCachedPlanPayload(rawPlan.id, loc.language);
    if (cached) {
      setPayloadMap((prev) => ({ ...prev, [key]: cached }));
      setDownloadError('');
      return cached;
    }

    if (!allowNetwork) return null;

    setDownloadingKey(key);
    setDownloadProgress(5);
    setDownloadError('');
    try {
      const payload = await ensurePlanDownloaded(rawPlan, loc.language, {
        onProgress: (p) => setDownloadProgress(p),
      });
      setPayloadMap((prev) => ({ ...prev, [key]: payload }));
      setDownloadError('');
      return payload;
    } catch (err) {
      setDownloadError(err?.message || 'Unable to download reading plan. Check internet connection.');
      return null;
    } finally {
      setDownloadingKey(null);
      setDownloadProgress(0);
    }
  }, []);

  // Preload cached payload whenever an active plan overview is open
  useEffect(() => {
    if (!isOpen || !rawSelectedPlan || view === 'landing') return;
    if (selectedPlanEntry?.started && !activePayload) {
      loadOrDownloadPlanBundle(rawSelectedPlan, selectedPlanEntry.preferredLanguage, true);
    }
  }, [
    isOpen,
    view,
    rawSelectedPlan,
    selectedPlanEntry?.started,
    selectedPlanEntry?.preferredLanguage,
    activePayload,
    loadOrDownloadPlanBundle,
  ]);

  // Android back button integration
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleAppBack = (e) => {
      e.preventDefault();
      if (view === 'completion') {
        setView('landing');
        setLandingTab('my');
        setCompletionInfo(null);
      } else if (view === 'reader') {
        setIsPreviewMode(false);
        setView('overview');
      } else if (view === 'overview') {
        setView('landing');
      } else {
        onClose?.();
      }
    };
    window.addEventListener('app:back_requested', handleAppBack);
    return () => window.removeEventListener('app:back_requested', handleAppBack);
  }, [isOpen, view, onClose]);

  const handleRefreshCatalog = async () => {
    setIsRefreshingCatalog(true);
    try {
      const snap = await fetchPlansCatalog({ forceRefresh: true });
      if (snap) setCatalog(snap);
    } finally {
      setIsRefreshingCatalog(false);
    }
  };

  const handleOpenPlanOverview = (planId) => {
    const raw = (catalog?.plansList || []).find((p) => p.id === planId);
    const entry = plansState.activePlans?.[planId];
    setSelectedPlanId(planId);
    setSelectedDay(Math.max(1, Number(entry?.currentDay || 1)));
    setDownloadError('');
    setIsPreviewMode(false);
    setView('overview');
    if (raw && entry?.started) {
      loadOrDownloadPlanBundle(raw, entry.preferredLanguage, false);
    }
  };

  const handleContinueDay = async (planId, dayNum) => {
    const raw = (catalog?.plansList || []).find((p) => p.id === planId);
    const entry = plansState.activePlans?.[planId];
    const targetDay = Math.max(1, Number(dayNum || entry?.currentDay || 1));
    setSelectedPlanId(planId);
    setSelectedDay(targetDay);
    setIsPreviewMode(false);
    setDownloadError('');

    if (raw) {
      const loaded = await loadOrDownloadPlanBundle(raw, entry?.preferredLanguage, true);
      if (loaded) {
        setReaderStep(1);
        setView('reader');
        return;
      }
    }
    setView('overview');
  };

  const handleStartPlan = async (planId) => {
    const raw = (catalog?.plansList || []).find((p) => p.id === planId);
    if (!raw) return;
    setSelectedPlanId(planId);
    const preferredLang = raw.defaultLanguage || 'en';
    const nextState = startOrResumePlanState(plansState, planId, preferredLang);
    setPlansState(nextState);
    setSelectedDay(Math.max(1, Number(nextState.activePlans[planId]?.currentDay || 1)));
    setIsPreviewMode(false);
    setView('overview');
    await loadOrDownloadPlanBundle(raw, preferredLang, true);
  };

  const handleToggleSaved = (planId) => {
    const { state } = toggleSavedPlanState(plansState, planId);
    setPlansState(state);
  };

  const handleOpenStep = async (stepNum) => {
    if (!rawSelectedPlan) return;
    setIsPreviewMode(false);
    if (!activePayload) {
      const loaded = await loadOrDownloadPlanBundle(
        rawSelectedPlan,
        selectedPlanEntry?.preferredLanguage,
        true
      );
      if (!loaded) return;
    }
    setReaderStep(stepNum);
    setView('reader');
  };

  const handlePreviewDay1 = () => {
    if (!resolvedSelectedPlan?.sampleDay1) return;
    setSelectedDay(1);
    setIsPreviewMode(true);
    setReaderStep(1);
    setView('reader');
  };

  const handleCompleteDay = (dayNum) => {
    if (!resolvedSelectedPlan) return;
    const { state: nextState, justFinishedPlan } = completePlanDayState(
      plansState,
      resolvedSelectedPlan,
      dayNum
    );
    setPlansState(nextState);
    const completedCount = (nextState.activePlans?.[resolvedSelectedPlan.id]?.completedDays || []).length;
    setCompletionInfo({
      dayNumber: dayNum,
      completedCount,
      isPlanFinished: justFinishedPlan,
    });
    setView('completion');
  };

  const handleUpdateReminder = async (rem) => {
    if (!resolvedSelectedPlan) return;
    const entry = plansState.activePlans?.[resolvedSelectedPlan.id];
    if (!entry) return;
    const next = savePlansState({
      ...plansState,
      activePlans: {
        ...plansState.activePlans,
        [resolvedSelectedPlan.id]: {
          ...entry,
          reminder: rem,
        },
      },
    });
    setPlansState(next);
    if (rem.enabled) {
      await schedulePlanReminderNative(resolvedSelectedPlan.title, rem.hour, rem.minute);
    } else {
      await cancelPlanRemindersNative();
    }
  };

  const handleChangePlanLanguage = async (nextLang) => {
    if (!rawSelectedPlan || !selectedPlanEntry) return;
    const next = savePlansState({
      ...plansState,
      activePlans: {
        ...plansState.activePlans,
        [rawSelectedPlan.id]: {
          ...selectedPlanEntry,
          preferredLanguage: nextLang,
        },
      },
    });
    setPlansState(next);
    await loadOrDownloadPlanBundle(rawSelectedPlan, nextLang, true);
  };

  const currentDayObj = lookupPlanDay(activePayload, selectedDay, resolvedSelectedPlan);
  const nextDayObj =
    resolvedSelectedPlan && completionInfo && completionInfo.dayNumber < resolvedSelectedPlan.daysTotal
      ? activePayload?.days?.find((d) => Number(d.day) === completionInfo.dayNumber + 1) || null
      : null;

  if (!isOpen) return null;

  const readerPaperAttr =
    view === 'reader'
      ? isAppLight
        ? plansState.readerPrefs?.lightPaper || 'light'
        : plansState.readerPrefs?.darkPaper || 'dark'
      : undefined;

  return (
    <div
      className={`fixed inset-0 ${view === 'landing' ? 'z-50' : 'z-[120]'} fc-plans-scope flex flex-col`}
      data-paper={readerPaperAttr}
    >
      {view === 'landing' && (
        <PlansLandingView
          catalog={catalog}
          plansState={plansState}
          activeTab={landingTab}
          onTabChange={setLandingTab}
          onBack={onClose}
          onOpenPlanOverview={handleOpenPlanOverview}
          onContinueDay={handleContinueDay}
          onStartPlan={handleStartPlan}
          onToggleSaved={handleToggleSaved}
          onRestartPlan={(pid) => {
            const raw = (catalog?.plansList || []).find((p) => p.id === pid);
            const next = restartPlanState(plansState, pid, raw?.defaultLanguage || 'en');
            setPlansState(next);
            setSelectedPlanId(pid);
            setSelectedDay(1);
            setView('overview');
            if (raw) loadOrDownloadPlanBundle(raw, raw.defaultLanguage || 'en', true);
          }}
          onRefreshCatalog={handleRefreshCatalog}
          isRefreshingCatalog={isRefreshingCatalog}
          onUpdateState={setPlansState}
        />
      )}

      {view === 'overview' && resolvedSelectedPlan && (
        <PlanOverviewView
          plan={resolvedSelectedPlan}
          planEntry={selectedPlanEntry}
          planPayload={activePayload}
          isSaved={(plansState.savedIds || []).includes(resolvedSelectedPlan.id)}
          isDownloading={downloadingKey === payloadKey}
          downloadProgress={downloadProgress}
          downloadError={downloadError}
          selectedDay={selectedDay}
          onSelectDay={setSelectedDay}
          onBack={() => setView('landing')}
          onStartPlan={handleStartPlan}
          onToggleSaved={handleToggleSaved}
          onCatchUp={() => {
            const next = shiftPlanToToday(
              plansState,
              resolvedSelectedPlan.id,
              resolvedSelectedPlan.daysTotal
            );
            setPlansState(next);
            setSelectedDay(next.activePlans[resolvedSelectedPlan.id]?.currentDay || 1);
          }}
          onOpenStep={handleOpenStep}
          onPreviewDay1={handlePreviewDay1}
          onToggleStepCheck={(dayNum, stepKey, checked) => {
            const { state: nextState, justFinishedPlan } = setStepCheckedState(
              plansState,
              resolvedSelectedPlan,
              dayNum,
              stepKey,
              checked,
              resolvedSelectedPlan.daysTotal
            );
            setPlansState(nextState);
            if (justFinishedPlan) {
              const completedCount = (
                nextState.activePlans?.[resolvedSelectedPlan.id]?.completedDays || []
              ).length;
              setCompletionInfo({
                dayNumber: dayNum,
                completedCount,
                isPlanFinished: true,
              });
              setView('completion');
            }
          }}
          onUpdateReminder={handleUpdateReminder}
          onChangePlanLanguage={handleChangePlanLanguage}
          onRestartPlan={() => {
            const next = restartPlanState(
              plansState,
              resolvedSelectedPlan.id,
              resolvedSelectedPlan.language
            );
            setPlansState(next);
            setSelectedDay(1);
          }}
          onStopPlan={() => {
            const next = stopPlanState(plansState, resolvedSelectedPlan.id);
            setPlansState(next);
            setView('landing');
            setLandingTab('find');
          }}
          onRetryDownload={() =>
            loadOrDownloadPlanBundle(rawSelectedPlan, resolvedSelectedPlan.language, true)
          }
        />
      )}

      {view === 'reader' && resolvedSelectedPlan && (
        <PlanReaderView
          plan={resolvedSelectedPlan}
          dayObj={currentDayObj}
          dayNumber={selectedDay}
          stepNumber={readerStep}
          isPreviewMode={isPreviewMode}
          isAlreadyCompleted={(selectedPlanEntry?.completedDays || []).includes(selectedDay)}
          savedNoteText={plansState.notesByPlanDay?.[`${resolvedSelectedPlan.id}:${selectedDay}`]?.text || ''}
          readerPrefs={plansState.readerPrefs}
          onChangeReaderPrefs={(patch) => setPlansState(setReaderPrefsState(plansState, patch))}
          onChangeStep={setReaderStep}
          onBack={() => {
            setIsPreviewMode(false);
            setView('overview');
          }}
          onMarkStepDone={(dayNum, stepKey) => {
            const { state: nextState } = setStepCheckedState(
              plansState,
              resolvedSelectedPlan,
              dayNum,
              stepKey,
              true,
              resolvedSelectedPlan.daysTotal
            );
            setPlansState(nextState);
          }}
          onSaveNote={(dayNum, text, dayTitle) =>
            setPlansState(setPlanDayNoteState(plansState, resolvedSelectedPlan.id, dayNum, text, dayTitle))
          }
          onCompleteDay={handleCompleteDay}
          onStartFromPreview={() => handleStartPlan(resolvedSelectedPlan.id)}
          onReadVerseInBible={(ref) => {
            onClose?.();
            onReadVerseInBible?.(ref);
          }}
        />
      )}

      {view === 'completion' && resolvedSelectedPlan && completionInfo && (
        <PlanCompletionView
          plan={resolvedSelectedPlan}
          dayNumber={completionInfo.dayNumber}
          completedCount={completionInfo.completedCount}
          isPlanFinished={completionInfo.isPlanFinished}
          nextDayObj={nextDayObj}
          plansState={plansState}
          onUpdateState={setPlansState}
          onBackToMyPlans={() => {
            setCompletionInfo(null);
            setLandingTab('my');
            setView('landing');
          }}
          onExploreMorePlans={() => {
            setCompletionInfo(null);
            setLandingTab('find');
            setView('landing');
          }}
        />
      )}
    </div>
  );
};

function lookupPlanDay(activePayload, selectedDay, resolvedPlan) {
  const found = activePayload?.days?.find((d) => Number(d.day) === Number(selectedDay));
  if (found) return found;
  if (Number(selectedDay) === 1 && resolvedPlan?.sampleDay1) return resolvedPlan.sampleDay1;
  return {
    day: selectedDay,
    title: `Day ${selectedDay}`,
    readTime: '4 min read',
    devotional: [],
    passages: [],
  };
}

export default ReadingPlansHub;
