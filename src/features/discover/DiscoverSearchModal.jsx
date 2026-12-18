import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Compass,
  Music,
  Search,
  Sparkles,
  Sunrise,
  X,
} from 'lucide-react';
import dailyBreadData from '../../data/dailyBread.json';
import importedStreamsEn from '../../data/importedStreamsEn.json';
import importedStreamsTe from '../../data/importedStreamsTe.json';
import { getAllSongs } from '../../utils/songStorage';
import {
  BIBLE_BOOKS,
  getBiblePrefs,
  getInstalledTranslations,
  loadTranslationSearchCorpus,
  parseBibleReference,
} from '../bible/bibleStorage';
import { resolvePlanLocale } from '../plans/plansCatalogService';
import { formatShortDate, stripHtmlToText } from '../devotionals/devotionalParser';

const RECENT_KEY = 'fc_discover_search_recent_v1';

const SUGGESTED_QUERIES = ['Peace', 'Prayer', 'Strength', 'Guidance', 'John 3:16', 'Psalms 23'];

const SCOPE_CHIPS = [
  { id: 'all', label: 'All' },
  { id: 'scripture', label: 'Scripture' },
  { id: 'topics', label: 'Topics' },
  { id: 'plans', label: 'Plans' },
  { id: 'books', label: 'Books' },
  { id: 'devotionals', label: 'Devotionals' },
  { id: 'songs', label: 'Songs' },
];

const normalizeTerm = (raw = '') =>
  String(raw || '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const scoreFieldMatch = (normQuery, ...fields) => {
  let best = 0;
  for (let i = 0; i < fields.length; i += 1) {
    const val = normalizeTerm(fields[i]);
    if (!val) continue;
    const weightBoost = i === 0 ? 10 : i === 1 ? 6 : 2;
    if (val === normQuery) best = Math.max(best, 100 + weightBoost);
    else if (val.startsWith(normQuery)) best = Math.max(best, 60 + weightBoost);
    else if (val.includes(normQuery)) best = Math.max(best, 25 + weightBoost);
  }
  return best;
};

const loadRecentQueries = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY));
    return Array.isArray(parsed) ? parsed.filter(Boolean).slice(0, 5) : [];
  } catch {
    return [];
  }
};

const saveRecentQuery = (term) => {
  const clean = String(term || '').trim();
  if (!clean) return loadRecentQueries();
  const next = [clean, ...loadRecentQueries().filter((q) => q.toLowerCase() !== clean.toLowerCase())].slice(0, 5);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
};

/**
 * Unified cross-content search modal for Discover:
 * searches Scripture refs & offline Bible verses, Topics, Reading Plans,
 * Christian Literature, Daily Devotionals (EN & TE), and Worship Songs.
 */
const DiscoverSearchModal = ({
  isOpen,
  onClose,
  topicsCatalog,
  plansCatalog,
  booksCatalog,
  onOpenBibleRef,
  onOpenTopic,
  onOpenPlan,
  onOpenBook,
  onOpenDevotional,
  onSelectSong,
}) => {
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [scope, setScope] = useState('all');
  const [recentQueries, setRecentQueries] = useState(() => loadRecentQueries());
  const [verseHits, setVerseHits] = useState([]);
  const [isSearchingVerses, setIsSearchingVerses] = useState(false);
  const [verseStatusNote, setVerseStatusNote] = useState('');

  const inputRef = useRef(null);
  const corpusCacheRef = useRef({});
  const reqIdRef = useRef(0);

  useEffect(() => {
    if (!isOpen) return undefined;
    setQuery('');
    setDebouncedQuery('');
    setScope('all');
    setVerseHits([]);
    setVerseStatusNote('');
    setRecentQueries(loadRecentQueries());

    const focusTimer = setTimeout(() => inputRef.current?.focus?.(), 60);
    const onBack = (e) => {
      e.preventDefault();
      onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => {
      clearTimeout(focusTimer);
      window.removeEventListener('app:back_requested', onBack);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 190);
    return () => clearTimeout(t);
  }, [query]);

  const normQ = useMemo(() => normalizeTerm(debouncedQuery), [debouncedQuery]);
  const parsedRef = useMemo(() => parseBibleReference(debouncedQuery), [debouncedQuery]);
  const allSongs = useMemo(() => (isOpen ? getAllSongs() : []), [isOpen]);

  // Pre-build flat searchable devotional directory once per mount/open
  const devotionalIndex = useMemo(() => {
    if (!isOpen) return [];
    const list = [];
    for (const [mmDd, entry] of Object.entries(dailyBreadData || {})) {
      if (entry?.en?.title) {
        list.push({
          id: `bread-en-${mmDd}`,
          kind: 'bread',
          lang: 'en',
          mmDd,
          title: entry.en.title,
          excerpt: stripHtmlToText(entry.en.content || '').slice(0, 120),
          seriesLabel: 'Daily Bread · EN',
        });
      }
    }
    for (const [mmDd, entry] of Object.entries(importedStreamsEn || {})) {
      if (entry?.title) {
        list.push({
          id: `streams-en-${mmDd}`,
          kind: 'streams',
          lang: 'en',
          mmDd,
          title: entry.title,
          excerpt: stripHtmlToText(entry.content || '').slice(0, 120),
          seriesLabel: 'Streams in the Desert · EN',
        });
      }
    }
    for (const [mmDd, entry] of Object.entries(importedStreamsTe || {})) {
      if (entry?.title) {
        list.push({
          id: `streams-te-${mmDd}`,
          kind: 'streams',
          lang: 'te',
          mmDd,
          title: entry.title,
          excerpt: stripHtmlToText(entry.content || '').slice(0, 120),
          seriesLabel: 'Streams in the Desert · తెలుగు',
        });
      }
    }
    return list;
  }, [isOpen]);

  // Async offline Bible verse keyword search (debounced & stale-response guarded)
  useEffect(() => {
    const reqId = ++reqIdRef.current;
    if (!isOpen || normQ.length < 3 || (scope !== 'all' && scope !== 'scripture')) {
      setVerseHits([]);
      setIsSearchingVerses(false);
      setVerseStatusNote('');
      return undefined;
    }

    let cancelled = false;
    const prefs = getBiblePrefs();
    const installed = getInstalledTranslations();
    const activeTr =
      installed.find((t) => t.id === prefs.translationId) || installed[0] || null;

    if (!activeTr) {
      setVerseHits([]);
      setIsSearchingVerses(false);
      setVerseStatusNote('Install a Bible translation to search inside verse text.');
      return undefined;
    }

    const runSearch = async () => {
      setIsSearchingVerses(true);
      setVerseStatusNote('');
      try {
        let corpus = corpusCacheRef.current[activeTr.id];
        if (!corpus) {
          corpus = await loadTranslationSearchCorpus(activeTr.id);
          if (corpus && Object.keys(corpus).length > 0) {
            corpusCacheRef.current[activeTr.id] = corpus;
          }
        }
        if (cancelled || reqId !== reqIdRef.current) return;

        if (!corpus || Object.keys(corpus).length === 0) {
          setVerseHits([]);
          setVerseStatusNote('Offline Bible books not cached yet for verse search.');
          return;
        }

        const hits = [];
        for (const book of BIBLE_BOOKS) {
          const data = corpus[book.osis];
          if (!data?.chapters) continue;
          for (const [chKey, verses] of Object.entries(data.chapters)) {
            if (!verses || typeof verses !== 'object') continue;
            for (const [vKey, rawText] of Object.entries(verses)) {
              const text = String(rawText || '');
              if (normalizeTerm(text).includes(normQ)) {
                hits.push({
                  id: `${book.osis}-${chKey}-${vKey}`,
                  ref: `${book.name} ${chKey}:${vKey}`,
                  versionShort: activeTr.shortName || activeTr.id.toUpperCase(),
                  text,
                });
                if (hits.length >= 8) break;
              }
            }
            if (hits.length >= 8) break;
          }
          if (hits.length >= 8) break;
        }
        if (!cancelled && reqId === reqIdRef.current) {
          setVerseHits(hits);
        }
      } catch {
        if (!cancelled && reqId === reqIdRef.current) {
          setVerseHits([]);
          setVerseStatusNote('Could not scan local Bible verses.');
        }
      } finally {
        if (!cancelled && reqId === reqIdRef.current) {
          setIsSearchingVerses(false);
        }
      }
    };

    runSearch();
    return () => {
      cancelled = true;
    };
  }, [isOpen, normQ, scope]);

  const grouped = useMemo(() => {
    if (!normQ) {
      return { topics: [], plans: [], books: [], devotionals: [], songs: [] };
    }

    const topics = (topicsCatalog?.topics || [])
      .map((t) => ({
        item: t,
        score: scoreFieldMatch(
          normQ,
          t.title,
          t.shortTitle,
          Array.isArray(t.tags) ? t.tags.join(' ') : '',
          t.category,
          t.subtitle,
          t.summary
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.item);

    const plans = (plansCatalog?.plansList || [])
      .map((p) => {
        const loc = resolvePlanLocale(p);
        return {
          item: p,
          loc,
          score: scoreFieldMatch(normQ, loc.title, p.category, loc.tagline, p.featuredSubbar),
        };
      })
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6);

    const books = (booksCatalog?.books || [])
      .map((b) => ({
        item: b,
        score: scoreFieldMatch(normQ, b.title, b.author, b.category, b.summary),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.item);

    const devotionals = devotionalIndex
      .map((d) => ({
        item: d,
        score: scoreFieldMatch(normQ, d.title, d.seriesLabel, d.excerpt),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.item);

    const songs = allSongs
      .map((s) => ({
        item: s,
        score: scoreFieldMatch(
          normQ,
          s.title,
          s.teluguTitle,
          s.romanizedTitle,
          s.number,
          Array.isArray(s.tags) ? s.tags.join(' ') : '',
          s.lyrics,
          s.teluguLyrics,
          s.romanizedLyrics
        ),
      }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 6)
      .map((x) => x.item);

    return { topics, plans, books, devotionals, songs };
  }, [normQ, topicsCatalog, plansCatalog, booksCatalog, devotionalIndex, allSongs]);

  if (!isOpen) return null;

  const commitQuery = () => {
    if (query.trim()) setRecentQueries(saveRecentQuery(query.trim()));
  };

  const showGroup = (id) => scope === 'all' || scope === id;
  const scriptureCount = (parsedRef ? 1 : 0) + verseHits.length;
  const totalCount =
    (showGroup('scripture') ? scriptureCount : 0) +
    (showGroup('topics') ? grouped.topics.length : 0) +
    (showGroup('plans') ? grouped.plans.length : 0) +
    (showGroup('books') ? grouped.books.length : 0) +
    (showGroup('devotionals') ? grouped.devotionals.length : 0) +
    (showGroup('songs') ? grouped.songs.length : 0);

  return createPortal(
    <div className="fixed inset-0 z-[1560] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      {/* Header */}
      <div
        className="fc-hero px-4 pb-5 shrink-0 space-y-3"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to Discover"
            className="w-10 h-10 rounded-full fc-hero-control flex items-center justify-center shrink-0 active:scale-95 transition"
          >
            <ArrowLeft size={18} />
          </button>

          <div className="flex-1 min-w-0 relative">
            <Search
              size={16}
              aria-hidden="true"
              className="absolute left-3.5 top-1/2 -translate-y-1/2 fc-hero-subtitle pointer-events-none"
            />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitQuery();
              }}
              placeholder="Search Scripture, topics, books & plans"
              aria-label="Search Scripture, topics, books and plans"
              className="w-full min-h-[48px] pl-10 pr-10 rounded-2xl fc-hero-control text-sm font-medium focus:outline-none focus:ring-2 focus:ring-violet-400/70"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus?.();
                }}
                aria-label="Clear search query"
                className="w-8 h-8 rounded-full flex items-center justify-center absolute right-1.5 top-1/2 -translate-y-1/2 hover:bg-white/10"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Scope Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-0.5">
          {SCOPE_CHIPS.map((chip) => {
            const active = scope === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setScope(chip.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold shrink-0 border transition ${
                  active
                    ? 'bg-white text-[#15131C] border-white shadow-sm'
                    : 'fc-hero-control border-transparent'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Results Sheet */}
      <div className="fc-canvas rounded-t-[26px] -mt-3 px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))] flex-1 overflow-y-auto space-y-5 relative z-10">
        {!normQ ? (
          <div className="space-y-5 pt-1">
            {recentQueries.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
                    Recent Searches
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.removeItem(RECENT_KEY);
                      setRecentQueries([]);
                    }}
                    className="text-xs font-bold text-accent-violet"
                  >
                    Clear
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {recentQueries.map((term) => (
                    <button
                      key={term}
                      type="button"
                      onClick={() => setQuery(term)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-full fc-card text-xs font-semibold text-text-main active:scale-95 transition"
                    >
                      {term}
                    </button>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-2.5">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
                Try Searching For
              </h2>
              <div className="flex flex-wrap gap-2">
                {SUGGESTED_QUERIES.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => setQuery(term)}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-full fc-accent-soft text-xs font-bold inline-flex items-center gap-1.5 active:scale-95 transition"
                  >
                    <Sparkles size={12} aria-hidden="true" />
                    <span>{term}</span>
                  </button>
                ))}
              </div>
            </section>
          </div>
        ) : totalCount === 0 && !isSearchingVerses ? (
          <div className="fc-card rounded-3xl p-6 text-center space-y-2.5 mt-2">
            <p className="text-sm font-extrabold text-text-main">
              No matches found for &ldquo;{debouncedQuery.trim()}&rdquo;
            </p>
            <p className="text-xs text-text-muted leading-relaxed">
              {verseStatusNote || 'Try a Bible reference like John 3:16, a topic like Peace, or a shorter keyword in English or తెలుగు.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setScope('all');
                inputRef.current?.focus?.();
              }}
              className="mt-1 px-4 py-2 rounded-full fc-accent-bg text-xs font-bold"
            >
              Reset Search
            </button>
          </div>
        ) : (
          <>
            {/* Scripture */}
            {showGroup('scripture') && (parsedRef || verseHits.length > 0 || isSearchingVerses || verseStatusNote) && (
              <section className="space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                    <BookOpen size={13} aria-hidden="true" />
                    <span>Scripture</span>
                  </h2>
                  {isSearchingVerses && (
                    <span className="text-[11px] font-semibold text-accent-violet animate-pulse">
                      Searching verses...
                    </span>
                  )}
                </div>

                {parsedRef && (
                  <button
                    type="button"
                    onClick={() => {
                      commitQuery();
                      onClose?.();
                      onOpenBibleRef?.(debouncedQuery.trim());
                    }}
                    className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-accent-violet truncate">
                        Open {parsedRef.name || debouncedQuery.trim()}
                      </p>
                      <p className="text-xs text-text-muted">Jump straight to this passage in Bible</p>
                    </div>
                    <ArrowRight size={16} className="text-accent-violet shrink-0" />
                  </button>
                )}

                {verseHits.map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={() => {
                      commitQuery();
                      onClose?.();
                      onOpenBibleRef?.(hit.ref);
                    }}
                    className="w-full fc-card rounded-2xl p-3.5 text-left space-y-1 active:scale-[0.99] transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-accent-violet">{hit.ref}</span>
                      <span className="text-[10px] font-bold text-text-muted">{hit.versionShort}</span>
                    </div>
                    <p className="text-xs text-text-main line-clamp-2 leading-relaxed">{hit.text}</p>
                  </button>
                ))}

                {!isSearchingVerses && verseStatusNote && verseHits.length === 0 && (
                  <p className="text-xs text-text-muted px-1">{verseStatusNote}</p>
                )}
              </section>
            )}

            {/* Topics */}
            {showGroup('topics') && grouped.topics.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Compass size={13} aria-hidden="true" />
                  <span>Bible Topics</span>
                </h2>
                <div className="space-y-2">
                  {grouped.topics.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        commitQuery();
                        onOpenTopic?.(t.id);
                      }}
                      className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-text-main truncate">{t.title}</p>
                        <p className="text-xs text-text-muted truncate">{t.subtitle || t.category}</p>
                      </div>
                      <ArrowRight size={15} className="text-text-muted shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Reading Plans */}
            {showGroup('plans') && grouped.plans.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <CalendarDays size={13} aria-hidden="true" />
                  <span>Reading Plans</span>
                </h2>
                <div className="space-y-2">
                  {grouped.plans.map(({ item: plan, loc }) => (
                    <button
                      key={plan.id}
                      type="button"
                      onClick={() => {
                        commitQuery();
                        onOpenPlan?.(plan.id);
                      }}
                      className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-text-main truncate">{loc.title}</p>
                        <p className="text-xs text-text-muted truncate">
                          {plan.daysTotal} days{loc.pace ? ` · ${loc.pace}` : ''}
                        </p>
                      </div>
                      <ArrowRight size={15} className="text-text-muted shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Christian Books */}
            {showGroup('books') && grouped.books.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <BookOpen size={13} aria-hidden="true" />
                  <span>Christian Literature</span>
                </h2>
                <div className="space-y-2">
                  {grouped.books.map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() => {
                        commitQuery();
                        onOpenBook?.(book.id);
                      }}
                      className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-text-main truncate">{book.title}</p>
                        <p className="text-xs text-text-muted truncate">
                          {[book.author, book.category].filter(Boolean).join(' · ')}
                        </p>
                      </div>
                      <ArrowRight size={15} className="text-text-muted shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Devotionals */}
            {showGroup('devotionals') && grouped.devotionals.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Sunrise size={13} aria-hidden="true" />
                  <span>Daily Devotionals</span>
                </h2>
                <div className="space-y-2">
                  {grouped.devotionals.map((dev) => (
                    <button
                      key={dev.id}
                      type="button"
                      onClick={() => {
                        commitQuery();
                        onOpenDevotional?.(dev.kind, dev.mmDd, dev.lang);
                      }}
                      className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-text-main truncate">{dev.title}</p>
                        <p className="text-xs text-text-muted truncate">
                          {dev.seriesLabel} · {formatShortDate(dev.mmDd)}
                        </p>
                      </div>
                      <ArrowRight size={15} className="text-text-muted shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Songs */}
            {showGroup('songs') && grouped.songs.length > 0 && (
              <section className="space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Music size={13} aria-hidden="true" />
                  <span>Songs &amp; Hymns</span>
                </h2>
                <div className="space-y-2">
                  {grouped.songs.map((song) => (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => {
                        commitQuery();
                        onClose?.();
                        onSelectSong?.(song, grouped.songs);
                      }}
                      className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99] transition"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-extrabold text-text-main truncate">
                          {song.teluguTitle || song.title}
                        </p>
                        <p className="text-xs text-text-muted truncate">
                          #{song.number}
                          {song.teluguTitle && song.title ? ` · ${song.title}` : ''}
                        </p>
                      </div>
                      <ArrowRight size={15} className="text-text-muted shrink-0" />
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>,
    document.body
  );
};

export default DiscoverSearchModal;
