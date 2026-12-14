import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Clock,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { Share } from '@capacitor/share';
import { resolvePlanLocale } from './plansCatalogService';
import {
  computePlanScheduleStats,
  submitPlanFeedbackRemote,
  updatePlanArchiveRatingLocal,
} from './plansStorage';
import { CircularProgressRing, PlanCoverImage } from './planUiUtils';

const QUICK_TAGS = ['Deeply Encouraging', 'Easy to Follow', 'Balanced Pace', 'Heartfelt Prayers'];

const formatCompletedDate = (iso) => {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

const PlansLandingView = ({
  catalog,
  plansState,
  activeTab,
  onTabChange,
  onBack,
  onOpenPlanOverview,
  onContinueDay,
  onStartPlan,
  onToggleSaved,
  onRestartPlan,
  onRefreshCatalog,
  isRefreshingCatalog,
  onUpdateState,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [undoToast, setUndoToast] = useState(null);
  const [archiveModalPlanId, setArchiveModalPlanId] = useState(null);
  const [ratingModalPlan, setRatingModalPlan] = useState(null);
  const [ratingValue, setRatingValue] = useState(5);
  const [ratingTags, setRatingTags] = useState([]);
  const [ratingFeedback, setRatingFeedback] = useState('');
  const [isSubmittingRating, setIsSubmittingRating] = useState(false);
  const [ratingMsg, setRatingMsg] = useState('');

  const plansList = useMemo(() => catalog?.plansList || [], [catalog?.plansList]);
  const categories = useMemo(
    () => [
      'All',
      ...(Array.isArray(catalog?.categories)
        ? catalog.categories.filter((c) => c && c !== 'All')
        : []),
    ],
    [catalog?.categories]
  );

  // Resolve each plan with user's preferred language (if active) or defaultLanguage
  const resolvedPlans = useMemo(
    () =>
      plansList.map((raw) => {
        const activeEntry = plansState.activePlans?.[raw.id];
        const loc = resolvePlanLocale(raw, activeEntry?.preferredLanguage);
        return { ...raw, ...loc };
      }),
    [plansList, plansState.activePlans]
  );

  const plansById = useMemo(
    () => Object.fromEntries(resolvedPlans.map((p) => [p.id, p])),
    [resolvedPlans]
  );

  // Active (in-progress) plans ordered by most recent startedDate; 100% finished plans move to Completed tab
  const activePlansList = useMemo(() => {
    const entries = plansState.activePlans || {};
    return Object.entries(entries)
      .filter(([, e]) => e?.started)
      .map(([id, entry]) => {
        const plan = plansById[id];
        if (!plan) return null;
        const completedCount = (entry.completedDays || []).length;
        if (completedCount >= plan.daysTotal) return null;
        const pct = Math.min(100, Math.round((completedCount / Math.max(1, plan.daysTotal)) * 100));
        const stats = computePlanScheduleStats(entry, plan.daysTotal);
        return { plan, entry, completedCount, pct, stats };
      })
      .filter(Boolean)
      .sort((a, b) =>
        String(b.entry.startedDate || '').localeCompare(String(a.entry.startedDate || ''))
      );
  }, [plansState.activePlans, plansById]);

  const savedPlansList = useMemo(
    () => (plansState.savedIds || []).map((id) => plansById[id]).filter(Boolean),
    [plansState.savedIds, plansById]
  );

  const completedList = useMemo(() => {
    const arch = plansState.completedArchive || {};
    return Object.entries(arch)
      .map(([id, record]) => {
        const plan = plansById[id];
        return {
          id,
          plan: plan || {
            id,
            title: record.titleSnapshot || id,
            category: 'Archive',
            daysTotal: record.daysTotal || 1,
            coverUrl: record.coverUrlSnapshot || '',
            localCoverFallback: record.coverUrlSnapshot || '',
          },
          record,
        };
      })
      .sort((a, b) => String(b.record.finishedAt || '').localeCompare(String(a.record.finishedAt || '')));
  }, [plansState.completedArchive, plansById]);

  const totalScriptureDaysRead = useMemo(() => {
    const uniquePlanDays = new Set();
    Object.entries(plansState.activePlans || {}).forEach(([pid, e]) => {
      (e?.completedDays || []).forEach((d) => uniquePlanDays.add(`${pid}:${d}`));
    });
    const archivedDays = completedList.reduce((acc, item) => acc + Number(item.record.daysTotal || 0), 0);
    return Math.max(uniquePlanDays.size, archivedDays);
  }, [plansState.activePlans, completedList]);

  // Filter Find Plans results
  const matchesQuery = (p) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(p.title || '').toLowerCase().includes(q) ||
      String(p.tagline || '').toLowerCase().includes(q) ||
      String(p.category || '').toLowerCase().includes(q)
    );
  };

  const filteredFindPlans = useMemo(
    () =>
      resolvedPlans.filter((p) => {
        if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
        return matchesQuery(p);
      }),
    [resolvedPlans, selectedCategory, searchQuery]
  );

  const filteredActivePlans = useMemo(
    () => (searchQuery.trim() ? activePlansList.filter((item) => matchesQuery(item.plan)) : activePlansList),
    [activePlansList, searchQuery]
  );

  const featuredPlans = useMemo(() => {
    const ids = Array.isArray(catalog?.featuredPlanIds) ? catalog.featuredPlanIds : [];
    return ids.map((id) => plansById[id]).filter(Boolean);
  }, [catalog?.featuredPlanIds, plansById]);

  const activeSections = useMemo(
    () =>
      (Array.isArray(catalog?.sections) ? catalog.sections : []).filter(
        (s) => s?.active && Array.isArray(s.planIds) && s.planIds.length > 0
      ),
    [catalog?.sections]
  );

  const handleBookmarkClick = (e, planId, title) => {
    e?.stopPropagation?.();
    const wasSaved = (plansState.savedIds || []).includes(planId);
    onToggleSaved(planId);
    if (wasSaved && activeTab === 'saved') {
      setUndoToast({ planId, title });
      setTimeout(() => setUndoToast(null), 4000);
    }
  };

  const openRatingSheet = (plan) => {
    const existing = plansState.completedArchive?.[plan.id];
    setRatingValue(existing?.rating || 5);
    setRatingTags(existing?.tags || []);
    setRatingFeedback(existing?.feedback || '');
    setRatingMsg('');
    setRatingModalPlan(plan);
  };

  const handleSaveRating = async () => {
    if (!ratingModalPlan) return;
    setIsSubmittingRating(true);
    setRatingMsg('');
    try {
      await submitPlanFeedbackRemote({
        planId: ratingModalPlan.id,
        language: ratingModalPlan.language || 'en',
        rating: ratingValue,
        tags: ratingTags,
        feedback: ratingFeedback,
        daysTotal: ratingModalPlan.daysTotal,
      });
      const next = updatePlanArchiveRatingLocal(plansState, ratingModalPlan.id, {
        rating: ratingValue,
        tags: ratingTags,
        feedback: ratingFeedback,
        feedbackSynced: true,
      });
      onUpdateState(next);
      setRatingModalPlan(null);
    } catch {
      const next = updatePlanArchiveRatingLocal(plansState, ratingModalPlan.id, {
        rating: ratingValue,
        tags: ratingTags,
        feedback: ratingFeedback,
        feedbackSynced: false,
      });
      onUpdateState(next);
      setRatingMsg('Saved on your device. Will sync when online.');
      setTimeout(() => setRatingModalPlan(null), 900);
    } finally {
      setIsSubmittingRating(false);
    }
  };

  const handleShareCompleted = async (plan) => {
    try {
      await Share.share({
        title: `Completed ${plan.title}`,
        text: `I just finished the ${plan.daysTotal}-day "${plan.title}" reading plan in Faith Companion!`,
        dialogTitle: 'Share Milestone',
      });
    } catch {
      // Ignore share cancellation
    }
  };

  const getSavedNotesForPlan = (planId) => {
    const prefix = `${planId}:`;
    return Object.entries(plansState.notesByPlanDay || {})
      .filter(([key]) => key.startsWith(prefix))
      .map(([key, note]) => ({
        day: Number(key.slice(prefix.length)),
        ...note,
      }))
      .sort((a, b) => a.day - b.day);
  };

  const archiveModalData = useMemo(() => {
    if (!archiveModalPlanId) return null;
    const found = completedList.find((c) => c.id === archiveModalPlanId);
    if (!found) return null;
    return {
      ...found,
      notes: getSavedNotesForPlan(found.id),
    };
  }, [archiveModalPlanId, completedList, plansState.notesByPlanDay]);

  const heroPlanItem = filteredActivePlans[0] || null;
  const secondaryActiveItems = filteredActivePlans.slice(1);

  return (
    <div
      className="flex flex-col h-full w-full overflow-hidden"
      style={{ backgroundColor: 'var(--plan-canvas)', color: 'var(--plan-text)' }}
    >
      {/* Top Bar */}
      <header
        className="shrink-0 px-4 pt-[max(0.85rem,env(safe-area-inset-top))] pb-2 border-b"
        style={{ backgroundColor: 'var(--plan-canvas)', borderColor: 'var(--plan-border)' }}
      >
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to Discover"
              className="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95"
              style={{ backgroundColor: 'var(--plan-card)', border: '1px solid var(--plan-border)' }}
            >
              <ArrowLeft size={18} />
            </button>
            <h1 className="text-[22px] font-bold tracking-tight truncate">Plans</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSearchOpen((prev) => !prev);
                if (searchOpen) setSearchQuery('');
              }}
              aria-label="Search Plans"
              className="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95"
              style={{
                backgroundColor: searchOpen ? 'var(--plan-pill-bg)' : 'var(--plan-card)',
                color: searchOpen ? 'var(--plan-pill-text)' : 'var(--plan-text)',
                border: '1px solid var(--plan-border)',
              }}
            >
              {searchOpen ? <X size={16} /> : <Search size={16} />}
            </button>
            <button
              type="button"
              onClick={onRefreshCatalog}
              disabled={isRefreshingCatalog}
              aria-label="Sync Plans Catalog"
              className="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95 disabled:opacity-50"
              style={{ backgroundColor: 'var(--plan-card)', border: '1px solid var(--plan-border)' }}
            >
              <RefreshCw size={15} className={isRefreshingCatalog ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>

        {/* Collapsible Header Search */}
        {searchOpen && (
          <div className="mb-3 relative">
            <Search
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 opacity-60"
              style={{ color: 'var(--plan-muted)' }}
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter plans by title or topic..."
              className="w-full rounded-full pl-9 pr-9 py-2 text-sm focus:outline-none"
              style={{
                backgroundColor: 'var(--plan-card)',
                color: 'var(--plan-text)',
                border: '1px solid var(--plan-border)',
              }}
              autoFocus
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100"
              >
                <X size={14} />
              </button>
            )}
          </div>
        )}

        {/* 4 Pills: My Plans | Find Plans | Saved | Completed */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {[
            { id: 'my', label: 'My Plans', count: activePlansList.length },
            { id: 'find', label: 'Find Plans', count: null },
            { id: 'saved', label: 'Saved', count: savedPlansList.length },
            { id: 'completed', label: 'Completed', count: completedList.length },
          ].map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                className="shrink-0 px-2.5 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold flex items-center gap-1 transition active:scale-95"
                style={{
                  backgroundColor: active ? 'var(--plan-pill-bg)' : 'var(--plan-card)',
                  color: active ? 'var(--plan-pill-text)' : 'var(--plan-muted)',
                  border: `1px solid ${active ? 'var(--plan-pill-bg)' : 'var(--plan-border)'}`,
                }}
              >
                <span>{tab.label}</span>
                {tab.count !== null && tab.count > 0 && (
                  <span
                    className="px-1.5 py-0.2 rounded-full text-[10px] font-bold"
                    style={{
                      backgroundColor: active ? 'rgba(255,255,255,0.22)' : 'var(--plan-tint)',
                      color: active ? 'var(--plan-pill-text)' : 'var(--plan-text)',
                    }}
                  >
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </header>

      {/* Main Scroll Area */}
      <main className="flex-1 overflow-y-auto px-4 pt-4 pb-32 space-y-5">
        {/* ======================== TAB 1: MY PLANS ======================== */}
        {activeTab === 'my' && (
          <>
            {!heroPlanItem ? (
              <div
                className="rounded-3xl p-7 text-center border space-y-3.5"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <div
                  className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center"
                  style={{ backgroundColor: 'var(--plan-accent-soft)', color: 'var(--plan-accent)' }}
                >
                  <BookOpen size={26} />
                </div>
                <div className="space-y-1">
                  <h2 className="text-lg font-bold">
                    {searchQuery ? 'No matching active plans' : 'Start your daily rhythm'}
                  </h2>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--plan-muted)' }}>
                    {searchQuery
                      ? 'Try a different keyword or clear your search filter.'
                      : 'Choose a reading plan crafted with scripture, guided devotionals, and prayer.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => (searchQuery ? setSearchQuery('') : onTabChange('find'))}
                  className="px-5 py-2.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95"
                  style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
                >
                  <span>{searchQuery ? 'Clear Search' : 'Browse Plans'}</span>
                  <ArrowRight size={14} />
                </button>
              </div>
            ) : (
              <>
                {/* Hero Card: UP NEXT • TODAY */}
                <section className="space-y-2">
                  <div className="flex items-center justify-between px-0.5">
                    <span
                      className="text-[11px] font-bold uppercase tracking-widest"
                      style={{ color: 'var(--plan-accent)' }}
                    >
                      Up Next • Today
                    </span>
                    <span className="text-[11px] font-semibold" style={{ color: 'var(--plan-muted)' }}>
                      {heroPlanItem.stats.isBehind
                        ? `${heroPlanItem.stats.missedDaysCount}d behind`
                        : 'On track'}
                    </span>
                  </div>

                  <div
                    onClick={() => onOpenPlanOverview(heroPlanItem.plan.id)}
                    className="rounded-[24px] overflow-hidden border shadow-sm cursor-pointer transition active:scale-[0.99]"
                    style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                  >
                    <div className="relative aspect-[16/9] w-full overflow-hidden">
                      <PlanCoverImage
                        coverUrl={heroPlanItem.plan.coverUrl}
                        localCoverFallback={heroPlanItem.plan.localCoverFallback}
                        alt={heroPlanItem.plan.title}
                        className="w-full h-full object-cover"
                        loading="eager"
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background:
                            'linear-gradient(180deg, rgba(16,20,16,0.12) 0%, rgba(16,20,16,0.72) 100%)',
                        }}
                      />
                      <div className="absolute top-3 left-3 flex items-center gap-1.5">
                        <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider bg-black/50 text-white backdrop-blur-sm">
                          {heroPlanItem.plan.category}
                        </span>
                      </div>
                      <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/55 text-white backdrop-blur-sm">
                        {heroPlanItem.pct}% done
                      </div>
                      <div className="absolute bottom-3 left-3.5 right-3.5 text-white">
                        <p className="text-[11px] font-semibold opacity-90 mb-0.5">
                          Day {heroPlanItem.entry.currentDay} of {heroPlanItem.plan.daysTotal} ·{' '}
                          {heroPlanItem.plan.pace}
                        </p>
                        <h2
                          className="text-xl font-bold leading-snug line-clamp-1"
                          style={{ fontFamily: 'Georgia, Cambria, serif' }}
                        >
                          {heroPlanItem.plan.title}
                        </h2>
                      </div>
                    </div>

                    <div className="p-3.5 flex items-center justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div
                          className="h-1.5 rounded-full overflow-hidden mb-1.5"
                          style={{ backgroundColor: 'var(--plan-track)' }}
                        >
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${Math.max(4, heroPlanItem.pct)}%`,
                              backgroundColor: 'var(--plan-accent)',
                            }}
                          />
                        </div>
                        <p className="text-[11px] truncate" style={{ color: 'var(--plan-muted)' }}>
                          {heroPlanItem.completedCount} of {heroPlanItem.plan.daysTotal} days completed
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onContinueDay(heroPlanItem.plan.id, heroPlanItem.entry.currentDay);
                        }}
                        className="shrink-0 px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 transition active:scale-95"
                        style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
                      >
                        <span>Continue Day {heroPlanItem.entry.currentDay}</span>
                        <ArrowRight size={13} />
                      </button>
                    </div>
                  </div>
                </section>

                {/* Other Active Plans */}
                {secondaryActiveItems.length > 0 && (
                  <section className="space-y-2.5">
                    <h3
                      className="text-[11px] font-bold uppercase tracking-widest px-0.5"
                      style={{ color: 'var(--plan-muted)' }}
                    >
                      Other Active Plans ({secondaryActiveItems.length})
                    </h3>
                    <div className="space-y-2.5">
                      {secondaryActiveItems.map(({ plan, entry, pct }) => (
                        <div
                          key={plan.id}
                          onClick={() => onOpenPlanOverview(plan.id)}
                          className="rounded-2xl p-3 border flex items-center gap-3 cursor-pointer transition active:scale-[0.99]"
                          style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                        >
                          <PlanCoverImage
                            coverUrl={plan.coverUrl}
                            localCoverFallback={plan.localCoverFallback}
                            alt={plan.title}
                            className="w-14 h-14 rounded-xl object-cover shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p
                              className="text-[10px] font-bold uppercase tracking-wider truncate"
                              style={{ color: 'var(--plan-accent)' }}
                            >
                              {plan.category}
                            </p>
                            <h4 className="text-sm font-bold truncate">{plan.title}</h4>
                            <p className="text-xs mt-0.5" style={{ color: 'var(--plan-muted)' }}>
                              Day {entry.currentDay} of {plan.daysTotal}
                            </p>
                          </div>
                          <CircularProgressRing percent={pct} size={42} stroke={3.5} />
                        </div>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </>
        )}

        {/* ======================== TAB 2: FIND PLANS ======================== */}
        {activeTab === 'find' && (
          <div className="space-y-5">
            {/* Editorial Intro + Pill Search */}
            <div className="space-y-3">
              <div>
                <h2
                  className="text-2xl font-bold tracking-tight"
                  style={{ fontFamily: 'Georgia, Cambria, serif' }}
                >
                  Grow in His Word.
                </h2>
                <p className="text-xs mt-0.5" style={{ color: 'var(--plan-muted)' }}>
                  Find a plan for every season of your faith.
                </p>
              </div>

              <div className="relative">
                <Search
                  size={15}
                  className="absolute left-4 top-1/2 -translate-y-1/2"
                  style={{ color: 'var(--plan-muted)' }}
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search reading plans"
                  className="w-full rounded-full pl-10 pr-9 py-2.5 text-sm focus:outline-none shadow-sm"
                  style={{
                    backgroundColor: 'var(--plan-card)',
                    color: 'var(--plan-text)',
                    border: '1px solid var(--plan-border)',
                  }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 opacity-60 hover:opacity-100"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>

            {/* Featured Plan Spotlight (only when not filtering away) */}
            {featuredPlans.length > 0 && !searchQuery.trim() && selectedCategory === 'All' && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between px-0.5">
                  <h3 className="text-base font-bold">Featured plan</h3>
                  <span
                    className="text-xs font-semibold flex items-center gap-1"
                    style={{ color: 'var(--plan-gold)' }}
                  >
                    <Sparkles size={13} /> Recommended
                  </span>
                </div>

                <div className="space-y-3">
                  {featuredPlans.map((fp) => {
                    const isSaved = (plansState.savedIds || []).includes(fp.id);
                    const activeEntry = plansState.activePlans?.[fp.id];
                    const isActive =
                      Boolean(activeEntry?.started) &&
                      (activeEntry?.completedDays || []).length < fp.daysTotal;
                    return (
                      <div
                        key={fp.id}
                        className="rounded-[24px] overflow-hidden border shadow-sm"
                        style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                      >
                        <div
                          onClick={() => onOpenPlanOverview(fp.id)}
                          className="relative aspect-[16/9] cursor-pointer overflow-hidden"
                        >
                          <PlanCoverImage
                            coverUrl={fp.coverUrl}
                            localCoverFallback={fp.localCoverFallback}
                            alt={fp.title}
                            className="w-full h-full object-cover"
                            loading="eager"
                          />
                          <div
                            className="absolute inset-0"
                            style={{
                              background:
                                'linear-gradient(135deg, rgba(20,30,18,0.82) 0%, rgba(20,30,18,0.28) 65%, rgba(20,30,18,0.65) 100%)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={(e) => handleBookmarkClick(e, fp.id, fp.title)}
                            aria-label={isSaved ? 'Remove bookmark' : 'Save plan'}
                            className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center transition active:scale-90"
                          >
                            <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
                          </button>

                          <div className="absolute inset-x-4 bottom-4 text-white">
                            {fp.featuredKicker && (
                              <p className="text-[10px] font-bold uppercase tracking-widest opacity-85 mb-1">
                                {fp.featuredKicker}
                              </p>
                            )}
                            <h4
                              className="text-xl font-bold leading-tight"
                              style={{ fontFamily: 'Georgia, Cambria, serif' }}
                            >
                              {fp.featuredHeadline || fp.title}
                            </h4>
                            {fp.featuredSubbar && (
                              <p className="text-[10px] font-semibold tracking-wider uppercase opacity-80 mt-1">
                                {fp.featuredSubbar}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="p-4 space-y-3">
                          <div>
                            <h4 className="text-base font-bold">{fp.title}</h4>
                            <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--plan-muted)' }}>
                              {fp.tagline}
                            </p>
                            <div
                              className="flex items-center gap-4 mt-2.5 text-xs font-medium"
                              style={{ color: 'var(--plan-muted)' }}
                            >
                              <span className="inline-flex items-center gap-1">
                                <Calendar size={13} /> {fp.daysTotal} days
                              </span>
                              <span className="inline-flex items-center gap-1">
                                <Clock size={13} /> {fp.pace}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-5 gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => onOpenPlanOverview(fp.id)}
                              className="col-span-2 py-2.5 rounded-full text-xs font-bold border transition active:scale-95"
                              style={{
                                borderColor: 'var(--plan-border)',
                                color: 'var(--plan-text)',
                                backgroundColor: 'var(--plan-tint)',
                              }}
                            >
                              Preview
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                isActive ? onOpenPlanOverview(fp.id) : onStartPlan(fp.id)
                              }
                              className="col-span-3 py-2.5 rounded-full text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-95"
                              style={{
                                backgroundColor: 'var(--plan-accent)',
                                color: 'var(--plan-accent-text)',
                              }}
                            >
                              <span>{isActive ? 'Open Plan' : 'Begin journey'}</span>
                              <ArrowRight size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Dynamic Server-Driven Seasonal Sections (e.g. Christmas & Advent Plans) */}
            {!searchQuery.trim() &&
              selectedCategory === 'All' &&
              activeSections.map((section) => {
                const sectionPlans = section.planIds.map((id) => plansById[id]).filter(Boolean);
                if (sectionPlans.length === 0) return null;
                return (
                  <section key={section.id} className="space-y-2.5">
                    <div>
                      <h3 className="text-base font-bold">{section.title}</h3>
                      {section.subtitle && (
                        <p className="text-xs" style={{ color: 'var(--plan-muted)' }}>
                          {section.subtitle}
                        </p>
                      )}
                    </div>
                    <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                      {sectionPlans.map((sp) => (
                        <div
                          key={sp.id}
                          onClick={() => onOpenPlanOverview(sp.id)}
                          className="w-44 shrink-0 rounded-2xl overflow-hidden border cursor-pointer"
                          style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                        >
                          <PlanCoverImage
                            coverUrl={sp.coverUrl}
                            localCoverFallback={sp.localCoverFallback}
                            alt={sp.title}
                            className="w-full h-24 object-cover"
                          />
                          <div className="p-2.5">
                            <p
                              className="text-[10px] font-bold uppercase"
                              style={{ color: 'var(--plan-accent)' }}
                            >
                              {sp.daysTotal} Days
                            </p>
                            <h4 className="text-xs font-bold line-clamp-1 mt-0.5">{sp.title}</h4>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                );
              })}

            {/* Category Filter Chips */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-1">
              {categories.map((cat) => {
                const selected = selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className="shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold transition active:scale-95"
                    style={{
                      backgroundColor: selected ? 'var(--plan-accent)' : 'var(--plan-card)',
                      color: selected ? 'var(--plan-accent-text)' : 'var(--plan-muted)',
                      border: `1px solid ${selected ? 'var(--plan-accent)' : 'var(--plan-border)'}`,
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* 2-Column Plan Bento Grid */}
            {filteredFindPlans.length === 0 ? (
              <div
                className="rounded-2xl p-6 text-center border space-y-2.5"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <p className="text-sm font-bold">No plans found</p>
                <p className="text-xs" style={{ color: 'var(--plan-muted)' }}>
                  Try another category or clear your search term.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="px-4 py-1.5 rounded-full text-xs font-bold"
                  style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {filteredFindPlans.map((plan) => {
                  const isSaved = (plansState.savedIds || []).includes(plan.id);
                  const activeEntry = plansState.activePlans?.[plan.id];
                  const isActive =
                    Boolean(activeEntry?.started) &&
                    (activeEntry?.completedDays || []).length < plan.daysTotal;
                  const isCompleted =
                    !isActive &&
                    (Boolean(plansState.completedArchive?.[plan.id]) ||
                      (activeEntry?.completedDays || []).length >= plan.daysTotal);
                  return (
                    <div
                      key={plan.id}
                      onClick={() => onOpenPlanOverview(plan.id)}
                      className="rounded-2xl overflow-hidden border flex flex-col cursor-pointer transition active:scale-[0.98]"
                      style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                    >
                      <div className="relative h-28 overflow-hidden">
                        <PlanCoverImage
                          coverUrl={plan.coverUrl}
                          localCoverFallback={plan.localCoverFallback}
                          alt={plan.title}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={(e) => handleBookmarkClick(e, plan.id, plan.title)}
                          aria-label={isSaved ? 'Remove saved plan' : 'Save plan'}
                          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/50 backdrop-blur-sm text-white flex items-center justify-center"
                        >
                          <Bookmark size={13} fill={isSaved ? 'currentColor' : 'none'} />
                        </button>
                        {(isActive || isCompleted) && (
                          <span
                            className="absolute bottom-2 left-2 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider"
                            style={{
                              backgroundColor: isCompleted ? 'var(--plan-done)' : 'var(--plan-accent)',
                              color: isCompleted
                                ? 'var(--plan-done-text, #ffffff)'
                                : 'var(--plan-accent-text)',
                            }}
                          >
                            {isCompleted ? 'Completed' : 'Active'}
                          </span>
                        )}
                      </div>
                      <div className="p-3 flex-1 flex flex-col justify-between">
                        <div>
                          <p
                            className="text-[10px] font-bold uppercase tracking-wider truncate"
                            style={{ color: 'var(--plan-accent)' }}
                          >
                            {plan.category}
                          </p>
                          <h4 className="text-xs font-bold leading-snug line-clamp-2 mt-0.5">
                            {plan.title}
                          </h4>
                        </div>
                        <p className="text-[10px] mt-2" style={{ color: 'var(--plan-muted)' }}>
                          {plan.daysTotal} days · {plan.pace}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ======================== TAB 3: SAVED ======================== */}
        {activeTab === 'saved' && (
          <div className="space-y-3">
            {savedPlansList.length === 0 ? (
              <div
                className="rounded-3xl p-7 text-center border space-y-3"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <div
                  className="w-12 h-12 mx-auto rounded-2xl flex items-center justify-center"
                  style={{ backgroundColor: 'var(--plan-tint)', color: 'var(--plan-accent)' }}
                >
                  <Bookmark size={22} />
                </div>
                <div className="space-y-1">
                  <h3 className="text-base font-bold">No Saved Plans Yet</h3>
                  <p className="text-xs" style={{ color: 'var(--plan-muted)' }}>
                    Tap the bookmark icon on any reading plan in Find Plans to build your read-later queue.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onTabChange('find')}
                  className="px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1"
                  style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
                >
                  <span>Explore Plans</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            ) : (
              savedPlansList.map((plan) => (
                <div
                  key={plan.id}
                  className="rounded-[22px] p-4 border space-y-3.5 shadow-sm"
                  style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                >
                  {/* Top row: Thumbnail + Meta + Bookmark */}
                  <div className="flex items-start gap-3">
                    <div
                      onClick={() => onOpenPlanOverview(plan.id)}
                      className="w-16 h-16 rounded-2xl overflow-hidden shrink-0 cursor-pointer relative"
                      style={{ backgroundColor: 'var(--plan-tint)' }}
                    >
                      <PlanCoverImage
                        coverUrl={plan.coverUrl}
                        localCoverFallback={plan.localCoverFallback}
                        alt={plan.title}
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 text-[9px] font-bold text-center text-white bg-black/55 py-0.5">
                        {plan.daysTotal} DAYS
                      </span>
                    </div>

                    <div className="flex-1 min-w-0">
                      <p
                        className="text-[10px] font-bold uppercase tracking-wider truncate"
                        style={{ color: 'var(--plan-accent)' }}
                      >
                        {plan.category}
                      </p>
                      <h4
                        onClick={() => onOpenPlanOverview(plan.id)}
                        className="text-base font-bold truncate cursor-pointer"
                      >
                        {plan.title}
                      </h4>
                      <p className="text-xs mt-0.5" style={{ color: 'var(--plan-muted)' }}>
                        {plan.daysTotal} days · {plan.pace}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handleBookmarkClick(e, plan.id, plan.title)}
                      aria-label="Remove from saved"
                      className="w-8 h-8 rounded-full flex items-center justify-center transition active:scale-90"
                      style={{ color: 'var(--plan-accent)' }}
                    >
                      <Bookmark size={17} fill="currentColor" />
                    </button>
                  </div>

                  {/* Open footer: Preview plan › on left, Start plan → pill on right */}
                  <div className="flex items-center justify-between pt-1">
                    <button
                      type="button"
                      onClick={() => onOpenPlanOverview(plan.id)}
                      className="text-xs font-semibold inline-flex items-center gap-0.5 transition active:opacity-70"
                      style={{ color: 'var(--plan-muted)' }}
                    >
                      <span>Preview plan</span>
                      <ChevronRight size={14} />
                    </button>

                    <button
                      type="button"
                      onClick={() => onStartPlan(plan.id)}
                      className="px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95"
                      style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
                    >
                      <span>Start plan</span>
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* ======================== TAB 4: COMPLETED ======================== */}
        {activeTab === 'completed' && (
          <div className="space-y-4">
            {/* Milestone Bento */}
            <div className="grid grid-cols-2 gap-3">
              <div
                className="rounded-2xl p-4 border"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--plan-muted)' }}>
                  Plans Finished
                </p>
                <p className="text-2xl font-bold mt-1" style={{ color: 'var(--plan-accent)' }}>
                  {completedList.length}
                </p>
              </div>
              <div
                className="rounded-2xl p-4 border"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--plan-muted)' }}>
                  Scripture Days Read
                </p>
                <p className="text-2xl font-bold mt-1" style={{ color: 'var(--plan-gold)' }}>
                  {totalScriptureDaysRead}
                </p>
              </div>
            </div>

            {completedList.length === 0 ? (
              <div
                className="rounded-3xl p-7 text-center border space-y-3"
                style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
              >
                <p className="text-base font-bold">Your Milestone Archive Awaits</p>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--plan-muted)' }}>
                  Finish a reading plan to celebrate your journey, review reflection notes, and revisit favorite passages.
                </p>
                <button
                  type="button"
                  onClick={() => onTabChange(activePlansList.length > 0 ? 'my' : 'find')}
                  className="px-4 py-2 rounded-full text-xs font-bold"
                  style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
                >
                  {activePlansList.length > 0 ? 'Continue Reading' : 'Find Your First Plan'}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {completedList.map(({ id, plan, record }) => {
                  const notesCount = getSavedNotesForPlan(id).length;
                  return (
                    <div
                      key={id}
                      className="rounded-2xl p-4 border space-y-3"
                      style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                    >
                      <div className="flex items-start gap-3">
                        <PlanCoverImage
                          coverUrl={plan.coverUrl}
                          localCoverFallback={plan.localCoverFallback}
                          alt={plan.title}
                          className="w-14 h-14 rounded-xl object-cover shrink-0"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full inline-flex items-center gap-1"
                              style={{ backgroundColor: 'var(--plan-done-soft)', color: 'var(--plan-done)' }}
                            >
                              <Check size={10} /> Completed
                            </span>
                            {record.rating ? (
                              <button
                                type="button"
                                onClick={() => openRatingSheet(plan)}
                                className="text-xs font-bold inline-flex items-center gap-1"
                                style={{ color: 'var(--plan-gold)' }}
                              >
                                <Star size={12} fill="currentColor" /> {record.rating}.0
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openRatingSheet(plan)}
                                className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                                style={{ backgroundColor: 'var(--plan-gold-soft)', color: 'var(--plan-gold)' }}
                              >
                                ★ Rate Plan
                              </button>
                            )}
                          </div>
                          <h4 className="text-sm font-bold mt-1 truncate">{plan.title}</h4>
                          <p className="text-[11px] mt-0.5" style={{ color: 'var(--plan-muted)' }}>
                            {record.daysTotal} days · {notesCount} Saved Note{notesCount === 1 ? '' : 's'}
                          </p>
                          {record.finishedAt && (
                            <p className="text-[11px] mt-0.5 font-medium" style={{ color: 'var(--plan-done)' }}>
                              Last completed {formatCompletedDate(record.finishedAt)}
                              {record.timesCompleted > 1 ? ` · ${record.timesCompleted}×` : ''}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setArchiveModalPlanId(id)}
                          className="flex-1 py-2 rounded-full text-xs font-semibold border"
                          style={{ borderColor: 'var(--plan-border)', backgroundColor: 'var(--plan-tint)' }}
                        >
                          Notes & Archive
                        </button>
                        <button
                          type="button"
                          onClick={() => handleShareCompleted(plan)}
                          aria-label="Share completion"
                          className="w-9 h-9 rounded-full border flex items-center justify-center"
                          style={{ borderColor: 'var(--plan-border)' }}
                        >
                          <Share2 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onRestartPlan(plan.id)}
                          className="px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1"
                          style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
                        >
                          <RotateCcw size={12} /> Read Again
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* UNDO Saved Removal Toast */}
      {undoToast && (
        <div
          className="fixed bottom-[calc(var(--bottom-dock-height,84px)+0.75rem)] inset-x-4 max-w-md mx-auto rounded-2xl px-4 py-3 shadow-xl flex items-center justify-between gap-3 z-[120]"
          style={{ backgroundColor: 'var(--plan-pill-bg)', color: 'var(--plan-pill-text)' }}
        >
          <span className="text-xs font-medium truncate">
            Removed &ldquo;{undoToast.title}&rdquo; from Saved
          </span>
          <button
            type="button"
            onClick={() => {
              onToggleSaved(undoToast.planId);
              setUndoToast(null);
            }}
            className="text-xs font-extrabold uppercase tracking-wider px-2.5 py-1 rounded-full bg-white/20"
          >
            Undo
          </button>
        </div>
      )}

      {/* Completed Archive & Reflection Notes Sheet */}
      {archiveModalData && (
        <div className="fixed inset-0 z-[130] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="w-full max-w-lg max-h-[82vh] rounded-t-3xl sm:rounded-3xl p-5 overflow-y-auto space-y-4"
            style={{ backgroundColor: 'var(--plan-card)', color: 'var(--plan-text)' }}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--plan-done)' }}>
                  Completed Archive
                </p>
                <h3 className="text-lg font-bold">{archiveModalData.plan.title}</h3>
                {archiveModalData.record?.finishedAt && (
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--plan-muted)' }}>
                    Last completed {formatCompletedDate(archiveModalData.record.finishedAt)}
                    {archiveModalData.record.timesCompleted > 1
                      ? ` · Completed ${archiveModalData.record.timesCompleted} times`
                      : ''}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setArchiveModalPlanId(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'var(--plan-tint)' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--plan-muted)' }}>
                  Your Reflection Notes ({archiveModalData.notes.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const p = archiveModalData.plan;
                    setArchiveModalPlanId(null);
                    openRatingSheet(p);
                  }}
                  className="text-xs font-bold"
                  style={{ color: 'var(--plan-gold)' }}
                >
                  {archiveModalData.record.rating ? `★ ${archiveModalData.record.rating}/5 · Edit Rating` : '★ Rate This Plan'}
                </button>
              </div>

              {archiveModalData.notes.length === 0 ? (
                <p className="text-xs p-3.5 rounded-2xl" style={{ backgroundColor: 'var(--plan-tint)', color: 'var(--plan-muted)' }}>
                  No reflection notes were saved during this reading cycle.
                </p>
              ) : (
                archiveModalData.notes.map((n) => (
                  <div
                    key={n.day}
                    className="p-3.5 rounded-2xl border space-y-1"
                    style={{ backgroundColor: 'var(--plan-tint)', borderColor: 'var(--plan-border)' }}
                  >
                    <p className="text-[11px] font-bold" style={{ color: 'var(--plan-accent)' }}>
                      Day {n.day} {n.title ? `· ${n.title}` : ''}
                    </p>
                    <p className="text-xs leading-relaxed whitespace-pre-wrap">{n.text}</p>
                  </div>
                ))
              )}
            </div>

            <div className="grid grid-cols-2 gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const pid = archiveModalData.id;
                  setArchiveModalPlanId(null);
                  onOpenPlanOverview(pid);
                }}
                className="py-2.5 rounded-full text-xs font-bold border"
                style={{ borderColor: 'var(--plan-border)', backgroundColor: 'var(--plan-tint)' }}
              >
                Browse Readings
              </button>
              <button
                type="button"
                onClick={() => {
                  const pid = archiveModalData.id;
                  setArchiveModalPlanId(null);
                  onRestartPlan(pid);
                }}
                className="py-2.5 rounded-full text-xs font-bold"
                style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
              >
                Restart Plan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Plan Rating & Feedback Bottom Sheet */}
      {ratingModalPlan && (
        <div className="fixed inset-0 z-[130] bg-black/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div
            className="w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 space-y-4"
            style={{ backgroundColor: 'var(--plan-card)', color: 'var(--plan-text)' }}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--plan-gold)' }}>
                  Rate Reading Plan
                </p>
                <h3 className="text-base font-bold">{ratingModalPlan.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setRatingModalPlan(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ backgroundColor: 'var(--plan-tint)' }}
              >
                <X size={16} />
              </button>
            </div>

            <div className="flex items-center justify-center gap-2 py-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setRatingValue(star)}
                  className="p-1.5 transition active:scale-90"
                  style={{ color: star <= ratingValue ? 'var(--plan-gold)' : 'var(--plan-track)' }}
                >
                  <Star size={28} fill={star <= ratingValue ? 'currentColor' : 'none'} />
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5 justify-center">
              {QUICK_TAGS.map((tag) => {
                const active = ratingTags.includes(tag);
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() =>
                      setRatingTags((prev) =>
                        prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
                      )
                    }
                    className="px-3 py-1 rounded-full text-[11px] font-semibold border transition"
                    style={{
                      backgroundColor: active ? 'var(--plan-gold-soft)' : 'var(--plan-tint)',
                      borderColor: active ? 'var(--plan-gold)' : 'var(--plan-border)',
                      color: active ? 'var(--plan-gold)' : 'var(--plan-muted)',
                    }}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>

            <textarea
              rows={3}
              maxLength={500}
              value={ratingFeedback}
              onChange={(e) => setRatingFeedback(e.target.value)}
              placeholder="Share optional feedback (how this plan encouraged you or can improve)..."
              className="w-full rounded-2xl p-3 text-xs focus:outline-none border resize-none"
              style={{
                backgroundColor: 'var(--plan-tint)',
                borderColor: 'var(--plan-border)',
                color: 'var(--plan-text)',
              }}
            />

            {ratingMsg && (
              <p className="text-[11px] text-center font-medium" style={{ color: 'var(--plan-gold)' }}>
                {ratingMsg}
              </p>
            )}

            <button
              type="button"
              onClick={handleSaveRating}
              disabled={isSubmittingRating}
              className="w-full py-3 rounded-full text-xs font-bold transition active:scale-95 disabled:opacity-60"
              style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
            >
              {isSubmittingRating ? 'Saving Rating...' : 'Save Rating & Feedback'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlansLandingView;
