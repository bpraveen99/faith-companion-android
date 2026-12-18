import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  Download,
  Globe,
  Heart,
  Info,
  MoreHorizontal,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Share } from '@capacitor/share';
import {
  addDaysToDateKey,
  computePlanScheduleStats,
  formatShortCalendarDate,
} from './plansStorage';
import { formatReminderLabel, getPlanOfflineBadge, PlanCoverImage } from './planUiUtils';

const PlanOverviewView = ({
  plan,
  planEntry,
  planPayload,
  isSaved,
  isDownloading,
  downloadProgress,
  downloadError,
  selectedDay,
  onSelectDay,
  onBack,
  onStartPlan,
  onToggleSaved,
  onCatchUp,
  onOpenStep,
  onPreviewDay1,
  onToggleStepCheck,
  onUpdateReminder,
  onChangePlanLanguage,
  onRestartPlan,
  onStopPlan,
  onRetryDownload,
}) => {
  const [showPreStartInfo, setShowPreStartInfo] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reminderModalOpen, setReminderModalOpen] = useState(false);
  const [jumpModalOpen, setJumpModalOpen] = useState(false);
  const [reminderHour, setReminderHour] = useState(planEntry?.reminder?.hour ?? 7);
  const [reminderMinute, setReminderMinute] = useState(planEntry?.reminder?.minute ?? 0);

  const journeyStripRef = useRef(null);

  const isStarted = Boolean(planEntry?.started) && !showPreStartInfo;
  const daysTotal = Number(plan.daysTotal || 1);
  const completedSet = useMemo(() => new Set(planEntry?.completedDays || []), [planEntry?.completedDays]);
  const completedCount = completedSet.size;
  const pct = Math.min(100, Math.round((completedCount / Math.max(1, daysTotal)) * 100));
  const stats = useMemo(
    () => computePlanScheduleStats(planEntry, daysTotal),
    [planEntry, daysTotal]
  );

  // Sync reminder modal state when planEntry updates
  useEffect(() => {
    if (planEntry?.reminder) {
      setReminderHour(planEntry.reminder.hour ?? 7);
      setReminderMinute(planEntry.reminder.minute ?? 0);
    }
  }, [planEntry?.reminder]);

  // Keep selected day pill centered in the horizontal Your Journey strip
  useEffect(() => {
    const container = journeyStripRef.current;
    if (!isStarted || !container) return undefined;
    const raf = requestAnimationFrame(() => {
      const target = container.querySelector(`[data-day="${selectedDay}"]`);
      if (target) {
        const left = target.offsetLeft - container.clientWidth / 2 + target.clientWidth / 2;
        container.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [selectedDay, isStarted]);

  // Day info from downloaded payload (or sampleDay1 for day 1)
  const dayObj = useMemo(() => {
    const found = planPayload?.days?.find((d) => Number(d.day) === Number(selectedDay));
    if (found) return found;
    if (Number(selectedDay) === 1 && plan.sampleDay1) return plan.sampleDay1;
    return null;
  }, [planPayload, selectedDay, plan.sampleDay1]);

  const checkedForDay = planEntry?.checkedSteps?.[selectedDay] || {};
  const stepsDoneCount =
    (checkedForDay.devotional ? 1 : 0) +
    (checkedForDay.scripture ? 1 : 0) +
    (checkedForDay.reflection ? 1 : 0);

  // Windowed day pills around selectedDay so 365-day plans scroll smoothly
  const dayNumbersWindow = useMemo(() => {
    const start = Math.max(1, selectedDay - 14);
    const end = Math.min(daysTotal, selectedDay + 14);
    const arr = [];
    for (let d = start; d <= end; d += 1) arr.push(d);
    return arr;
  }, [selectedDay, daysTotal]);

  const isOfflineCached = getPlanOfflineBadge(plan.id, plan.language);
  const availableLanguages = Array.isArray(plan.availableLanguages) ? plan.availableLanguages : ['en'];

  const handleSharePlan = async () => {
    try {
      await Share.share({
        title: plan.title,
        text: `Join me on "${plan.title}" (${daysTotal} days) in Faith Companion!`,
        dialogTitle: 'Share Reading Plan',
      });
    } catch {
      // Ignore cancel
    }
  };

  // ======================== 2B: PRE-START / ABOUT THIS PLAN ========================
  if (!isStarted) {
    const sample = plan.sampleDay1;
    return (
      <div
        className="flex flex-col h-full w-full overflow-hidden"
        style={{ backgroundColor: 'var(--plan-canvas)', color: 'var(--plan-text)' }}
      >
        <div className="flex-1 overflow-y-auto pb-28">
          {/* Hero Cover */}
          <div className="relative h-64 w-full overflow-hidden">
            <PlanCoverImage
              coverUrl={plan.coverUrl}
              localCoverFallback={plan.localCoverFallback}
              alt={plan.title}
              className="w-full h-full object-cover"
              loading="eager"
            />
            <div
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(180deg, rgba(16,20,16,0.45) 0%, rgba(16,20,16,0.18) 45%, rgba(16,20,16,0.88) 100%)',
              }}
            />

            {/* Floating Hero Nav */}
            <div className="absolute top-[max(0.9rem,env(safe-area-inset-top))] inset-x-4 flex items-center justify-between">
              <button
                type="button"
                onClick={() => (showPreStartInfo ? setShowPreStartInfo(false) : onBack())}
                aria-label="Back"
                className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center transition active:scale-95"
              >
                <ArrowLeft size={18} />
              </button>
              <button
                type="button"
                onClick={handleSharePlan}
                aria-label="Share Plan"
                className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center transition active:scale-95"
              >
                <Share2 size={16} />
              </button>
            </div>

            <div className="absolute inset-x-4 bottom-4 text-white">
              <span className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/20 backdrop-blur-sm mb-2">
                {plan.category}
              </span>
              <h1
                className="text-2xl font-bold leading-tight"
                style={{ fontFamily: 'Georgia, Cambria, serif' }}
              >
                {plan.title}
              </h1>
              <p className="text-xs opacity-90 mt-1 line-clamp-2">{plan.tagline}</p>
            </div>
          </div>

          <div className="px-4 pt-4 space-y-5">
            {/* 3-Column Metadata Strip */}
            <div
              className="grid grid-cols-3 rounded-2xl border divide-x"
              style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
            >
              <div className="p-3 text-center" style={{ borderColor: 'var(--plan-border)' }}>
                <Calendar size={15} className="mx-auto mb-1" style={{ color: 'var(--plan-accent)' }} />
                <p className="text-xs font-bold">{daysTotal} Days</p>
                <p className="text-[10px]" style={{ color: 'var(--plan-muted)' }}>
                  Duration
                </p>
              </div>
              <div className="p-3 text-center" style={{ borderColor: 'var(--plan-border)' }}>
                <BookOpen size={15} className="mx-auto mb-1" style={{ color: 'var(--plan-accent)' }} />
                <p className="text-xs font-bold truncate">3 Steps</p>
                <p className="text-[10px]" style={{ color: 'var(--plan-muted)' }}>
                  Scripture & Guide
                </p>
              </div>
              <div className="p-3 text-center" style={{ borderColor: 'var(--plan-border)' }}>
                <Clock size={15} className="mx-auto mb-1" style={{ color: 'var(--plan-accent)' }} />
                <p className="text-xs font-bold truncate">{plan.pace}</p>
                <p className="text-[10px]" style={{ color: 'var(--plan-muted)' }}>
                  Daily Pace
                </p>
              </div>
            </div>

            {/* About */}
            <section className="space-y-2">
              <h2 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--plan-muted)' }}>
                About this plan
              </h2>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--plan-text)' }}>
                {plan.about}
              </p>
            </section>

            {/* What you'll explore */}
            {Array.isArray(plan.whatYoullExplore) && plan.whatYoullExplore.length > 0 && (
              <section
                className="rounded-2xl p-4 border space-y-2.5"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <h2 className="text-sm font-bold">What you&apos;ll explore</h2>
                <ul className="space-y-2">
                  {plan.whatYoullExplore.map((point, idx) => (
                    <li key={idx} className="flex items-start gap-2.5 text-xs leading-relaxed">
                      <span
                        className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center mt-0.5"
                        style={{ backgroundColor: 'var(--plan-accent-soft)', color: 'var(--plan-accent)' }}
                      >
                        <Check size={12} />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Sample Day 1 Preview (Works Before Full Download!) */}
            {sample && (
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-bold">Inside Day 1</h2>
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--plan-accent)' }}>
                    Free Preview
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onPreviewDay1}
                  className="w-full text-left rounded-2xl p-4 border flex items-center justify-between gap-3 transition active:scale-[0.99]"
                  style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                >
                  <div className="min-w-0 space-y-1">
                    <span
                      className="text-[10px] font-bold uppercase tracking-wider"
                      style={{ color: 'var(--plan-accent)' }}
                    >
                      Day 1 · {sample.readTime || '5 min read'}
                    </span>
                    <h3 className="text-sm font-bold truncate">{sample.title}</h3>
                    {sample.passages?.[0]?.label && (
                      <p className="text-xs truncate" style={{ color: 'var(--plan-muted)' }}>
                        Scripture: {sample.passages.map((p) => p.label).join(', ')}
                      </p>
                    )}
                  </div>
                  <div
                    className="px-3 py-1.5 rounded-full text-xs font-bold shrink-0 inline-flex items-center gap-1"
                    style={{ backgroundColor: 'var(--plan-tint)', color: 'var(--plan-text)' }}
                  >
                    <span>Preview</span>
                    <ChevronRight size={14} />
                  </div>
                </button>
              </section>
            )}

            {downloadError && (
              <div
                className="rounded-2xl p-3.5 border text-xs flex items-center justify-between gap-2"
                style={{ backgroundColor: 'var(--plan-gold-soft)', borderColor: 'var(--plan-gold)' }}
              >
                <span>{downloadError}</span>
                <button
                  type="button"
                  onClick={onRetryDownload}
                  className="px-3 py-1 rounded-full font-bold shrink-0"
                  style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
                >
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Pre-Start Footer */}
        <footer
          className="fixed bottom-0 inset-x-0 px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t backdrop-blur-md flex items-center gap-3 z-20"
          style={{ backgroundColor: 'var(--plan-footer)', borderColor: 'var(--plan-border)' }}
        >
          {!planEntry?.started && (
            <button
              type="button"
              onClick={() => onToggleSaved(plan.id)}
              aria-label={isSaved ? 'Remove bookmark' : 'Save for later'}
              className="w-12 h-12 rounded-full border flex items-center justify-center shrink-0 transition active:scale-95"
              style={{
                backgroundColor: isSaved ? 'var(--plan-accent-soft)' : 'var(--plan-card)',
                borderColor: isSaved ? 'var(--plan-accent)' : 'var(--plan-border)',
                color: isSaved ? 'var(--plan-accent)' : 'var(--plan-text)',
              }}
            >
              <Bookmark size={18} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          )}

          <button
            type="button"
            disabled={isDownloading}
            onClick={() => (showPreStartInfo ? setShowPreStartInfo(false) : onStartPlan(plan.id))}
            className="flex-1 h-12 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-70"
            style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
          >
            {isDownloading ? (
              <>
                <Download size={16} className="animate-bounce" />
                <span>Preparing Plan ({downloadProgress}%)...</span>
              </>
            ) : showPreStartInfo ? (
              <>
                <span>Return to Overview</span>
                <ArrowRight size={16} />
              </>
            ) : (
              <>
                <span>Start This Plan</span>
                <ArrowRight size={16} />
              </>
            )}
          </button>
        </footer>
      </div>
    );
  }

  // ======================== 2A: ACTIVE PLAN OVERVIEW ========================
  return (
    <div
      className="flex flex-col h-full w-full overflow-hidden"
      style={{ backgroundColor: 'var(--plan-canvas)', color: 'var(--plan-text)' }}
    >
      {/* Top Bar */}
      <header
        className="shrink-0 px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3 border-b flex items-center justify-between gap-2 relative"
        style={{ backgroundColor: 'var(--plan-canvas)', borderColor: 'var(--plan-border)' }}
      >
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Plans"
          className="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95"
          style={{ backgroundColor: 'var(--plan-card)', border: '1px solid var(--plan-border)' }}
        >
          <ArrowLeft size={18} />
        </button>

        <div className="text-center min-w-0">
          <h1 className="text-sm font-bold truncate">Plan Overview</h1>
          <p className="text-[10px] truncate" style={{ color: 'var(--plan-muted)' }}>
            {isOfflineCached ? 'Available Offline' : 'Online Synced'}
          </p>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Plan Options"
            className="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95"
            style={{ backgroundColor: 'var(--plan-card)', border: '1px solid var(--plan-border)' }}
          >
            <MoreHorizontal size={18} />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setMenuOpen(false)} />
              <div
                className="absolute right-0 mt-2 w-56 rounded-2xl border shadow-2xl py-1.5 z-40"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setReminderModalOpen(true);
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium flex items-center gap-2.5 hover:opacity-80"
                >
                  <Bell size={14} /> Daily Reminder ({formatReminderLabel(planEntry?.reminder)})
                </button>

                {stats.isBehind && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onCatchUp();
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium flex items-center gap-2.5 hover:opacity-80"
                  >
                    <Sparkles size={14} /> Catch Me Up to Today
                  </button>
                )}

                {availableLanguages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      const nextIdx =
                        (availableLanguages.indexOf(plan.language) + 1) % availableLanguages.length;
                      onChangePlanLanguage(availableLanguages[nextIdx]);
                    }}
                    className="w-full px-4 py-2.5 text-left text-xs font-medium flex items-center gap-2.5 hover:opacity-80"
                  >
                    <Globe size={14} /> Plan Language ({String(plan.language || 'en').toUpperCase()})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowPreStartInfo(true);
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium flex items-center gap-2.5 hover:opacity-80"
                >
                  <Info size={14} /> View Plan Info
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onRestartPlan();
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-medium flex items-center gap-2.5 hover:opacity-80"
                >
                  <RotateCcw size={14} /> Restart From Day 1
                </button>

                <div className="my-1 border-t" style={{ borderColor: 'var(--plan-border)' }} />

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onStopPlan();
                  }}
                  className="w-full px-4 py-2.5 text-left text-xs font-semibold text-red-500 flex items-center gap-2.5 hover:opacity-80"
                >
                  <Trash2 size={14} /> Stop This Plan
                </button>
              </div>
            </>
          )}
        </div>
      </header>

      {/* Scroll Body */}
      <main className="flex-1 overflow-y-auto px-4 pt-4 pb-28 space-y-5">
        {/* Compact Cover Progress Banner */}
        <div
          className="relative rounded-[22px] overflow-hidden border shadow-sm"
          style={{ borderColor: 'var(--plan-border)' }}
        >
          <PlanCoverImage
            coverUrl={plan.coverUrl}
            localCoverFallback={plan.localCoverFallback}
            alt={plan.title}
            className="w-full h-32 object-cover"
            loading="eager"
          />
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(16,20,16,0.22) 0%, rgba(16,20,16,0.85) 100%)',
            }}
          />
          <div className="absolute inset-x-4 bottom-3.5 text-white space-y-1.5">
            <h2
              className="text-lg font-bold leading-snug truncate"
              style={{ fontFamily: 'Georgia, Cambria, serif' }}
            >
              {plan.title}
            </h2>
            <div className="flex items-center justify-between text-[11px] font-semibold opacity-95">
              <span>
                {completedCount} of {daysTotal} days completed
              </span>
              <span>{pct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-white/25 overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{ width: `${pct > 0 ? Math.max(3, pct) : 0}%`, backgroundColor: '#A3C98C' }}
              />
            </div>
          </div>
        </div>

        {/* Calm Catch Up Date-Shifter */}
        {stats.isBehind && (
          <div
            className="rounded-2xl p-3.5 border flex items-center justify-between gap-3"
            style={{ backgroundColor: 'var(--plan-gold-soft)', borderColor: 'var(--plan-gold)' }}
          >
            <div className="min-w-0">
              <p className="text-xs font-bold">Grace-filled pace</p>
              <p className="text-[11px]" style={{ color: 'var(--plan-muted)' }}>
                Pick up gently on Day {stats.nextUnreadDay} by shifting your calendar to Today.
              </p>
            </div>
            <button
              type="button"
              onClick={onCatchUp}
              className="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold transition active:scale-95"
              style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
            >
              Catch Up
            </button>
          </div>
        )}

        {/* Bundle Downloading / Error Status */}
        {isDownloading && (
          <div
            className="rounded-2xl p-3.5 border flex items-center gap-3"
            style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
          >
            <Download size={16} className="animate-bounce shrink-0" style={{ color: 'var(--plan-accent)' }} />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold">Downloading plan for offline reading...</p>
              <div className="h-1.5 rounded-full overflow-hidden mt-1.5" style={{ backgroundColor: 'var(--plan-track)' }}>
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${downloadProgress}%`, backgroundColor: 'var(--plan-accent)' }}
                />
              </div>
            </div>
          </div>
        )}

        {downloadError && !isDownloading && (
          <div
            className="rounded-2xl p-3.5 border flex items-center justify-between gap-2 text-xs"
            style={{ backgroundColor: 'var(--plan-gold-soft)', borderColor: 'var(--plan-gold)' }}
          >
            <span>{downloadError}</span>
            <button
              type="button"
              onClick={onRetryDownload}
              className="px-3 py-1 rounded-full font-bold shrink-0"
              style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
            >
              Retry
            </button>
          </div>
        )}

        {/* Your Journey Strip + Reminder Pill */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold">Your Journey</h3>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReminderModalOpen(true)}
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 border"
                style={{
                  backgroundColor: planEntry?.reminder?.enabled ? 'var(--plan-accent-soft)' : 'var(--plan-card)',
                  borderColor: planEntry?.reminder?.enabled ? 'var(--plan-accent)' : 'var(--plan-border)',
                  color: planEntry?.reminder?.enabled ? 'var(--plan-accent)' : 'var(--plan-muted)',
                }}
              >
                <Bell size={11} />
                <span>{formatReminderLabel(planEntry?.reminder)}</span>
              </button>
              <button
                type="button"
                onClick={() => setJumpModalOpen(true)}
                aria-label="Jump to Day"
                className="px-2.5 py-1 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <Calendar size={11} /> Jump
              </button>
            </div>
          </div>

          <div ref={journeyStripRef} className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {dayNumbersWindow.map((d) => {
              const isSelected = Number(d) === Number(selectedDay);
              const isDone = completedSet.has(d);
              const dateLabel = formatShortCalendarDate(
                addDaysToDateKey(planEntry?.startedDate, d - 1)
              );
              return (
                <button
                  key={d}
                  type="button"
                  data-day={d}
                  onClick={() => onSelectDay(d)}
                  className={`shrink-0 w-[62px] py-2 px-1.5 rounded-2xl border flex flex-col items-center gap-1 transition active:scale-95 ${
                    !isSelected && !isDone ? 'opacity-80' : ''
                  }`}
                  style={{
                    backgroundColor: isSelected
                      ? 'var(--plan-accent)'
                      : isDone
                      ? 'var(--plan-done-soft)'
                      : 'var(--plan-card)',
                    color: isSelected
                      ? 'var(--plan-accent-text)'
                      : isDone
                      ? 'var(--plan-done)'
                      : 'var(--plan-text)',
                    borderColor: isSelected
                      ? 'var(--plan-accent)'
                      : isDone
                      ? 'var(--plan-done)'
                      : 'var(--plan-border)',
                  }}
                >
                  <span className="text-[9px] font-semibold opacity-80">{dateLabel}</span>
                  <span className="text-xs font-bold">Day {d}</span>
                  <span
                    className="w-5 h-5 rounded-full flex items-center justify-center text-[10px]"
                    style={{
                      backgroundColor: isDone
                        ? isSelected
                          ? 'rgba(0,0,0,0.16)'
                          : 'var(--plan-done)'
                        : isSelected
                        ? 'rgba(0,0,0,0.12)'
                        : 'var(--plan-tint)',
                      color: isDone
                        ? isSelected
                          ? 'inherit'
                          : 'var(--plan-done-text, #ffffff)'
                        : isSelected
                        ? 'inherit'
                        : 'var(--plan-muted)',
                    }}
                  >
                    {isDone ? (
                      <Check size={12} strokeWidth={3} />
                    ) : isSelected ? (
                      <Play size={9} fill="currentColor" />
                    ) : (
                      '○'
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Header + 3-Step Checklist */}
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--plan-accent)' }}>
                Day {selectedDay} of {daysTotal}
              </p>
              <h3
                className="text-xl font-bold leading-snug mt-0.5"
                style={{ fontFamily: 'Georgia, Cambria, serif' }}
              >
                {dayObj?.title || `Day ${selectedDay} Reading`}
              </h3>
            </div>
            <span className="text-xs font-semibold shrink-0" style={{ color: 'var(--plan-muted)' }}>
              {stepsDoneCount} of 3 done
            </span>
          </div>

          <div className="space-y-2.5">
            {[
              {
                key: 'devotional',
                stepNum: 1,
                title: 'Daily Devotional',
                subtitle: dayObj?.readTime || '4 min read',
                icon: BookOpen,
              },
              {
                key: 'scripture',
                stepNum: 2,
                title: 'Scripture Reading',
                subtitle: dayObj?.passages?.length
                  ? dayObj.passages.map((p) => p.label).join(' · ')
                  : 'Read today’s chapters',
                icon: Sparkles,
              },
              {
                key: 'reflection',
                stepNum: 3,
                title: 'Reflection & Prayer',
                subtitle: 'Personal journal & guided prayer',
                icon: Heart,
              },
            ].map((item) => {
              const Icon = item.icon;
              const done = Boolean(checkedForDay[item.key]);
              return (
                <div
                  key={item.key}
                  onClick={() => onOpenStep(item.stepNum)}
                  className="rounded-2xl p-3.5 border flex items-center gap-3 cursor-pointer transition active:scale-[0.99]"
                  style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                >
                  <button
                    type="button"
                    aria-label={`Toggle ${item.title} done`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleStepCheck(selectedDay, item.key, !done);
                    }}
                    className="w-7 h-7 rounded-full border flex items-center justify-center shrink-0 transition"
                    style={{
                      backgroundColor: done ? 'var(--plan-done)' : 'transparent',
                      borderColor: done ? 'var(--plan-done)' : 'var(--plan-border)',
                      color: done ? 'var(--plan-done-text, #ffffff)' : 'var(--plan-muted)',
                    }}
                  >
                    {done && <Check size={14} strokeWidth={2.8} />}
                  </button>

                  <div
                    className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ backgroundColor: 'var(--plan-tint)', color: 'var(--plan-accent)' }}
                  >
                    <Icon size={17} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-bold">{item.title}</h4>
                    <p className="text-xs truncate" style={{ color: 'var(--plan-muted)' }}>
                      {item.subtitle}
                    </p>
                  </div>

                  <ChevronRight size={16} style={{ color: 'var(--plan-muted)' }} />
                </div>
              );
            })}
          </div>
        </section>
      </main>

      {/* Sticky Footer CTA */}
      <footer
        className="fixed bottom-0 inset-x-0 px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t backdrop-blur-md z-20"
        style={{ backgroundColor: 'var(--plan-footer)', borderColor: 'var(--plan-border)' }}
      >
        <button
          type="button"
          onClick={() => onOpenStep(1)}
          className="w-full h-12 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
          style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
        >
          <span>
            {completedSet.has(selectedDay) ? `Review Day ${selectedDay}` : `Continue Day ${selectedDay} Reading`}
          </span>
          <ArrowRight size={16} />
        </button>
      </footer>

      {/* Reminder Configuration Sheet */}
      {reminderModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
            style={{ backgroundColor: 'var(--plan-card)', color: 'var(--plan-text)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Daily Plan Reminder</h3>
              <button
                type="button"
                onClick={() => setReminderModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'var(--plan-tint)' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex-1">
                <label className="block text-[10px] font-bold uppercase mb-1" style={{ color: 'var(--plan-muted)' }}>
                  Time
                </label>
                <input
                  type="time"
                  value={`${String(reminderHour).padStart(2, '0')}:${String(reminderMinute).padStart(2, '0')}`}
                  onChange={(e) => {
                    const [h, m] = String(e.target.value || '07:00').split(':').map(Number);
                    if (!Number.isNaN(h)) setReminderHour(h);
                    if (!Number.isNaN(m)) setReminderMinute(m);
                  }}
                  className="w-full rounded-xl px-3 py-2.5 text-sm border"
                  style={{
                    backgroundColor: 'var(--plan-tint)',
                    borderColor: 'var(--plan-border)',
                    color: 'var(--plan-text)',
                  }}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onUpdateReminder({ enabled: false, hour: reminderHour, minute: reminderMinute });
                  setReminderModalOpen(false);
                }}
                className="py-2.5 rounded-full text-xs font-bold border"
                style={{ borderColor: 'var(--plan-border)', backgroundColor: 'var(--plan-tint)' }}
              >
                Turn Off
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateReminder({ enabled: true, hour: reminderHour, minute: reminderMinute });
                  setReminderModalOpen(false);
                }}
                className="py-2.5 rounded-full text-xs font-bold"
                style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
              >
                Save Reminder
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Jump to Any Day Sheet (supports 90 / 365 days effortlessly) */}
      {jumpModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="w-full max-w-md max-h-[75vh] rounded-t-3xl sm:rounded-3xl p-5 flex flex-col gap-3"
            style={{ backgroundColor: 'var(--plan-card)', color: 'var(--plan-text)' }}
          >
            <div className="flex items-center justify-between shrink-0">
              <h3 className="text-base font-bold">Jump to Day (1–{daysTotal})</h3>
              <button
                type="button"
                onClick={() => setJumpModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'var(--plan-tint)' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="overflow-y-auto grid grid-cols-5 gap-2 py-1">
              {Array.from({ length: daysTotal }, (_, i) => i + 1).map((d) => {
                const isDone = completedSet.has(d);
                const isCurr = Number(d) === Number(selectedDay);
                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      onSelectDay(d);
                      setJumpModalOpen(false);
                    }}
                    className="py-2 rounded-xl text-xs font-bold border flex flex-col items-center"
                    style={{
                      backgroundColor: isCurr
                        ? 'var(--plan-accent)'
                        : isDone
                        ? 'var(--plan-done-soft)'
                        : 'var(--plan-tint)',
                      color: isCurr
                        ? 'var(--plan-accent-text)'
                        : isDone
                        ? 'var(--plan-done)'
                        : 'var(--plan-text)',
                      borderColor: isCurr ? 'var(--plan-accent)' : 'var(--plan-border)',
                    }}
                  >
                    <span>{d}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlanOverviewView;
