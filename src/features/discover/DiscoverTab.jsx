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
import TopicsHub from '../topics/TopicsHub';
import ReadingPlansHub from '../plans/ReadingPlansHub';
import LiteratureHub from '../literature/LiteratureHub';
import KidsZone from '../kids/KidsZone';

const ARTISTIC_TOPICS = [
  {
    id: 'peace',
    title: 'Peace',
    footerBg: '#162844',
    bg: 'linear-gradient(180deg, #1b4d89 0%, #38bdf8 58%, #0c4a6e 100%)',
    svg: (
      <>
        <path d="M0 44 L36 18 L66 36 L110 12 L160 44 Z" fill="#0f172a" opacity="0.55" />
        <rect y="44" width="160" height="30" fill="#0891b2" opacity="0.45" />
        <path d="M0 44 L36 66 L66 50 L110 70 L160 44 Z" fill="#0f172a" opacity="0.28" />
      </>
    ),
  },
  {
    id: 'strength',
    title: 'Strength',
    footerBg: '#463b2a',
    bg: 'linear-gradient(180deg, #1f242d 0%, #9a6b3b 55%, #f59e0b 100%)',
    svg: (
      <>
        <circle cx="76" cy="24" r="14" fill="#fef3c7" opacity="0.85" />
        <path d="M76 24 L25 74 L58 74 Z" fill="#fde68a" opacity="0.32" />
        <path d="M76 24 L82 74 L125 74 Z" fill="#fde68a" opacity="0.3" />
        <path d="M0 58 Q80 48 160 60 L160 76 L0 76 Z" fill="#1c1917" opacity="0.72" />
      </>
    ),
  },
  {
    id: 'love',
    title: 'God’s Love',
    footerBg: '#332846',
    bg: 'linear-gradient(180deg, #6d597a 0%, #e5989b 52%, #f4a261 100%)',
    svg: (
      <>
        <circle cx="80" cy="48" r="24" fill="#fde68a" opacity="0.55" />
        <path d="M68 72 L78 24 Q80 20 82 24 L92 72 Z" fill="#18121e" opacity="0.88" />
      </>
    ),
  },
  {
    id: 'guidance',
    title: 'Guidance',
    footerBg: '#3a234e',
    bg: 'linear-gradient(135deg, #581c87 0%, #a855f7 100%)',
    svg: (
      <>
        <path d="M56 76 Q78 44 94 20 Q102 44 124 76 Z" fill="#faf5ff" opacity="0.24" />
        <circle cx="94" cy="18" r="8" fill="#fde68a" opacity="0.75" />
      </>
    ),
  },
  {
    id: 'healing',
    title: 'Healing',
    footerBg: '#23264a',
    bg: 'linear-gradient(135deg, #312e81 0%, #6366f1 100%)',
    svg: (
      <path d="M0 64 L48 26 L88 52 L124 20 L160 60 L160 76 L0 76 Z" fill="#1e1b4b" opacity="0.6" />
    ),
  },
  {
    id: 'gratitude',
    title: 'Gratitude',
    footerBg: '#243a33',
    bg: 'linear-gradient(180deg, #4b5563 0%, #374151 55%, #1f2937 100%)',
    svg: (
      <>
        <circle cx="24" cy="14" r="20" fill="#fde68a" opacity="0.45" />
        <path d="M0 52 L65 36 L115 62 L160 44 L160 76 L0 76 Z" fill="#111827" opacity="0.65" />
      </>
    ),
  },
];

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
}) => {
  const [activeHub, setActiveHub] = useState(null); // null | 'devotionals' | 'plans' | 'topics' | 'literature' | 'kids'
  const [devotionalScreen, setDevotionalScreen] = useState('hub'); // 'hub' | 'streams' | 'bread'
  const [selectedTopicId, setSelectedTopicId] = useState(null);
  const [streamsLang, setStreamsLang] = useState(() => localStorage.getItem('streams_lang') || 'en');

  const shortcuts = [
    { id: 'prayer', label: 'Prayer', icon: HeartHandshake, grad: 'linear-gradient(135deg, #7c3aed, #ec4899)' },
    { id: 'topics', label: 'Topics', icon: Compass, grad: 'linear-gradient(135deg, #2563eb, #38bdf8)' },
    { id: 'literature', label: 'Books', icon: BookOpen, grad: 'linear-gradient(135deg, #d97706, #ea580c)' },
    { id: 'plans', label: 'Plans', icon: CalendarDays, grad: 'linear-gradient(135deg, #059669, #10b981)' },
    { id: 'devotionals', label: 'Devotions', icon: Sunrise, grad: 'linear-gradient(135deg, #f59e0b, #b45309)' },
    { id: 'kids', label: 'Kids', icon: Baby, grad: 'linear-gradient(135deg, #db2777, #9333ea)' },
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
      {/* Cross Sunrise Hero + Swipeable Quick-Jump Strip */}
      <div
        className="relative overflow-hidden text-white pb-10"
        style={{
          paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))',
          background:
            'radial-gradient(circle at 80% 35%, rgba(251, 191, 36, 0.42) 0%, rgba(180, 108, 72, 0.18) 32%, transparent 62%), linear-gradient(160deg, #0c1228 0%, #161d3f 65%, #231c42 100%)',
        }}
      >
        {/* Subtle Hill + Cross Silhouette */}
        <svg
          className="absolute right-12 top-3 w-40 h-24 opacity-35 pointer-events-none"
          viewBox="0 0 180 110"
          fill="none"
        >
          <circle cx="96" cy="46" r="24" fill="#fde68a" opacity="0.4" />
          <path d="M96 18 V66 M82 32 H110" stroke="#101325" strokeWidth="4" strokeLinecap="round" />
          <path d="M10 110 Q95 58 175 88 L175 110 Z" fill="#0d1124" opacity="0.82" />
        </svg>

        <div className="relative z-10 px-5 pb-3 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-white">Discover</h1>
            <p className="text-xs text-white/80">Grow daily in Scripture, prayer &amp; truth</p>
          </div>
          <button
            type="button"
            onClick={() => openTopics(null)}
            className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0 active:scale-95 transition"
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
                className="min-w-[74px] bg-white/12 border border-white/15 backdrop-blur-md rounded-2xl py-2 px-1.5 flex flex-col items-center gap-1.5 shrink-0 active:scale-95 transition"
              >
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center text-white shadow"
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

          <div className="grid grid-cols-3 gap-2">
            {ARTISTIC_TOPICS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => openTopics(t.id)}
                className="w-full min-w-0 rounded-2xl overflow-hidden cursor-pointer shadow border border-[var(--surface-border)] flex flex-col text-left active:scale-95 transition"
              >
                <div className="h-12 relative overflow-hidden w-full" style={{ background: t.bg }}>
                  <svg
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    viewBox="0 0 160 72"
                    preserveAspectRatio="none"
                  >
                    {t.svg}
                  </svg>
                </div>
                <div className="px-2 py-1.5 text-white w-full" style={{ background: t.footerBg }}>
                  <div className="text-[0.72rem] font-bold truncate">{t.title}</div>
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
              background: 'linear-gradient(145deg, #064e3b 0%, #141a33 100%)',
              border: '1px solid rgba(255,255,255,0.1)',
            }}
          >
            <div className="w-8 h-8 rounded-xl bg-emerald-500/25 text-emerald-300 flex items-center justify-center">
              <CalendarDays size={16} />
            </div>
            <div>
              <div className="text-sm font-extrabold text-white">Reading Plans</div>
              <div className="text-xs text-white/80 mt-0.5 leading-snug">
                6 structured daily plans
              </div>
            </div>
            <span className="inline-block px-2.5 py-1 rounded-full bg-emerald-500/25 text-emerald-200 text-xs font-bold">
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
              className="rounded-2xl p-3 text-white space-y-1 text-left active:scale-[0.98] transition"
              style={{ background: 'linear-gradient(135deg, #92400e 0%, #451a03 100%)' }}
            >
              <div className="text-sm font-extrabold text-white">Daily Bread</div>
              <div className="text-xs text-white/85">Read Today →</div>
            </button>
            <button
              type="button"
              onClick={() => openDevotional('streams')}
              className="rounded-2xl p-3 text-white space-y-1 text-left active:scale-[0.98] transition"
              style={{ background: 'linear-gradient(135deg, #0f766e 0%, #1e293b 100%)' }}
            >
              <div className="text-sm font-extrabold text-white leading-tight">
                Streams in the Desert
              </div>
              <div className="text-xs text-white/85">EN &amp; తెలుగు →</div>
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
        onReadVerseInBible={(ref) => {
          setActiveHub(null);
          onNavigateBibleRef?.(ref);
        }}
      />

      <ReadingPlansHub
        isOpen={activeHub === 'plans'}
        onClose={() => setActiveHub(null)}
        onReadVerseInBible={(ref) => {
          setActiveHub(null);
          onNavigateBibleRef?.(ref);
        }}
      />

      <LiteratureHub
        isOpen={activeHub === 'literature'}
        onClose={() => setActiveHub(null)}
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
