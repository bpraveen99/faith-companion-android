import React, { useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Compass,
  HeartHandshake,
  Baby,
  Sunrise,
  Bookmark,
  Search,
} from 'lucide-react';
import DevotionalReader from '../devotionals/DevotionalReader';
import TopicsHub, { TopicCoverImage } from '../topics/TopicsHub';
import {
  fetchTopicsCatalog,
  getCachedTopicsCatalogSnapshot,
} from '../topics/topicsCatalogService';
import ReadingPlansHub from '../plans/ReadingPlansHub';
import LiteratureHub from '../literature/LiteratureHub';
import KidsZone from '../kids/KidsZone';

/**
 * 1st-level Discover hub aligned with the approved discover_mockups design:
 * - Cross Sunrise hero + swipeable frosted shortcut strip
 * - Prayer Wall spotlight
 * - Bible Topics horizontal artistic tiles
 * - Paired Literature & Reading Plans cards
 * - Paired Daily Bread & Streams in the Desert devotionals card
 * - Kids Zone ("Little Lambs") & Saved Collections links
 */
const DiscoverTab = ({
  onNavigateBibleRef,
  onNavigateTab,
  onOpenPrayerWall,
  kidSafeLocked = false,
  onSetKidSafeLocked,
  initialTarget = null,
  onConsumeTarget,
}) => {
  const [activeHub, setActiveHub] = useState(null); // null | 'devotionals' | 'plans' | 'topics' | 'literature' | 'kids'
  const [devotionalScreen, setDevotionalScreen] = useState('hub'); // 'hub' | 'streams' | 'bread'
  const [selectedTopicId, setSelectedTopicId] = useState(null);
  const [initialPlanId, setInitialPlanId] = useState(null);
  const [initialBookTarget, setInitialBookTarget] = useState(null);
  const [streamsLang, setStreamsLang] = useState(() => localStorage.getItem('streams_lang') || 'en');
  const [topicsCatalog, setTopicsCatalog] = useState(() => getCachedTopicsCatalogSnapshot());

  React.useEffect(() => {
    let alive = true;
    fetchTopicsCatalog({ forceRefresh: false }).then((snap) => {
      if (alive && snap) setTopicsCatalog(snap);
    });
    return () => {
      alive = false;
    };
  }, []);

  React.useEffect(() => {
    if (initialTarget?.section === 'plans') {
      setInitialPlanId(initialTarget.planId || null);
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
    }
  }, [initialTarget, onConsumeTarget]);

  const shortcuts = [
    { id: 'prayer', label: 'Prayer', icon: HeartHandshake, grad: 'linear-gradient(135deg, #6d28d9, #a855f7)' },
    { id: 'topics', label: 'Topics', icon: Compass, grad: 'linear-gradient(135deg, #4338ca, #6366f1)' },
    { id: 'literature', label: 'Books', icon: BookOpen, grad: 'linear-gradient(135deg, #91601C, #c88a2e)' },
    { id: 'plans', label: 'Plans', icon: CalendarDays, grad: 'linear-gradient(135deg, #3d4f32, #556e46)' },
    { id: 'devotionals', label: 'Devotions', icon: Sunrise, grad: 'linear-gradient(135deg, #b45309, #d97706)' },
    { id: 'kids', label: 'Kids', icon: Baby, grad: 'linear-gradient(135deg, #be185d, #ec4899)' },
  ];

  const openTopics = (topicId = null) => {
    setSelectedTopicId(topicId);
    setActiveHub('topics');
  };

  const openDevotional = (screen = 'hub') => {
    setDevotionalScreen(screen);
    setActiveHub('devotionals');
  };

  return (
    <div className="min-h-screen animate-fade-in">
      {/* Shared Signature Header + Swipeable Quick-Jump Strip */}
      <div
        className="fc-hero relative overflow-hidden text-white pb-10"
        style={{
          paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))',
        }}
      >
        {/* Subtle Hill + Cross Silhouette (low-contrast watermark below status bar) */}
        <svg
          className="fc-discover-cross absolute right-10 w-40 h-24 opacity-30 pointer-events-none"
          style={{ top: 'calc(0.45rem + env(safe-area-inset-top, 0px))' }}
          viewBox="0 0 180 110"
          fill="none"
        >
          <circle cx="96" cy="46" r="24" fill="currentColor" opacity="0.14" className="text-[#c8c4d2]" />
          <path d="M96 18 V66 M82 32 H110" stroke="var(--fc-discover-cross, #0e0c14)" strokeWidth="4" strokeLinecap="round" />
          <path d="M10 110 Q95 58 175 88 L175 110 Z" fill="var(--fc-discover-cross, #0e0c14)" opacity="0.72" />
        </svg>

        <div className="relative z-10 px-5 pb-3 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white">Discover</h1>
            <p className="text-xs fc-hero-subtitle">Grow daily in Scripture, prayer &amp; truth</p>
          </div>
          <button
            type="button"
            onClick={() => openTopics(null)}
            className="w-9 h-9 rounded-full fc-hero-control flex items-center justify-center text-white shrink-0 active:scale-95 transition"
            aria-label="Search Topics"
          >
            <Search size={16} />
          </button>
        </div>

        {/* Swipeable Frosted Quick-Jump Strip */}
        <div className="relative z-10 px-4 flex gap-2 overflow-x-auto no-scrollbar">
          {shortcuts.map((s) => {
            const Icon = s.icon;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => {
                  if (s.id === 'prayer') onOpenPrayerWall?.();
                  else if (s.id === 'topics') openTopics(null);
                  else if (s.id === 'devotionals') openDevotional('hub');
                  else setActiveHub(s.id);
                }}
                className="min-w-[74px] fc-hero-control backdrop-blur-md rounded-2xl py-2 px-1.5 flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white fc-hero-keep-white shadow"
                  style={{ background: s.grad }}
                >
                  <Icon size={17} />
                </div>
                <span className="text-xs font-semibold text-white/95">{s.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Rounded Overlapping Canvas */}
      <div className="fc-canvas rounded-t-[26px] -mt-7 pt-4 px-4 pb-28 space-y-3.5 relative z-10 min-h-[70vh]">
        {/* 1. Prayer Wall Spotlight */}
        <div
          onClick={() => onOpenPrayerWall?.()}
          className="rounded-3xl p-4 relative overflow-hidden text-white shadow-lg cursor-pointer active:scale-[0.99] transition"
          style={{
            background:
              'radial-gradient(circle at 88% 45%, rgba(251, 191, 36, 0.34), transparent 52%), linear-gradient(135deg, #1b173c 0%, #2b1e54 100%)',
            border: '1px solid rgba(255,255,255,0.12)',
          }}
        >
          <div className="space-y-2 relative z-10">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg bg-violet-500/35 flex items-center justify-center text-white">
                <HeartHandshake size={15} />
              </span>
              <span className="text-sm font-extrabold text-white">Prayer Wall</span>
            </div>
            <p className="text-xs text-white/80 leading-snug">
              Share requests, pray with others &amp; lift up your church family together.
            </p>
            <div className="pt-0.5">
              <span className="inline-block px-3.5 py-1.5 rounded-full fc-accent-bg text-xs font-bold shadow">
                Pray Now →
              </span>
            </div>
          </div>
        </div>

        {/* 2. Bible Topics (Horizontal Artistic Tiles) */}
        <div className="fc-card rounded-3xl p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-lg fc-accent-soft flex items-center justify-center">
                <Compass size={14} />
              </span>
              <div>
                <div className="text-sm font-extrabold text-text-main">Bible Topics</div>
                <div className="text-xs text-text-muted">Explore God’s Word by theme</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openTopics(null)}
              className="text-xs font-bold text-accent-violet"
            >
              See all →
            </button>
          </div>

          <div className="grid grid-cols-2 min-[340px]:grid-cols-3 gap-2">
            {(topicsCatalog.featuredTopics || []).slice(0, 6).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openTopics(t.id)}
                aria-label={`${t.title} — ${t.subtitle}`}
                className="relative aspect-[4/3.4] w-full min-w-0 rounded-2xl overflow-hidden cursor-pointer border border-[var(--surface-border)] text-left active:scale-95 transition"
              >
                <TopicCoverImage
                  coverUrl={t.coverUrl}
                  localCoverFallback={t.localCoverFallback}
                  accent={t.accent}
                  className="w-full h-full object-cover"
                />
                <div
                  className="absolute inset-0 flex items-end p-2"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(12,10,20,0.02) 32%, rgba(12,10,20,0.80) 100%)',
                  }}
                >
                  <span
                    className="text-[11.5px] font-extrabold text-white leading-tight line-clamp-2"
                    style={{ textShadow: '0 1px 3px rgba(0,0,0,0.5)' }}
                  >
                    {t.shortTitle}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* 3. Paired Literature & Reading Plans */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => setActiveHub('literature')}
            className="rounded-3xl p-3.5 text-white space-y-2 shadow relative overflow-hidden text-left active:scale-[0.98] transition"
            style={{
              background: 'linear-gradient(145deg, #4b2e16 0%, #1c1528 100%)',
              border: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <div className="w-8 h-8 rounded-xl bg-amber-500/25 text-amber-300 flex items-center justify-center">
              <BookOpen size={16} />
            </div>
            <div>
              <div className="text-sm font-extrabold text-white">Literature</div>
              <div className="text-xs text-white/80 mt-0.5 leading-snug">
                Gifts of the Holy Spirit &amp; books
              </div>
            </div>
            <span className="inline-block px-2.5 py-1 rounded-full bg-amber-500/25 text-amber-200 text-xs font-bold">
              Explore →
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveHub('plans')}
            className="rounded-3xl p-3.5 text-white space-y-2 shadow relative overflow-hidden text-left active:scale-[0.98] transition"
            style={{
              background: 'linear-gradient(145deg, #324229 0%, #1c2419 100%)',
              border: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <div className="w-8 h-8 rounded-xl bg-[#A3C98C]/20 text-[#CDE3BC] flex items-center justify-center">
              <CalendarDays size={16} />
            </div>
            <div>
              <div className="text-sm font-extrabold text-white">Reading Plans</div>
              <div className="text-xs text-white/80 mt-0.5 leading-snug">
                Guided Scripture &amp; devotionals
              </div>
            </div>
            <span className="inline-block px-2.5 py-1 rounded-full bg-[#A3C98C]/20 text-[#DCECD0] text-xs font-bold">
              Choose →
            </span>
          </button>
        </div>

        {/* 4. Daily Devotionals Section */}
        <div className="fc-card rounded-3xl p-3.5 space-y-2.5">
          <div className="flex items-center gap-2">
            <span
              className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--gold-soft)', color: 'var(--gold-ink)' }}
            >
              <Sunrise size={15} />
            </span>
            <div>
              <div className="text-sm font-extrabold text-text-main">Daily Devotionals</div>
              <div className="text-xs text-text-muted">Be refreshed each morning</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openDevotional('bread')}
              className="fc-card border border-[var(--surface-border)] rounded-2xl p-3 space-y-1 text-left active:scale-[0.98] transition"
              style={{ background: 'var(--accent-soft)' }}
            >
              <div className="text-sm font-extrabold text-text-main">Daily Bread</div>
              <div className="text-xs font-bold" style={{ color: 'var(--accent-violet)' }}>
                English · Read →
              </div>
            </button>
            <button
              type="button"
              onClick={() => openDevotional('streams')}
              className="fc-streams rounded-2xl p-3 space-y-1 text-left active:scale-[0.98] transition"
            >
              <div className="text-sm font-extrabold text-text-main leading-tight">
                Streams in the Desert
              </div>
              <div className="text-xs font-bold" style={{ color: 'var(--gold-ink)' }}>
                EN &amp; తెలుగు →
              </div>
            </button>
          </div>
        </div>

        {/* 5. Little Lambs — Kids Zone */}
        <button
          type="button"
          onClick={() => setActiveHub('kids')}
          className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center shrink-0">
              <Baby size={18} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-text-main">Little Lambs — Kids Zone</div>
              <div className="text-xs text-text-muted truncate">
                Illustrated bedtime stories, songs &amp; Kid-Safe Lock
              </div>
            </div>
          </div>
          <span className="text-xs font-bold text-accent-violet shrink-0">Open →</span>
        </button>

        {/* 6. Saved Verses & Collections */}
        <button
          type="button"
          onClick={() => onNavigateTab?.('bible')}
          className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-pink-500/15 text-pink-500 flex items-center justify-center shrink-0">
              <Bookmark size={16} />
            </span>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-text-main">Saved Verses &amp; Collections</div>
              <div className="text-xs text-text-muted truncate">
                Bookmarks, highlights, notes &amp; memory trainer
              </div>
            </div>
          </div>
          <span className="text-xs font-bold text-accent-violet shrink-0">View →</span>
        </button>
      </div>

      {/* Sub-Feature Full-Screen Readers & Modals */}
      <DevotionalReader
        isOpen={activeHub === 'devotionals'}
        initialScreen={devotionalScreen}
        initialLang={streamsLang}
        onLangChange={(lang) => {
          setStreamsLang(lang);
          localStorage.setItem('streams_lang', lang);
        }}
        onClose={() => setActiveHub(null)}
        onReadVerseInBible={(ref) => {
          setActiveHub(null);
          onNavigateBibleRef?.(ref);
        }}
      />

      <TopicsHub
        isOpen={activeHub === 'topics'}
        initialTopicId={selectedTopicId}
        onClose={() => setActiveHub(null)}
        onOpenPlan={(planId) => {
          setInitialPlanId(planId);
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
        onClose={() => {
          setActiveHub(null);
          setInitialPlanId(null);
        }}
        onReadVerseInBible={(ref) => {
          setActiveHub(null);
          setInitialPlanId(null);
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
