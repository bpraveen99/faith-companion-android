import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  CalendarDays,
  Compass,
  HeartHandshake,
  Search,
} from 'lucide-react';
import DevotionalReader from '../devotionals/DevotionalReader';
import {
  getAvailableDevotionalLanguages,
  toMonthDayKey,
} from '../devotionals/devotionalParser';
import TopicsHub, { TopicCoverImage } from '../topics/TopicsHub';
import {
  fetchTopicsCatalog,
  getCachedTopicsCatalogSnapshot,
} from '../topics/topicsCatalogService';
import ReadingPlansHub from '../plans/ReadingPlansHub';
import {
  fetchPlansCatalog,
  getCachedPlansCatalogSnapshot,
  resolvePlanLocale,
} from '../plans/plansCatalogService';
import { PlanCoverImage } from '../plans/planUiUtils';
import LiteratureHub from '../literature/LiteratureHub';
import {
  fetchRemoteBooksCatalog,
  getCachedBooksCatalogSnapshot,
} from '../literature/booksCatalogService';
import BookCover from '../literature/BookCover';
import KidsZone from '../kids/KidsZone';
import DiscoverSearchModal from './DiscoverSearchModal';

/**
 * Redesigned content-first Discover hub:
 * 1. Minimal Premium header + subtle cross watermark (plus compact sticky search bar on scroll)
 * 2. Full-width Universal Search entry
 * 3. Borderless standalone Quick Shortcuts strip
 * 4. What are you seeking today? (borderless 3x2 Topic photos)
 * 5. Grow in His Word (horizontal real Reading Plans carousel)
 * 6. Prayer Wall photographic banner
 * 7. Christian Literature (horizontal real Book covers shelf)
 * 8. Daily Devotionals (2 editorial series cards with truthful EN / TE labels)
 * 9. Little Lambs — Kids Zone storybook banner
 * 10. Saved Verses & Collections compact utility row
 */
const DiscoverTab = ({
  onNavigateBibleRef,
  onNavigateTab,
  onOpenPrayerWall,
  onSongSelect,
  kidSafeLocked = false,
  onSetKidSafeLocked,
  initialTarget = null,
  onConsumeTarget,
}) => {
  const [activeHub, setActiveHub] = useState(null); // null | 'devotionals' | 'plans' | 'topics' | 'literature' | 'kids'
  const [devotionalScreen, setDevotionalScreen] = useState('hub');
  const [devotionalDate, setDevotionalDate] = useState(null);
  const [selectedTopicId, setSelectedTopicId] = useState(null);
  const [initialPlanId, setInitialPlanId] = useState(null);
  const [initialPlanTab, setInitialPlanTab] = useState(null);
  const [initialBookTarget, setInitialBookTarget] = useState(null);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isHeaderCompact, setIsHeaderCompact] = useState(false);

  const [streamsLang, setStreamsLang] = useState(() => localStorage.getItem('streams_lang') || 'en');
  const [topicsCatalog, setTopicsCatalog] = useState(() => getCachedTopicsCatalogSnapshot());
  const [plansCatalog, setPlansCatalog] = useState(() => getCachedPlansCatalogSnapshot());
  const [booksCatalog, setBooksCatalog] = useState(() => getCachedBooksCatalogSnapshot());

  // Sync lightweight directory snapshots (respecting existing 12h TTL caches)
  useEffect(() => {
    let alive = true;
    fetchTopicsCatalog({ forceRefresh: false }).then((snap) => {
      if (alive && snap) setTopicsCatalog(snap);
    });
    fetchPlansCatalog({ forceRefresh: false }).then((snap) => {
      if (alive && snap) setPlansCatalog(snap);
    });
    fetchRemoteBooksCatalog({ forceRefresh: false }).then((snap) => {
      if (alive && snap) setBooksCatalog(snap);
    });
    return () => {
      alive = false;
    };
  }, []);

  // Compact sticky bar visibility on vertical scroll
  useEffect(() => {
    const onScroll = () => {
      const compact = window.scrollY > 118;
      setIsHeaderCompact((prev) => (prev !== compact ? compact : prev));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Deep-link entry from Home widgets / cross-tab routes
  useEffect(() => {
    if (initialTarget?.section === 'plans') {
      setInitialPlanId(initialTarget.planId || null);
      setInitialPlanTab(initialTarget.planId ? null : 'find');
      setActiveHub('plans');
      onConsumeTarget?.();
    } else if (initialTarget?.section === 'literature') {
      setInitialBookTarget(
        initialTarget.bookId
          ? { bookId: initialTarget.bookId, chapterNo: initialTarget.chapterNo || 1 }
          : null
      );
      setActiveHub('literature');
      onConsumeTarget?.();
    } else if (initialTarget?.section === 'search') {
      setIsSearchOpen(true);
      onConsumeTarget?.();
    }
  }, [initialTarget, onConsumeTarget]);

  const shortcuts = [
    { id: 'prayer', label: 'Prayer', icon: HeartHandshake, grad: 'linear-gradient(135deg, #6d28d9, #a855f7)' },
    { id: 'topics', label: 'Topics', icon: Compass, grad: 'linear-gradient(135deg, #4338ca, #6366f1)' },
    { id: 'books', label: 'Books', icon: BookOpen, grad: 'linear-gradient(135deg, #91601C, #c88a2e)' },
    { id: 'plans', label: 'Plans', icon: CalendarDays, grad: 'linear-gradient(135deg, #3d4f32, #556e46)' },
  ];

  // Featured Reading Plans: configured featuredPlanIds first, then deterministic published order
  const featuredPlans = useMemo(() => {
    const all = plansCatalog?.plansList || [];
    const byId = plansCatalog?.plansMap || {};
    const ordered = [];
    const seen = new Set();

    for (const id of plansCatalog?.featuredPlanIds || []) {
      const item = byId[id];
      if (item && !seen.has(item.id)) {
        seen.add(item.id);
        ordered.push(item);
      }
    }
    for (const item of all) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        ordered.push(item);
      }
    }
    return ordered.slice(0, 6);
  }, [plansCatalog]);

  // Featured Literature shelf: featuredWorkIds/featured first, English default/deduplicated by workId, up to 8 books
  const shelfBooks = useMemo(() => {
    const rawBooks = booksCatalog?.books || [];
    const featuredIds = new Set(booksCatalog?.featuredWorkIds || []);
    const byWork = new Map();

    // Prefer English edition cleanly if multiple language editions share one workId
    for (const b of rawBooks) {
      const key = b.workId || b.id;
      const existing = byWork.get(key);
      if (!existing || (existing.language !== 'en' && b.language === 'en')) {
        byWork.set(key, b);
      }
    }

    const deduped = Array.from(byWork.values());
    const prioritized = [];
    const seen = new Set();

    for (const b of deduped) {
      if (featuredIds.has(b.workId) || featuredIds.has(b.id) || b.featured) {
        seen.add(b.id);
        prioritized.push(b);
      }
    }
    for (const b of deduped) {
      if (!seen.has(b.id)) {
        seen.add(b.id);
        prioritized.push(b);
      }
    }
    return prioritized.slice(0, 8);
  }, [booksCatalog]);

  const todayMmDd = useMemo(() => toMonthDayKey(new Date()), []);
  const breadLangs = useMemo(() => getAvailableDevotionalLanguages('bread', todayMmDd), [todayMmDd]);
  const streamsLangs = useMemo(() => getAvailableDevotionalLanguages('streams', todayMmDd), [todayMmDd]);

  const formatLangSummary = (langs = []) => {
    const hasEn = langs.includes('en');
    const hasTe = langs.includes('te');
    if (hasEn && hasTe) return 'EN & తెలుగు';
    if (hasTe) return 'తెలుగు';
    return 'English';
  };

  const openTopics = (topicId = null) => {
    setSelectedTopicId(topicId);
    setActiveHub('topics');
  };

  const openDevotional = (screen = 'hub', dateKey = null, lang = null) => {
    setDevotionalScreen(screen);
    setDevotionalDate(dateKey);
    if (lang) {
      setStreamsLang(lang);
      try {
        localStorage.setItem('streams_lang', lang);
      } catch {
        // ignore
      }
    }
    setActiveHub('devotionals');
  };

  const openPlan = (planId = null, tab = null) => {
    setInitialPlanId(planId);
    setInitialPlanTab(tab);
    setActiveHub('plans');
  };

  const openBookDetails = (bookId) => {
    setInitialBookTarget({ bookId, openDetailsOnly: true });
    setActiveHub('literature');
  };

  return (
    <div className="min-h-screen animate-fade-in">
      {/* Compact Sticky Discover Bar when scrolled past expanded header */}
      <div
        className={`fixed top-0 left-0 right-0 z-[95] transition-all duration-200 ${
          isHeaderCompact ? 'opacity-100 translate-y-0 pointer-events-auto' : 'opacity-0 -translate-y-2 pointer-events-none'
        }`}
      >
        <div
          className="fc-hero max-w-md mx-auto px-5 pb-3 flex items-center justify-between border-b border-black/5 shadow-sm"
          style={{ paddingTop: 'calc(0.65rem + env(safe-area-inset-top, 0px))' }}
        >
          <span className="text-lg font-extrabold tracking-tight text-white">Discover</span>
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            aria-label="Search Scripture, topics, books and plans"
            className="w-10 h-10 rounded-full fc-hero-control flex items-center justify-center text-white active:scale-95 transition"
          >
            <Search size={17} />
          </button>
        </div>
      </div>

      {/* 1. Expanded Discover Header + 2. Universal Search + 3. Borderless Quick Shortcuts */}
      <div
        className="fc-hero relative overflow-hidden text-white pb-8"
        style={{ paddingTop: 'calc(1.15rem + env(safe-area-inset-top, 0px))' }}
      >
        {/* Subtle low-contrast Cross silhouette watermark */}
        <svg
          aria-hidden="true"
          className="fc-discover-cross absolute right-5 w-40 h-24 opacity-25 pointer-events-none"
          style={{ top: 'calc(0.35rem + env(safe-area-inset-top, 0px))' }}
          viewBox="0 0 180 110"
          fill="none"
        >
          <circle cx="104" cy="44" r="24" fill="currentColor" opacity="0.12" className="text-[#c8c4d2]" />
          <path d="M104 16 V68 M88 31 H120" stroke="var(--fc-discover-cross, #0e0c14)" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M12 110 Q100 58 178 88 L178 110 Z" fill="var(--fc-discover-cross, #0e0c14)" opacity="0.62" />
        </svg>

        <div className="relative z-10 px-5 space-y-3.5">
          <div>
            <h1 className="text-[26px] font-extrabold tracking-tight text-white leading-tight">
              Discover
            </h1>
            <p className="text-xs fc-hero-subtitle mt-0.5">
              Grow daily in Scripture, prayer &amp; truth
            </p>
          </div>

          {/* 2. Full-Width Universal Search Entry */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(true)}
            aria-label="Search Scripture, topics, books and plans"
            className="w-full min-h-[48px] px-4 py-3 rounded-2xl fc-hero-control flex items-center gap-2.5 text-left active:scale-[0.99] transition focus:outline-none focus:ring-2 focus:ring-violet-400/70"
          >
            <Search size={17} aria-hidden="true" className="fc-hero-subtitle shrink-0" />
            <span className="text-sm fc-hero-subtitle truncate">
              Search Scripture, topics, books &amp; plans
            </span>
          </button>
        </div>

        {/* 3. Spacious Borderless Quick Shortcuts (4 primary entry icons) */}
        <div className="relative z-10 mt-4 px-5 grid grid-cols-4 gap-3">
          {shortcuts.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id === 'prayer') onOpenPrayerWall?.();
                  else if (s.id === 'topics') openTopics(null);
                  else if (s.id === 'books') setActiveHub('literature');
                  else openPlan(null, 'find');
                }}
                className="min-h-[48px] flex flex-col items-center gap-1.5 active:scale-95 transition focus:outline-none"
              >
                <div
                  className="w-12 h-12 rounded-[14px] flex items-center justify-center text-white fc-hero-keep-white shadow-sm"
                  style={{ background: s.grad }}
                >
                  <Icon size={20} />
                </div>
                <span className="text-xs font-semibold text-white/95 leading-tight">
                  {s.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Content Body */}
      <div className="fc-canvas rounded-t-[26px] -mt-4 pt-5 px-4 pb-28 space-y-6 relative z-10 min-h-[70vh]">
        {/* 4. What are you seeking today? (Borderless 3x2 Topic Grid) */}
        <section aria-labelledby="discover-topics-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h2 id="discover-topics-heading" className="text-[18px] font-extrabold text-text-main tracking-tight">
              What are you seeking today?
            </h2>
            <button
              type="button"
              onClick={() => openTopics(null)}
              className="text-xs font-bold text-accent-violet inline-flex items-center gap-1 shrink-0 py-1"
            >
              <span>See all</span>
              <ArrowRight size={13} aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 min-[340px]:grid-cols-3 gap-2.5">
            {(topicsCatalog.featuredTopics || []).slice(0, 6).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openTopics(t.id)}
                aria-label={`${t.title} — ${t.subtitle}`}
                className="relative aspect-[1/1.02] w-full min-w-0 rounded-2xl overflow-hidden text-left active:scale-95 transition border border-[var(--surface-border)] shadow-sm"
              >
                <TopicCoverImage
                  coverUrl={t.coverUrl}
                  localCoverFallback={t.localCoverFallback}
                  accent={t.accent}
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 flex items-end p-2.5"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(12,10,20,0.03) 38%, rgba(12,10,20,0.82) 100%)',
                  }}
                >
                  <span
                    className="text-[13px] font-extrabold text-white leading-tight line-clamp-2"
                    style={{ textShadow: '0 1px 4px rgba(0,0,0,0.55)' }}
                  >
                    {t.shortTitle}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 5. Grow in His Word — Real Reading Plans Carousel */}
        {featuredPlans.length > 0 && (
          <section aria-labelledby="discover-plans-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h2 id="discover-plans-heading" className="text-[18px] font-extrabold text-text-main tracking-tight">
                Grow in His Word
              </h2>
              <button
                type="button"
                onClick={() => openPlan(null, 'find')}
                className="text-xs font-bold text-accent-violet inline-flex items-center gap-1 shrink-0 py-1"
              >
                <span>See all</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 scroll-px-4 pb-1 snap-x snap-proximity">
              {featuredPlans.map((plan) => {
                const loc = resolvePlanLocale(plan);
                return (
                  <button
                    key={plan.id}
                    type="button"
                    onClick={() => openPlan(plan.id)}
                    className="relative w-[47%] min-w-[164px] max-w-[204px] aspect-[5/3.6] rounded-2xl overflow-hidden shrink-0 snap-start text-left border border-[var(--surface-border)] shadow-sm active:scale-[0.98] transition"
                  >
                    <PlanCoverImage
                      coverUrl={plan.coverUrl}
                      localCoverFallback={plan.localCoverFallback}
                      alt={loc.title}
                      className="w-full h-full object-cover"
                    />
                    <div
                      className="absolute inset-0 flex flex-col justify-end p-3"
                      style={{
                        background:
                          'linear-gradient(180deg, rgba(10,12,20,0.06) 24%, rgba(10,12,20,0.88) 100%)',
                      }}
                    >
                      <span
                        className="text-sm font-extrabold text-white leading-tight line-clamp-2"
                        style={{ textShadow: '0 1px 4px rgba(0,0,0,0.6)' }}
                      >
                        {loc.title}
                      </span>
                      <span className="text-[11px] font-semibold text-white/80 mt-0.5 truncate">
                        {plan.daysTotal} days{loc.pace ? ` · ${loc.pace}` : ''}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* 6. Prayer Wall Photographic Banner */}
        <section aria-label="Prayer Wall">
          <div
            role="button"
            tabIndex={0}
            onClick={() => onOpenPrayerWall?.()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onOpenPrayerWall?.();
              }
            }}
            className="rounded-[20px] min-h-[158px] relative overflow-hidden cursor-pointer border border-white/10 shadow-md active:scale-[0.99] transition flex items-center"
            style={{ background: '#19152b' }}
          >
            <img
              src="/assets/discover/prayer_wall.jpg"
              alt=""
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover object-right pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(90deg, rgba(21, 17, 40, 0.94) 0%, rgba(28, 22, 52, 0.78) 46%, rgba(21, 17, 40, 0.12) 100%)',
              }}
            />
            <div className="relative z-10 p-5 max-w-[68%] space-y-2.5">
              <h2 className="text-xl font-extrabold text-white leading-tight">
                Prayer Wall
              </h2>
              <p className="text-xs text-white/85 leading-snug">
                Share requests and pray together.
              </p>
              <div className="pt-0.5">
                <span
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-bold shadow text-white"
                  style={{ backgroundColor: '#7251C7' }}
                >
                  <span>Pray together</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Christian Literature — Real Portrait Book Covers Carousel */}
        {shelfBooks.length > 0 && (
          <section aria-labelledby="discover-lit-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2 px-0.5">
              <h2 id="discover-lit-heading" className="text-[18px] font-extrabold text-text-main tracking-tight">
                Christian Literature
              </h2>
              <button
                type="button"
                onClick={() => {
                  setInitialBookTarget({ tab: 'explore' });
                  setActiveHub('literature');
                }}
                className="text-xs font-bold text-accent-violet inline-flex items-center gap-1 shrink-0 py-1"
              >
                <span>See all</span>
                <ArrowRight size={13} aria-hidden="true" />
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-4 px-4 scroll-px-4 pb-1 snap-x snap-proximity">
              {shelfBooks.map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => openBookDetails(book.id)}
                  className="w-[31%] min-w-[106px] max-w-[130px] shrink-0 snap-start text-left space-y-1.5 active:scale-[0.98] transition focus:outline-none"
                >
                  <div className="aspect-[2/3] w-full rounded-xl overflow-hidden shadow-md border border-[var(--surface-border)] bg-[var(--surface-elevated)]">
                    <BookCover
                      book={book}
                      useThumb
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="px-0.5 space-y-0.5">
                    <p className="text-[13px] font-bold text-text-main leading-snug line-clamp-2">
                      {book.title}
                    </p>
                    {book.author && (
                      <p className="text-[11px] text-text-muted truncate">{book.author}</p>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 8. Daily Devotionals (Two Series Cards with Approved Artwork) */}
        <section aria-labelledby="discover-devo-heading" className="space-y-3">
          <h2 id="discover-devo-heading" className="text-[18px] font-extrabold text-text-main tracking-tight px-0.5">
            Daily Devotionals
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => openDevotional('bread')}
              className="relative rounded-2xl overflow-hidden aspect-[5/3.6] text-left border border-violet-400/25 shadow-sm active:scale-[0.98] transition"
              style={{ background: '#1e1638' }}
            >
              <img
                src="/assets/devotionals/daily_bread.jpg"
                alt="Daily Bread"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(28, 18, 52, 0.14) 15%, rgba(22, 14, 42, 0.90) 100%)',
                }}
              />
              <div className="relative z-10 h-full p-3 flex flex-col justify-end">
                <div className="text-sm font-extrabold text-white leading-tight">
                  Daily Bread
                </div>
                <div className="flex items-center justify-between gap-1 mt-0.5">
                  <span className="text-[11.5px] font-semibold text-violet-200">
                    {formatLangSummary(breadLangs)}
                  </span>
                  <ArrowRight size={13} className="text-white/85 shrink-0" aria-hidden="true" />
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => openDevotional('streams')}
              className="relative rounded-2xl overflow-hidden aspect-[5/3.6] text-left border border-amber-400/25 shadow-sm active:scale-[0.98] transition"
              style={{ background: '#261b10' }}
            >
              <img
                src="/assets/devotionals/streams_desert.jpg"
                alt="Streams in the Desert"
                loading="lazy"
                className="absolute inset-0 w-full h-full object-cover pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(36, 24, 12, 0.14) 15%, rgba(26, 17, 9, 0.92) 100%)',
                }}
              />
              <div className="relative z-10 h-full p-3 flex flex-col justify-end">
                <div className="text-sm font-extrabold text-white leading-tight">
                  Streams in the Desert
                </div>
                <div className="flex items-center justify-between gap-1 mt-0.5">
                  <span className="text-[11.5px] font-bold text-amber-300">
                    {formatLangSummary(streamsLangs)}
                  </span>
                  <ArrowRight size={13} className="text-white/85 shrink-0" aria-hidden="true" />
                </div>
              </div>
            </button>
          </div>
        </section>

        {/* 9. Little Lambs — Kids Zone Banner */}
        <section aria-label="Little Lambs Kids Zone">
          <div
            role="button"
            tabIndex={0}
            onClick={() => setActiveHub('kids')}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveHub('kids');
              }
            }}
            className="rounded-[20px] min-h-[146px] relative overflow-hidden cursor-pointer border border-white/10 shadow-md active:scale-[0.99] transition flex items-center"
            style={{ background: '#1e2824' }}
          >
            <img
              src="/assets/discover/kids_lamb.jpg"
              alt=""
              loading="lazy"
              className="absolute inset-0 w-full h-full object-cover object-right pointer-events-none"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(90deg, rgba(22, 30, 34, 0.90) 0%, rgba(26, 35, 38, 0.72) 48%, rgba(22, 30, 34, 0.08) 100%)',
              }}
            />
            <div className="relative z-10 p-5 max-w-[66%] space-y-2">
              <h2 className="text-base font-extrabold text-white leading-tight">
                Little Lambs – Kids Zone
              </h2>
              <p className="text-xs text-white/85 leading-snug">
                Bible stories, songs &amp; more.
              </p>
              <div className="pt-0.5">
                <span
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold shadow"
                  style={{ backgroundColor: '#F4E8CF', color: '#1F2E25' }}
                >
                  <span>Open</span>
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 10. Saved Verses & Collections Compact Utility Row */}
        <section aria-label="Saved Verses and Collections">
          <button
            type="button"
            onClick={() => onNavigateTab?.('bible', { ref: { openCollections: true } })}
            className="w-full fc-card rounded-2xl p-3.5 min-h-[64px] flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
                <Bookmark size={18} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="text-sm font-extrabold text-text-main">
                  Saved Verses &amp; Collections
                </div>
                <div className="text-xs text-text-muted truncate">
                  Bookmarks, highlights &amp; notes
                </div>
              </div>
            </div>
            <ArrowRight size={16} className="text-text-muted shrink-0" aria-hidden="true" />
          </button>
        </section>
      </div>

      {/* Unified Cross-Content Search Modal */}
      <DiscoverSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        topicsCatalog={topicsCatalog}
        plansCatalog={plansCatalog}
        booksCatalog={booksCatalog}
        onOpenBibleRef={(ref) => onNavigateBibleRef?.(ref)}
        onOpenTopic={(topicId) => {
          setIsSearchOpen(false);
          openTopics(topicId);
        }}
        onOpenPlan={(planId) => {
          setIsSearchOpen(false);
          openPlan(planId);
        }}
        onOpenBook={(bookId) => {
          setIsSearchOpen(false);
          openBookDetails(bookId);
        }}
        onOpenDevotional={(kind, mmDd, lang) => {
          setIsSearchOpen(false);
          openDevotional(kind, mmDd, lang);
        }}
        onSelectSong={(song, list) => onSongSelect?.(song, list)}
      />

      {/* Sub-Feature Full-Screen Readers & Modals */}
      <DevotionalReader
        isOpen={activeHub === 'devotionals'}
        initialScreen={devotionalScreen}
        initialLang={streamsLang}
        initialDate={devotionalDate}
        onLangChange={(lang) => {
          setStreamsLang(lang);
          localStorage.setItem('streams_lang', lang);
        }}
        onClose={() => {
          setActiveHub(null);
          setDevotionalDate(null);
        }}
        onReadVerseInBible={(ref) => {
          setActiveHub(null);
          setDevotionalDate(null);
          onNavigateBibleRef?.(ref);
        }}
      />

      <TopicsHub
        isOpen={activeHub === 'topics'}
        initialTopicId={selectedTopicId}
        onClose={() => setActiveHub(null)}
        onOpenPlan={(planId) => {
          setInitialPlanId(planId);
          setInitialPlanTab(null);
          setActiveHub('plans');
        }}
        onReadVerseInBible={(ref) => {
          setActiveHub(null);
          onNavigateBibleRef?.(ref);
        }}
      />

      <ReadingPlansHub
        isOpen={activeHub === 'plans'}
        initialPlanId={initialPlanId}
        initialLandingTab={initialPlanTab}
        onClose={() => {
          setActiveHub(null);
          setInitialPlanId(null);
          setInitialPlanTab(null);
        }}
        onReadVerseInBible={(ref) => {
          setActiveHub(null);
          setInitialPlanId(null);
          setInitialPlanTab(null);
          onNavigateBibleRef?.(ref);
        }}
      />

      <LiteratureHub
        isOpen={activeHub === 'literature'}
        initialTarget={initialBookTarget}
        onConsumeTarget={() => setInitialBookTarget(null)}
        onClose={() => {
          setActiveHub(null);
          setInitialBookTarget(null);
        }}
        onReadVerseInBible={(ref) => {
          setActiveHub(null);
          setInitialBookTarget(null);
          onNavigateBibleRef?.(ref);
        }}
      />

      <KidsZone
        isOpen={activeHub === 'kids'}
        onClose={() => setActiveHub(null)}
        kidSafeLocked={kidSafeLocked}
        onSetKidSafeLocked={onSetKidSafeLocked}
      />
    </div>
  );
};

export default DiscoverTab;
