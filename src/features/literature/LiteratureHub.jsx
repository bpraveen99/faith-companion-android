import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  List,
  Headphones,
  Copy,
  X,
  Home,
  Compass,
  Music,
  User,
  Type,
  Bookmark,
  StickyNote,
  ExternalLink,
  Highlighter,
  Eraser,
  Undo2,
} from 'lucide-react';
import { Capacitor } from '@capacitor/core';
import { KeepAwake } from '@capacitor-community/keep-awake';
import starterManifest from './starterManifest.json';
import starterChapter001 from './starterChapter001.json';
import { useAudioPlayer } from '../audio/store/AudioPlayerContext';
import { setSystemBarsImmersive } from '../../utils/systemBars';
import { READER_HIGHLIGHT_STYLES } from '../bible/bibleReaderUtils';
import LiteratureActionTray from './LiteratureActionTray';
import LiteratureDashboardView from './LiteratureDashboardView';
import BookDetailsView from './BookDetailsView';
import ChapterLoadingState from './ChapterLoadingState';
import AnnotatedRichText from './AnnotatedRichText';
import BookCover, { buildAssetCandidates } from './BookCover';
import {
  applyStrokeToBlockHighlights,
  buildCanonicalBlockDescriptors,
  buildHighlightRecord,
  extractQuoteContext,
  getHighlightColor,
  hitTestWordAtPoint,
  resolveHighlightForChapter,
  splitSentencesWithSpans,
} from './literatureAnchorUtils';
import {
  fetchRemoteBooksCatalog,
  getCachedBooksCatalogSnapshot,
} from './booksCatalogService';
import {
  getOfflineBooksMap,
  downloadBookOffline as downloadBookBundleOffline,
  removeBookOffline as removeBookBundleOffline,
  readCachedBookManifest,
  saveCachedBookManifest,
  getCachedChapterNumbers,
  readOfflineBookChapter,
  saveOfflineBookChapter,
} from './bookDownloadManager';
import {
  getLitHighlights,
  setLitHighlights,
  getHighlightBelongsToChapter,
  replaceChapterHighlights,
  saveLitHighlightsMap,
  getLitBookmarks,
  toggleLitBookmarks,
  deleteLitBookmark,
  getLitNotes,
  saveLitNote,
  getSavedBooksMap,
  toggleSavedBookEntry,
  getPreferredLitTab,
  setPreferredLitTab,
  getBookProgressMap,
  normalizeBookProgress,
  saveBookProgressState,
  startNewReadingSession,
  parseBookBibleRef,
  INLINE_BIBLE_REF_REGEX,
  findFirstBibleRefInText,
} from './literatureStudyStorage';

const BOOK_READER_PREFS_KEY = 'fc_literature_prefs_v1';

const normalizeKey = (key) => String(key || '').replace(/^\/+/, '').replace(/^public\//, '');

const fetchJsonSafe = async (url) => {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (res.ok) return await res.json();
  } catch {
    // Ignore
  }
  return null;
};

const fetchJsonWithFallback = async (key, explicitUrl = '', preferLocal = false) => {
  for (const url of buildAssetCandidates(key, explicitUrl, preferLocal)) {
    const json = await fetchJsonSafe(url);
    if (json) return json;
  }
  return null;
};

const pickNewerByTimestamp = (localObj, remoteObj, field = 'builtAt') => {
  if (localObj && !remoteObj) return { data: localObj, fromLocal: true };
  if (!localObj && remoteObj) return { data: remoteObj, fromLocal: false };
  if (!localObj && !remoteObj) return { data: null, fromLocal: true };
  const lTs = Date.parse(localObj[field] || '') || 0;
  const rTs = Date.parse(remoteObj[field] || '') || 0;
  return lTs >= rTs
    ? { data: localObj, fromLocal: true }
    : { data: remoteObj, fromLocal: false };
};

const BookImage = ({ assetKey, caption, preferLocal = false, onZoom }) => {
  const candidates = buildAssetCandidates(assetKey, '', preferLocal);
  const [idx, setIdx] = useState(0);
  useEffect(() => setIdx(0), [assetKey]);
  if (!candidates[idx]) return null;
  return (
    <figure className="my-4 space-y-1.5">
      <button
        type="button"
        onClick={() => onZoom?.({ src: candidates[idx], caption })}
        className="w-full rounded-2xl overflow-hidden border border-[var(--lit-border)] bg-white/5 block active:scale-[0.99] transition"
      >
        <img
          src={candidates[idx]}
          alt={caption || 'Book diagram'}
          onError={() => setIdx((i) => i + 1)}
          className="w-full h-auto max-h-[380px] object-contain mx-auto"
        />
      </button>
      {caption && (
        <figcaption className="text-[11px] text-center italic" style={{ color: 'var(--lit-muted)' }}>
          {caption}
        </figcaption>
      )}
    </figure>
  );
};

const renderPlainWithBibleRefs = (str, keyBase, onBibleRefClick) => {
  if (!onBibleRefClick || !str) return str;
  INLINE_BIBLE_REF_REGEX.lastIndex = 0;
  const out = [];
  let lastIdx = 0;
  let m;
  let sub = 0;
  while ((m = INLINE_BIBLE_REF_REGEX.exec(str)) !== null) {
    if (m.index > lastIdx) {
      out.push(<React.Fragment key={`${keyBase}-t-${sub++}`}>{str.slice(lastIdx, m.index)}</React.Fragment>);
    }
    const parsed = parseBookBibleRef(m[1]);
    if (parsed) {
      out.push(
        <button
          key={`${keyBase}-ref-${sub++}`}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onBibleRefClick(parsed);
          }}
          className="underline decoration-dotted underline-offset-4 font-semibold hover:opacity-80 active:opacity-60 inline"
          style={{ color: 'var(--lit-accent)' }}
        >
          {m[1]}
        </button>
      );
    } else {
      out.push(<React.Fragment key={`${keyBase}-p-${sub++}`}>{m[1]}</React.Fragment>);
    }
    lastIdx = INLINE_BIBLE_REF_REGEX.lastIndex;
  }
  if (lastIdx === 0) return str;
  if (lastIdx < str.length) {
    out.push(<React.Fragment key={`${keyBase}-end`}>{str.slice(lastIdx)}</React.Fragment>);
  }
  return out;
};

/**
 * Safe inline rich-text tokenizer supporting:
 *   **bold**, *italic*, ^superscript^, [accent]...[/accent], [Source: ...] badges, and tappable inline Bible refs
 */
const RichInline = ({ text = '', verseSuperscript = false, onBibleRefClick = null }) => {
  let raw = String(text || '');
  // Inside Scripture quote lines, highlight leading verse numbers ("10 ...") cleanly as ^10^
  if (verseSuperscript) {
    raw = raw.replace(/(^|\n)(\d{1,3})\s+/g, '$1^$2^ ');
  }

  const tokens = [];
  const regex = /(\*\*([^*]+)\*\*|\*([^*]+)\*|\^([^^]+)\^|\[Source:\s*([^\]]+)\]|\[accent\]([\s\S]*?)\[\/accent\])/gi;
  let lastIdx = 0;
  let match;
  let k = 0;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIdx) {
      const seg = raw.slice(lastIdx, match.index);
      tokens.push(
        <React.Fragment key={k++}>
          {renderPlainWithBibleRefs(seg, `p-${k}`, onBibleRefClick)}
        </React.Fragment>
      );
    }
    if (match[2] !== undefined) {
      tokens.push(
        <strong key={k++} className="font-bold">
          <RichInline text={match[2]} onBibleRefClick={onBibleRefClick} />
        </strong>
      );
    } else if (match[3] !== undefined) {
      tokens.push(
        <em key={k++} className="italic">
          <RichInline text={match[3]} onBibleRefClick={onBibleRefClick} />
        </em>
      );
    } else if (match[4] !== undefined) {
      tokens.push(
        <sup
          key={k++}
          className="relative -top-[0.32em] text-[0.72em] font-extrabold leading-none mr-1"
          style={{ color: 'var(--lit-accent)' }}
        >
          {match[4]}
        </sup>
      );
    } else if (match[5] !== undefined) {
      tokens.push(
        <span
          key={k++}
          className="inline-block font-sans text-[11.5px] font-bold px-2.5 py-0.5 rounded-full ml-1 align-middle"
          style={{
            color: 'var(--lit-muted)',
            backgroundColor: 'var(--lit-quote-bg)',
            border: '1px solid var(--lit-border)',
          }}
        >
          Source: {match[5].trim()}
        </span>
      );
    } else if (match[6] !== undefined) {
      tokens.push(
        <span key={k++} style={{ color: 'var(--lit-accent)' }}>
          <RichInline text={match[6]} onBibleRefClick={onBibleRefClick} />
        </span>
      );
    }
    lastIdx = regex.lastIndex;
  }

  if (lastIdx < raw.length) {
    const tail = raw.slice(lastIdx);
    tokens.push(
      <React.Fragment key={k++}>
        {renderPlainWithBibleRefs(tail, `tail-${k}`, onBibleRefClick)}
      </React.Fragment>
    );
  }
  return tokens;
};

const LANG_DISPLAY_NAMES =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'language' })
    : null;

const LANG_NAME_TO_CODE = {
  english: 'en',
  telugu: 'te',
  hindi: 'hi',
  tamil: 'ta',
  kannada: 'kn',
  malayalam: 'ml',
  marathi: 'mr',
  bengali: 'bn',
  gujarati: 'gu',
  punjabi: 'pa',
  odia: 'or',
  spanish: 'es',
  french: 'fr',
  portuguese: 'pt',
  german: 'de',
  korean: 'ko',
};

const LANG_TYPOGRAPHY = {
  te: {
    lineHeight: 1.8,
    serif: "'Noto Serif Telugu', 'Newsreader', Georgia, serif",
    sans: "'Noto Sans Telugu', 'Plus Jakarta Sans', system-ui, sans-serif",
  },
  hi: {
    lineHeight: 1.78,
    serif: "'Noto Serif Devanagari', 'Newsreader', Georgia, serif",
    sans: "'Noto Sans Devanagari', 'Plus Jakarta Sans', system-ui, sans-serif",
  },
  mr: {
    lineHeight: 1.78,
    serif: "'Noto Serif Devanagari', 'Newsreader', Georgia, serif",
    sans: "'Noto Sans Devanagari', 'Plus Jakarta Sans', system-ui, sans-serif",
  },
  ta: {
    lineHeight: 1.8,
    serif: "'Noto Serif Tamil', 'Newsreader', Georgia, serif",
    sans: "'Noto Sans Tamil', 'Plus Jakarta Sans', system-ui, sans-serif",
  },
  kn: {
    lineHeight: 1.8,
    serif: "'Noto Serif Kannada', 'Newsreader', Georgia, serif",
    sans: "'Noto Sans Kannada', 'Plus Jakarta Sans', system-ui, sans-serif",
  },
  ml: {
    lineHeight: 1.82,
    serif: "'Noto Serif Malayalam', 'Newsreader', Georgia, serif",
    sans: "'Noto Sans Malayalam', 'Plus Jakarta Sans', system-ui, sans-serif",
  },
};

const normalizeLangCode = (lang) => {
  const raw = String(lang || 'en').trim().toLowerCase();
  return LANG_NAME_TO_CODE[raw] || raw || 'en';
};

const getBookLangLabel = (book) => {
  if (book?.languageLabel) return String(book.languageLabel).trim();
  const code = normalizeLangCode(book?.language);
  try {
    const resolved = LANG_DISPLAY_NAMES?.of(code);
    if (resolved && resolved.toLowerCase() !== code) return resolved;
  } catch {
    // Ignore invalid locale codes
  }
  return code.toUpperCase();
};

const WORK_LANG_SUFFIX_RE = new RegExp(
  `-(?:${[...Object.keys(LANG_NAME_TO_CODE), ...Object.values(LANG_NAME_TO_CODE)].join('|')})$`,
  'i'
);

const getBookWorkKey = (book) => {
  if (book?.workId) return String(book.workId).trim().toLowerCase();
  return String(book?.id || '')
    .trim()
    .toLowerCase()
    .replace(WORK_LANG_SUFFIX_RE, '');
};

const groupCatalogWorks = (bookList = []) => {
  const map = new Map();
  const langMap = new Map();
  for (const b of bookList) {
    if (!b || b.published === false) continue;
    const wKey = getBookWorkKey(b);
    if (!map.has(wKey)) map.set(wKey, []);
    map.get(wKey).push(b);
    const lCode = normalizeLangCode(b.language);
    if (!langMap.has(lCode)) langMap.set(lCode, getBookLangLabel(b));
  }
  const works = Array.from(map.entries()).map(([workKey, editions]) => {
    const sorted = [...editions].sort((a, b) => {
      const la = normalizeLangCode(a.language);
      const lb = normalizeLangCode(b.language);
      if (la === 'en' && lb !== 'en') return -1;
      if (lb === 'en' && la !== 'en') return 1;
      return getBookLangLabel(a).localeCompare(getBookLangLabel(b));
    });
    return { workKey, editions: sorted };
  });
  const availableLanguages = Array.from(langMap.entries())
    .map(([code, label]) => ({ code, label }))
    .sort((a, b) => {
      if (a.code === 'en' && b.code !== 'en') return -1;
      if (b.code === 'en' && a.code !== 'en') return 1;
      return a.label.localeCompare(b.label);
    });
  return { works, availableLanguages };
};

const fetchBookManifestDetailed = async (book) => {
  if (!book) return { manifest: { ...starterManifest, _fromLocal: true }, status: 'ready' };
  const cachedMan = await readCachedBookManifest(book.id);
  const key = normalizeKey(book.manifestKey || `books/${book.id}/manifest.json`);

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (cachedMan) {
      return {
        manifest: { ...book, ...cachedMan, _fromLocal: Boolean(book._fromLocal) },
        status: 'ready',
      };
    }
    if (book.id === starterManifest.id) {
      return { manifest: { ...starterManifest, _fromLocal: true }, status: 'ready' };
    }
    return { manifest: book, status: 'offline' };
  }

  const [localMan, remoteMan] = await Promise.all([
    fetchJsonSafe(`/${key}`),
    fetchJsonSafe(book.manifestUrl || buildAssetCandidates(key, '', false)[0]),
  ]);
  const picked = pickNewerByTimestamp(localMan, remoteMan, 'builtAt');

  if (picked.data && Array.isArray(picked.data.chapters)) {
    saveCachedBookManifest(book.id, picked.data);
  }

  const resolved = picked.data || cachedMan;
  if (resolved) {
    return {
      manifest: {
        ...book,
        ...resolved,
        _fromLocal: picked.data ? picked.fromLocal : Boolean(book._fromLocal),
      },
      status: 'ready',
    };
  }

  if (book.id === starterManifest.id) {
    return { manifest: { ...starterManifest, _fromLocal: true }, status: 'ready' };
  }

  return {
    manifest: book,
    status: typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error',
  };
};

const fetchBookManifest = async (book) => (await fetchBookManifestDetailed(book)).manifest;

const fetchBookChapter = async (manifest, chMeta) => {
  const bookId = manifest.id;
  const chapterNo = chMeta.chapterNo;
  const chapterKey = chMeta.key;
  const expectedBuiltAt = manifest.builtAt || '';
  const padded = String(chapterNo).padStart(3, '0');

  const { exact, stale } = await readOfflineBookChapter(bookId, chapterNo, expectedBuiltAt);
  if (exact) return exact;

  const key = chapterKey || `books/${bookId}/chapters/${padded}.json`;
  const parsed = await fetchJsonWithFallback(key, '', Boolean(manifest._fromLocal));
  if (parsed) {
    const stamped = expectedBuiltAt ? { ...parsed, _builtAt: expectedBuiltAt } : parsed;
    await saveOfflineBookChapter(bookId, chapterNo, stamped);
    return stamped;
  }

  if (stale) return stale;
  if (bookId === starterManifest.id && chapterNo === 1) {
    return starterChapter001;
  }

  return null;
};

/**
 * Christian Literature Shelf, Book Intro / TOC & Shared JSON Chapter Reader.
 */
const LiteratureHub = ({ isOpen, onClose, onReadVerseInBible, initialTarget = null, onConsumeTarget }) => {
  const { tracksById, playTrack } = useAudioPlayer();

  const initialSnapshot = useMemo(() => getCachedBooksCatalogSnapshot(), []);
  const [books, setBooks] = useState(initialSnapshot.books);
  const [catalogCategories, setCatalogCategories] = useState(initialSnapshot.categories);
  const [featuredWorkIds, setFeaturedWorkIds] = useState(initialSnapshot.featuredWorkIds);
  const [selectedManifest, setSelectedManifest] = useState(null);
  const [activeChapterNo, setActiveChapterNo] = useState(null);
  const [chapterData, setChapterData] = useState(null);
  const [loadingChapter, setLoadingChapter] = useState(false);

  const [offlineMap, setOfflineMap] = useState(() => getOfflineBooksMap());
  const [progressMap, setProgressMap] = useState(() => getBookProgressMap());
  const [savedBooksMap, setSavedBooksMap] = useState(() => getSavedBooksMap());
  const [dlPct, setDlPct] = useState(null);
  const [activeTab, setActiveTab] = useState(() => {
    const hasStarted = Object.keys(getBookProgressMap()).length > 0;
    return getPreferredLitTab(hasStarted);
  });
  const handleTabChange = useCallback((nextTab) => {
    setActiveTab(nextTab);
    setPreferredLitTab(nextTab);
  }, []);
  const [readerPrefs, setReaderPrefs] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(BOOK_READER_PREFS_KEY));
      return {
        fontSize: Number(saved?.fontSize) || 17,
        useSerif: saved?.useSerif !== false,
        lightPaper: saved?.lightPaper === 'parchment' ? 'parchment' : 'light',
        darkPaper: saved?.darkPaper === 'midnight' ? 'midnight' : 'dark',
      };
    } catch {
      return { fontSize: 17, useSerif: true, lightPaper: 'light', darkPaper: 'dark' };
    }
  });
  const [isAppLight, setIsAppLight] = useState(
    () =>
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-mode') === 'light'
  );
  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    const syncMode = () => {
      setIsAppLight(document.documentElement.getAttribute('data-mode') === 'light');
    };
    syncMode();
    const observer = new MutationObserver(syncMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode'],
    });
    return () => observer.disconnect();
  }, []);
  const [showAa, setShowAa] = useState(false);
  const [showChapterSheet, setShowChapterSheet] = useState(false);
  const [isImmersive, setIsImmersive] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [nearChapterEnd, setNearChapterEnd] = useState(false);
  const [copiedQuoteIdx, setCopiedQuoteIdx] = useState(null);
  const [zoomImage, setZoomImage] = useState(null);
  const [dockPage, setDockPage] = useState(0);
  const [litHighlights, setLitHighlightsState] = useState(() => getLitHighlights());
  const [litBookmarks, setLitBookmarksState] = useState(() => getLitBookmarks());
  const [litNotes, setLitNotesState] = useState(() => getLitNotes());
  const [selectedBlocks, setSelectedBlocks] = useState([]);
  const [openNoteOnSelect, setOpenNoteOnSelect] = useState(false);
  const [manifestStateById, setManifestStateById] = useState({});
  const [cachedChaptersById, setCachedChaptersById] = useState({});
  const [dlErrorById, setDlErrorById] = useState({});
  const [penMode, setPenMode] = useState(false);
  const [penTool, setPenTool] = useState('gold');
  const [penLastColor, setPenLastColor] = useState('gold');
  const [penDragState, setPenDragState] = useState(null);
  const [penUndoStack, setPenUndoStack] = useState([]);

  const readerRef = useRef(null);
  const swipeTrackRef = useRef(null);
  const pendingJumpBlockRef = useRef(null);
  const scrollSaveTimerRef = useRef(null);
  const pendingResumePctRef = useRef(0);
  const lastScrollYRef = useRef(0);
  const accumDownRef = useRef(0);
  const accumUpRef = useRef(0);
  const isImmersiveRef = useRef(false);
  const latestBookReqRef = useRef(0);
  const latestChapterReqRef = useRef(0);

  const updateReaderPrefs = useCallback((patch) => {
    setReaderPrefs((prev) => {
      const next = { ...prev, ...patch };
      localStorage.setItem(BOOK_READER_PREFS_KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  useEffect(() => {
    isImmersiveRef.current = isImmersive;
  }, [isImmersive]);

  useEffect(() => {
    if (!isOpen) return;
    fetchRemoteBooksCatalog().then((snap) => {
      if (snap?.books?.length) setBooks(snap.books);
      if (snap?.categories?.length) setCatalogCategories(snap.categories);
      if (snap?.featuredWorkIds?.length) setFeaturedWorkIds(snap.featuredWorkIds);
    });
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !initialTarget) return;
    if (initialTarget.bookId) {
      const bookId = initialTarget.bookId;
      const chapterNo = Number(initialTarget.chapterNo) || 1;
      const matched =
        books.find((b) => b.id === bookId) ||
        (bookId === starterManifest.id
          ? { ...starterManifest, _fromLocal: true }
          : { id: bookId });
      onConsumeTarget?.();
      if (initialTarget.openDetailsOnly) {
        setActiveChapterNo(null);
        setChapterData(null);
        openBook(matched);
      } else {
        openBookAtChapter(matched, chapterNo, { resumeFromSaved: true });
      }
    } else if (initialTarget.tab) {
      onConsumeTarget?.();
      setActiveChapterNo(null);
      setChapterData(null);
      setSelectedManifest(null);
      handleTabChange(initialTarget.tab);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, initialTarget]);

  // Keep screen awake & sync Android immersive system bars while chapter reader is active
  const inReader = Boolean(isOpen && selectedManifest && activeChapterNo !== null);
  useEffect(() => {
    if (!inReader) {
      setSystemBarsImmersive(false);
      if (Capacitor.isNativePlatform()) KeepAwake.allowSleep().catch(() => {});
      return undefined;
    }
    if (Capacitor.isNativePlatform()) KeepAwake.keepAwake().catch(() => {});
    return () => {
      setSystemBarsImmersive(false);
      if (Capacitor.isNativePlatform()) KeepAwake.allowSleep().catch(() => {});
    };
  }, [inReader]);

  useEffect(() => {
    if (!inReader) return;
    setSystemBarsImmersive(isImmersive && !showAa && !showChapterSheet && !zoomImage && selectedBlocks.length === 0);
  }, [inReader, isImmersive, showAa, showChapterSheet, zoomImage, selectedBlocks.length]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      if (zoomImage) {
        setZoomImage(null);
      } else if (showChapterSheet) {
        setShowChapterSheet(false);
      } else if (showAa) {
        setShowAa(false);
      } else if (selectedBlocks.length > 0) {
        setSelectedBlocks([]);
        setOpenNoteOnSelect(false);
      } else if (penMode) {
        setPenMode(false);
        setPenDragState(null);
      } else if (activeChapterNo !== null) {
        setActiveChapterNo(null);
        setChapterData(null);
        setIsImmersive(false);
      } else if (selectedManifest) {
        setSelectedManifest(null);
      } else {
        onClose?.();
      }
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, activeChapterNo, selectedManifest, showAa, showChapterSheet, zoomImage, selectedBlocks.length, onClose]);

  useEffect(() => {
    const el = readerRef.current;
    if (!el || loadingChapter || !chapterData) return;
    const resumePct = pendingResumePctRef.current;
    pendingResumePctRef.current = 0;

    requestAnimationFrame(() => {
      const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
      const targetTop = resumePct > 2 && resumePct < 96 ? Math.round((resumePct / 100) * maxScroll) : 0;
      el.scrollTo({ top: targetTop, behavior: 'instant' });
      lastScrollYRef.current = targetTop;
      accumDownRef.current = 0;
      accumUpRef.current = 0;
      setScrollPct(maxScroll > 0 ? Math.min(100, Math.round((targetTop / maxScroll) * 100)) : 0);
      setNearChapterEnd(maxScroll > 0 && maxScroll - targetTop < 220);
    });
  }, [activeChapterNo, loadingChapter, chapterData]);

  useEffect(() => {
    if (inReader) {
      setDockPage(0);
      if (swipeTrackRef.current) swipeTrackRef.current.scrollTo({ left: 0, behavior: 'instant' });
    }
  }, [inReader, activeChapterNo]);

  const goToDockPage = (pageIdx) => {
    const clamped = pageIdx === 1 ? 1 : 0;
    setDockPage(clamped);
    if (swipeTrackRef.current) {
      swipeTrackRef.current.scrollTo({
        left: clamped * swipeTrackRef.current.clientWidth,
        behavior: 'smooth',
      });
    }
  };

  const handleDockTrackScroll = () => {
    const el = swipeTrackRef.current;
    if (!el || !el.clientWidth) return;
    const idx = Math.round(el.scrollLeft / el.clientWidth);
    if (idx !== dockPage) setDockPage(idx);
  };

  const handleReadInBible = useCallback(
    (refObj) => {
      if (!refObj) return;
      setSelectedBlocks([]);
      setShowAa(false);
      setShowChapterSheet(false);
      setIsImmersive(false);
      setActiveChapterNo(null);
      setChapterData(null);
      if (onReadVerseInBible) {
        onReadVerseInBible(refObj);
      } else {
        onClose?.();
        window.dispatchEvent(
          new CustomEvent('app:navigate_tab', { detail: { tab: 'bible', opts: { ref: refObj } } })
        );
      }
    },
    [onReadVerseInBible, onClose]
  );

  const selectSpanInReader = (
    desc,
    startOffset,
    endOffset,
    { existingHl = null, openNote = false } = {}
  ) => {
    if (penMode) return;
    const winSel = window.getSelection?.()?.toString();
    if (winSel && winSel.trim().length > 0) return;
    if (showAa) {
      setShowAa(false);
      return;
    }

    const ctx = extractQuoteContext(desc.canonicalText, startOffset, endOffset);
    const chapterTitle =
      (selectedManifest?.chapters || []).find((c) => c.chapterNo === activeChapterNo)?.title ||
      chapterData?.title ||
      '';
    const contentVersion = chapterData?.contentVersion || selectedManifest?.contentVersion || 1;
    const matchedExisting =
      existingHl ||
      (resolvedChapterData.byTargetId.get(desc.targetId) || []).find(
        (h) => h.startOffset === ctx.startOffset && h.endOffset === ctx.endOffset
      ) ||
      null;

    const key =
      matchedExisting?.id ||
      `${selectedManifest.id}:${activeChapterNo}:${desc.targetId}:${ctx.startOffset}:${ctx.endOffset}`;

    const item = {
      key,
      id: key,
      bookId: selectedManifest.id,
      bookTitle: selectedManifest.title,
      chapterNo: activeChapterNo,
      chapterTitle,
      blockIndex: desc.blockIndex,
      blockId: desc.targetId,
      canonicalText: desc.canonicalText,
      startOffset: ctx.startOffset,
      endOffset: ctx.endOffset,
      exactText: ctx.exactText,
      prefix: ctx.prefix,
      suffix: ctx.suffix,
      contentVersion,
      type: desc.block.type,
      ref: desc.block.ref || null,
      text: ctx.exactText,
      bibleTarget: desc.block.ref
        ? parseBookBibleRef(desc.block.ref)
        : findFirstBibleRefInText(ctx.exactText),
      color: matchedExisting?.color || null,
    };

    if (openNote) {
      setOpenNoteOnSelect(true);
      setSelectedBlocks([item]);
      return;
    }
    setOpenNoteOnSelect(false);
    setSelectedBlocks((prev) => {
      const exists = prev.some((p) => p.key === item.key);
      if (exists) return prev.filter((p) => p.key !== item.key);
      return [...prev, item].sort((a, b) => a.blockIndex - b.blockIndex || a.startOffset - b.startOffset);
    });
  };

  const handleTapSentenceAtWord = (desc, wStart, wEnd) => {
    if (desc.block.type === 'paragraph') {
      const sents = splitSentencesWithSpans(desc.canonicalText);
      const hit = sents.find((s) => wStart >= s.start && wStart <= s.end) ||
        sents.find((s) => wEnd >= s.start && wEnd <= s.end) || {
          start: 0,
          end: desc.canonicalText.length,
        };
      selectSpanInReader(desc, hit.start, hit.end);
    } else {
      selectSpanInReader(desc, 0, desc.canonicalText.length);
    }
  };

  const handleCommitPenDrag = () => {
    if (!penDragState || !selectedManifest || activeChapterNo === null) {
      setPenDragState(null);
      return;
    }
    if (activePenSpansByTargetId.size > 0) {
      setPenUndoStack((prev) => [...prev.slice(-24), { ...litHighlights }]);
      const chapterTitle =
        (selectedManifest?.chapters || []).find((c) => c.chapterNo === activeChapterNo)?.title ||
        chapterData?.title ||
        '';
      const contentVersion = chapterData?.contentVersion || selectedManifest?.contentVersion || 1;

      let workingChapterRecords = resolvedChapterData.allResolved.filter(
        (r) => !r.legacy && r.status !== 'needs_review'
      );

      for (const [targetId, span] of activePenSpansByTargetId.entries()) {
        const desc = chapterDescriptors.mapByTargetId.get(targetId);
        if (!desc) continue;
        workingChapterRecords = applyStrokeToBlockHighlights({
          existingChapterHighlights: workingChapterRecords,
          blockId: targetId,
          blockIndex: desc.blockIndex,
          canonicalText: desc.canonicalText,
          startOffset: span.startOffset,
          endOffset: span.endOffset,
          color: penTool,
          meta: {
            bookId: selectedManifest.id,
            bookTitle: selectedManifest.title,
            chapterNo: activeChapterNo,
            chapterTitle,
            contentVersion,
            ref: desc.block.ref || null,
          },
        });
      }

      const preservedUnresolved = resolvedChapterData.allResolved.filter(
        (r) => r.legacy || r.status === 'needs_review'
      );
      setLitHighlightsState(
        replaceChapterHighlights(selectedManifest.id, activeChapterNo, [
          ...preservedUnresolved,
          ...workingChapterRecords,
        ])
      );
    }
    setPenDragState(null);
  };

  const chapterDescriptors = useMemo(
    () => buildCanonicalBlockDescriptors(chapterData?.blocks || []),
    [chapterData]
  );

  const resolvedChapterData = useMemo(() => {
    const byTargetId = new Map();
    const allResolved = [];
    if (!selectedManifest || activeChapterNo === null) {
      return { byTargetId, allResolved };
    }
    for (const [k, raw] of Object.entries(litHighlights || {})) {
      if (!getHighlightBelongsToChapter(k, raw, selectedManifest.id, activeChapterNo)) continue;
      const res = resolveHighlightForChapter(k, raw, chapterDescriptors);
      if (!res) continue;
      allResolved.push(res);
      if (res.targetId && res.status !== 'needs_review') {
        const list = byTargetId.get(res.targetId) || [];
        list.push(res);
        byTargetId.set(res.targetId, list);
      }
    }
    return { byTargetId, allResolved };
  }, [litHighlights, selectedManifest, activeChapterNo, chapterDescriptors]);

  const activePenSpansByTargetId = useMemo(() => {
    const map = new Map();
    if (!penDragState || !chapterDescriptors.list.length) return map;
    const list = chapterDescriptors.list;
    const aIdx = list.findIndex((d) => d.targetId === penDragState.anchorTargetId);
    const cIdx = list.findIndex((d) => d.targetId === penDragState.curTargetId);
    if (aIdx < 0 || cIdx < 0) return map;

    const isForward = aIdx < cIdx || (aIdx === cIdx && penDragState.anchorStart <= penDragState.curStart);
    const startIdx = Math.min(aIdx, cIdx);
    const endIdx = Math.max(aIdx, cIdx);

    for (let idx = startIdx; idx <= endIdx; idx++) {
      const desc = list[idx];
      let s = 0;
      let e = desc.canonicalText.length;
      if (startIdx === endIdx) {
        s = Math.min(penDragState.anchorStart, penDragState.curStart);
        e = Math.max(penDragState.anchorEnd, penDragState.curEnd);
      } else if (idx === startIdx) {
        s = isForward ? penDragState.anchorStart : penDragState.curStart;
      } else if (idx === endIdx) {
        e = isForward ? penDragState.curEnd : penDragState.anchorEnd;
      }
      if (e > s) {
        map.set(desc.targetId, {
          startOffset: s,
          endOffset: e,
          color: penTool === 'eraser' ? 'gold' : penTool,
          isEraser: penTool === 'eraser',
        });
      }
    }
    return map;
  }, [penDragState, chapterDescriptors, penTool]);

  const { works: catalogWorks, availableLanguages } = useMemo(
    () => groupCatalogWorks(books),
    [books]
  );

  if (!isOpen) return null;

  const openBook = async (book, { isRetry = false } = {}) => {
    if (!book) return;
    const reqId = latestBookReqRef.current + 1;
    latestBookReqRef.current = reqId;
    setDlErrorById((prev) => {
      if (!prev[book.id]) return prev;
      const next = { ...prev };
      delete next[book.id];
      return next;
    });

    const immediateChaptersKnown =
      Array.isArray(book.chapters) && book.chapters.length > 0;
    setSelectedManifest((prev) =>
      prev?.id === book.id && Array.isArray(prev?.chapters) && prev.chapters.length
        ? prev
        : book
    );

    const [cachedNums, cachedMan] = await Promise.all([
      getCachedChapterNumbers(book.id, starterManifest.id),
      immediateChaptersKnown ? Promise.resolve(null) : readCachedBookManifest(book.id),
    ]);
    if (latestBookReqRef.current !== reqId) return;

    setCachedChaptersById((prev) => ({ ...prev, [book.id]: cachedNums }));

    const effectiveManifest =
      cachedMan && !immediateChaptersKnown
        ? { ...book, ...cachedMan, _fromLocal: Boolean(book._fromLocal) }
        : book;
    if (cachedMan && !immediateChaptersKnown) {
      setSelectedManifest(effectiveManifest);
    }

    const deviceOffline = typeof navigator !== 'undefined' && !navigator.onLine;
    if (deviceOffline || (isRetry && deviceOffline)) {
      const hasAnyToc = Array.isArray(effectiveManifest?.chapters) && effectiveManifest.chapters.length > 0;
      const fallbackStarter = book.id === starterManifest.id;
      if (fallbackStarter && !hasAnyToc) {
        setSelectedManifest({ ...starterManifest, _fromLocal: true });
      }
      setManifestStateById((prev) => ({
        ...prev,
        [book.id]: {
          loading: false,
          status: hasAnyToc || fallbackStarter ? 'ready' : 'offline',
        },
      }));
      return;
    }

    setManifestStateById((prev) => ({
      ...prev,
      [book.id]: { loading: true, status: 'loading' },
    }));

    const { manifest, status } = await fetchBookManifestDetailed(effectiveManifest);
    if (latestBookReqRef.current !== reqId) return;

    setManifestStateById((prev) => ({
      ...prev,
      [book.id]: { loading: false, status },
    }));
    setSelectedManifest(manifest);
  };

  const openChapter = async (manifest, chMeta, { resumeFromSaved = false, jumpBlockIndex = null } = {}) => {
    const chReqId = latestChapterReqRef.current + 1;
    latestChapterReqRef.current = chReqId;
    const saved = normalizeBookProgress(progressMap[manifest.id]);
    pendingResumePctRef.current =
      jumpBlockIndex === null && resumeFromSaved && saved?.chapterNo === chMeta.chapterNo
        ? saved.scrollPct
        : 0;
    pendingJumpBlockRef.current = jumpBlockIndex;

    setSelectedBlocks([]);
    setShowAa(false);
    setShowChapterSheet(false);
    setIsImmersive(false);
    setPenDragState(null);
    setPenUndoStack([]);
    setChapterData(null);
    setLoadingChapter(true);
    setActiveChapterNo(chMeta.chapterNo);
    const data = await fetchBookChapter(manifest, chMeta);
    if (latestChapterReqRef.current !== chReqId) return;
    setChapterData(data);
    setLoadingChapter(false);

    if (jumpBlockIndex !== null && data) {
      setTimeout(() => {
        const el = readerRef.current?.querySelector(`[data-block-idx="${jumpBlockIndex}"]`);
        el?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
      }, 120);
    }

    if (data) {
      const refreshedNums = await getCachedChapterNumbers(manifest.id, starterManifest.id);
      setCachedChaptersById((prev) => ({ ...prev, [manifest.id]: refreshedNums }));
      const totalChapters = manifest.chapterCount || (manifest.chapters || []).length || 1;
      const keepPct =
        resumeFromSaved && saved?.chapterNo === chMeta.chapterNo ? saved.scrollPct : 0;
      setProgressMap(
        saveBookProgressState(manifest.id, {
          chapterNo: chMeta.chapterNo,
          scrollPct: keepPct,
          totalChapters,
        })
      );
    }
  };

  const handleReaderScroll = () => {
    const el = readerRef.current;
    if (!el) return;
    const y = Math.max(0, el.scrollTop);
    const maxScroll = Math.max(1, el.scrollHeight - el.clientHeight);
    const pct = Math.min(100, Math.max(0, (y / maxScroll) * 100));
    setScrollPct(pct);
    setNearChapterEnd(el.scrollHeight > el.clientHeight + 120 && maxScroll - y < 220);

    if (selectedManifest && activeChapterNo !== null) {
      const totalChapters = selectedManifest.chapterCount || (selectedManifest.chapters || []).length || 1;
      clearTimeout(scrollSaveTimerRef.current);
      scrollSaveTimerRef.current = setTimeout(() => {
        setProgressMap(
          saveBookProgressState(selectedManifest.id, {
            chapterNo: activeChapterNo,
            scrollPct: pct,
            totalChapters,
            markChapterComplete: pct >= 92,
          })
        );
      }, 300);
    }

    if (showAa || showChapterSheet || zoomImage) return;

    if (y <= 32) {
      accumDownRef.current = 0;
      accumUpRef.current = 0;
      if (isImmersiveRef.current) setIsImmersive(false);
      lastScrollYRef.current = y;
      return;
    }

    const dy = y - lastScrollYRef.current;
    lastScrollYRef.current = y;

    if (dy > 0) {
      accumUpRef.current = Math.max(0, accumUpRef.current - dy * 0.5);
      accumDownRef.current += dy;
      if (!isImmersiveRef.current && accumDownRef.current >= 72) {
        accumDownRef.current = 0;
        accumUpRef.current = 0;
        setIsImmersive(true);
      }
    } else if (dy < 0) {
      accumDownRef.current = Math.max(0, accumDownRef.current - Math.abs(dy) * 0.5);
      accumUpRef.current += Math.abs(dy);
      if (isImmersiveRef.current && accumUpRef.current >= 90) {
        accumUpRef.current = 0;
        accumDownRef.current = 0;
        setIsImmersive(false);
      }
    }
  };

  const handleCopyQuote = (quoteBlock, idx) => {
    const cleanText = String(quoteBlock?.text || '')
      .replace(/\[\/?accent\]/gi, '')
      .replace(/\^(\d+)\^/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/\*([^*]+)\*/g, '$1');
    const full = quoteBlock?.ref ? `${quoteBlock.ref}\n${cleanText}` : cleanText;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(full).catch(() => {});
      setCopiedQuoteIdx(idx);
      setTimeout(() => setCopiedQuoteIdx(null), 1500);
    }
  };

  const downloadBookOffline = async (bookOrManifest) => {
    if (!bookOrManifest?.id) return;
    const targetId = bookOrManifest.id;
    setDlErrorById((prev) => {
      if (!prev[targetId]) return prev;
      const next = { ...prev };
      delete next[targetId];
      return next;
    });
    const targetManifest = bookOrManifest?.chapters?.length
      ? bookOrManifest
      : await fetchBookManifest(bookOrManifest);
    setDlPct(5);
    try {
      const nextOffline = await downloadBookBundleOffline(targetManifest, {
        onProgress: setDlPct,
      });
      setOfflineMap(nextOffline);
      const refreshedNums = await getCachedChapterNumbers(targetId, starterManifest.id);
      setCachedChaptersById((prev) => ({ ...prev, [targetId]: refreshedNums }));
    } catch {
      setDlErrorById((prev) => ({
        ...prev,
        [targetId]: "Download interrupted. Try again when you're online.",
      }));
    } finally {
      setDlPct(null);
    }
  };

  const removeBookOffline = async (bookId) => {
    const next = await removeBookBundleOffline(bookId);
    setOfflineMap(next);
    const refreshedNums = await getCachedChapterNumbers(bookId, starterManifest.id);
    setCachedChaptersById((prev) => ({ ...prev, [bookId]: refreshedNums }));
  };

  const handleToggleSaveBook = (book) => {
    setSavedBooksMap(toggleSavedBookEntry(book));
  };

  const openBookAtChapter = async (book, chapterNo, options = {}) => {
    if (!book) return;
    const reqId = latestBookReqRef.current + 1;
    latestBookReqRef.current = reqId;
    setSelectedManifest((prev) =>
      prev?.id === book.id && Array.isArray(prev?.chapters) && prev.chapters.length ? prev : book
    );

    const existingChapters = Array.isArray(book?.chapters) ? book.chapters : [];
    const targetNo = chapterNo || existingChapters[0]?.chapterNo || 1;
    const initialMeta =
      existingChapters.find((c) => c.chapterNo === targetNo) ||
      existingChapters[0] || { chapterNo: targetNo };

    const chapterPromise = openChapter(book, initialMeta, options);
    if (!existingChapters.length) {
      const manifest = await fetchBookManifest(book);
      if (latestBookReqRef.current !== reqId) return;
      setSelectedManifest(manifest);
    }
    await chapterPromise;
  };

  const handleReadAgainBook = async (book) => {
    if (!book) return;
    setProgressMap(startNewReadingSession(book.id));
    await openBookAtChapter(book, 1);
  };

  /* -------------------- PORTAL VIEW SELECTION -------------------- */
  let viewContent = null;

  /* -------------------- 3. SHARED CHAPTER READER (BOOK-MATCHED + BIBLE DOCK) -------------------- */
  if (selectedManifest && activeChapterNo !== null) {
    const chapters = selectedManifest.chapters || [];
    const curIndex = chapters.findIndex((c) => c.chapterNo === activeChapterNo);
    const curMeta = chapters[curIndex];
    const hasPrev = curIndex > 0;
    const hasNext = curIndex >= 0 && curIndex < chapters.length - 1;
    const prevMeta = hasPrev ? chapters[curIndex - 1] : null;
    const nextMeta = hasNext ? chapters[curIndex + 1] : null;
    const linkedAudio =
      selectedManifest.linkedAudioTrackId && tracksById[selectedManifest.linkedAudioTrackId];
    const paperTone = isAppLight ? readerPrefs.lightPaper : readerPrefs.darkPaper;
    const isDarkPaper = paperTone === 'dark' || paperTone === 'midnight';
    const barsHidden = !penMode && isImmersive && !showAa && !showChapterSheet && !zoomImage;
    const dockHidden = barsHidden || selectedBlocks.length > 0 || penMode;

    const surfaceStyle = {
      backgroundColor: 'var(--plan-canvas)',
      color: 'var(--plan-text)',
      '--lit-card': 'var(--plan-card)',
      '--lit-quote-bg': 'var(--plan-tint)',
      '--lit-text': 'var(--plan-text)',
      '--lit-muted': 'var(--plan-muted)',
      '--lit-border': 'var(--plan-border)',
      '--lit-accent': 'var(--plan-accent)',
      '--lit-accent-text': 'var(--plan-accent-text)',
      '--lit-accent-soft': 'var(--plan-accent-soft)',
      '--lit-border-accent': 'var(--plan-accent)',
    };

    const paperChoices = isAppLight
      ? [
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

    viewContent = (
      <div
        data-paper={paperTone}
        className="w-full h-full fc-plans-scope flex flex-col overflow-hidden"
        style={surfaceStyle}
      >
        {/* Flat Editorial Header — matches PlanReaderView & slides up cleanly in immersive reading */}
        <div
          className={`fixed top-0 left-0 right-0 z-30 transition-all duration-300 ease-out border-b backdrop-blur-md ${
            barsHidden ? '-translate-y-full opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
          }`}
          style={{
            paddingTop: 'calc(0.55rem + env(safe-area-inset-top, 0px))',
            paddingBottom: '0.55rem',
            paddingLeft: '1rem',
            paddingRight: '1rem',
            backgroundColor: 'color-mix(in srgb, var(--plan-canvas) 94%, transparent)',
            borderColor: 'var(--lit-border)',
          }}
        >
          <div className="flex items-center justify-between gap-2 max-w-2xl mx-auto">
            <button
              type="button"
              onClick={() => {
                setActiveChapterNo(null);
                setChapterData(null);
                setIsImmersive(false);
                setPenMode(false);
                setPenDragState(null);
              }}
              aria-label="Back to book contents"
              className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition active:scale-95"
              style={{
                backgroundColor: 'var(--lit-card)',
                border: '1px solid var(--lit-border)',
                color: 'var(--lit-text)',
              }}
            >
              <ArrowLeft size={17} />
            </button>

            <div className="text-center min-w-0 flex-1">
              <p
                className="text-[10px] font-bold uppercase tracking-[0.12em] truncate"
                style={{ color: 'var(--lit-muted)' }}
              >
                {selectedManifest.title}
              </p>
              <p className="text-xs font-extrabold truncate" style={{ color: 'var(--lit-text)' }}>
                Ch. {activeChapterNo} · {curMeta?.title || ''}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                aria-label={penMode ? 'Exit highlighter pen mode' : 'Turn on highlighter pen'}
                aria-pressed={penMode}
                onClick={() => {
                  setPenMode((v) => {
                    const next = !v;
                    if (next) {
                      setSelectedBlocks([]);
                      setShowAa(false);
                      setIsImmersive(false);
                    } else {
                      setPenDragState(null);
                    }
                    return next;
                  });
                }}
                className="w-9 h-9 rounded-full border flex items-center justify-center transition active:scale-95 shrink-0"
                style={
                  penMode
                    ? {
                        backgroundColor: 'var(--lit-accent)',
                        color: 'var(--lit-accent-text)',
                        borderColor: 'transparent',
                      }
                    : {
                        backgroundColor: 'var(--lit-card)',
                        borderColor: 'var(--lit-border)',
                        color: 'var(--lit-text)',
                      }
                }
              >
                <Highlighter size={16} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => setShowAa((v) => !v)}
                className="w-9 h-9 rounded-full text-xs font-extrabold border flex items-center justify-center transition active:scale-95 shrink-0"
                style={
                  showAa
                    ? { backgroundColor: 'var(--lit-accent)', color: 'var(--lit-accent-text)', borderColor: 'transparent' }
                    : {
                        backgroundColor: 'var(--lit-card)',
                        borderColor: 'var(--lit-border)',
                        color: 'var(--lit-text)',
                      }
                }
              >
                Aa
              </button>
            </div>
          </div>

          {penMode && (
            <div
              className="mt-2.5 pt-2 border-t max-w-2xl mx-auto flex flex-wrap items-center justify-between gap-2 animate-fade-in"
              style={{ borderColor: 'var(--lit-border)' }}
            >
              <div className="flex items-center gap-2">
                {[
                  { id: 'gold', label: 'Yellow marker', hex: '#F5CF65' },
                  { id: 'mint', label: 'Green marker', hex: '#83CFA4' },
                  { id: 'sky', label: 'Blue marker', hex: '#86C5ED' },
                  { id: 'rose', label: 'Pink marker', hex: '#F2A0B5' },
                  { id: 'purple', label: 'Purple marker', hex: '#B7A1E8' },
                ].map((sw) => {
                  const active = penTool === sw.id;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      aria-label={sw.label}
                      aria-pressed={active}
                      onClick={() => {
                        setPenTool(sw.id);
                        setPenLastColor(sw.id);
                      }}
                      className="w-7 h-7 rounded-full transition active:scale-90"
                      style={{
                        backgroundColor: sw.hex,
                        boxShadow: active
                          ? '0 0 0 2px var(--lit-card), 0 0 0 4px var(--lit-accent)'
                          : 'inset 0 0 0 1px rgba(0,0,0,0.18)',
                      }}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Eraser mode"
                  aria-pressed={penTool === 'eraser'}
                  onClick={() => setPenTool((t) => (t === 'eraser' ? penLastColor : 'eraser'))}
                  className="h-8 px-2.5 rounded-full border text-[11.5px] font-bold inline-flex items-center gap-1 transition active:scale-95"
                  style={
                    penTool === 'eraser'
                      ? { backgroundColor: '#c94a44', color: '#ffffff', borderColor: '#c94a44' }
                      : { backgroundColor: 'var(--lit-card)', color: 'var(--lit-text)', borderColor: 'var(--lit-border)' }
                  }
                >
                  <Eraser size={13} aria-hidden="true" />
                  <span>Eraser</span>
                </button>
                <button
                  type="button"
                  aria-label="Undo last highlight"
                  disabled={!penUndoStack.length}
                  onClick={() => {
                    if (!penUndoStack.length) return;
                    const prevSnap = penUndoStack[penUndoStack.length - 1];
                    setPenUndoStack((st) => st.slice(0, -1));
                    setLitHighlightsState(saveLitHighlightsMap(prevSnap));
                  }}
                  className="h-8 px-2.5 rounded-full border text-[11.5px] font-bold inline-flex items-center gap-1 transition active:scale-95 disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--lit-card)',
                    color: 'var(--lit-muted)',
                    borderColor: 'var(--lit-border)',
                  }}
                >
                  <Undo2 size={13} aria-hidden="true" />
                  <span>Undo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPenMode(false);
                    setPenDragState(null);
                  }}
                  className="h-8 px-3 rounded-full text-[11.5px] font-bold transition active:scale-95"
                  style={{
                    backgroundColor: 'var(--lit-accent)',
                    color: 'var(--lit-accent-text)',
                  }}
                >
                  Done
                </button>
              </div>

              <p
                className="w-full text-center text-[11px] font-semibold pt-0.5"
                style={{ color: 'var(--lit-accent)' }}
              >
                {penTool === 'eraser'
                  ? 'Swipe over highlighted words to erase'
                  : 'Drag across words on the page to highlight like ink'}
              </p>
            </div>
          )}
        </div>

        {/* Plans-Matched Reading Appearance Aa Popover */}
        {showAa && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setShowAa(false)} />
            <div
              className="fixed right-4 w-72 z-40 rounded-2xl border shadow-2xl p-4 space-y-3.5 animate-fade-in"
              style={{
                top: 'calc(4rem + env(safe-area-inset-top, 0px))',
                backgroundColor: 'var(--lit-card)',
                borderColor: 'var(--lit-border)',
                color: 'var(--lit-text)',
              }}
            >
              <div className="flex items-center justify-between">
                <span
                  className="text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1"
                  style={{ color: 'var(--lit-muted)' }}
                >
                  <Type size={12} /> Reading Appearance
                </span>
                <button type="button" onClick={() => setShowAa(false)}>
                  <X size={14} />
                </button>
              </div>

              {/* Text Size Controls */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase" style={{ color: 'var(--lit-muted)' }}>
                  Text Size ({readerPrefs.fontSize}px)
                </span>
                <div className="grid grid-cols-3 gap-1.5 items-center">
                  <button
                    type="button"
                    disabled={readerPrefs.fontSize <= 14}
                    onClick={() => updateReaderPrefs({ fontSize: Math.max(14, readerPrefs.fontSize - 1) })}
                    className="py-1.5 rounded-xl text-xs font-bold border transition active:scale-95 disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--lit-quote-bg)',
                      color: 'var(--lit-text)',
                      borderColor: 'var(--lit-border)',
                    }}
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReaderPrefs({ fontSize: 17 })}
                    className="py-1.5 rounded-xl text-[11px] font-bold border transition"
                    style={{
                      backgroundColor:
                        readerPrefs.fontSize === 17 ? 'var(--lit-accent)' : 'var(--lit-quote-bg)',
                      color:
                        readerPrefs.fontSize === 17 ? 'var(--lit-accent-text)' : 'var(--lit-text)',
                      borderColor:
                        readerPrefs.fontSize === 17 ? 'var(--lit-accent)' : 'var(--lit-border)',
                    }}
                  >
                    {readerPrefs.fontSize}px
                  </button>
                  <button
                    type="button"
                    disabled={readerPrefs.fontSize >= 24}
                    onClick={() => updateReaderPrefs({ fontSize: Math.min(24, readerPrefs.fontSize + 1) })}
                    className="py-1.5 rounded-xl text-xs font-bold border transition active:scale-95 disabled:opacity-40"
                    style={{
                      backgroundColor: 'var(--lit-quote-bg)',
                      color: 'var(--lit-text)',
                      borderColor: 'var(--lit-border)',
                    }}
                  >
                    A+
                  </button>
                </div>
              </div>

              {/* Typography Choice */}
              <div className="space-y-1.5">
                <span className="text-[10px] font-bold uppercase" style={{ color: 'var(--lit-muted)' }}>
                  Typography
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => updateReaderPrefs({ useSerif: true })}
                    className="py-1.5 rounded-xl text-xs font-bold font-serif border transition"
                    style={
                      readerPrefs.useSerif
                        ? { backgroundColor: 'var(--lit-accent)', color: 'var(--lit-accent-text)', borderColor: 'transparent' }
                        : { backgroundColor: 'var(--lit-quote-bg)', borderColor: 'var(--lit-border)', color: 'var(--lit-muted)' }
                    }
                  >
                    Book Serif
                  </button>
                  <button
                    type="button"
                    onClick={() => updateReaderPrefs({ useSerif: false })}
                    className="py-1.5 rounded-xl text-xs font-bold font-sans border transition"
                    style={
                      !readerPrefs.useSerif
                        ? { backgroundColor: 'var(--lit-accent)', color: 'var(--lit-accent-text)', borderColor: 'transparent' }
                        : { backgroundColor: 'var(--lit-quote-bg)', borderColor: 'var(--lit-border)', color: 'var(--lit-muted)' }
                    }
                  >
                    Clean Sans
                  </button>
                </div>
              </div>

              {/* Mode-Aware Paper Preview Cards matching PlanReaderView */}
              <div className="space-y-2">
                <span className="text-[10px] font-bold uppercase" style={{ color: 'var(--lit-muted)' }}>
                  {isAppLight ? 'Light Paper Style' : 'Dark Paper Style'}
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {paperChoices.map((tone) => {
                    const active = paperTone === tone.id;
                    return (
                      <button
                        key={tone.id}
                        type="button"
                        onClick={() =>
                          updateReaderPrefs(
                            isAppLight ? { lightPaper: tone.id } : { darkPaper: tone.id }
                          )
                        }
                        aria-pressed={active}
                        className="flex flex-col items-center gap-1.5 focus:outline-none active:scale-95 transition"
                      >
                        <div
                          className="w-full rounded-2xl px-3 pt-3 pb-2.5 flex flex-col items-center gap-3 transition"
                          style={{
                            backgroundColor: tone.bg,
                            border: active ? `2px solid ${tone.accent}` : `1px solid ${tone.border}`,
                          }}
                        >
                          <div className="w-full space-y-1.5">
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
                            <span
                              className="block h-[2px] w-2/5 rounded-full opacity-45"
                              style={{ backgroundColor: tone.line }}
                            />
                          </div>
                          <span
                            className="w-6 h-6 rounded-full flex items-center justify-center transition"
                            style={
                              active
                                ? { backgroundColor: tone.accent, color: tone.checkText }
                                : { border: `1.5px solid ${tone.border}` }
                            }
                          >
                            {active && <Check size={13} strokeWidth={3} />}
                          </span>
                        </div>
                        <span
                          className="text-[11px] font-semibold leading-none"
                          style={{ color: active ? 'var(--lit-accent)' : 'var(--lit-muted)' }}
                        >
                          {tone.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </>
        )}

        {/* Scrollable Editorial Book Surface */}
        <div
          ref={readerRef}
          onScroll={handleReaderScroll}
          onClick={(e) => {
            if (penMode) return;
            if (e.target.closest('button, a, figure, [data-lit-block]')) return;
            const sel = window.getSelection?.()?.toString();
            if (sel && sel.trim().length > 0) return;
            if (showAa) {
              setShowAa(false);
              return;
            }
            setIsImmersive((v) => !v);
          }}
          className="flex-1 overflow-y-auto px-5"
          style={{
            paddingTop: penMode
              ? 'calc(8.7rem + env(safe-area-inset-top, 0px))'
              : 'calc(4.6rem + env(safe-area-inset-top, 0px))',
            paddingBottom: 'calc(7.25rem + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <div className="max-w-2xl mx-auto">
            {linkedAudio && (
              <button
                type="button"
                onClick={() => playTrack(linkedAudio)}
                className="w-full mb-5 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between"
                style={{
                  backgroundColor: 'var(--lit-accent-soft)',
                  color: 'var(--lit-accent)',
                  border: '1px solid var(--lit-border)',
                }}
              >
                <span className="inline-flex items-center gap-2">
                  <Headphones size={14} /> Listen Audio Narration
                </span>
                <span>Play ▶</span>
              </button>
            )}

            {loadingChapter || !chapterData ? (
              <ChapterLoadingState
                chapterKey={`${selectedManifest.id}:${activeChapterNo}`}
                loading={loadingChapter}
                onRetry={() => {
                  const target =
                    curMeta || { chapterNo: activeChapterNo || 1 };
                  openChapter(selectedManifest, target, { resumeFromSaved: true });
                }}
              />
            ) : (
              (() => {
                const readerLang = normalizeLangCode(selectedManifest.language);
                const langTypo = LANG_TYPOGRAPHY[readerLang];
                return (
                  <article
                    className={`text-left ${readerPrefs.useSerif ? 'font-serif' : 'font-sans'}`}
                    style={{
                      fontSize: `${readerPrefs.fontSize}px`,
                      lineHeight: langTypo?.lineHeight ?? (readerPrefs.useSerif ? 1.64 : 1.7),
                      fontFamily: langTypo
                        ? readerPrefs.useSerif
                          ? langTypo.serif
                          : langTypo.sans
                        : undefined,
                      color: 'var(--lit-text)',
                    }}
                  >
                {/* Book Chapter Opener matching printed page style */}
                <header
                  className="text-center pt-2 pb-5 mb-6 border-b"
                  style={{ borderColor: 'var(--lit-border)' }}
                >
                  <p
                    className="font-sans text-[11px] font-extrabold uppercase tracking-[0.18em] mb-1.5"
                    style={{ color: 'var(--lit-accent)' }}
                  >
                    Chapter {activeChapterNo} of {chapters.length}
                  </p>
                  <h1 className="text-[1.48em] font-bold leading-tight tracking-tight">
                    {curMeta?.title || chapterData.title}
                  </h1>
                  <p
                    className="font-sans text-[11px] font-semibold mt-2"
                    style={{ color: 'var(--lit-muted)' }}
                  >
                    {curMeta?.readMinutes || chapterData.readMinutes || 1} min read · {selectedManifest.author}
                  </p>
                </header>

                <div
                  className={`space-y-3.5 ${penMode ? 'fc-lit-pen-surface' : ''}`}
                  onContextMenu={(e) => {
                    if (penMode) e.preventDefault();
                  }}
                  onPointerDown={(e) => {
                    if (!penMode) return;
                    const hit = hitTestWordAtPoint(e.clientX, e.clientY, readerRef.current);
                    if (!hit) return;
                    e.preventDefault();
                    e.currentTarget.setPointerCapture?.(e.pointerId);
                    setPenDragState({
                      anchorTargetId: hit.targetId,
                      anchorBlockIdx: hit.blockIndex,
                      anchorStart: hit.start,
                      anchorEnd: hit.end,
                      curTargetId: hit.targetId,
                      curBlockIdx: hit.blockIndex,
                      curStart: hit.start,
                      curEnd: hit.end,
                    });
                  }}
                  onPointerMove={(e) => {
                    if (!penMode || !penDragState) return;
                    const hit = hitTestWordAtPoint(e.clientX, e.clientY, readerRef.current);
                    if (!hit) return;
                    if (
                      hit.targetId !== penDragState.curTargetId ||
                      hit.start !== penDragState.curStart ||
                      hit.end !== penDragState.curEnd
                    ) {
                      setPenDragState((prev) =>
                        prev
                          ? {
                              ...prev,
                              curTargetId: hit.targetId,
                              curBlockIdx: hit.blockIndex,
                              curStart: hit.start,
                              curEnd: hit.end,
                            }
                          : null
                      );
                    }
                  }}
                  onPointerUp={handleCommitPenDrag}
                  onPointerCancel={() => setPenDragState(null)}
                >
                  {(chapterData.blocks || []).map((b, i) => {
                    const baseTargetId = b.id || `idx_${i}`;
                    const legacyKey = `${selectedManifest.id}:${activeChapterNo}:${i}`;
                    const desc = chapterDescriptors.mapByTargetId.get(baseTargetId);
                    const targetHls = resolvedChapterData.byTargetId.get(baseTargetId) || [];
                    const legacyHlEntry = targetHls.find((h) => h.legacy);
                    const hlStyle = legacyHlEntry
                      ? READER_HIGHLIGHT_STYLES[legacyHlEntry.color]
                      : null;

                    const blockBookmarkEntry =
                      litBookmarks[legacyKey] ||
                      Object.values(litBookmarks || {}).find(
                        (bm) =>
                          bm.bookId === selectedManifest.id &&
                          Number(bm.chapterNo) === Number(activeChapterNo) &&
                          (bm.blockIndex === i || bm.blockId === baseTargetId)
                      );
                    const blockNoteEntry =
                      litNotes[legacyKey] ||
                      Object.values(litNotes || {}).find(
                        (nt) =>
                          nt.bookId === selectedManifest.id &&
                          Number(nt.chapterNo) === Number(activeChapterNo) &&
                          (nt.blockIndex === i || nt.blockId === baseTargetId)
                      );
                    const isBookmarked = Boolean(blockBookmarkEntry);

                    const selectedForTarget = selectedBlocks
                      .filter((s) => s.blockId === baseTargetId || (!s.blockId && s.blockIndex === i))
                      .map((s) => ({
                        startOffset: s.startOffset ?? 0,
                        endOffset: s.endOffset ?? (desc?.canonicalText.length || 0),
                      }));

                    const renderStudyBadges = () =>
                      (isBookmarked || blockNoteEntry) && (
                        <span className="inline-flex items-center gap-1 ml-1.5 align-middle">
                          {isBookmarked && (
                            <Bookmark
                              size={12}
                              fill="currentColor"
                              className="inline"
                              style={{ color: 'var(--lit-accent)' }}
                            />
                          )}
                          {blockNoteEntry && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                const targetDesc =
                                  (blockNoteEntry.blockId &&
                                    chapterDescriptors.mapByTargetId.get(blockNoteEntry.blockId)) ||
                                  desc;
                                if (!targetDesc) return;
                                const s =
                                  blockNoteEntry.startOffset !== null &&
                                  blockNoteEntry.startOffset !== undefined
                                    ? blockNoteEntry.startOffset
                                    : 0;
                                const en =
                                  blockNoteEntry.endOffset !== null &&
                                  blockNoteEntry.endOffset !== undefined
                                    ? blockNoteEntry.endOffset
                                    : targetDesc.canonicalText.length;
                                selectSpanInReader(targetDesc, s, en, { openNote: true });
                              }}
                              title={blockNoteEntry.text}
                              aria-label="View study note"
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-sans font-bold"
                              style={{
                                backgroundColor: 'var(--lit-accent-soft)',
                                color: 'var(--lit-accent)',
                              }}
                            >
                              <StickyNote size={11} />
                              <span>Note</span>
                            </button>
                          )}
                        </span>
                      );

                    if (b.type === 'heading') {
                      if (b.level === 3) {
                        return (
                          <h3
                            key={i}
                            data-block-idx={i}
                            className="text-[1.06em] font-semibold italic pt-3 pb-0.5 leading-snug"
                            style={{ color: 'var(--lit-text)' }}
                          >
                            <RichInline text={b.text} onBibleRefClick={handleReadInBible} />
                          </h3>
                        );
                      }
                      return (
                        <h2
                          key={i}
                          data-block-idx={i}
                          className="text-[1.18em] font-extrabold pt-4 pb-0.5 leading-snug"
                          style={{ color: 'var(--lit-text)' }}
                        >
                          <RichInline text={b.text} onBibleRefClick={handleReadInBible} />
                        </h2>
                      );
                    }

                    if (b.type === 'quote') {
                      const parsedQuoteRef = b.ref ? parseBookBibleRef(b.ref) : null;
                      const quoteBg = hlStyle
                        ? isDarkPaper
                          ? hlStyle.darkBg
                          : hlStyle.lightBg
                        : 'var(--lit-quote-bg)';
                      const quoteBorder = hlStyle ? hlStyle.border : 'var(--lit-border-accent)';

                      return (
                        <blockquote
                          key={i}
                          data-block-idx={i}
                          data-lit-block="1"
                          onClick={() => desc && selectSpanInReader(desc, 0, desc.canonicalText.length)}
                          className={`relative rounded-r-2xl px-4 py-3.5 my-3 border-l-[3px] transition-colors ${
                            penMode ? '' : 'cursor-pointer'
                          }`}
                          style={{
                            backgroundColor: quoteBg,
                            borderColor: 'var(--lit-border)',
                            borderLeftColor: quoteBorder,
                          }}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {b.ref ? (
                                parsedQuoteRef && !penMode ? (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleReadInBible(parsedQuoteRef);
                                    }}
                                    className="font-sans text-[12px] font-extrabold tracking-wide text-left hover:underline inline-flex items-center gap-1 truncate"
                                    style={{ color: 'var(--lit-accent)' }}
                                  >
                                    <span className="truncate">{b.ref}</span>
                                  </button>
                                ) : (
                                  <span
                                    className="font-sans text-[12px] font-extrabold tracking-wide truncate"
                                    style={{ color: 'var(--lit-accent)' }}
                                  >
                                    {b.ref}
                                  </span>
                                )
                              ) : (
                                <span />
                              )}
                              {renderStudyBadges()}
                            </div>

                            {!penMode && (
                              <div className="flex items-center gap-1.5 shrink-0">
                                {parsedQuoteRef && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleReadInBible(parsedQuoteRef);
                                    }}
                                    className="px-2.5 py-1 rounded-full font-sans text-[10.5px] font-extrabold inline-flex items-center gap-1 active:scale-95 transition"
                                    style={{
                                      backgroundColor: 'var(--lit-accent-soft)',
                                      color: 'var(--lit-accent)',
                                    }}
                                  >
                                    <BookOpen size={11} />
                                    <span>Read in Bible</span>
                                    <ExternalLink size={10} />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCopyQuote(b, i);
                                  }}
                                  aria-label="Copy quote"
                                  className="p-1 rounded-lg opacity-65 hover:opacity-100 transition shrink-0"
                                  style={{ color: 'var(--lit-muted)' }}
                                >
                                  {copiedQuoteIdx === i ? <Check size={13} /> : <Copy size={13} />}
                                </button>
                              </div>
                            )}
                          </div>
                          <div className="text-[0.9em] leading-[1.58] font-medium whitespace-pre-line">
                            {desc ? (
                              <AnnotatedRichText
                                runs={desc.runs}
                                targetId={desc.targetId}
                                blockIndex={i}
                                highlights={targetHls.filter((h) => !h.legacy)}
                                selectedSpans={selectedForTarget}
                                activeDragSpan={activePenSpansByTargetId.get(desc.targetId) || null}
                                penMode={penMode}
                                isDarkPaper={isDarkPaper}
                                onBibleRefClick={handleReadInBible}
                                onTapHighlighted={(matchedHl) =>
                                  selectSpanInReader(desc, matchedHl.startOffset, matchedHl.endOffset, {
                                    existingHl: matchedHl,
                                  })
                                }
                                onTapWordOffset={() =>
                                  selectSpanInReader(desc, 0, desc.canonicalText.length)
                                }
                              />
                            ) : (
                              <RichInline text={b.text} verseSuperscript onBibleRefClick={handleReadInBible} />
                            )}
                          </div>
                        </blockquote>
                      );
                    }

                    if (b.type === 'center') {
                      return (
                        <div
                          key={i}
                          data-block-idx={i}
                          data-lit-block="1"
                          onClick={() => desc && selectSpanInReader(desc, 0, desc.canonicalText.length)}
                          className={`text-center italic py-3.5 px-4 my-4 border-y whitespace-pre-line rounded-xl transition-colors ${
                            penMode ? '' : 'cursor-pointer'
                          }`}
                          style={{
                            borderColor: 'var(--lit-border)',
                            color: hlStyle ? 'var(--lit-text)' : 'var(--lit-muted)',
                            backgroundColor: hlStyle
                              ? isDarkPaper
                                ? hlStyle.darkBg
                                : hlStyle.lightBg
                              : undefined,
                          }}
                        >
                          {desc ? (
                            <AnnotatedRichText
                              runs={desc.runs}
                              targetId={desc.targetId}
                              blockIndex={i}
                              highlights={targetHls.filter((h) => !h.legacy)}
                              selectedSpans={selectedForTarget}
                              activeDragSpan={activePenSpansByTargetId.get(desc.targetId) || null}
                              penMode={penMode}
                              isDarkPaper={isDarkPaper}
                              onBibleRefClick={handleReadInBible}
                              onTapHighlighted={(matchedHl) =>
                                selectSpanInReader(desc, matchedHl.startOffset, matchedHl.endOffset, {
                                  existingHl: matchedHl,
                                })
                              }
                              onTapWordOffset={() =>
                                selectSpanInReader(desc, 0, desc.canonicalText.length)
                              }
                            />
                          ) : (
                            <RichInline text={b.text} onBibleRefClick={handleReadInBible} />
                          )}
                          {renderStudyBadges()}
                        </div>
                      );
                    }

                    if (b.type === 'list') {
                      const Tag = b.ordered ? 'ol' : 'ul';
                      return (
                        <Tag
                          key={i}
                          data-block-idx={i}
                          data-lit-block="1"
                          className="my-3 space-y-2.5 px-2.5 py-2 rounded-2xl transition-colors"
                          style={{
                            backgroundColor: hlStyle
                              ? isDarkPaper
                                ? hlStyle.darkBg
                                : hlStyle.lightBg
                              : undefined,
                            borderLeft: hlStyle ? `3px solid ${hlStyle.border}` : undefined,
                          }}
                        >
                          {(b.items || []).map((item, idx) => {
                            const liTargetId =
                              b.itemIds?.[idx] || (b.id ? `${b.id}_li${idx}` : `idx_${i}_li${idx}`);
                            const liDesc = chapterDescriptors.mapByTargetId.get(liTargetId);
                            const liHls = resolvedChapterData.byTargetId.get(liTargetId) || [];
                            const liSelected = selectedBlocks
                              .filter((s) => s.blockId === liTargetId)
                              .map((s) => ({
                                startOffset: s.startOffset ?? 0,
                                endOffset: s.endOffset ?? (liDesc?.canonicalText.length || 0),
                              }));
                            return (
                              <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
                                <span
                                  className="font-sans font-extrabold shrink-0 mt-[0.1em] text-[0.88em]"
                                  style={{ color: 'var(--lit-accent)' }}
                                >
                                  {b.ordered ? b.markers?.[idx] || `${idx + 1}.` : '•'}
                                </span>
                                <span className="flex-1 min-w-0">
                                  {liDesc ? (
                                    <AnnotatedRichText
                                      runs={liDesc.runs}
                                      targetId={liTargetId}
                                      blockIndex={i}
                                      highlights={liHls.filter((h) => !h.legacy)}
                                      selectedSpans={liSelected}
                                      activeDragSpan={activePenSpansByTargetId.get(liTargetId) || null}
                                      penMode={penMode}
                                      isDarkPaper={isDarkPaper}
                                      onBibleRefClick={handleReadInBible}
                                      onTapHighlighted={(matchedHl) =>
                                        selectSpanInReader(liDesc, matchedHl.startOffset, matchedHl.endOffset, {
                                          existingHl: matchedHl,
                                        })
                                      }
                                      onTapWordOffset={() =>
                                        selectSpanInReader(liDesc, 0, liDesc.canonicalText.length)
                                      }
                                    />
                                  ) : (
                                    <RichInline text={item} onBibleRefClick={handleReadInBible} />
                                  )}
                                  {idx === (b.items || []).length - 1 && renderStudyBadges()}
                                </span>
                              </li>
                            );
                          })}
                        </Tag>
                      );
                    }

                    if (b.type === 'table') {
                      return (
                        <div
                          key={i}
                          data-block-idx={i}
                          className="my-4 overflow-x-auto rounded-2xl border font-sans text-[13px]"
                          style={{ borderColor: 'var(--lit-border)' }}
                        >
                          <table className="w-full border-collapse text-left min-w-[320px]">
                            {Array.isArray(b.headers) && b.headers.length > 0 && (
                              <thead>
                                <tr style={{ backgroundColor: 'var(--lit-quote-bg)' }}>
                                  {b.headers.map((h, hi) => (
                                    <th
                                      key={hi}
                                      className="px-3 py-2 font-extrabold border-b"
                                      style={{ borderColor: 'var(--lit-border)' }}
                                    >
                                      <RichInline text={h} onBibleRefClick={handleReadInBible} />
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                            )}
                            <tbody>
                              {(b.rows || []).map((row, ri) => (
                                <tr
                                  key={ri}
                                  className="border-b last:border-b-0"
                                  style={{ borderColor: 'var(--lit-border)' }}
                                >
                                  {row.map((cell, ci) => (
                                    <td key={ci} className="px-3 py-2 align-top leading-snug">
                                      <RichInline text={cell} onBibleRefClick={handleReadInBible} />
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }

                    if (b.type === 'image') {
                      return (
                        <BookImage
                          key={i}
                          assetKey={b.key || b.src}
                          caption={b.caption}
                          preferLocal={Boolean(selectedManifest?._fromLocal)}
                          onZoom={setZoomImage}
                        />
                      );
                    }

                    return (
                      <p
                        key={i}
                        data-block-idx={i}
                        data-lit-block="1"
                        className={`whitespace-pre-line rounded-xl transition-colors ${
                          b.indent ? 'indent-6' : ''
                        } ${hlStyle ? 'px-3 py-1.5 -mx-1.5' : ''}`}
                        style={{
                          backgroundColor: hlStyle
                            ? isDarkPaper
                              ? hlStyle.darkBg
                              : hlStyle.lightBg
                            : undefined,
                          borderLeft: hlStyle ? `3px solid ${hlStyle.border}` : undefined,
                        }}
                      >
                        {desc ? (
                          <AnnotatedRichText
                            runs={desc.runs}
                            targetId={desc.targetId}
                            blockIndex={i}
                            highlights={targetHls.filter((h) => !h.legacy)}
                            selectedSpans={selectedForTarget}
                            activeDragSpan={activePenSpansByTargetId.get(desc.targetId) || null}
                            penMode={penMode}
                            isDarkPaper={isDarkPaper}
                            onBibleRefClick={handleReadInBible}
                            onTapHighlighted={(matchedHl) =>
                              selectSpanInReader(desc, matchedHl.startOffset, matchedHl.endOffset, {
                                existingHl: matchedHl,
                              })
                            }
                            onTapWordOffset={(wStart, wEnd) => handleTapSentenceAtWord(desc, wStart, wEnd)}
                          />
                        ) : (
                          <RichInline text={b.text} onBibleRefClick={handleReadInBible} />
                        )}
                        {renderStudyBadges()}
                      </p>
                    );
                  })}
                </div>

                {/* Bible-Consistent End-of-Chapter Transition Card */}
                <div
                  className="mt-10 pt-6 pb-4 border-t space-y-4 font-sans"
                  style={{ borderColor: 'var(--lit-border)' }}
                >
                  <div className="text-center space-y-1">
                    <BookOpen
                      size={18}
                      className="mx-auto mb-1.5 opacity-85"
                      style={{ color: 'var(--lit-accent)' }}
                    />
                    <p
                      className="text-[11px] font-extrabold uppercase tracking-[0.12em]"
                      style={{ color: 'var(--lit-muted)' }}
                    >
                      End of Chapter {activeChapterNo}
                    </p>
                    <p className="text-base font-extrabold">{curMeta?.title || chapterData.title}</p>
                  </div>

                  {nextMeta ? (
                    <button
                      type="button"
                      onClick={() => openChapter(selectedManifest, nextMeta)}
                      className="w-full rounded-2xl px-5 py-4 border flex items-center justify-between gap-4 text-left active:scale-[0.99] transition"
                      style={{
                        backgroundColor: 'var(--lit-card)',
                        borderColor: 'var(--lit-border)',
                      }}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p
                          className="text-[10.5px] font-extrabold uppercase tracking-[0.1em]"
                          style={{ color: 'var(--lit-muted)' }}
                        >
                          Continue Reading
                        </p>
                        <p className="text-base font-extrabold truncate">
                          Ch. {nextMeta.chapterNo} — {nextMeta.title}
                        </p>
                        <p className="text-xs font-medium" style={{ color: 'var(--lit-muted)' }}>
                          {nextMeta.readMinutes} min read
                        </p>
                      </div>
                      <ArrowRight size={18} className="shrink-0 opacity-75" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        const totalChapters = chapters.length || 1;
                        setProgressMap(
                          saveBookProgressState(selectedManifest.id, {
                            chapterNo: activeChapterNo,
                            scrollPct: 100,
                            totalChapters,
                            markChapterComplete: true,
                          })
                        );
                        setActiveChapterNo(null);
                        setChapterData(null);
                        setIsImmersive(false);
                        setSelectedManifest(null);
                        handleTabChange('finished');
                      }}
                      className="w-full rounded-2xl px-5 py-4 border flex items-center justify-between gap-4 text-left active:scale-[0.99] transition"
                      style={{
                        backgroundColor: 'var(--lit-accent)',
                        borderColor: 'transparent',
                        color: 'var(--lit-accent-text)',
                      }}
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[10.5px] font-extrabold uppercase tracking-[0.1em] opacity-85">
                          Final Chapter Reached
                        </p>
                        <p className="text-base font-extrabold truncate">
                          Mark Book as Finished
                        </p>
                      </div>
                      <Check size={18} className="shrink-0" />
                    </button>
                  )}

                  {prevMeta && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => openChapter(selectedManifest, prevMeta)}
                        className="px-3 py-1.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 hover:opacity-80 active:scale-95 transition"
                        style={{ color: 'var(--lit-accent)' }}
                      >
                        <ChevronLeft size={14} />
                        <span>Previous chapter</span>
                      </button>
                    </div>
                  )}
                </div>
              </article>
                );
              })()
            )}
          </div>
        </div>

        {/* Bible-Consistent Swipeable Bottom Pill Dock (Slide 1: Book Controls <-> Slide 2: App Nav) */}
        <div
          className={`fixed bottom-0 left-0 right-0 z-30 pointer-events-none transition-[transform,opacity,padding] duration-300 ease-out ${
            dockHidden ? 'translate-y-[120%] opacity-0' : 'translate-y-0 opacity-100'
          }`}
          style={{ paddingBottom: 'max(0.35rem, env(safe-area-inset-bottom, 0px))' }}
        >
          <div className="max-w-md mx-auto px-3">
            <div className="relative">
              {/* Top-border embedded swipe indicator notch (adds 0px to dock height) */}
              <button
                type="button"
                onClick={() => goToDockPage(dockPage === 0 ? 1 : 0)}
                aria-label="Switch between Book controls and App navigation"
                className={`absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 z-20 px-2.5 py-[5px] rounded-full flex items-center justify-center gap-1.5 shadow-sm border focus:outline-none active:scale-95 transition-transform ${
                  dockHidden ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
                style={{ backgroundColor: 'var(--lit-card)', borderColor: 'var(--lit-border)' }}
              >
                <span
                  className="h-[3px] rounded-full transition-all duration-200"
                  style={{
                    width: dockPage === 0 ? '20px' : '7px',
                    backgroundColor:
                      dockPage === 0 ? 'var(--lit-accent)' : 'var(--lit-border)',
                  }}
                />
                <span
                  className="h-[3px] rounded-full transition-all duration-200"
                  style={{
                    width: dockPage === 1 ? '20px' : '7px',
                    backgroundColor:
                      dockPage === 1 ? 'var(--lit-accent)' : 'var(--lit-border)',
                  }}
                />
              </button>

              <div
                className={`rounded-3xl px-1.5 py-1 shadow-2xl overflow-hidden border backdrop-blur-md ${
                  dockHidden ? 'pointer-events-none' : 'pointer-events-auto'
                }`}
                style={{
                  backgroundColor: 'color-mix(in srgb, var(--lit-card) 94%, transparent)',
                  borderColor: 'var(--lit-border)',
                }}
              >
                <div
                  ref={swipeTrackRef}
                  onScroll={handleDockTrackScroll}
                  className="flex overflow-x-auto snap-x snap-mandatory touch-pan-x [&::-webkit-scrollbar]:hidden"
                  style={{ scrollbarWidth: 'none' }}
                >
                  {/* SLIDE 1 (PRIMARY): Chapter Prev, Chapter Picker + Progress, Next */}
                  <div className="w-full shrink-0 snap-start snap-always h-12 px-1.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={nearChapterEnd || !hasPrev}
                      onClick={() => prevMeta && openChapter(selectedManifest, prevMeta)}
                      aria-label="Previous chapter"
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center active:scale-90 transition-all duration-200 shrink-0 ${
                        nearChapterEnd
                          ? 'opacity-0 scale-75 pointer-events-none'
                          : 'opacity-100 scale-100 disabled:opacity-25'
                      }`}
                      style={{ color: 'var(--lit-text)' }}
                    >
                      <ChevronLeft size={19} />
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowChapterSheet(true)}
                      className="flex-1 max-w-[240px] h-10 px-4 rounded-2xl flex flex-col items-center justify-center gap-1 active:scale-95 transition min-w-0"
                      style={{ backgroundColor: 'var(--lit-accent-soft)', color: 'var(--lit-accent)' }}
                    >
                      <span className="text-[13px] font-extrabold tracking-tight truncate max-w-full inline-flex items-center gap-1.5 leading-none">
                        <List size={13} className="opacity-75 shrink-0" />
                        <span className="truncate">
                          Chapter {activeChapterNo} of {chapters.length}
                        </span>
                        <ChevronDown size={13} className="opacity-70 shrink-0" />
                      </span>
                      <span
                        className="w-24 h-[3px] rounded-full overflow-hidden block"
                        style={{ backgroundColor: 'color-mix(in srgb, currentColor 20%, transparent)' }}
                      >
                        <span
                          className="block h-full rounded-full transition-[width] duration-100 ease-linear"
                          style={{ width: `${scrollPct}%`, backgroundColor: 'currentColor' }}
                        />
                      </span>
                    </button>

                    <button
                      type="button"
                      disabled={nearChapterEnd || !hasNext}
                      onClick={() => nextMeta && openChapter(selectedManifest, nextMeta)}
                      aria-label="Next chapter"
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center active:scale-90 transition-all duration-200 shrink-0 ${
                        nearChapterEnd
                          ? 'opacity-0 scale-75 pointer-events-none'
                          : 'opacity-100 scale-100 disabled:opacity-25'
                      }`}
                      style={{ color: 'var(--lit-text)' }}
                    >
                      <ChevronRight size={19} />
                    </button>
                  </div>

                  {/* SLIDE 2: 5-Tab App Navigation (Matches Bible Dock Slide 2) */}
                  <nav
                    aria-label="Primary navigation"
                    className="w-full shrink-0 snap-start snap-always h-12 px-1 flex items-center justify-around"
                  >
                    {[
                      { id: 'home', icon: Home, label: 'Home' },
                      { id: 'discover', icon: Compass, label: 'Discover' },
                      { id: 'songs', icon: Music, label: 'Songs' },
                      { id: 'bible', icon: BookOpen, label: 'Bible' },
                      { id: 'me', icon: User, label: 'Me' },
                    ].map((item) => {
                      const Icon = item.icon;
                      const isActive = item.id === 'discover';
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveChapterNo(null);
                            setChapterData(null);
                            setIsImmersive(false);
                            onClose?.();
                            if (item.id !== 'discover') {
                              window.dispatchEvent(new CustomEvent('app:navigate_tab', { detail: { tab: item.id } }));
                            }
                          }}
                          className={`relative flex-1 h-11 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-[transform,background-color,color] duration-150 select-none outline-none active:scale-95 ${
                            isActive ? 'font-bold' : ''
                          }`}
                          style={{
                            backgroundColor: isActive ? 'var(--lit-accent-soft)' : undefined,
                            color: isActive ? 'var(--lit-accent)' : 'var(--lit-muted)',
                          }}
                        >
                          <Icon size={18} strokeWidth={isActive ? 2.4 : 1.9} />
                          <span className="text-[0.68rem] leading-none font-semibold">{item.label}</span>
                        </button>
                      );
                    })}
                  </nav>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Selected Passage Action Tray (Highlights, Bookmarks, Notes, Copy, Share, Read in Bible) */}
        <LiteratureActionTray
          selectedItems={selectedBlocks}
          highlights={litHighlights}
          bookmarks={litBookmarks}
          notes={litNotes}
          bookId={selectedManifest.id}
          bookTitle={selectedManifest.title}
          chapterNo={activeChapterNo}
          chapterTitle={curMeta?.title || chapterData?.title || ''}
          initialShowNote={openNoteOnSelect}
          onSetHighlight={(color, keys) => {
            if (!color) {
              setLitHighlightsState(setLitHighlights(keys, null));
              setSelectedBlocks((prev) => prev.map((it) => ({ ...it, color: null })));
              return;
            }
            const recs = selectedBlocks
              .filter((it) => keys.includes(it.key))
              .map((it) => {
                if (litHighlights[it.key] || it.id === it.key) {
                  return buildHighlightRecord({
                    id: it.key,
                    bookId: selectedManifest.id,
                    bookTitle: selectedManifest.title,
                    chapterNo: activeChapterNo,
                    chapterTitle: curMeta?.title || chapterData?.title || '',
                    blockIndex: it.blockIndex,
                    blockId: it.blockId,
                    canonicalText: it.canonicalText || it.text || '',
                    startOffset: it.startOffset ?? 0,
                    endOffset: it.endOffset ?? (it.canonicalText?.length || it.text?.length || 0),
                    color,
                    contentVersion: it.contentVersion || 1,
                    ref: it.ref || null,
                  });
                }
                return it.key;
              });
            setLitHighlightsState(setLitHighlights(recs, color));
            setSelectedBlocks((prev) =>
              prev.map((it) => (keys.includes(it.key) ? { ...it, color } : it))
            );
          }}
          onToggleBookmark={(items) => setLitBookmarksState(toggleLitBookmarks(items))}
          onSaveNote={(key, text, meta) => setLitNotesState(saveLitNote(key, text, meta))}
          onReadInBible={handleReadInBible}
          onClose={() => {
            setSelectedBlocks([]);
            setOpenNoteOnSelect(false);
          }}
        />

        {/* In-Reader Quick Chapter Switcher Sheet */}
        {showChapterSheet && (
          <div
            className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-end justify-center animate-fade-in"
            onClick={() => setShowChapterSheet(false)}
          >
            <div
              className="w-full max-w-lg rounded-t-3xl max-h-[75vh] flex flex-col overflow-hidden border-t"
              style={{
                backgroundColor: 'var(--plan-canvas)',
                borderColor: 'var(--lit-border)',
                color: 'var(--lit-text)',
                paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))',
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="px-5 py-3.5 border-b flex items-center justify-between"
                style={{ borderColor: 'var(--lit-border)' }}
              >
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--lit-muted)' }}>
                    {selectedManifest.title}
                  </p>
                  <p className="text-sm font-extrabold">Chapters ({chapters.length})</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowChapterSheet(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center"
                  style={{ backgroundColor: 'var(--lit-card)' }}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="overflow-y-auto p-3 space-y-1.5">
                {chapters.map((ch) => {
                  const active = ch.chapterNo === activeChapterNo;
                  return (
                    <button
                      key={ch.chapterNo}
                      type="button"
                      onClick={() => openChapter(selectedManifest, ch)}
                      className="w-full rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-left transition active:scale-[0.99]"
                      style={{
                        backgroundColor: active ? 'var(--lit-accent-soft)' : 'transparent',
                        color: active ? 'var(--lit-accent)' : 'var(--lit-text)',
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className="w-7 h-7 rounded-xl text-xs font-extrabold flex items-center justify-center shrink-0"
                          style={{ backgroundColor: 'var(--lit-card)' }}
                        >
                          {ch.chapterNo}
                        </span>
                        <span className="text-xs font-bold truncate">{ch.title}</span>
                      </div>
                      <span className="text-[10px] font-semibold shrink-0" style={{ color: 'var(--lit-muted)' }}>
                        {ch.readMinutes}m
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Diagram Image Tap-to-Zoom Lightbox */}
        {zoomImage && (
          <div
            className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4 animate-fade-in"
            onClick={() => setZoomImage(null)}
          >
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              className="self-end mb-3 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center"
            >
              <X size={18} />
            </button>
            <img
              src={zoomImage.src}
              alt={zoomImage.caption || 'Book figure'}
              className="max-w-full max-h-[78vh] rounded-2xl object-contain bg-white"
            />
            {zoomImage.caption && (
              <p className="text-xs text-white/80 mt-3 text-center">{zoomImage.caption}</p>
            )}
          </div>
        )}
      </div>
    );
  } else if (selectedManifest) {
    /* -------------------- 2. LOCKED STEP 2: BOOK DETAILS & TABLE OF CONTENTS -------------------- */
    const activeWorkKey = getBookWorkKey(selectedManifest);
    const siblingEditions =
      catalogWorks.find((w) => w.workKey === activeWorkKey)?.editions || [selectedManifest];
    const activeLangCode = normalizeLangCode(selectedManifest.language);
    const activeLangLabel = getBookLangLabel(selectedManifest);
    const chapters = selectedManifest.chapters || [];

    const curManifestState = manifestStateById[selectedManifest.id] || {
      loading: !Array.isArray(selectedManifest.chapters),
      status: Array.isArray(selectedManifest.chapters) ? 'ready' : 'loading',
    };
    const curCachedChapters = cachedChaptersById[selectedManifest.id] || (
      selectedManifest.id === starterManifest.id ? [1] : []
    );

    viewContent = (
      <BookDetailsView
        manifest={selectedManifest}
        siblingEditions={siblingEditions}
        isSavedBook={Boolean(savedBooksMap[selectedManifest.id])}
        isOffline={Boolean(offlineMap[selectedManifest.id])}
        offlineEntry={offlineMap[selectedManifest.id]}
        dlPct={dlPct}
        dlError={dlErrorById[selectedManifest.id] || ''}
        progressEntry={progressMap[selectedManifest.id]}
        activeLangCode={activeLangCode}
        activeLangLabel={activeLangLabel}
        getBookLangLabel={getBookLangLabel}
        normalizeLangCode={normalizeLangCode}
        manifestLoading={Boolean(curManifestState.loading)}
        manifestStatus={curManifestState.status}
        cachedChapterNos={curCachedChapters}
        onBack={() => {
          latestBookReqRef.current += 1;
          setSelectedManifest(null);
        }}
        onSelectEdition={(ed) => openBook(ed)}
        onToggleSaveBook={() => handleToggleSaveBook(selectedManifest)}
        onDownloadOffline={() => downloadBookOffline(selectedManifest)}
        onRemoveOffline={() => removeBookOffline(selectedManifest.id)}
        onStartOrContinue={(chapterNo) => {
          const target = chapters.find((c) => c.chapterNo === chapterNo) ||
            chapters[0] || { chapterNo: chapterNo || 1 };
          openChapter(selectedManifest, target, { resumeFromSaved: true });
        }}
        onOpenChapter={(ch) => openChapter(selectedManifest, ch)}
        onReadAgain={() => handleReadAgainBook(selectedManifest)}
        onOpenSavedTab={() => {
          latestBookReqRef.current += 1;
          setSelectedManifest(null);
          handleTabChange('saved');
        }}
        onRetryManifest={() => openBook(selectedManifest, { isRetry: true })}
      />
    );
  } else {
    /* -------------------- 1. LOCKED STEP 1: LITERATURE DASHBOARD -------------------- */
    const categories = catalogCategories?.length
      ? catalogCategories
      : Array.from(new Set(books.map((b) => b.category || 'Christian Living')));

    viewContent = (
      <LiteratureDashboardView
        books={books}
        catalogWorks={catalogWorks}
        supportedLanguages={availableLanguages}
        categories={categories}
        featuredWorkIds={featuredWorkIds}
        activeTab={activeTab}
        onTabChange={handleTabChange}
        savedBooksMap={savedBooksMap}
        progressMap={progressMap}
        offlineMap={offlineMap}
        litHighlights={litHighlights}
        litBookmarks={litBookmarks}
        litNotes={litNotes}
        getBookLangLabel={getBookLangLabel}
        normalizeLangCode={normalizeLangCode}
        onToggleSaveBook={handleToggleSaveBook}
        onOpenBook={(book) => openBook(book)}
        onResumeChapter={(book, chapterNo) =>
          openBookAtChapter(book, chapterNo, { resumeFromSaved: true })
        }
        onJumpToPassage={(entry) => {
          const targetBook = books.find((bk) => bk.id === entry.bookId);
          if (!targetBook) return;
          openBookAtChapter(targetBook, entry.chapterNo, {
            jumpBlockIndex: entry.blockIndex,
          });
        }}
        onReadAgain={(book) => handleReadAgainBook(book)}
        onDownloadOffline={(book) => downloadBookOffline(book)}
        onRemoveOffline={(bookId) => removeBookOffline(bookId)}
        onRemoveHighlight={(key) => setLitHighlightsState(setLitHighlights([key], null))}
        onRemoveBookmark={(key) => setLitBookmarksState(deleteLitBookmark(key))}
        onUpdateNote={(key, text, meta) => setLitNotesState(saveLitNote(key, text, meta))}
        onClose={onClose}
      />
    );
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[1550] fc-plans-scope flex flex-col animate-fade-in overflow-hidden"
      style={{ backgroundColor: 'var(--plan-canvas)', color: 'var(--plan-text)' }}
    >
      {viewContent}
    </div>,
    document.body
  );
};

export default LiteratureHub;
