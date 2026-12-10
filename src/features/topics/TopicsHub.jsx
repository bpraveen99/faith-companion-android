import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, Compass, BookOpen, ChevronRight, Search, X } from 'lucide-react';

export const TOPICS_CATALOG = [
  {
    id: 'peace',
    title: 'Peace & Anxiety',
    subtitle: 'Rest for worried hearts',
    gradient: 'from-sky-500/20 to-indigo-500/10 text-sky-600',
    verses: [
      {
        ref: 'Philippians 4:6-7',
        jumpRef: 'PHP 4:6',
        text: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God. And the peace of God, which passeth all understanding, shall keep your hearts and minds through Christ Jesus.',
      },
      {
        ref: 'Psalm 23:1-3',
        jumpRef: 'PSA 23:1',
        text: 'The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters.',
      },
      {
        ref: 'John 14:27',
        jumpRef: 'JHN 14:27',
        text: 'Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you. Let not your heart be troubled, neither let it be afraid.',
      },
    ],
  },
  {
    id: 'strength',
    title: 'Strength & Courage',
    subtitle: 'Standing firm in trials',
    gradient: 'from-amber-500/20 to-orange-500/10 text-amber-600',
    verses: [
      {
        ref: 'Philippians 4:13',
        jumpRef: 'PHP 4:13',
        text: 'I can do all things through Christ which strengtheneth me.',
      },
      {
        ref: 'Isaiah 41:10',
        jumpRef: 'ISA 41:10',
        text: 'Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee.',
      },
    ],
  },
  {
    id: 'love',
    title: 'God’s Unfailing Love',
    subtitle: 'Grace & eternal hope',
    gradient: 'from-rose-500/20 to-pink-500/10 text-rose-600',
    verses: [
      {
        ref: 'John 3:16',
        jumpRef: 'JHN 3:16',
        text: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
      },
      {
        ref: 'Romans 8:38-39',
        jumpRef: 'ROM 8:38',
        text: 'For I am persuaded, that neither death, nor life, nor angels, nor principalities... shall be able to separate us from the love of God.',
      },
    ],
  },
  {
    id: 'guidance',
    title: 'Wisdom & Guidance',
    subtitle: 'Decisions & clear steps',
    gradient: 'from-emerald-500/20 to-teal-500/10 text-emerald-600',
    verses: [
      {
        ref: 'Proverbs 3:5-6',
        jumpRef: 'PRO 3:5',
        text: 'Trust in the LORD with all thine heart; and lean not unto thine own understanding. In all thy ways acknowledge him, and he shall direct thy paths.',
      },
      {
        ref: 'James 1:5',
        jumpRef: 'JAS 1:5',
        text: 'If any of you lack wisdom, let him ask of God, that giveth to all men liberally, and upbraideth not; and it shall be given him.',
      },
    ],
  },
  {
    id: 'healing',
    title: 'Healing & Comfort',
    subtitle: 'Hope during sickness or grief',
    gradient: 'from-purple-500/20 to-violet-500/10 text-purple-600',
    verses: [
      {
        ref: 'Psalm 147:3',
        jumpRef: 'PSA 147:3',
        text: 'He healeth the broken in heart, and bindeth up their wounds.',
      },
      {
        ref: 'Psalm 23:4',
        jumpRef: 'PSA 23:4',
        text: 'Yea, though I walk through the valley of the shadow of death, I will fear no evil: for thou art with me.',
      },
    ],
  },
  {
    id: 'gratitude',
    title: 'Thanksgiving & Praise',
    subtitle: 'Rejoicing in every season',
    gradient: 'from-yellow-500/20 to-amber-500/10 text-amber-600',
    verses: [
      {
        ref: 'Psalm 118:1',
        jumpRef: 'PSA 118:1',
        text: 'O give thanks unto the LORD; for he is good: because his mercy endureth for ever.',
      },
      {
        ref: 'Philippians 4:4',
        jumpRef: 'PHP 4:4',
        text: 'Rejoice in the Lord alway: and again I say, Rejoice.',
      },
    ],
  },
];

export const findRelatedTopicId = (osis, chapter, verses = []) => {
  if (!osis || !chapter) return null;
  const verseSet = new Set(verses.map((v) => Number(v)));
  // First pass: exact verse or chapter match against curated verses
  for (const topic of TOPICS_CATALOG) {
    for (const entry of topic.verses || []) {
      const m = String(entry.jumpRef || '').match(/^([1-3]?[A-Z]+)\s+(\d+)(?::(\d+))?/i);
      if (!m) continue;
      const [, eOsis, eCh, eV] = m;
      if (eOsis.toUpperCase() === osis.toUpperCase() && Number(eCh) === Number(chapter)) {
        if (!eV || verseSet.size === 0 || verseSet.has(Number(eV))) {
          return topic.id;
        }
      }
    }
  }
  // Second pass: same book match
  for (const topic of TOPICS_CATALOG) {
    for (const entry of topic.verses || []) {
      const m = String(entry.jumpRef || '').match(/^([1-3]?[A-Z]+)/i);
      if (m && m[1].toUpperCase() === osis.toUpperCase()) {
        return topic.id;
      }
    }
  }
  return null;
};

const TopicsHub = ({ isOpen, initialTopicId = null, onClose, onReadVerseInBible }) => {
  const [selectedTopicId, setSelectedTopicId] = useState(initialTopicId);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedTopicId(initialTopicId || null);
    }
  }, [isOpen, initialTopicId]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      if (selectedTopicId) setSelectedTopicId(null);
      else onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, selectedTopicId, onClose]);

  if (!isOpen) return null;

  const selectedTopic = TOPICS_CATALOG.find((t) => t.id === selectedTopicId) || null;
  const filteredTopics = TOPICS_CATALOG.filter(
    (t) =>
      !query.trim() ||
      t.title.toLowerCase().includes(query.toLowerCase()) ||
      t.subtitle.toLowerCase().includes(query.toLowerCase())
  );

  return createPortal(
    <div className="fixed inset-0 z-[1550] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      <div
        className="fc-hero px-5 pb-10 text-white shrink-0"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center gap-3 mb-2">
          <button
            type="button"
            onClick={() => (selectedTopic ? setSelectedTopicId(null) : onClose?.())}
            className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white active:scale-95"
          >
            <ArrowLeft size={17} />
          </button>
          <div className="min-w-0">
            <h1 className="text-lg font-extrabold text-white truncate">
              {selectedTopic ? selectedTopic.title : 'Bible Topics & Promises'}
            </h1>
            <p className="text-xs text-white/75 truncate">
              {selectedTopic ? selectedTopic.subtitle : 'Curated Scriptures for every season of life'}
            </p>
          </div>
        </div>
      </div>

      <div className="fc-canvas rounded-t-[26px] -mt-7 p-4 flex-1 overflow-y-auto space-y-4 relative z-10">
        {selectedTopic ? (
          <div className="space-y-3">
            {selectedTopic.verses.map((v) => (
              <div key={v.ref} className="fc-card rounded-3xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-accent-violet">{v.ref}</span>
                  {onReadVerseInBible && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose?.();
                        onReadVerseInBible(v.jumpRef);
                      }}
                      className="text-xs font-bold text-accent-violet inline-flex items-center gap-1"
                    >
                      <BookOpen size={13} /> Read Chapter →
                    </button>
                  )}
                </div>
                <p className="text-sm font-serif text-text-main leading-relaxed italic">
                  “{v.text}”
                </p>
              </div>
            ))}
          </div>
        ) : (
          <>
            <div className="fc-card rounded-2xl px-3.5 py-2.5 flex items-center gap-2">
              <Search size={15} className="text-text-muted shrink-0" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter topics (peace, healing, wisdom)..."
                className="flex-1 bg-transparent text-xs text-text-main placeholder:text-text-muted focus:outline-none"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} className="text-text-muted">
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {filteredTopics.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  onClick={() => setSelectedTopicId(topic.id)}
                  className="fc-card rounded-2xl p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${topic.gradient} flex items-center justify-center shrink-0`}
                    >
                      <Compass size={20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-text-main truncate">{topic.title}</p>
                      <p className="text-xs text-text-muted truncate">
                        {topic.subtitle} • {topic.verses.length} passages
                      </p>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-text-muted shrink-0" />
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
};

export default TopicsHub;
