import React, { useState } from 'react';
import {
  Sparkles,
  BookOpen,
  CalendarDays,
  Compass,
  HeartHandshake,
  Baby,
  ChevronRight,
  Sunrise,
} from 'lucide-react';
import DevotionalReader from '../devotionals/DevotionalReader';
import TopicsHub from '../topics/TopicsHub';
import ReadingPlansHub, { READING_PLANS_CATALOG } from '../plans/ReadingPlansHub';
import LiteratureHub from '../literature/LiteratureHub';
import KidsZone from '../kids/KidsZone';

/**
 * Modular 1st-level Discover hub connecting Daily Devotionals, 6 Reading Plans,
 * Bible Topics, Christian Literature, Kids Zone ("Little Lambs") & Prayer Wall.
 */
const DiscoverTab = ({
  onNavigateBibleRef,
  onOpenPrayerWall,
  kidSafeLocked = false,
  onSetKidSafeLocked,
}) => {
  const [activeHub, setActiveHub] = useState(null); // null | 'devotionals' | 'plans' | 'topics' | 'literature' | 'kids'
  const [streamsLang, setStreamsLang] = useState(() => localStorage.getItem('streams_lang') || 'en');

  const shortcuts = [
    { id: 'devotionals', label: 'Devotions', icon: Sunrise, bg: 'bg-amber-500/15 text-amber-600' },
    { id: 'plans', label: 'Plans', icon: CalendarDays, bg: 'bg-sky-500/15 text-sky-600' },
    { id: 'topics', label: 'Topics', icon: Compass, bg: 'bg-emerald-500/15 text-emerald-600' },
    { id: 'literature', label: 'Books', icon: BookOpen, bg: 'bg-indigo-500/15 text-indigo-600' },
    { id: 'kids', label: 'Kids Zone', icon: Baby, bg: 'bg-rose-500/15 text-rose-600' },
    {
      id: 'prayer',
      label: 'Prayer Wall',
      icon: HeartHandshake,
      bg: 'bg-purple-500/15 text-purple-600',
    },
  ];

  return (
    <div className="min-h-screen animate-fade-in">
      {/* Atmospheric Discover Hero */}
      <div
        className="fc-hero px-5 pb-6 text-white"
        style={{ paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))' }}
      >
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60 mb-1">
          Grow &amp; Explore
        </p>
        <div className="flex items-center gap-2">
          <Sparkles size={20} className="text-amber-300" />
          <h1 className="text-2xl font-serif font-extrabold tracking-tight text-white">Discover</h1>
        </div>
        <p className="text-xs text-white/75 mt-1">
          Devotionals, Reading Plans, Books, Bible Topics, Kids Zone &amp; Community Prayer
        </p>

        {/* Modular 6-Tile Row */}
        <div className="grid grid-cols-3 gap-2 pt-4">
          {shortcuts.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => {
                  if (tile.id === 'prayer') {
                    onOpenPrayerWall?.();
                  } else {
                    setActiveHub(tile.id);
                  }
                }}
                className="bg-white/12 hover:bg-white/18 border border-white/15 rounded-2xl py-2.5 px-2 flex flex-col items-center gap-1.5 text-white active:scale-95 transition"
              >
                <Icon size={17} className="text-amber-200" />
                <span className="text-[11px] font-bold">{tile.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Sheet */}
      <div className="fc-canvas rounded-t-[26px] -mt-3 px-4 pt-5 pb-28 min-h-[70vh] space-y-4">
        {/* Reading Plans Spotlight */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
              6 Reading Plans
            </h2>
            <button
              type="button"
              onClick={() => setActiveHub('plans')}
              className="text-xs font-bold text-accent-violet"
            >
              View All →
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
            {READING_PLANS_CATALOG.slice(0, 4).map((pl) => (
              <button
                key={pl.id}
                type="button"
                onClick={() => setActiveHub('plans')}
                className="w-[185px] shrink-0 fc-card rounded-3xl p-3.5 text-left space-y-2 active:scale-[0.98]"
              >
                <span
                  className="inline-block px-2.5 py-0.5 rounded-full text-[10px] font-extrabold text-white"
                  style={{ background: pl.gradient }}
                >
                  {pl.daysTotal} Days
                </span>
                <p className="text-sm font-extrabold text-text-main line-clamp-1">{pl.title}</p>
                <p className="text-[11px] text-text-muted line-clamp-2">{pl.desc}</p>
              </button>
            ))}
          </div>
        </section>

        {/* Quick Featured Cards */}
        <div className="grid grid-cols-1 gap-3">
          <button
            type="button"
            onClick={() => setActiveHub('devotionals')}
            className="fc-streams rounded-3xl p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-amber-500/20 text-amber-600 flex items-center justify-center shrink-0">
                <Sunrise size={21} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-text-main">Daily Devotionals</h3>
                <p className="text-xs text-text-muted truncate">
                  Streams in the Desert (EN / తెలుగు) &amp; Daily Bread
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-text-muted shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveHub('literature')}
            className="fc-card rounded-3xl p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-indigo-500/15 text-indigo-600 flex items-center justify-center shrink-0">
                <BookOpen size={21} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-text-main">Christian Literature</h3>
                <p className="text-xs text-text-muted truncate">
                  Gifts of The Holy Spirit • 18 offline-ready chapters
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-text-muted shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveHub('topics')}
            className="fc-card rounded-3xl p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center shrink-0">
                <Compass size={21} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-text-main">Bible Topics &amp; Promises</h3>
                <p className="text-xs text-text-muted truncate">
                  Peace, Strength, Healing, Wisdom &amp; Love
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-text-muted shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setActiveHub('kids')}
            className="fc-card rounded-3xl p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/15 text-rose-600 flex items-center justify-center shrink-0">
                <Baby size={21} />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-text-main">Little Lambs — Kids Zone</h3>
                <p className="text-xs text-text-muted truncate">
                  Illustrated bedtime stories, songs &amp; Kid-Safe Parent Lock
                </p>
              </div>
            </div>
            <ChevronRight size={17} className="text-text-muted shrink-0" />
          </button>
        </div>
      </div>

      {/* Sub-Feature Modals / Full-Screen Readers */}
      <DevotionalReader
        isOpen={activeHub === 'devotionals'}
        initialScreen="hub"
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
