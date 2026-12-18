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
  ArrowRight,
  Sun,
  Moon,
  Check,
} from 'lucide-react';
import ChapterLoadingState from '../literature/ChapterLoadingState';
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
  const [bookRetryTick, setBookRetryTick] = useState(0);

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
  const [isImmersiveReading, setIsImmersiveReading] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [showMidChapterHeading, setShowMidChapterHeading] = useState(false);
  const [chapterProgress, setChapterProgress] = useState(0);
  const [isEndOfChapterVisible, setIsEndOfChapterVisible] = useState(false);
  const [isDarkTheme, setIsDarkTheme] = useState(
    () =>
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-mode') !== 'light'
  );

  const workerRef = useRef(null);
  const readerScrollRef = useRef(null);
  const heroRef = useRef(null);
  const chapterHeadingRef = useRef(null);
  const statusStripRef = useRef(null);
  const revealedHeaderRef = useRef(null);
  const endOfChapterRef = useRef(null);
  const modalBlockingRef = useRef(false);
  const isImmersiveRef = useRef(false);
  const scrolledPastHeroRef = useRef(false);
  const programmaticScrollRef = useRef(false);
  const stepChapterRef = useRef(null);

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
    setShowMidChapterHeading(false);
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
    if (typeof externalRefJump === 'object' && externalRefJump.openCollections) {
      setShowCollections(true);
    } else if (typeof externalRefJump === 'object' && externalRefJump.osis && externalRefJump.chapter) {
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
  }, [prefs.translationId, prefs.secondaryTranslationId, prefs.compareEnabled, osis, registryTick, bookRetryTick]);

  useEffect(() => {
    isImmersiveRef.current = isImmersiveReading;
  }, [isImmersiveReading]);

  useEffect(() => {
    scrolledPastHeroRef.current = scrolledPastHero;
  }, [scrolledPastHero]);

  useEffect(() => {
    if (!jumpRange) {
      if (readerScrollRef.current) {
        readerScrollRef.current.scrollTo({ top: 0, behavior: 'instant' });
      }
      if (!isEmbedded && typeof window !== 'undefined') {
        const keepScrolledFlow = isImmersiveRef.current || scrolledPastHeroRef.current;
        const headingEl = chapterHeadingRef.current;
        const chapterDocY = headingEl
          ? headingEl.getBoundingClientRect().top + (window.scrollY || 0)
          : 0;
        const statusHeight =
          !isImmersiveRef.current && statusStripRef.current
            ? statusStripRef.current.offsetHeight
            : 0;
        const toolsHeight =
          !isImmersiveRef.current && revealedHeaderRef.current
            ? revealedHeaderRef.current.offsetHeight
            : 0;
        const headerHeight = statusHeight + toolsHeight;
        const clearance = isImmersiveRef.current ? 18 : headerHeight + 12;
        const targetY =
          keepScrolledFlow && chapterDocY > clearance
            ? Math.max(36, Math.round(chapterDocY - clearance))
            : 0;
        programmaticScrollRef.current = true;
        setChapterProgress(0);
        window.scrollTo({ top: targetY, behavior: 'instant' });
        requestAnimationFrame(() => {
          programmaticScrollRef.current = false;
        });
      }
    }
  }, [osis, chapter, jumpRange, isEmbedded]);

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

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    const syncMode = () => {
      setIsDarkTheme(document.documentElement.getAttribute('data-mode') !== 'light');
    };
    syncMode();
    const observer = new MutationObserver(syncMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode'],
    });
    return () => observer.disconnect();
  }, []);

  // Smart YouVersion-style scroll hysteresis for hiding Android status/nav bars & BottomNav cleanly
  const modalBlockingImmersive =
    showBookModal ||
    showSearchModal ||
    showCollections ||
    Boolean(pickerTarget) ||
    Boolean(memoryTarget) ||
    relatedTopicsState.open;

  useEffect(() => {
    modalBlockingRef.current = modalBlockingImmersive;
  }, [modalBlockingImmersive]);

  useEffect(() => {
    if (isEmbedded) return undefined;

    let lastY = window.scrollY || 0;
    let accumDown = 0;
    let accumUp = 0;
    let currentImmersive = false;

    const HIDE_DOWN_PX = 72;
    const REVEAL_UP_PX = 90;

    const onScroll = () => {
      const y = Math.max(0, window.scrollY || document.documentElement.scrollTop || 0);
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      setChapterProgress(Math.min(100, Math.max(0, (y / maxScroll) * 100)));

      if (programmaticScrollRef.current) {
        programmaticScrollRef.current = false;
        lastY = y;
        accumDown = 0;
        accumUp = 0;
        currentImmersive = isImmersiveRef.current;
        const nextPastHero = y > 20 && (scrolledPastHeroRef.current || y > 42);
        scrolledPastHeroRef.current = nextPastHero;
        setScrolledPastHero(nextPastHero);
        return;
      }

      const dy = y - lastY;
      lastY = y;

      const pastHero = scrolledPastHeroRef.current ? y > 20 : y > 42;
      scrolledPastHeroRef.current = pastHero;
      setScrolledPastHero(pastHero);
      if (y <= 2) {
        setShowMidChapterHeading(false);
      }

      if (modalBlockingRef.current) {
        accumDown = 0;
        accumUp = 0;
        return;
      }

      if (!pastHero) {
        accumDown = 0;
        accumUp = 0;
        if (currentImmersive) {
          currentImmersive = false;
          setIsImmersiveReading(false);
        }
        return;
      }

      if (dy > 0) {
        accumUp = Math.max(0, accumUp - dy * 0.5);
        accumDown += dy;
        if (!currentImmersive && accumDown >= HIDE_DOWN_PX) {
          currentImmersive = true;
          accumDown = 0;
          accumUp = 0;
          setIsImmersiveReading(true);
        }
      } else if (dy < 0) {
        accumDown = Math.max(0, accumDown - Math.abs(dy) * 0.5);
        accumUp += Math.abs(dy);
        if (currentImmersive && accumUp >= REVEAL_UP_PX) {
          currentImmersive = false;
          accumUp = 0;
          accumDown = 0;
          setIsImmersiveReading(false);
        }
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isEmbedded]);

  useEffect(() => {
    if (isEmbedded) return undefined;
    const active = isImmersiveReading && !modalBlockingImmersive;
    window.dispatchEvent(new CustomEvent('app:reader_immersive', { detail: { immersive: active } }));
    return undefined;
  }, [isEmbedded, isImmersiveReading, modalBlockingImmersive]);

  useEffect(() => {
    if (isEmbedded) return undefined;
    return () => {
      window.dispatchEvent(new CustomEvent('app:reader_immersive', { detail: { immersive: false } }));
      window.dispatchEvent(new CustomEvent('app:bible_dock_state', { detail: null }));
    };
  }, [isEmbedded]);

  // Listen for actions from Swipeable BottomNav Slide 1 (Bible Controls)
  useEffect(() => {
    if (isEmbedded) return undefined;
    const onPrev = () => stepChapterRef.current?.(-1);
    const onNext = () => stepChapterRef.current?.(1);
    const onOpenBook = () => setShowBookModal(true);

    window.addEventListener('app:bible_prev_chapter', onPrev);
    window.addEventListener('app:bible_next_chapter', onNext);
    window.addEventListener('app:bible_open_book_picker', onOpenBook);
    return () => {
      window.removeEventListener('app:bible_prev_chapter', onPrev);
      window.removeEventListener('app:bible_next_chapter', onNext);
      window.removeEventListener('app:bible_open_book_picker', onOpenBook);
    };
  }, [isEmbedded]);

  // Hide floating bottom islands cleanly once the End-of-Chapter section is on screen
  useEffect(() => {
    if (isEmbedded || !endOfChapterRef.current || typeof IntersectionObserver === 'undefined') {
      setIsEndOfChapterVisible(false);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        setIsEndOfChapterVisible(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.05 }
    );
    observer.observe(endOfChapterRef.current);
    return () => observer.disconnect();
  }, [isEmbedded, osis, chapter, isLoadingChapter]);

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
    const keepFlow = !isEmbedded && (isImmersiveRef.current || scrolledPastHeroRef.current);
    setShowMidChapterHeading(keepFlow);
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

  const nextChapterTarget = useMemo(() => {
    if (chapter < bookMeta.ch) {
      return {
        osis,
        chapter: chapter + 1,
        bookLabel: displayBookName,
        subtitle: 'Next chapter',
      };
    }
    const idx = BIBLE_BOOKS.findIndex((b) => b.osis === osis);
    if (idx >= 0 && idx < BIBLE_BOOKS.length - 1) {
      const nextBook = BIBLE_BOOKS[idx + 1];
      return {
        osis: nextBook.osis,
        chapter: 1,
        bookLabel: primaryTrans.language === 'te' ? nextBook.te : nextBook.name,
        subtitle: 'Next book',
      };
    }
    return null;
  }, [osis, chapter, bookMeta.ch, displayBookName, primaryTrans.language]);

  const isFirstChapterOfBible = osis === 'GEN' && chapter === 1;
  stepChapterRef.current = stepChapter;

  const activeBiblePaper = isDarkTheme
    ? prefs.darkPaper || 'default'
    : prefs.lightPaper || 'default';

  // Apply selected paperback reading theme on root while standalone Bible Reader is active
  useEffect(() => {
    if (isEmbedded || typeof document === 'undefined') return undefined;
    if (activeBiblePaper && activeBiblePaper !== 'default') {
      document.documentElement.setAttribute('data-bible-paper', activeBiblePaper);
    } else {
      document.documentElement.removeAttribute('data-bible-paper');
    }
    return () => {
      document.documentElement.removeAttribute('data-bible-paper');
    };
  }, [isEmbedded, activeBiblePaper]);

  // Close floating Aa popover automatically if entering immersive reading
  useEffect(() => {
    if (isImmersiveReading) setShowAa(false);
  }, [isImmersiveReading]);

  const paperStyleOptions = !isDarkTheme
    ? [
        {
          id: 'default',
          label: 'Default',
          bg: '#ffffff',
          border: '#dcd7ec',
          line: '#23243b',
          accent: '#7c3aed',
          checkText: '#ffffff',
        },
        {
          id: 'light',
          label: 'Alabaster',
          bg: '#f9f8f6',
          border: '#dad4ca',
          line: '#2d312c',
          accent: '#3d4f32',
          checkText: '#ffffff',
        },
        {
          id: 'parchment',
          label: 'Parchment',
          bg: '#f6efe2',
          border: '#dccbb2',
          line: '#3d3022',
          accent: '#8b5a19',
          checkText: '#ffffff',
        },
      ]
    : [
        {
          id: 'default',
          label: 'Divine',
          bg: '#151128',
          border: '#2e274d',
          line: '#e8e5f5',
          accent: '#a78bfa',
          checkText: '#151128',
        },
        {
          id: 'dark',
          label: 'Slate Gold',
          bg: '#141618',
          border: '#2f3339',
          line: '#d6d4ce',
          accent: '#e2a84b',
          checkText: '#121314',
        },
        {
          id: 'midnight',
          label: 'Midnight',
          bg: '#10192b',
          border: '#293c5e',
          line: '#dbe6f7',
          accent: '#60a5fa',
          checkText: '#0b1424',
        },
      ];

  const renderAaControls = (showHeaderClose = false) => (
    <div className="space-y-3">
      {showHeaderClose && (
        <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-wider text-text-muted pb-1 border-b border-[var(--surface-border)]">
          <span>Reading Display</span>
          <button
            type="button"
            onClick={() => setShowAa(false)}
            aria-label="Close display settings"
            className="w-6 h-6 rounded-full hover:bg-[var(--surface-elevated)] flex items-center justify-center text-text-muted"
          >
            <X size={14} />
          </button>
        </div>
      )}
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-text-main">Font Family</span>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setPrefs((p) => ({ ...p, useSerif: true }))}
            className={`px-3 py-1 rounded-full text-xs font-bold ${prefs.useSerif ? 'fc-accent-bg' : 'fc-card text-text-muted'
              }`}
          >
            Serif
          </button>
          <button
            type="button"
            onClick={() => setPrefs((p) => ({ ...p, useSerif: false }))}
            className={`px-3 py-1 rounded-full text-xs font-bold ${!prefs.useSerif ? 'fc-accent-bg' : 'fc-card text-text-muted'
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

      {!isEmbedded && (
        <div className="pt-2 border-t border-[var(--surface-border)] space-y-2">
          <span className="block text-[10px] font-extrabold uppercase tracking-wider text-text-muted">
            {!isDarkTheme ? 'Light Paper Style' : 'Dark Paper Style'}
          </span>
          <div className="grid grid-cols-3 gap-2">
            {paperStyleOptions.map((tone) => {
              const active = activeBiblePaper === tone.id;
              return (
                <button
                  key={tone.id}
                  type="button"
                  onClick={() =>
                    setPrefs((p) =>
                      !isDarkTheme ? { ...p, lightPaper: tone.id } : { ...p, darkPaper: tone.id }
                    )
                  }
                  aria-pressed={active}
                  className="flex flex-col items-center gap-1.5 focus:outline-none active:scale-95 transition"
                >
                  <div
                    className="w-full rounded-2xl px-2.5 pt-2.5 pb-2 flex flex-col items-center gap-2.5 transition"
                    style={{
                      backgroundColor: tone.bg,
                      border: active ? `2px solid ${tone.accent}` : `1px solid ${tone.border}`,
                    }}
                  >
                    <div className="w-full space-y-1">
                      <span
                        className="block h-[2.5px] w-full rounded-full"
                        style={{ backgroundColor: tone.accent }}
                      />
                      <span
                        className="block h-[2px] w-4/5 rounded-full opacity-75"
                        style={{ backgroundColor: tone.line }}
                      />
                      <span
                        className="block h-[2px] w-3/5 rounded-full opacity-60"
                        style={{ backgroundColor: tone.line }}
                      />
                    </div>
                    <span
                      className="w-5 h-5 rounded-full flex items-center justify-center transition"
                      style={
                        active
                          ? { backgroundColor: tone.accent, color: tone.checkText }
                          : { border: `1.5px solid ${tone.border}` }
                      }
                    >
                      {active && <Check size={11} strokeWidth={3} />}
                    </span>
                  </div>
                  <span
                    className="text-[11px] font-semibold leading-none"
                    style={{ color: active ? 'var(--accent-violet)' : 'var(--text-muted)' }}
                  >
                    {tone.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  // Keep Swipeable BottomNav Slide 1 synced with live chapter label, progress, and steppers
  useEffect(() => {
    if (isEmbedded) return undefined;
    window.dispatchEvent(
      new CustomEvent('app:bible_dock_state', {
        detail: {
          active: scrolledPastHero && !modalBlockingImmersive,
          bookChapterLabel: `${displayBookName} ${chapter}`,
          chapterProgress,
          canPrev: !isFirstChapterOfBible,
          canNext: !(osis === 'REV' && chapter === 22),
          hideSteppers: isEndOfChapterVisible,
          hideForSheet: isSheetOpen,
        },
      })
    );
    return undefined;
  }, [
    isEmbedded,
    scrolledPastHero,
    modalBlockingImmersive,
    displayBookName,
    chapter,
    chapterProgress,
    isFirstChapterOfBible,
    osis,
    isEndOfChapterVisible,
    isSheetOpen,
  ]);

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

  const renderToolsRow = () => (
    <div className="h-11 flex items-center justify-between gap-2">
      <div className="flex items-center gap-1.5 min-w-0">
        <button
          type="button"
          onClick={() => setPickerTarget('primary')}
          aria-label="Switch Bible translation"
          className="h-8 px-2.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--surface-border)] text-text-main text-xs font-extrabold inline-flex items-center gap-1 active:scale-95 transition max-w-[110px]"
        >
          <span className="truncate">{primaryTrans.shortName}</span>
          {anyUpdateAvailable && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
          )}
          <ChevronDown size={12} className="opacity-65 shrink-0" />
        </button>

        <button
          type="button"
          onClick={toggleCompareFromToolbar}
          aria-label="Compare two Bible versions"
          className={`h-8 px-2.5 rounded-full border text-xs font-bold inline-flex items-center gap-1 active:scale-95 transition shrink-0 ${
            prefs.compareEnabled
              ? 'fc-accent-bg border-transparent'
              : 'bg-[var(--surface-elevated)] border-[var(--surface-border)] text-text-main'
          }`}
        >
          <Columns2 size={13} className="shrink-0" />
          <span>Compare</span>
        </button>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={() => setShowSearchModal(true)}
          aria-label="Search or jump to verse"
          className="w-8 h-8 rounded-full flex items-center justify-center text-text-main hover:bg-[var(--surface-elevated)] active:scale-90 transition"
        >
          <Search size={16} />
        </button>

        <button
          type="button"
          onClick={() => setShowCollections(true)}
          aria-label="Saved verses and collections"
          className="w-8 h-8 rounded-full flex items-center justify-center text-text-main hover:bg-[var(--surface-elevated)] active:scale-90 transition"
        >
          <Bookmark size={16} />
        </button>

        <button
          type="button"
          onClick={() => setShowAa((v) => !v)}
          aria-label="Font family and verse size"
          className={`h-8 px-2.5 rounded-full text-xs font-extrabold border flex items-center justify-center transition active:scale-90 ${
            showAa
              ? 'fc-accent-bg border-transparent'
              : 'bg-[var(--surface-elevated)] border-[var(--surface-border)] text-text-main'
          }`}
        >
          Aa
        </button>
      </div>
    </div>
  );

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
          : 'min-h-screen w-full max-w-full overflow-x-clip flex flex-col animate-fade-in'
      }
    >
      {/* Fixed Safe-Area Status Strip (cleanly masks scrolling Row 1 behind system clock/icons) */}
      {!isEmbedded && (
        <div
          ref={statusStripRef}
          className={`fixed top-0 left-0 right-0 z-[106] backdrop-blur-xl pointer-events-none transition-opacity duration-300 ${
            isImmersiveReading && !modalBlockingImmersive ? 'opacity-0' : 'opacity-100'
          }`}
          style={{
            height: 'env(safe-area-inset-top, 0px)',
            backgroundColor: 'var(--nav-surface)',
          }}
        />
      )}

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
        /* Unified Two-Part Header: Scroll-away Row 1 + Single Sticky Tools Row (zero duplicate bar) */
        <>
          <div
            ref={heroRef}
            className="px-3 pb-0.5 shrink-0"
            style={{
              paddingTop: 'calc(0.5rem + env(safe-area-inset-top, 0px))',
              backgroundColor: 'var(--nav-surface)',
            }}
          >
            <div className="max-w-md mx-auto">
              {/* Row 1: Book + Chapter Selector · Quick Light/Dark Toggle */}
              <div className="flex items-center justify-between gap-3 pt-0.5 pb-0.5">
                <button
                  type="button"
                  onClick={() => setShowBookModal(true)}
                  aria-label="Choose book and chapter"
                  className="group inline-flex items-center gap-1.5 min-w-0 text-left active:opacity-75 transition"
                >
                  <span className="truncate text-[21px] font-serif font-extrabold tracking-tight text-text-main leading-tight">
                    {displayBookName} {chapter}
                  </span>
                  <ChevronDown
                    size={16}
                    className="text-text-muted group-hover:text-text-main shrink-0 translate-y-[1px] transition"
                  />
                </button>

                <button
                  type="button"
                  onClick={() => window.dispatchEvent(new CustomEvent('app:toggle_theme_mode'))}
                  aria-label={isDarkTheme ? 'Switch to light mode' : 'Switch to dark mode'}
                  title={isDarkTheme ? 'Switch to light mode' : 'Switch to dark mode'}
                  className="w-9 h-9 rounded-full bg-[var(--surface-elevated)] border border-[var(--surface-border)] flex items-center justify-center active:scale-90 transition shrink-0"
                >
                  {isDarkTheme ? (
                    <Sun size={17} className="text-amber-300" />
                  ) : (
                    <Moon size={17} className="text-accent-violet" />
                  )}
                </button>
              </div>
            </div>
          </div>

          <div
            ref={revealedHeaderRef}
            className={`sticky z-[105] backdrop-blur-md border-b border-[var(--surface-border)] transition-all duration-300 ease-out shrink-0 ${
              isImmersiveReading && !modalBlockingImmersive
                ? 'opacity-0 pointer-events-none'
                : 'opacity-100 pointer-events-auto'
            }`}
            style={{
              top: 'env(safe-area-inset-top, 0px)',
              backgroundColor: 'var(--nav-surface)',
              transform:
                isImmersiveReading && !modalBlockingImmersive
                  ? 'translateY(calc(-100% - env(safe-area-inset-top, 0px) - 8px))'
                  : 'translateY(0)',
            }}
          >
            <div className="max-w-md mx-auto px-3 pb-1.5 relative">
              {/* Row 2: Single Sticky Tools Row (Translation, Compare, Search, Saved, Aa) */}
              {renderToolsRow()}

              {/* Compare Sub-Bar */}
              {prefs.compareEnabled && (
                <div className="mt-1.5 px-3 py-1.5 rounded-full bg-[var(--surface-elevated)] border border-[var(--surface-border)] flex items-center justify-between text-xs gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-text-muted font-semibold shrink-0">Comparing with</span>
                    <button
                      type="button"
                      onClick={() => setPickerTarget('secondary')}
                      className="px-2.5 py-0.5 rounded-full fc-card border border-[var(--surface-border)] text-accent-violet font-extrabold inline-flex items-center gap-1 truncate active:scale-95"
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
                    className="px-2.5 py-1 rounded-full fc-card border border-[var(--surface-border)] text-text-main font-bold inline-flex items-center gap-1 shrink-0 active:scale-95"
                    title="Switch primary and compare Bible"
                  >
                    <ArrowLeftRight size={12} />
                    <span>Switch</span>
                  </button>
                </div>
              )}

              {/* Anchored Aa Popover right under single Tools Row */}
              {showAa && (
                <div className="absolute left-3 right-3 top-full mt-2 z-[120] p-3.5 rounded-2xl fc-solid border border-[var(--surface-border)] shadow-2xl animate-fade-in">
                  {renderAaControls(true)}
                </div>
              )}
            </div>
          </div>
        </>
      )}

      {/* Main Sheet */}
      <div
        className={
          isEmbedded
            ? 'relative z-10 flex-1 flex flex-col'
            : 'fc-canvas relative z-10 pt-4 px-5 pb-8 flex-1 flex flex-col'
        }
      >
        {/* Inline Aa Sheet (embedded mode only; standalone uses anchored header popover) */}
        {isEmbedded && showAa && (
          <div className="mb-4 p-3.5 rounded-2xl fc-solid shadow-lg animate-fade-in">
            {renderAaControls(false)}
          </div>
        )}

        {/* Chapter Title (shown in embedded mode or when advancing chapters mid-read so y=0 never duplicates Row 1) */}
        {(isEmbedded || showMidChapterHeading) && (
          <div ref={chapterHeadingRef} className="mb-3">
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
        )}

        {/* Reading Canvas */}
        <div ref={readerScrollRef} className="space-y-3 flex-1">
          {isLoadingChapter || verseEntries.length === 0 ? (
            <ChapterLoadingState
              chapterKey={`${prefs.translationId}:${osis}:${chapter}`}
              loading={isLoadingChapter}
              usePlanTokens={isEmbedded}
              loadingTitle="Preparing scripture..."
              loadingSubtitle="Retrieving the passage for your reading."
              slowTitle="Still loading scripture..."
              slowSubtitle="Your connection may be slow. This may take a little longer."
              offlineSubtitle="Connect to the internet to read this passage."
              offlineTip="Download this translation when you're online to read it anytime."
              errorTitle={`Unable to open ${displayBookName} ${chapter}`}
              errorSubtitle="Please check your connection, or pick another chapter or translation."
              onRetry={() => setBookRetryTick((t) => t + 1)}
            />
          ) : (
            <div
              className={`${prefs.compareEnabled ? 'space-y-1.5' : 'space-y-0.5'} text-left transition-[padding] duration-200 ${prefs.useSerif || isEmbedded ? 'font-serif' : 'font-sans'
                } ${isSheetOpen && !isSheetExpanded ? 'pb-36' : ''}`}
              style={{
                fontSize: `${isEmbedded ? embeddedPixelSize : prefs.fontSize}px`,
                lineHeight: primaryTrans.language === 'te' ? 1.62 : 1.5,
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
                  embeddedPaper === 'midnight' ||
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
                    className={`block w-full text-left ${prefs.compareEnabled ? 'py-1' : 'py-[3px]'} px-2.5 border-l-2 transition-[background-color,border-color] duration-500 rounded-xl ${hlStyle
                      ? 'rounded-r-xl'
                      : isSpotlight
                        ? 'bg-amber-400/15 border-amber-400/80 rounded-r-xl'
                        : 'border-transparent'
                      }`}
                  >
                    <p style={isEmbedded ? { color: 'var(--plan-text)' } : undefined} className="text-text-main">
                      <sup
                        className={`text-[0.65em] font-sans font-extrabold mr-1.5 select-none ${isEmbedded ? '' : 'text-accent-violet'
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

        {/* End-of-Chapter Card & Previous Chapter Link (standalone Bible tab only) */}
        {!isEmbedded && !isLoadingChapter && verseEntries.length > 0 && (
          <div ref={endOfChapterRef} className="mt-6 pt-6 pb-4 border-t border-[var(--surface-border)] space-y-4">
            <div className="text-center space-y-1">
              <BookOpen size={18} className="mx-auto text-accent-violet/85 mb-1.5" />
              <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-text-muted">
                End of Chapter
              </p>
              <p className="text-base font-extrabold text-text-main">
                {displayBookName} {chapter}
              </p>
            </div>

            {nextChapterTarget && (
              <button
                type="button"
                onClick={() => stepChapter(1)}
                className="w-full fc-card rounded-2xl px-5 py-4 border border-[var(--surface-border)] flex items-center justify-between gap-4 text-left active:scale-[0.99] transition"
              >
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[10.5px] font-extrabold uppercase tracking-[0.1em] text-text-muted">
                    Continue Reading
                  </p>
                  <p className="text-base font-extrabold text-text-main truncate">
                    {nextChapterTarget.bookLabel} {nextChapterTarget.chapter}
                  </p>
                  <p className="text-xs font-medium text-text-muted">
                    {nextChapterTarget.subtitle}
                  </p>
                </div>
                <ArrowRight size={18} className="text-text-muted shrink-0" />
              </button>
            )}

            {!isFirstChapterOfBible && (
              <div className="flex justify-center pt-1">
                <button
                  type="button"
                  onClick={() => stepChapter(-1)}
                  className="px-3 py-1.5 rounded-full text-xs font-bold text-accent-violet inline-flex items-center gap-1.5 hover:opacity-80 active:scale-95 transition"
                >
                  <ChevronLeft size={14} />
                  <span>Previous chapter</span>
                </button>
              </div>
            )}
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
        onSelectLocation={(nextOsis, nextCh, nextVerse, nextEndVerse) => {
          navigateToPassage(
            nextOsis,
            nextCh,
            nextVerse || null,
            nextEndVerse || nextVerse || null
          );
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
