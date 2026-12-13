import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  BookOpen,
  Columns2,
  Search,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  X,
  StickyNote,
  Brain,
  ArrowLeftRight,
} from 'lucide-react';
import {
  BIBLE_BOOKS,
  BOOKS_BY_OSIS,
  DEFAULT_TRANSLATIONS,
  parseBibleReference,
  fetchBibleManifest,
  getInstalledTranslations,
  isUpdateAvailable,
  loadBibleBook,
  loadTranslationSearchCorpus,
  getLoadedBooksSnapshot,
  getVerseHighlights,
  setVerseHighlights,
  getVerseBookmarks,
  toggleVerseBookmarks,
  getVerseNotes,
  saveVerseNote,
  getBibleCollections,
  saveBibleCollections,
  getBiblePrefs,
  saveBiblePrefs,
  recordRecentBibleRef,
} from './bibleStorage';
import VersionPickerModal from './VersionPickerModal';
import BookChapterVerseModal from './BookChapterVerseModal';
import VerseExportSheet from './VerseExportSheet';
import MemoryTrainerModal from './MemoryTrainerModal';
import TopicsHub, { findRelatedTopicId } from '../topics/TopicsHub';
import { READER_HIGHLIGHT_STYLES, renderScriptureText } from './bibleReaderUtils';

/**
 * Full Standalone Bible Reader Tab:
 * - Split 66-book online/offline JSON reader (KJV, NKJV, Telugu BSI)
 * - Compare any 2 versions side-by-side / interleaved
 * - Web Worker full-text keyword search + shorthand ref jump ("jn 3 16")
 * - Highlights, Notes, My Collections, .pptx Church Slide export & Memory Verse Trainer
 */
const BibleTab = ({
  externalRefJump = null,
  onConsumeRefJump,
  embeddedPassage = null,
  embeddedPaper = 'auto',
  embeddedFontScale = 'md',
  embeddedFontSize = null,
}) => {
  const isEmbedded = Boolean(embeddedPassage?.osis && embeddedPassage?.chapter);
  const [prefs, setPrefs] = useState(() => getBiblePrefs());
  const [translations, setTranslations] = useState(DEFAULT_TRANSLATIONS);
  const [installedMap, setInstalledMap] = useState(() => getInstalledTranslations());
  const [registryTick, setRegistryTick] = useState(0);

  const [osis, setOsis] = useState(() =>
    embeddedPassage?.osis || prefs.lastPosition?.osis || 'PSA'
  );
  const [chapter, setChapter] = useState(() =>
    embeddedPassage?.chapter ? Number(embeddedPassage.chapter) : prefs.lastPosition?.chapter || 23
  );
  const [jumpRange, setJumpRange] = useState(null); // { start, end }
  const [spotlightVisible, setSpotlightVisible] = useState(false);

  const [primaryBookData, setPrimaryBookData] = useState(null);
  const [secondaryBookData, setSecondaryBookData] = useState(null);
  const [isLoadingChapter, setIsLoadingChapter] = useState(false);

  const [showAa, setShowAa] = useState(false);
  const [pickerTarget, setPickerTarget] = useState(null); // null | 'primary' | 'secondary'
  const [showBookModal, setShowBookModal] = useState(false);

  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [searchCorpus, setSearchCorpus] = useState(null);
  const [isIndexingSearch, setIsIndexingSearch] = useState(false);
  const [workerResults, setWorkerResults] = useState([]);

  const [showCollections, setShowCollections] = useState(false);
  const [highlights, setHighlights] = useState(() => getVerseHighlights());
  const [bookmarks, setBookmarks] = useState(() => getVerseBookmarks());
  const [notes, setNotes] = useState(() => getVerseNotes());
  const [collections, setCollections] = useState(() => getBibleCollections());
  const [selectedVerses, setSelectedVerses] = useState([]);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isSheetExpanded, setIsSheetExpanded] = useState(false);
  const [memoryTarget, setMemoryTarget] = useState(null);
  const [relatedTopicsState, setRelatedTopicsState] = useState({ open: false, topicId: null });

  const workerRef = useRef(null);
  const readerScrollRef = useRef(null);

  // Sync with embedded passage when rendered inside Reading Plans Step 2
  useEffect(() => {
    if (!embeddedPassage?.osis || !embeddedPassage?.chapter) return;
    setOsis(embeddedPassage.osis);
    setChapter(Number(embeddedPassage.chapter));
    setSelectedVerses([]);
    setIsSheetOpen(false);
    setIsSheetExpanded(false);
  }, [
    embeddedPassage?.osis,
    embeddedPassage?.chapter,
    embeddedPassage?.startVerse,
    embeddedPassage?.endVerse,
  ]);

  // Persist prefs (+ lastPosition only when in standalone Bible tab)
  useEffect(() => {
    if (isEmbedded) {
      saveBiblePrefs({ ...prefs });
      return;
    }
    saveBiblePrefs({
      ...prefs,
      lastPosition: { osis, chapter },
    });
  }, [prefs, osis, chapter, isEmbedded]);

  const triggerVerseSpotlight = (start, end = start) => {
    setSelectedVerses([]);
    setIsSheetExpanded(false);
    setIsSheetOpen(false);
    if (!start) {
      setJumpRange(null);
      setSpotlightVisible(false);
      return;
    }
    setJumpRange({ start, end: end || start });
    setSpotlightVisible(true);
  };

  const navigateToPassage = (nextOsis, nextCh, startVerse = null, endVerse = startVerse) => {
    setOsis(nextOsis);
    setChapter(nextCh);
    triggerVerseSpotlight(startVerse || null, endVerse || startVerse || null);
    recordRecentBibleRef({
      osis: nextOsis,
      chapter: nextCh,
      verse: startVerse || null,
    });
  };

  // Handle incoming cross-feature verse navigation ("Read in Bible ->" / Plans deep-link)
  useEffect(() => {
    if (!externalRefJump) return;
    if (typeof externalRefJump === 'object' && externalRefJump.osis && externalRefJump.chapter) {
      const startV = externalRefJump.verse ? Number(externalRefJump.verse) : null;
      const endV = externalRefJump.endVerse ? Number(externalRefJump.endVerse) : startV;
      navigateToPassage(externalRefJump.osis, Number(externalRefJump.chapter), startV, endV);
    } else {
      const parsed = parseBibleReference(externalRefJump);
      if (parsed) {
        navigateToPassage(parsed.osis, parsed.chapter, parsed.verse, parsed.endVerse || parsed.verse);
      }
    }
    onConsumeRefJump?.();
  }, [externalRefJump, onConsumeRefJump]);

  // Fetch Bible catalog on mount & refresh when local Bible registry updates
  useEffect(() => {
    fetchBibleManifest().then(setTranslations);
    const onRegistryUpdated = (e) => {
      const nextInstalled = e?.detail || getInstalledTranslations();
      setInstalledMap(nextInstalled);
      setSearchCorpus(null);
      setRegistryTick((t) => t + 1);
      setPrefs((p) => {
        const nextPrimary = nextInstalled[p.translationId] ? p.translationId : 'nkjv';
        const nextCompare = p.compareEnabled && Boolean(nextInstalled[p.secondaryTranslationId]);
        if (nextPrimary === p.translationId && nextCompare === p.compareEnabled) return p;
        return { ...p, translationId: nextPrimary, compareEnabled: nextCompare };
      });
    };
    window.addEventListener('app:bible_registry_updated', onRegistryUpdated);
    return () => window.removeEventListener('app:bible_registry_updated', onRegistryUpdated);
  }, []);

  // Load primary & optional secondary book data cleanly
  useEffect(() => {
    let active = true;
    setIsLoadingChapter(true);

    const load = async () => {
      const pData = await loadBibleBook(prefs.translationId, osis);
      let sData = null;
      if (prefs.compareEnabled) {
        sData = await loadBibleBook(prefs.secondaryTranslationId, osis);
      }
      if (!active) return;
      setPrimaryBookData(pData);
      setSecondaryBookData(sData);
      setIsLoadingChapter(false);
    };
    load();

    return () => {
      active = false;
    };
  }, [prefs.translationId, prefs.secondaryTranslationId, prefs.compareEnabled, osis, registryTick]);

  useEffect(() => {
    if (!jumpRange && readerScrollRef.current) {
      readerScrollRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [osis, chapter, jumpRange]);

  // Auto-scroll jumped passage into comfortable upper-middle reading view & gently fade spotlight
  useEffect(() => {
    if (!jumpRange?.start || isLoadingChapter || !readerScrollRef.current) return;
    const raf = requestAnimationFrame(() => {
      const target = readerScrollRef.current?.querySelector(`[data-verse-num="${jumpRange.start}"]`);
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    const timer = setTimeout(() => {
      setSpotlightVisible(false);
    }, 3800);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [jumpRange, isLoadingChapter, osis, chapter]);

  // Initialize search Web Worker & load full 66-book corpus for active installed translation
  useEffect(() => {
    if (!showSearchModal) return undefined;
    let active = true;
    try {
      workerRef.current = new Worker(new URL('./bibleSearch.worker.js', import.meta.url), {
        type: 'module',
      });
      workerRef.current.onmessage = (e) => {
        setWorkerResults(e.data?.results || []);
      };
    } catch {
      workerRef.current = null;
    }

    setIsIndexingSearch(true);
    loadTranslationSearchCorpus(prefs.translationId)
      .then((corpus) => {
        if (active) setSearchCorpus(corpus);
      })
      .finally(() => {
        if (active) setIsIndexingSearch(false);
      });

    return () => {
      active = false;
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [showSearchModal, prefs.translationId]);

  // Dispatch search query to worker whenever input or corpus updates
  useEffect(() => {
    if (!showSearchModal) return;
    const q = searchInput.trim();
    if (q.length < 2) {
      setWorkerResults([]);
      return;
    }
    const booksSnapshot = searchCorpus || getLoadedBooksSnapshot(prefs.translationId);
    if (workerRef.current) {
      workerRef.current.postMessage({ query: q, booksData: booksSnapshot });
    }
  }, [searchInput, showSearchModal, prefs.translationId, searchCorpus]);

  const anyUpdateAvailable = useMemo(
    () =>
      translations.some((tr) => {
        const entry = installedMap[tr.id];
        return entry ? isUpdateAvailable(tr, entry) : false;
      }),
    [translations, installedMap]
  );

  const primaryTrans = translations.find((t) => t.id === prefs.translationId) || DEFAULT_TRANSLATIONS[0];
  const secondaryTrans =
    translations.find((t) => t.id === prefs.secondaryTranslationId) || DEFAULT_TRANSLATIONS[2];

  const bookMeta = BOOKS_BY_OSIS[osis] || BIBLE_BOOKS[18];
  const displayBookName =
    primaryTrans.language === 'te' ? bookMeta.te : bookMeta.name;

  const chapterMap = primaryBookData?.chapters?.[String(chapter)] || null;
  const secondaryChapterMap = secondaryBookData?.chapters?.[String(chapter)] || null;

  const verseEntries = useMemo(() => {
    if (!chapterMap) return [];
    const startV = isEmbedded && embeddedPassage?.startVerse ? Number(embeddedPassage.startVerse) : 1;
    const endV = isEmbedded && embeddedPassage?.endVerse ? Number(embeddedPassage.endVerse) : 999;
    return Object.entries(chapterMap)
      .map(([vKey, text]) => ({
        verse: Number(vKey),
        text: String(text),
        secondaryText: secondaryChapterMap?.[vKey] ? String(secondaryChapterMap[vKey]) : null,
      }))
      .filter((item) => item.verse >= startV && item.verse <= endV)
      .sort((a, b) => a.verse - b.verse);
  }, [chapterMap, secondaryChapterMap, isEmbedded, embeddedPassage?.startVerse, embeddedPassage?.endVerse]);

  const shorthandMatch = useMemo(() => parseBibleReference(searchInput), [searchInput]);

  const stepChapter = (delta) => {
    const nextCh = chapter + delta;
    if (nextCh >= 1 && nextCh <= bookMeta.ch) {
      setChapter(nextCh);
      triggerVerseSpotlight(null);
      return;
    }
    const idx = BIBLE_BOOKS.findIndex((b) => b.osis === osis);
    if (delta > 0 && idx < BIBLE_BOOKS.length - 1) {
      setOsis(BIBLE_BOOKS[idx + 1].osis);
      setChapter(1);
    } else if (delta < 0 && idx > 0) {
      const prevBook = BIBLE_BOOKS[idx - 1];
      setOsis(prevBook.osis);
      setChapter(prevBook.ch);
    }
    triggerVerseSpotlight(null);
  };

  const toggleCompareFromToolbar = () => {
    if (prefs.compareEnabled) {
      setPrefs((p) => ({ ...p, compareEnabled: false }));
      return;
    }
    const installedIds = Object.keys(installedMap);
    if (installedMap[prefs.secondaryTranslationId] && prefs.secondaryTranslationId !== prefs.translationId) {
      setPrefs((p) => ({ ...p, compareEnabled: true }));
      return;
    }
    const altId = installedIds.find((id) => id !== prefs.translationId);
    if (altId) {
      setPrefs((p) => ({ ...p, secondaryTranslationId: altId, compareEnabled: true }));
      return;
    }
    // Only one Bible installed so far — open Select Bible so user can download another to compare
    setPickerTarget('secondary');
  };

  const embeddedPixelSize = Number(embeddedFontSize)
    ? Number(embeddedFontSize)
    : embeddedFontScale === 'sm'
    ? 15
    : embeddedFontScale === 'lg'
    ? 19
    : 17;

  return (
    <div
      className={
        isEmbedded
          ? 'w-full max-w-full flex flex-col'
          : 'min-h-screen w-full max-w-full overflow-x-hidden flex flex-col animate-fade-in'
      }
    >
      {/* Compact Inline Toolbar when embedded inside Reading Plans */}
      {isEmbedded ? (
        <div
          className="rounded-2xl p-3 border space-y-2.5 mb-4"
          style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setPickerTarget('primary')}
              className="px-3 py-1.5 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 transition active:scale-95"
              style={{
                backgroundColor: 'var(--plan-tint)',
                borderColor: 'var(--plan-border)',
                color: 'var(--plan-text)',
              }}
            >
              <BookOpen size={14} style={{ color: 'var(--plan-accent)' }} />
              <span>{primaryTrans.shortName}</span>
              <ChevronDown size={13} className="opacity-70" />
            </button>

            <button
              type="button"
              onClick={toggleCompareFromToolbar}
              className="px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 border transition active:scale-95"
              style={{
                backgroundColor: prefs.compareEnabled ? 'var(--plan-accent)' : 'var(--plan-tint)',
                color: prefs.compareEnabled ? 'var(--plan-accent-text)' : 'var(--plan-text)',
                borderColor: prefs.compareEnabled ? 'var(--plan-accent)' : 'var(--plan-border)',
              }}
            >
              <Columns2 size={13} />
              <span>{prefs.compareEnabled ? 'Comparing' : 'Compare'}</span>
            </button>
          </div>

          {prefs.compareEnabled && (
            <div
              className="pt-2 border-t flex items-center justify-between gap-2 text-xs"
              style={{ borderColor: 'var(--plan-border)' }}
            >
              <div className="flex items-center gap-1.5 min-w-0">
                <span style={{ color: 'var(--plan-muted)' }}>Compare with:</span>
                <button
                  type="button"
                  onClick={() => setPickerTarget('secondary')}
                  className="px-2.5 py-1 rounded-xl border text-xs font-bold inline-flex items-center gap-1 truncate active:scale-95"
                  style={{
                    backgroundColor: 'var(--plan-tint)',
                    borderColor: 'var(--plan-border)',
                    color: 'var(--plan-accent)',
                  }}
                >
                  <span className="truncate">{secondaryTrans.shortName}</span>
                  <ChevronDown size={12} />
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPrefs((p) => ({
                    ...p,
                    translationId: p.secondaryTranslationId,
                    secondaryTranslationId: p.translationId,
                  }))
                }
                className="px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center gap-1 shrink-0 active:scale-95"
                style={{
                  borderColor: 'var(--plan-border)',
                  backgroundColor: 'var(--plan-tint)',
                  color: 'var(--plan-text)',
                }}
              >
                <ArrowLeftRight size={11} /> Swap
              </button>
            </div>
          )}
        </div>
      ) : (
        /* Sanctuary Header Bar */
        <div
          className="fc-hero px-4 pb-10 text-white shrink-0"
          style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
        >
          <div className="space-y-2.5">
            {/* Row 1: Book + Chapter Selector & Translation Picker */}
            <div className="flex items-center justify-between gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setShowBookModal(true)}
                className="flex-1 min-w-0 px-3.5 py-2 rounded-full bg-white/15 border border-white/20 text-white text-xs font-extrabold flex items-center justify-between gap-1.5 active:scale-95"
              >
                <span className="truncate">
                  {displayBookName} {chapter}
                </span>
                <ChevronDown size={14} className="shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setPickerTarget('primary')}
                className="relative shrink-0 max-w-[44%] px-3 py-2 rounded-full bg-white/15 border border-white/20 text-white text-xs font-extrabold inline-flex items-center gap-1 active:scale-95"
              >
                <span className="truncate">{primaryTrans.shortName}</span>
                {anyUpdateAvailable && (
                  <span className="w-2 h-2 rounded-full bg-amber-300 shrink-0" aria-label="Bible update available" />
                )}
                <ChevronDown size={13} className="shrink-0 opacity-80" />
              </button>
            </div>

            {/* Row 2: Compare, Search, Saved Collections, Display Size (Aa) */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleCompareFromToolbar}
                className={`flex-1 min-w-0 h-9 px-2 rounded-full border flex items-center justify-center gap-1 text-[0.72rem] font-bold active:scale-95 transition whitespace-nowrap ${
                  prefs.compareEnabled
                    ? 'bg-amber-400 text-slate-950 border-amber-300'
                    : 'bg-white/15 border-white/20 text-white'
                }`}
                title="Compare 2 Versions"
              >
                <Columns2 size={13} className="shrink-0" />
                <span className="truncate">Compare</span>
              </button>

              <button
                type="button"
                onClick={() => setShowSearchModal(true)}
                className="flex-1 min-w-0 h-9 px-2 rounded-full bg-white/15 border border-white/20 text-white flex items-center justify-center gap-1 text-[0.72rem] font-bold active:scale-95 whitespace-nowrap"
                title="Jump / Search"
              >
                <Search size={13} className="shrink-0" />
                <span className="truncate">Search</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCollections(true)}
                className="flex-1 min-w-0 h-9 px-2 rounded-full bg-white/15 border border-white/20 text-white flex items-center justify-center gap-1 text-[0.72rem] font-bold active:scale-95 whitespace-nowrap"
                title="My Collections"
              >
                <Bookmark size={13} className="shrink-0" />
                <span className="truncate">Saved</span>
              </button>

              <button
                type="button"
                onClick={() => setShowAa((v) => !v)}
                className={`h-9 px-3.5 shrink-0 rounded-full text-xs font-extrabold border flex items-center justify-center transition active:scale-95 ${
                  showAa ? 'bg-white text-slate-900 border-white' : 'bg-white/15 border-white/20 text-white'
                }`}
                title="Text Size & Font"
              >
                Aa
              </button>
            </div>
          </div>

          {/* Compare Sub-Bar */}
          {prefs.compareEnabled && (
            <div className="mt-3 px-3 py-1.5 rounded-full bg-black/25 border border-white/15 flex items-center justify-between text-xs gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-white/75 font-semibold shrink-0">Comparing with</span>
                <button
                  type="button"
                  onClick={() => setPickerTarget('secondary')}
                  className="px-2.5 py-0.5 rounded-full bg-white/15 border border-white/20 text-amber-200 font-extrabold inline-flex items-center gap-1 truncate active:scale-95"
                  title="Change compare Bible"
                >
                  <span className="truncate">{secondaryTrans.shortName}</span>
                  <ChevronDown size={12} className="shrink-0 opacity-85" />
                </button>
              </div>
              <button
                type="button"
                onClick={() =>
                  setPrefs((p) => ({
                    ...p,
                    translationId: p.secondaryTranslationId,
                    secondaryTranslationId: p.translationId,
                  }))
                }
                className="px-2.5 py-1 rounded-full bg-white/15 text-white font-bold inline-flex items-center gap-1 shrink-0 active:scale-95"
                title="Switch primary and compare Bible"
              >
                <ArrowLeftRight size={12} />
                <span>Switch</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Main Sheet */}
      <div
        className={
          isEmbedded
            ? 'relative z-10 flex-1 flex flex-col'
            : 'fc-canvas rounded-t-[26px] -mt-7 relative z-10 pt-4 px-5 pb-28 flex-1 flex flex-col'
        }
      >
        {/* Inline Aa Sheet */}
        {showAa && (
          <div className="mb-4 p-3.5 rounded-2xl fc-solid shadow-lg space-y-2.5 animate-fade-in">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-text-main">Font Family</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, useSerif: true }))}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    prefs.useSerif ? 'fc-accent-bg' : 'fc-card text-text-muted'
                  }`}
                >
                  Serif
                </button>
                <button
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, useSerif: false }))}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    !prefs.useSerif ? 'fc-accent-bg' : 'fc-card text-text-muted'
                  }`}
                >
                  Sans
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-text-main">Verse Size ({prefs.fontSize}px)</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, fontSize: Math.max(14, p.fontSize - 1) }))}
                  className="px-3 py-1 rounded-full fc-card font-extrabold text-text-main"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, fontSize: Math.min(26, p.fontSize + 1) }))}
                  className="px-3 py-1 rounded-full fc-card font-extrabold text-text-main"
                >
                  A+
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Chapter Title */}
        <div className="mb-3">
          {!isEmbedded && (
            <p className="text-xs font-bold uppercase tracking-wider text-accent-violet">
              {primaryTrans.name}
            </p>
          )}
          <h1
            className="text-2xl font-serif font-extrabold"
            style={isEmbedded ? { color: 'var(--plan-text)' } : undefined}
          >
            {isEmbedded && embeddedPassage?.label
              ? embeddedPassage.label
              : `${displayBookName} ${chapter}`}
          </h1>
          {isEmbedded && (
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--plan-muted)' }}>
              Tap verses to highlight, bookmark, add a note, or share
            </p>
          )}
        </div>

        {/* Reading Canvas */}
        <div ref={readerScrollRef} className="space-y-3 flex-1">
          {isLoadingChapter ? (
            <div className="py-12 text-center text-xs text-text-muted">Loading scripture...</div>
          ) : verseEntries.length === 0 ? (
            <div className="fc-card rounded-3xl p-6 text-center space-y-2 my-4">
              <BookOpen size={28} className="mx-auto text-accent-violet/60" />
              <p className="text-sm font-bold text-text-main">
                Unable to open {displayBookName} {chapter}
              </p>
              <p className="text-xs text-text-muted">
                Please pick another chapter or Bible translation.
              </p>
            </div>
          ) : (
            <div
              className={`space-y-2.5 text-left transition-[padding] duration-200 ${
                prefs.useSerif || isEmbedded ? 'font-serif' : 'font-sans'
              } ${isSheetOpen && !isSheetExpanded ? 'pb-36' : ''}`}
              style={{
                fontSize: `${isEmbedded ? embeddedPixelSize : prefs.fontSize}px`,
                lineHeight: primaryTrans.language === 'te' ? 1.85 : 1.72,
              }}
            >
              {verseEntries.map((item) => {
                const canonicalId = `${osis}.${chapter}.${item.verse}`;
                const hl = highlights[canonicalId];
                const noteObj = notes[canonicalId];
                const isBookmarked = Boolean(bookmarks[canonicalId]);
                const isSelected = isSheetOpen && selectedVerses.some((v) => v.canonicalId === canonicalId);
                const inJumpRange =
                  Boolean(jumpRange) && item.verse >= jumpRange.start && item.verse <= jumpRange.end;
                const isSpotlight = spotlightVisible && inJumpRange;

                const handleTapVerse = () => {
                  if (spotlightVisible) setSpotlightVisible(false);
                  const obj = {
                    canonicalId,
                    bookName: displayBookName,
                    chapter,
                    verse: item.verse,
                    text: item.text,
                    versionShort: primaryTrans.shortName,
                  };
                  if (isSheetOpen) {
                    setSelectedVerses((prev) => {
                      const exists = prev.some((v) => v.canonicalId === canonicalId);
                      if (exists) {
                        const filtered = prev.filter((v) => v.canonicalId !== canonicalId);
                        if (filtered.length === 0) {
                          setIsSheetOpen(false);
                          setIsSheetExpanded(false);
                        }
                        return filtered;
                      }
                      return [...prev, obj].sort((a, b) => a.verse - b.verse);
                    });
                    return;
                  }
                  setSelectedVerses([obj]);
                  setIsSheetExpanded(false);
                  setIsSheetOpen(true);
                };

                const hlStyle = hl ? READER_HIGHLIGHT_STYLES[hl] : null;
                const isDarkMode = isEmbedded
                  ? embeddedPaper === 'dark' ||
                    (embeddedPaper === 'auto' &&
                      typeof document !== 'undefined' &&
                      document.documentElement.getAttribute('data-mode') !== 'light')
                  : typeof document !== 'undefined' &&
                    document.documentElement.getAttribute('data-mode') !== 'light';

                return (
                  <button
                    key={canonicalId}
                    type="button"
                    data-verse-num={item.verse}
                    style={{
                      scrollMarginTop: '6.5rem',
                      ...(hlStyle
                        ? {
                            backgroundColor: isDarkMode ? hlStyle.darkBg : hlStyle.lightBg,
                            borderLeftColor: hlStyle.border,
                          }
                        : {}),
                    }}
                    onClick={handleTapVerse}
                    className={`block w-full text-left py-1.5 px-2.5 border-l-2 transition-[background-color,border-color] duration-500 rounded-xl ${
                      hlStyle
                        ? 'rounded-r-xl'
                        : isSpotlight
                          ? 'bg-amber-400/15 border-amber-400/80 rounded-r-xl'
                          : 'border-transparent'
                    }`}
                  >
                    <p style={isEmbedded ? { color: 'var(--plan-text)' } : undefined} className="text-text-main">
                      <sup
                        className={`text-[0.65em] font-sans font-extrabold mr-1.5 select-none ${
                          isEmbedded ? '' : 'text-accent-violet'
                        }`}
                        style={isEmbedded ? { color: 'var(--plan-accent)' } : undefined}
                      >
                        {item.verse}
                      </sup>
                      <span
                        className={
                          isSelected
                            ? 'underline decoration-dotted decoration-2 underline-offset-4 decoration-text-muted/80'
                            : ''
                        }
                      >
                        {renderScriptureText(item.text)}
                      </span>
                      {isBookmarked && (
                        <Bookmark
                          size={12}
                          fill="currentColor"
                          className="inline ml-1.5 text-accent-violet align-middle"
                        />
                      )}
                      {noteObj && (
                        <StickyNote
                          size={13}
                          className="inline ml-1.5 text-amber-500 align-middle"
                        />
                      )}
                    </p>

                    {prefs.compareEnabled && (
                      <div
                        className="mt-1.5 pl-3 border-l-2 border-[var(--accent-violet)]/35"
                        style={isEmbedded ? { borderLeftColor: 'var(--plan-border)' } : undefined}
                      >
                        <span
                          className="text-[10px] font-sans font-extrabold uppercase tracking-wider text-text-muted block"
                          style={isEmbedded ? { color: 'var(--plan-muted)' } : undefined}
                        >
                          {secondaryTrans.shortName}
                        </span>
                        <p
                          className="text-[0.88em] text-text-muted leading-relaxed"
                          style={isEmbedded ? { color: 'var(--plan-muted)' } : undefined}
                        >
                          {item.secondaryText
                            ? renderScriptureText(item.secondaryText)
                            : '—'}
                        </p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Prev / Next Chapter Switcher (standalone Bible tab only) */}
        {!isEmbedded && (
          <div className="pt-6 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => stepChapter(-1)}
              disabled={osis === 'GEN' && chapter === 1}
              className="px-4 py-2.5 rounded-full fc-card text-xs font-bold text-text-main inline-flex items-center gap-1 disabled:opacity-35"
            >
              <ChevronLeft size={15} /> Prev Chapter
            </button>

            <span className="text-xs font-bold text-text-muted">
              Ch. {chapter} / {bookMeta.ch}
            </span>

            <button
              type="button"
              onClick={() => stepChapter(1)}
              disabled={osis === 'REV' && chapter === 22}
              className="px-4 py-2.5 rounded-full fc-card text-xs font-bold text-text-main inline-flex items-center gap-1 disabled:opacity-35"
            >
              Next Chapter <ChevronRight size={15} />
            </button>
          </div>
        )}
      </div>

      {/* Book, Chapter & Verse Picker Modal */}
      <BookChapterVerseModal
        isOpen={showBookModal}
        onClose={() => setShowBookModal(false)}
        currentOsis={osis}
        currentChapter={chapter}
        translationId={prefs.translationId}
        language={primaryTrans.language}
        onSelectLocation={(nextOsis, nextCh, nextVerse) => {
          navigateToPassage(nextOsis, nextCh, nextVerse || null, nextVerse || null);
          setShowBookModal(false);
        }}
      />

      {/* Search & Shorthand Jump Modal */}
      {showSearchModal && (
        <div className="fixed inset-0 z-[1650] fc-canvas flex flex-col animate-fade-in overflow-hidden">
          <div
            className="fc-hero px-4 pb-4 text-white shrink-0"
            style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowSearchModal(false)}
                className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0"
              >
                <ChevronLeft size={17} />
              </button>
              <div className="flex-1 bg-white/15 border border-white/20 rounded-full px-3.5 py-2 flex items-center gap-2">
                <Search size={15} className="text-white/75" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder='Jump ("jn 3 16", "ps 23") or search words...'
                  className="flex-1 bg-transparent text-xs text-white placeholder:text-white/60 focus:outline-none"
                  autoFocus
                />
                {searchInput && (
                  <button type="button" onClick={() => setSearchInput('')} className="text-white/75">
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {shorthandMatch && (
              <button
                type="button"
                onClick={() => {
                  navigateToPassage(
                    shorthandMatch.osis,
                    shorthandMatch.chapter,
                    shorthandMatch.verse,
                    shorthandMatch.endVerse || shorthandMatch.verse
                  );
                  setShowSearchModal(false);
                }}
                className="w-full fc-accent-bg rounded-2xl p-3.5 flex items-center justify-between text-left shadow"
              >
                <div>
                  <p className="text-[10px] font-bold uppercase opacity-80">Direct Scripture Jump</p>
                  <p className="text-sm font-extrabold">
                    {BOOKS_BY_OSIS[shorthandMatch.osis]?.name} {shorthandMatch.chapter}
                    {shorthandMatch.verse
                      ? shorthandMatch.endVerse && shorthandMatch.endVerse > shorthandMatch.verse
                        ? `:${shorthandMatch.verse}–${shorthandMatch.endVerse}`
                        : `:${shorthandMatch.verse}`
                      : ''}
                  </p>
                </div>
                <ChevronRight size={16} />
              </button>
            )}

            {workerResults.map((res) => (
              <button
                key={res.id}
                type="button"
                onClick={() => {
                  navigateToPassage(res.osis, res.chapter, res.verse);
                  setShowSearchModal(false);
                }}
                className="w-full fc-card rounded-2xl p-3.5 text-left space-y-1"
              >
                <p className="text-xs font-extrabold text-accent-violet">
                  {res.bookName} {res.chapter}:{res.verse}
                </p>
                <p className="text-xs text-text-main line-clamp-2">{res.text}</p>
              </button>
            ))}

            {isIndexingSearch && searchInput.trim().length >= 2 && workerResults.length === 0 && (
              <p className="text-center text-xs text-text-muted py-6">
                Indexing {primaryTrans.shortName} offline scriptures...
              </p>
            )}

            {!isIndexingSearch && !shorthandMatch && searchInput.trim().length >= 2 && workerResults.length === 0 && (
              <p className="text-center text-xs text-text-muted py-8">
                No verses matched &ldquo;{searchInput.trim()}&rdquo; in {primaryTrans.shortName}. Try a keyword like &ldquo;shepherd&rdquo;, &ldquo;grace&rdquo;, or a jump like &ldquo;jn 3 16&rdquo;.
              </p>
            )}
          </div>
        </div>
      )}

      {/* My Collections Drawer */}
      {showCollections && (
        <div className="fixed inset-0 z-[1650] fc-canvas flex flex-col animate-fade-in overflow-hidden">
          <div
            className="fc-hero px-5 pb-5 text-white shrink-0"
            style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-white">My Collections</h2>
                <p className="text-xs text-white/75">Saved verses &amp; Scripture memory trainer</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCollections(false)}
                className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="fc-canvas rounded-t-[26px] -mt-3 p-4 flex-1 overflow-y-auto space-y-4">
            {/* Quick Saved Bookmarks */}
            <div className="fc-card rounded-3xl p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-text-main inline-flex items-center gap-1.5">
                  <Bookmark size={14} className="text-accent-violet" /> Saved Verses
                </h3>
                <span className="text-[11px] font-bold text-text-muted">
                  {Object.keys(bookmarks).length} saved
                </span>
              </div>
              {Object.keys(bookmarks).length === 0 ? (
                <p className="text-xs text-text-muted">
                  Tap any verse and choose <strong>Save</strong> to bookmark it here.
                </p>
              ) : (
                Object.values(bookmarks)
                  .sort((a, b) => (b.savedAt || 0) - (a.savedAt || 0))
                  .map((bm) => (
                    <div
                      key={bm.id}
                      className="fc-solid rounded-2xl p-3 flex items-start justify-between gap-2.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const parsed = parseBibleReference(bm.id);
                          if (parsed) {
                            navigateToPassage(parsed.osis, parsed.chapter, parsed.verse);
                          }
                          setShowCollections(false);
                        }}
                        className="min-w-0 text-left flex-1"
                      >
                        <p className="text-xs font-extrabold text-accent-violet">
                          {bm.ref} {bm.versionShort ? `(${bm.versionShort})` : ''}
                        </p>
                        <p className="text-xs text-text-main mt-0.5 line-clamp-2 italic">“{bm.text}”</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setMemoryTarget({ refTitle: bm.ref, verseText: bm.text })}
                        className="px-2.5 py-1.5 rounded-full fc-accent-soft text-accent-violet text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                      >
                        <Brain size={12} /> Practice
                      </button>
                    </div>
                  ))
              )}
            </div>

            {collections.map((col) => (
              <div key={col.id} className="fc-card rounded-3xl p-4 space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-extrabold text-text-main">{col.name}</h3>
                  <span className="text-[11px] font-bold text-text-muted">
                    {(col.items || []).length} verses
                  </span>
                </div>
                {(col.items || []).map((item) => (
                  <div
                    key={item.id}
                    className="fc-solid rounded-2xl p-3 flex items-start justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-accent-violet">{item.ref}</p>
                      <p className="text-xs text-text-main mt-0.5 line-clamp-2 italic">“{item.text}”</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMemoryTarget({ refTitle: item.ref, verseText: item.text })}
                      className="px-2.5 py-1.5 rounded-full fc-accent-soft text-accent-violet text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                    >
                      <Brain size={12} /> Practice
                    </button>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Version Picker */}
      <VersionPickerModal
        isOpen={Boolean(pickerTarget)}
        onClose={() => setPickerTarget(null)}
        translations={translations}
        activeTranslationId={prefs.translationId}
        secondaryTranslationId={prefs.secondaryTranslationId}
        selectionTarget={pickerTarget || 'primary'}
        onSelectTranslation={(id) => {
          setPrefs((p) => {
            if (pickerTarget === 'secondary') {
              if (id === p.translationId) return p;
              return { ...p, secondaryTranslationId: id, compareEnabled: true };
            }
            const nextSecondary =
              id === p.secondaryTranslationId ? p.translationId : p.secondaryTranslationId;
            return {
              ...p,
              translationId: id,
              secondaryTranslationId: nextSecondary,
              userSelectedTranslation: true,
            };
          });
        }}
        onCatalogRefreshed={(nextList) => {
          if (Array.isArray(nextList) && nextList.length > 0) setTranslations(nextList);
        }}
      />

      {/* Non-Blocking Verse Dock + Expandable Study Sheet */}
      <VerseExportSheet
        isOpen={isSheetOpen && selectedVerses.length > 0}
        isExpanded={isSheetExpanded}
        onExpandedChange={setIsSheetExpanded}
        onClose={() => {
          setIsSheetOpen(false);
          setIsSheetExpanded(false);
          setSelectedVerses([]);
        }}
        selectedVerses={selectedVerses}
        highlights={highlights}
        bookmarks={bookmarks}
        notes={notes}
        collections={collections}
        onSetHighlight={(color, ids) => {
          setHighlights(setVerseHighlights(ids, color));
        }}
        onToggleBookmark={(items) => {
          setBookmarks(toggleVerseBookmarks(items));
        }}
        onSaveNote={(txt, id) => {
          if (!id) return;
          setNotes(saveVerseNote(id, txt));
        }}
        onAddToCollection={(colId, payload) => {
          const itemsToAdd = payload.versesList?.length
            ? payload.versesList.map((v) => ({
                id: v.canonicalId,
                ref: `${v.bookName} ${v.chapter}:${v.verse}`,
                text: v.text,
              }))
            : [{ id: payload.canonicalId, ref: payload.ref, text: payload.text }];

          setCollections((prev) => {
            const next = prev.map((c) => {
              if (c.id !== colId) return c;
              const existingIds = new Set((c.items || []).map((i) => i.id));
              const allPresent = itemsToAdd.every((it) => existingIds.has(it.id));
              if (allPresent) {
                const removeSet = new Set(itemsToAdd.map((it) => it.id));
                return { ...c, items: (c.items || []).filter((i) => !removeSet.has(i.id)) };
              }
              const added = itemsToAdd.filter((it) => !existingIds.has(it.id));
              return { ...c, items: [...(c.items || []), ...added] };
            });
            saveBibleCollections(next);
            return next;
          });
        }}
        onCreateCollection={(name, payload) => {
          const createdItems = payload.versesList?.length
            ? payload.versesList.map((v) => ({
                id: v.canonicalId,
                ref: `${v.bookName} ${v.chapter}:${v.verse}`,
                text: v.text,
              }))
            : [{ id: payload.canonicalId, ref: payload.ref, text: payload.text }];
          const created = {
            id: `col-${Date.now()}`,
            name,
            items: createdItems,
          };
          setCollections((prev) => {
            const next = [created, ...prev];
            saveBibleCollections(next);
            return next;
          });
        }}
        onOpenMemoryTrainer={(target) => {
          if (target) setMemoryTarget(target);
        }}
        onEnableCompare={() => {
          setPrefs((p) => ({ ...p, compareEnabled: true }));
        }}
        onOpenRelatedTopics={(ch, vNums) => {
          setRelatedTopicsState({
            open: true,
            topicId: findRelatedTopicId(osis, ch, vNums),
          });
        }}
      />

      {/* Related Bible Topics Modal */}
      <TopicsHub
        isOpen={relatedTopicsState.open}
        initialTopicId={relatedTopicsState.topicId}
        onClose={() => setRelatedTopicsState({ open: false, topicId: null })}
        onReadVerseInBible={(jumpRef) => {
          const parsed = parseBibleReference(jumpRef);
          if (parsed) {
            setOsis(parsed.osis);
            setChapter(parsed.chapter);
            triggerVerseSpotlight(parsed.verse, parsed.endVerse || parsed.verse);
          }
        }}
      />

      {/* Memory Verse Trainer */}
      <MemoryTrainerModal
        isOpen={Boolean(memoryTarget)}
        onClose={() => setMemoryTarget(null)}
        refTitle={memoryTarget?.refTitle}
        verseText={memoryTarget?.verseText}
      />
    </div>
  );
};

export default BibleTab;
