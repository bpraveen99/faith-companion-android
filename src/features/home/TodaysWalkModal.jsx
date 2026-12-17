import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  classifyWalkStatus,
  computeRemainingSeconds,
  getDailyWalkPrompts,
  getPrivateReflection,
  getWalkProgress,
  readPrayerTimerState,
  savePrayerTimerState,
  savePrivateReflection,
  updateWalkStep,
} from './todaysWalkStorage';

const PRESET_MINUTES = [1, 3, 5];

const formatTimerDisplay = (totalSeconds) => {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
};

const getDynamicHeroSizing = (text = '', lang = 'en') => {
  const len = String(text || '').trim().length;
  if (lang === 'te') {
    if (len <= 115) return 'text-[20px] sm:text-[22px] leading-[1.72]';
    if (len <= 220) return 'text-[18px] sm:text-[20px] leading-[1.72]';
    return 'text-[16.5px] sm:text-[18px] leading-[1.7]';
  }
  if (len <= 105) return 'text-[23px] sm:text-[25px] leading-[1.38]';
  if (len <= 210) return 'text-[20px] sm:text-[22px] leading-[1.45]';
  return 'text-[17.5px] sm:text-[19px] leading-[1.52]';
};

const TodaysWalkModal = ({
  isOpen,
  onClose,
  dateKey,
  dateLabel,
  verseEntry,
  verseText,
  verseRef,
  translationShort,
  translationLanguage = 'en',
  installedTranslations = [],
  activeTranslationId,
  onSwitchTranslation,
  onManageTranslations,
  suspendBackHandler = false,
  backdrop,
  canOpenContext = true,
  contextBookLabel = '',
  onOpenChapterContext,
  onOpenVerseStudio,
  onProgressUpdated,
}) => {
  const [isLightMode, setIsLightMode] = useState(
    () =>
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-mode') === 'light'
  );
  const [step, setStep] = useState('read'); // 'read' | 'reflect' | 'pray' | 'summary'
  const [walkProgress, setWalkProgress] = useState(() => getWalkProgress(dateKey));
  const [reflectionDraft, setReflectionDraft] = useState('');
  const [showTrMenu, setShowTrMenu] = useState(false);

  // Timer state
  const [timerState, setTimerState] = useState(() => {
    const saved = readPrayerTimerState(dateKey);
    return (
      saved || {
        durationSec: 180,
        status: 'idle',
        deadlineMs: null,
        remainingSec: 180,
      }
    );
  });
  const [displaySec, setDisplaySec] = useState(() =>
    computeRemainingSeconds(readPrayerTimerState(dateKey))
  );

  const reflectionSaveTimerRef = useRef(null);
  const trMenuRef = useRef(null);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    const sync = () =>
      setIsLightMode(document.documentElement.getAttribute('data-mode') === 'light');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode'],
    });
    return () => obs.disconnect();
  }, []);

  // Rehydrate whenever opened or dateKey changes
  useEffect(() => {
    if (!isOpen || !dateKey) return;
    const prog = getWalkProgress(dateKey);
    setWalkProgress(prog);
    const overall = classifyWalkStatus(prog);
    if (overall === 'completed' || overall === 'finished') {
      setStep('summary');
    } else if (prog?.currentStep && ['read', 'reflect', 'pray'].includes(prog.currentStep)) {
      setStep(prog.currentStep);
    } else {
      setStep('read');
    }

    const savedRefl = getPrivateReflection(dateKey);
    setReflectionDraft(savedRefl?.text || '');

    const savedTimer = readPrayerTimerState(dateKey) || {
      durationSec: prog?.prayerDurationSec || 180,
      status: 'idle',
      deadlineMs: null,
      remainingSec: prog?.prayerDurationSec || 180,
    };
    setTimerState(savedTimer);
    setDisplaySec(computeRemainingSeconds(savedTimer));
    setShowTrMenu(false);
  }, [isOpen, dateKey]);

  // Background-safe timer tick & resume recomputation
  useEffect(() => {
    if (!isOpen || !dateKey) return undefined;
    const syncTimer = () => {
      if (timerState.status !== 'running') {
        setDisplaySec(computeRemainingSeconds(timerState));
        return;
      }
      const rem = computeRemainingSeconds(timerState, Date.now());
      setDisplaySec(rem);
      if (rem <= 0) {
        const doneState = {
          ...timerState,
          status: 'done',
          deadlineMs: null,
          remainingSec: 0,
        };
        setTimerState(doneState);
        savePrayerTimerState(dateKey, doneState);
      }
    };

    syncTimer();
    if (timerState.status !== 'running') return undefined;

    const interval = setInterval(syncTimer, 500);
    const onVisible = () => {
      if (document.visibilityState === 'visible') syncTimer();
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', syncTimer);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', syncTimer);
    };
  }, [isOpen, dateKey, timerState]);

  // Close translation menu on outside click
  useEffect(() => {
    if (!showTrMenu) return undefined;
    const onDocDown = (e) => {
      if (trMenuRef.current && !trMenuRef.current.contains(e.target)) {
        setShowTrMenu(false);
      }
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => document.removeEventListener('pointerdown', onDocDown);
  }, [showTrMenu]);

  // Hardware back support inside full-screen Walk
  useEffect(() => {
    if (!isOpen || suspendBackHandler) return undefined;
    const onBack = (e) => {
      if (e.defaultPrevented) return;
      e.preventDefault();
      if (showTrMenu) {
        setShowTrMenu(false);
      } else if (step === 'summary') {
        onClose?.();
      } else if (step === 'pray') {
        setStep('reflect');
      } else if (step === 'reflect') {
        setStep('read');
      } else {
        onClose?.();
      }
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, suspendBackHandler, step, showTrMenu, onClose]);

  const themeSourceText = useMemo(() => {
    if (translationLanguage === 'en' && verseText) return verseText;
    return verseEntry?.text || '';
  }, [translationLanguage, verseText, verseEntry?.text]);

  const {
    promptIndex,
    reflectionPrompt: activePrompt,
    prayerPrompt: activePrayerPrompt,
  } = useMemo(
    () =>
      getDailyWalkPrompts({
        dateKey,
        verseText: themeSourceText,
        canonicalId: verseEntry?.canonicalId || verseRef || '',
      }),
    [dateKey, themeSourceText, verseEntry?.canonicalId, verseRef]
  );

  const handleReflectionChange = (nextVal) => {
    setReflectionDraft(nextVal);
    clearTimeout(reflectionSaveTimerRef.current);
    reflectionSaveTimerRef.current = setTimeout(() => {
      savePrivateReflection(dateKey, {
        text: nextVal,
        promptText: activePrompt,
        verseRef,
      });
    }, 260);
  };

  const commitWalkUpdate = (payload) => {
    const next = updateWalkStep(dateKey, payload);
    setWalkProgress(next);
    onProgressUpdated?.(next);
    return next;
  };

  const flushReflectionNow = (textVal = reflectionDraft) => {
    clearTimeout(reflectionSaveTimerRef.current);
    savePrivateReflection(dateKey, {
      text: textVal,
      promptText: activePrompt,
      verseRef,
    });
  };

  const handleStepSelectTimerPreset = (minutes) => {
    const sec = minutes * 60;
    const next = {
      durationSec: sec,
      status: 'idle',
      deadlineMs: null,
      remainingSec: sec,
    };
    setTimerState(next);
    setDisplaySec(sec);
    savePrayerTimerState(dateKey, next);
    commitWalkUpdate({ prayerDurationSec: sec });
  };

  const handleTimerPrimary = () => {
    if (timerState.status === 'running') {
      const rem = computeRemainingSeconds(timerState, Date.now());
      const paused = {
        ...timerState,
        status: 'paused',
        deadlineMs: null,
        remainingSec: rem,
      };
      setTimerState(paused);
      setDisplaySec(rem);
      savePrayerTimerState(dateKey, paused);
      return;
    }

    const baseRem =
      timerState.status === 'done' || displaySec <= 0
        ? timerState.durationSec
        : displaySec;
    const running = {
      ...timerState,
      status: 'running',
      deadlineMs: Date.now() + baseRem * 1000,
      remainingSec: baseRem,
    };
    setTimerState(running);
    setDisplaySec(baseRem);
    savePrayerTimerState(dateKey, running);
  };

  const handleTimerReset = () => {
    const reset = {
      durationSec: timerState.durationSec,
      status: 'idle',
      deadlineMs: null,
      remainingSec: timerState.durationSec,
    };
    setTimerState(reset);
    setDisplaySec(timerState.durationSec);
    savePrayerTimerState(dateKey, reset);
  };

  const handlePrevArrow = () => {
    if (step === 'pray') setStep('reflect');
    else if (step === 'reflect') setStep('read');
    else onClose?.();
  };

  const theme = useMemo(
    () =>
      isLightMode
        ? {
            bg: '#FAF9F6',
            card: '#FFFFFF',
            cardTint: '#F2F5F2',
            border: '#E1E7E2',
            text: '#25332B',
            muted: '#616E66',
            primary: '#345B49',
            primaryText: '#FFFFFF',
            primarySoft: '#E4EDE7',
            ringTrack: '#DDE6DF',
          }
        : {
            bg: '#151F19',
            card: '#1D2922',
            cardTint: '#233229',
            border: '#2D3F34',
            text: '#EDF1E9',
            muted: '#9FB0A5',
            primary: '#528A6E',
            primaryText: '#0F1914',
            primarySoft: 'rgba(82, 138, 110, 0.22)',
            ringTrack: '#2A3A30',
          },
    [isLightMode]
  );

  if (!isOpen || !verseEntry) return null;

  const overallStatus = classifyWalkStatus(walkProgress);
  const stepsMap = walkProgress?.steps || {
    read: 'not_started',
    reflect: 'not_started',
    pray: 'not_started',
  };
  const stepIndex = step === 'read' ? 1 : step === 'reflect' ? 2 : 3;

  // Timer progress circle math
  const ringR = 62;
  const ringCirc = 2 * Math.PI * ringR;
  const progressFraction =
    timerState.durationSec > 0
      ? Math.max(0, Math.min(1, displaySec / timerState.durationSec))
      : 0;
  const dashOffset = ringCirc * (1 - progressFraction);

  const heroImgStyle = {
    background: backdrop?.fallbackGradient || 'linear-gradient(155deg, #1b3b2d 0%, #154038 52%, #0f1c19 100%)',
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[1560] flex flex-col animate-fade-in overflow-hidden"
      style={{ backgroundColor: theme.bg, color: theme.text }}
    >
      {/* Top Bar */}
      <header
        className="px-4 pb-3 shrink-0"
        style={{ paddingTop: 'calc(0.85rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          {step !== 'summary' ? (
            <button
              type="button"
              onClick={handlePrevArrow}
              aria-label={step === 'read' ? 'Back to Home' : 'Previous step'}
              className="w-11 h-11 rounded-full border flex items-center justify-center transition active:scale-95 shrink-0"
              style={{
                backgroundColor: theme.card,
                borderColor: theme.border,
                color: theme.text,
              }}
            >
              <ChevronLeft size={19} aria-hidden="true" />
            </button>
          ) : (
            <div className="w-11 h-11 shrink-0" />
          )}

          <div className="text-center min-w-0">
            <h1 className="text-[15px] font-bold leading-tight">Today&apos;s Walk</h1>
            <p className="text-[12px] mt-0.5" style={{ color: theme.muted }}>
              {dateLabel}
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              flushReflectionNow();
              onClose?.();
            }}
            aria-label="Close Today's Walk"
            className="w-11 h-11 rounded-full border flex items-center justify-center transition active:scale-95 shrink-0"
            style={{
              backgroundColor: theme.card,
              borderColor: theme.border,
              color: theme.text,
            }}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {/* 3-Step Segmented Progress Indicator */}
        {step !== 'summary' && (
          <div className="max-w-lg mx-auto grid grid-cols-3 gap-2.5 mt-4">
            {[
              { id: 'read', label: 'Read', n: 1 },
              { id: 'reflect', label: 'Reflect', n: 2 },
              { id: 'pray', label: 'Pray', n: 3 },
            ].map((s) => {
              const reached = s.n <= stepIndex;
              return (
                <div key={s.id} className="space-y-1.5">
                  <div
                    className="h-[3.5px] rounded-full transition-colors duration-200"
                    style={{
                      backgroundColor: reached ? theme.primary : theme.ringTrack,
                    }}
                  />
                  <span
                    className="block text-[11.5px] font-bold"
                    style={{ color: reached ? theme.text : theme.muted }}
                  >
                    {s.label}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </header>

      {/* Scrollable Body */}
      <main
        className="flex-1 overflow-y-auto px-4 pt-2"
        style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="max-w-lg mx-auto h-full flex flex-col">
          {/* ---------------- STEP 1: READ HIS WORD ---------------- */}
          {step === 'read' && (
            <div className="flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div>
                  <p
                    className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
                    style={{ color: theme.primary }}
                  >
                    Step 1 of 3
                  </p>
                  <h2 className="font-serif text-[27px] font-semibold leading-tight mt-0.5">
                    Read His Word
                  </h2>
                </div>

                {/* Verse Hero Card */}
                <div
                  className="relative rounded-[24px] overflow-hidden shadow-lg"
                  style={heroImgStyle}
                >
                  {backdrop?.imageUrl && (
                    <img
                      src={backdrop.imageUrl}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                      style={{ objectPosition: backdrop.focalPosition || 'center' }}
                    />
                  )}
                  {backdrop?.tintColor && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{ backgroundColor: backdrop.tintColor }}
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        backdrop?.scrimGradient ||
                        'linear-gradient(180deg, rgba(13,29,22,0.34) 0%, rgba(12,26,20,0.82) 100%)',
                    }}
                  />

                  <div className="relative z-10 p-5 sm:p-6 space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-[11px] font-bold uppercase tracking-[0.12em]"
                        style={{ color: 'rgba(255, 249, 238, 0.85)' }}
                      >
                        Today&apos;s Scripture
                      </span>

                      {translationShort && (
                        <div ref={trMenuRef} className="relative">
                          <button
                            type="button"
                            onClick={() => {
                              if (installedTranslations.length > 1) {
                                setShowTrMenu((v) => !v);
                              } else {
                                onManageTranslations?.();
                              }
                            }}
                            aria-label="Switch Bible translation"
                            aria-expanded={installedTranslations.length > 1 ? showTrMenu : false}
                            className="min-h-[34px] px-3 py-1 rounded-full bg-black/30 backdrop-blur-md border border-white/25 text-xs font-bold text-white inline-flex items-center gap-1 active:scale-95 transition"
                          >
                            <span>{translationShort}</span>
                            <ChevronDown
                              size={12}
                              aria-hidden="true"
                              className={`transition-transform ${showTrMenu && installedTranslations.length > 1 ? 'rotate-180' : ''}`}
                            />
                          </button>

                          {showTrMenu && installedTranslations.length > 1 && (
                            <div className="absolute right-0 top-full mt-1.5 z-30 min-w-[195px] max-h-[210px] overflow-y-auto rounded-2xl bg-slate-950/95 backdrop-blur-md border border-white/20 shadow-2xl p-1.5 space-y-0.5">
                              {installedTranslations.map((tr) => {
                                const isCurrent = tr.id === activeTranslationId;
                                return (
                                  <button
                                    key={tr.id}
                                    type="button"
                                    onClick={() => {
                                      onSwitchTranslation?.(tr.id);
                                      setShowTrMenu(false);
                                    }}
                                    className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition ${
                                      isCurrent
                                        ? 'bg-amber-400/20 text-amber-200'
                                        : 'text-white/90 hover:bg-white/10'
                                    }`}
                                  >
                                    <div className="min-w-0">
                                      <p className="text-xs font-extrabold truncate">{tr.shortName}</p>
                                      <p className="text-[10px] text-white/60 truncate">{tr.name}</p>
                                    </div>
                                    {isCurrent && <Check size={13} className="text-amber-300 shrink-0" />}
                                  </button>
                                );
                              })}
                              {onManageTranslations && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setShowTrMenu(false);
                                    onManageTranslations();
                                  }}
                                  className="w-full px-2.5 py-2 mt-1 border-t border-white/10 text-left text-[11px] font-bold text-amber-200 hover:bg-white/10 rounded-b-xl transition"
                                >
                                  + Download / Manage Bibles
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div>
                      <span
                        aria-hidden="true"
                        className="block font-serif text-4xl leading-none select-none mb-2"
                        style={{ color: backdrop?.goldAccent || '#E2BF80' }}
                      >
                        “
                      </span>
                      <p
                        className={`${
                          translationLanguage === 'te' ? 'font-sans' : 'font-serif'
                        } ${getDynamicHeroSizing(verseText, translationLanguage)}`}
                        style={{
                          color: backdrop?.heroInk || '#FFFFFF',
                          textShadow: '0 2px 10px rgba(0, 0, 0, 0.35)',
                        }}
                      >
                        {verseText}
                      </p>
                    </div>

                    <div className="space-y-2 pt-1">
                      <span
                        className="block w-8 h-[2px] rounded-full"
                        style={{ backgroundColor: backdrop?.goldAccent || '#E2BF80' }}
                      />
                      <p
                        className={`text-xs font-bold ${
                          translationLanguage === 'te' ? '' : 'uppercase tracking-[0.14em]'
                        }`}
                        style={{
                          color: backdrop?.heroInk || '#FFF7E9',
                          textShadow: '0 1px 6px rgba(0, 0, 0, 0.45)',
                        }}
                      >
                        {verseRef}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Read in Context Card */}
                {canOpenContext && (
                  <button
                    type="button"
                    onClick={() => {
                      commitWalkUpdate({ currentStep: 'read' });
                      onOpenChapterContext?.();
                    }}
                    className="w-full min-h-[60px] rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 text-left transition active:scale-[0.99]"
                    style={{
                      backgroundColor: theme.card,
                      borderColor: theme.border,
                    }}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <BookOpen size={18} style={{ color: theme.primary }} aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="text-[14px] font-bold">Read in context</p>
                        <p className="text-[12px] truncate" style={{ color: theme.muted }}>
                          Open {contextBookLabel || verseRef}
                        </p>
                      </div>
                    </div>
                    <ChevronLeft
                      size={18}
                      className="rotate-180 shrink-0"
                      style={{ color: theme.muted }}
                      aria-hidden="true"
                    />
                  </button>
                )}
              </div>

              <div className="pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    commitWalkUpdate({
                      stepName: 'read',
                      status: 'completed',
                      nextStep: 'reflect',
                    });
                    setStep('reflect');
                  }}
                  className="w-full min-h-[52px] rounded-2xl px-5 py-3.5 text-[15px] font-bold flex items-center justify-between shadow-sm transition active:scale-[0.99]"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.primaryText,
                  }}
                >
                  <span>Continue to reflect</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitWalkUpdate({ currentStep: 'read' });
                    onClose?.();
                  }}
                  className="w-full min-h-[44px] py-2 text-[13.5px] font-medium text-center transition hover:opacity-80"
                  style={{ color: theme.muted }}
                >
                  Exit for now
                </button>
              </div>
            </div>
          )}

          {/* ---------------- STEP 2: REFLECT ON HIS WORD ---------------- */}
          {step === 'reflect' && (
            <div className="flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div>
                  <p
                    className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
                    style={{ color: theme.primary }}
                  >
                    Step 2 of 3
                  </p>
                  <h2 className="font-serif text-[27px] font-semibold leading-tight mt-0.5">
                    Reflect on His Word
                  </h2>
                  <p className="text-[13px] font-bold mt-2" style={{ color: theme.primary }}>
                    {verseRef}
                    {translationShort ? ` · ${translationShort}` : ''}
                  </p>
                </div>

                <div className="py-1">
                  <p className="font-serif text-[23px] leading-[1.38]" style={{ color: theme.text }}>
                    {activePrompt}
                  </p>
                </div>

                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between gap-2">
                    <label htmlFor="todays-walk-reflection" className="text-[13.5px] font-bold">
                      Your reflection
                    </label>
                    <span className="text-[12px]" style={{ color: theme.muted }}>
                      Optional · Private
                    </span>
                  </div>

                  <textarea
                    id="todays-walk-reflection"
                    rows={5}
                    value={reflectionDraft}
                    onChange={(e) => handleReflectionChange(e.target.value)}
                    placeholder="Take a moment to write what is on your heart..."
                    className="w-full rounded-2xl border p-3.5 text-[14px] leading-relaxed focus:outline-none resize-none"
                    style={{
                      backgroundColor: theme.card,
                      borderColor: theme.border,
                      color: theme.text,
                    }}
                  />

                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[12px]" style={{ color: theme.muted }}>
                      Only saved locally to your personal journal on this device.
                    </p>
                    {reflectionDraft.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setReflectionDraft('');
                          flushReflectionNow('');
                        }}
                        className="text-[12px] font-semibold inline-flex items-center gap-1 px-2 py-1 rounded-lg hover:opacity-80 shrink-0"
                        style={{ color: theme.muted }}
                      >
                        <Trash2 size={12} aria-hidden="true" />
                        <span>Clear</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    flushReflectionNow();
                    commitWalkUpdate({
                      stepName: 'reflect',
                      status: 'completed',
                      nextStep: 'pray',
                      promptIndex,
                    });
                    setStep('pray');
                  }}
                  className="w-full min-h-[52px] rounded-2xl px-5 py-3.5 text-[15px] font-bold flex items-center justify-between shadow-sm transition active:scale-[0.99]"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.primaryText,
                  }}
                >
                  <span>Continue to prayer</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    flushReflectionNow();
                    commitWalkUpdate({
                      stepName: 'reflect',
                      status: 'skipped',
                      nextStep: 'pray',
                      promptIndex,
                    });
                    setStep('pray');
                  }}
                  className="w-full min-h-[44px] py-2 text-[13.5px] font-medium text-center transition hover:opacity-80"
                  style={{ color: theme.muted }}
                >
                  Skip for now
                </button>
              </div>
            </div>
          )}

          {/* ---------------- STEP 3: SPEND TIME IN PRAYER ---------------- */}
          {step === 'pray' && (
            <div className="flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-4">
                <div>
                  <p
                    className="text-[11px] font-extrabold uppercase tracking-[0.14em]"
                    style={{ color: theme.primary }}
                  >
                    Step 3 of 3
                  </p>
                  <h2 className="font-serif text-[27px] font-semibold leading-tight mt-0.5">
                    Spend time in prayer
                  </h2>
                  <p className="text-[13px] font-bold mt-2" style={{ color: theme.primary }}>
                    {verseRef}
                    {translationShort ? ` · ${translationShort}` : ''}
                  </p>
                </div>

                <p className="font-serif text-[21px] leading-[1.42]" style={{ color: theme.text }}>
                  {activePrayerPrompt}
                </p>

                {/* Silent Prayer Timer Ring */}
                <div className="flex flex-col items-center pt-2 space-y-5">
                  <div className="relative w-[156px] h-[156px] flex items-center justify-center">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 144 144" aria-hidden="true">
                      <circle
                        cx="72"
                        cy="72"
                        r={ringR}
                        fill="none"
                        stroke={theme.ringTrack}
                        strokeWidth="4.5"
                      />
                      <circle
                        cx="72"
                        cy="72"
                        r={ringR}
                        fill="none"
                        stroke={theme.primary}
                        strokeWidth="4.5"
                        strokeLinecap="round"
                        strokeDasharray={ringCirc}
                        strokeDashoffset={dashOffset}
                        style={{ transition: 'stroke-dashoffset 250ms linear' }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span
                        className="text-[32px] font-normal tabular-nums leading-none"
                        aria-live="off"
                      >
                        {formatTimerDisplay(displaySec)}
                      </span>
                      <span className="text-[12px] mt-1.5" style={{ color: theme.muted }}>
                        {timerState.status === 'done'
                          ? 'Timer ended'
                          : timerState.status === 'paused'
                            ? 'Paused'
                            : 'Silent prayer'}
                      </span>
                    </div>
                  </div>

                  {/* Preset Pills */}
                  <div className="flex items-center gap-2.5">
                    {PRESET_MINUTES.map((mins) => {
                      const active = timerState.durationSec === mins * 60;
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => handleStepSelectTimerPreset(mins)}
                          className="min-h-[38px] px-4 py-1.5 rounded-full text-[13px] font-semibold border transition active:scale-95"
                          style={
                            active
                              ? {
                                  backgroundColor: theme.primarySoft,
                                  borderColor: theme.primary,
                                  color: theme.text,
                                }
                              : {
                                  backgroundColor: theme.card,
                                  borderColor: theme.border,
                                  color: theme.muted,
                                }
                          }
                        >
                          {mins} min
                        </button>
                      );
                    })}
                  </div>

                  {/* Timer Controls */}
                  <div className="flex items-center justify-center gap-5">
                    <button
                      type="button"
                      onClick={handleTimerPrimary}
                      className="min-h-[44px] px-4 py-2 text-[14.5px] font-bold transition active:scale-95"
                      style={{ color: theme.primary }}
                    >
                      {timerState.status === 'running'
                        ? 'Pause'
                        : timerState.status === 'paused'
                          ? 'Resume'
                          : timerState.status === 'done'
                            ? 'Restart timer'
                            : 'Start timer'}
                    </button>
                    {(timerState.status === 'running' || timerState.status === 'paused') && (
                      <button
                        type="button"
                        onClick={handleTimerReset}
                        className="min-h-[44px] px-3 py-2 text-[14px] font-semibold transition active:scale-95"
                        style={{ color: theme.muted }}
                      >
                        Reset
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    commitWalkUpdate({
                      stepName: 'pray',
                      status: 'completed',
                      nextStep: 'pray',
                    });
                    setStep('summary');
                  }}
                  className="w-full min-h-[52px] rounded-2xl px-5 py-3.5 text-[15px] font-bold flex items-center justify-between shadow-sm transition active:scale-[0.99]"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.primaryText,
                  }}
                >
                  <span>Finish today&apos;s walk</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    commitWalkUpdate({
                      stepName: 'pray',
                      status: 'skipped',
                      nextStep: 'pray',
                    });
                    setStep('summary');
                  }}
                  className="w-full min-h-[44px] py-2 text-[13.5px] font-medium text-center transition hover:opacity-80"
                  style={{ color: theme.muted }}
                >
                  Skip prayer
                </button>
              </div>
            </div>
          )}

          {/* ---------------- COMPLETION / FINISHED SUMMARY ---------------- */}
          {step === 'summary' && (
            <div className="flex-1 flex flex-col justify-between gap-5">
              <div className="space-y-5">
                {/* Completion Scenic Card */}
                <div
                  className="relative rounded-[24px] overflow-hidden shadow-lg px-6 py-9 text-center"
                  style={heroImgStyle}
                >
                  {backdrop?.imageUrl && (
                    <img
                      src={backdrop.imageUrl}
                      alt=""
                      aria-hidden="true"
                      className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                      style={{ objectPosition: backdrop.focalPosition || 'center' }}
                    />
                  )}
                  {backdrop?.tintColor && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 pointer-events-none"
                      style={{ backgroundColor: backdrop.tintColor }}
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 pointer-events-none"
                    style={{
                      background:
                        backdrop?.scrimGradient ||
                        'linear-gradient(180deg, rgba(13,29,22,0.34) 0%, rgba(12,26,20,0.84) 100%)',
                    }}
                  />

                  <div className="relative z-10 flex flex-col items-center space-y-4">
                    <div
                      className="w-16 h-16 rounded-full border flex items-center justify-center"
                      style={{
                        backgroundColor: 'rgba(255, 255, 255, 0.14)',
                        borderColor: backdrop?.goldAccent || '#E2BF80',
                      }}
                    >
                      <Check
                        size={24}
                        strokeWidth={2.5}
                        style={{ color: backdrop?.goldAccent || '#E2BF80' }}
                        aria-hidden="true"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <h2
                        className="font-serif text-[28px] leading-[1.15] font-normal"
                        style={{ color: backdrop?.heroInk || '#FFFFFF' }}
                      >
                        {overallStatus === 'completed'
                          ? 'Well spent with God.'
                          : "Today's walk finished"}
                      </h2>
                      <p className="text-[13.5px]" style={{ color: 'rgba(255, 249, 238, 0.86)' }}>
                        {overallStatus === 'completed'
                          ? "Today's walk completed"
                          : 'You can revisit any step anytime'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Per-Step Status Row */}
                <div className="flex items-center justify-center gap-4 flex-wrap">
                  {[
                    { id: 'read', label: 'Read', status: stepsMap.read },
                    { id: 'reflect', label: 'Reflect', status: stepsMap.reflect },
                    { id: 'pray', label: 'Pray', status: stepsMap.pray },
                  ].map((s) => {
                    const isDone = s.status === 'completed';
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setStep(s.id)}
                        className="inline-flex items-center gap-1.5 text-[13px] font-bold px-2 py-1 rounded-lg hover:opacity-80"
                        style={{ color: isDone ? theme.text : theme.muted }}
                      >
                        {isDone ? (
                          <Check size={14} strokeWidth={2.5} style={{ color: theme.primary }} aria-hidden="true" />
                        ) : (
                          <span className="text-[11px] uppercase tracking-wide opacity-75">Skipped</span>
                        )}
                        <span>{s.label}</span>
                      </button>
                    );
                  })}
                </div>

                <p className="text-center text-[13px]" style={{ color: theme.muted }}>
                  Carry His Word with you today.
                </p>

                {/* Create Verse Art */}
                <button
                  type="button"
                  onClick={() => onOpenVerseStudio?.()}
                  className="w-full min-h-[60px] rounded-2xl border px-4 py-3 flex items-center justify-between gap-3 text-left transition active:scale-[0.99]"
                  style={{
                    backgroundColor: theme.card,
                    borderColor: theme.border,
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Sparkles size={18} style={{ color: theme.primary }} aria-hidden="true" />
                    <div className="min-w-0">
                      <p className="text-[14px] font-bold">Create verse art</p>
                      <p className="text-[12px] truncate" style={{ color: theme.muted }}>
                        Turn today&apos;s verse into an image
                      </p>
                    </div>
                  </div>
                  <ChevronLeft
                    size={18}
                    className="rotate-180 shrink-0"
                    style={{ color: theme.muted }}
                    aria-hidden="true"
                  />
                </button>
              </div>

              <div className="pt-4 space-y-2.5">
                <button
                  type="button"
                  onClick={() => onClose?.()}
                  className="w-full min-h-[52px] rounded-2xl px-5 py-3.5 text-[15px] font-bold flex items-center justify-between shadow-sm transition active:scale-[0.99]"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.primaryText,
                  }}
                >
                  <span>Back to home</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setStep('read')}
                  className="w-full min-h-[44px] py-2 text-[13.5px] font-medium text-center transition hover:opacity-80"
                  style={{ color: theme.muted }}
                >
                  Revisit today&apos;s verse
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>,
    document.body
  );
};

export default TodaysWalkModal;
