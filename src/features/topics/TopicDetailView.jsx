import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Share } from '@capacitor/share';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MoreHorizontal,
  PenLine,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  BOOKS_BY_OSIS,
  DEFAULT_TRANSLATIONS,
  getBibleCollections,
  getBiblePrefs,
  getCachedCatalogSnapshot as getBibleTranslationsCatalog,
  getVerseBookmarks,
  getVerseHighlights,
  getVerseNotes,
  loadBibleBook,
  parseBibleReference,
  resolveVerseRefForTranslation,
  saveBibleCollections,
  saveVerseNote,
  setVerseHighlights,
  toggleVerseBookmarks,
} from '../bible/bibleStorage';
import { READER_HIGHLIGHT_STYLES } from '../bible/bibleReaderUtils';
import VerseExportSheet from '../bible/VerseExportSheet';
import MemoryTrainerModal from '../bible/MemoryTrainerModal';
import { getCachedPlansCatalogSnapshot } from '../plans/plansCatalogService';
import TopicCoverImage from './TopicCoverImage';
import { ensureTopicDownloaded } from './topicDownloadManager';
import { DEFAULT_TOPIC_THEMES, findRelatedTopicId } from './topicsCatalogService';
import { getTopicReflections, saveReflectionAnswer } from './topicsStorage';

const getVerseRangeFromBook = (bookData, osis, chapter, startVerse, endVerse, fallbackText, bookLabel, versionShort) => {
  const s = Number(startVerse) || 1;
  const e = Number(endVerse) || s;
  const chMap = bookData?.chapters?.[String(chapter)];
  const items = [];

  if (chMap && typeof chMap === 'object') {
    for (let v = s; v <= e; v += 1) {
      const raw = chMap[String(v)];
      if (raw) {
        items.push({
          canonicalId: `${osis}.${chapter}.${v}`,
          osis,
          bookName: bookLabel,
          chapter: Number(chapter),
          verse: v,
          text: String(raw).replace(/\[([^\]]+)\]/g, '$1').trim(),
          versionShort,
        });
      }
    }
  }

  if (items.length === 0) {
    items.push({
      canonicalId: `${osis}.${chapter}.${s}`,
      osis,
      bookName: bookLabel,
      chapter: Number(chapter),
      verse: s,
      text: String(fallbackText || '').trim(),
      versionShort,
    });
  }

  return items;
};

const resolvePassageDisplayInfo = async (translationId, trMeta, passageObj) => {
  if (!passageObj) return null;
  const parsed = parseBibleReference(passageObj.jumpRef || passageObj.ref);
  const osis = passageObj.osis || parsed?.osis;
  const chapter = Number(passageObj.chapter || parsed?.chapter || 1);
  const startVerse = Number(passageObj.startVerse || parsed?.verse || 1);
  const endVerse = Number(passageObj.endVerse || parsed?.endVerse || startVerse);

  const primaryRes =
    (await resolveVerseRefForTranslation(translationId, passageObj.ref)) ||
    (await resolveVerseRefForTranslation(translationId, passageObj.jumpRef));

  let verseItems = [];
  if (osis) {
    const bookData = await loadBibleBook(translationId, osis);
    const bookMeta = BOOKS_BY_OSIS[osis];
    const bookLabel = trMeta.language === 'te' ? bookMeta?.te || bookMeta?.name || osis : bookMeta?.name || osis;
    verseItems = getVerseRangeFromBook(
      bookData,
      osis,
      chapter,
      startVerse,
      endVerse,
      primaryRes?.text || passageObj.text,
      bookLabel,
      trMeta.shortName || 'NKJV'
    );
  }

  return {
    displayRef: primaryRes?.displayRef || passageObj.ref,
    shortName: primaryRes?.shortName || trMeta.shortName || 'NKJV',
    text: primaryRes?.text || passageObj.text,
    verseItems,
  };
};

const TopicDetailView = ({
  topicMeta,
  catalog,
  isSaved,
  onToggleSaveTopic,
  onBack,
  onSelectTopic,
  onOpenPlan,
  onReadVerseInBible,
}) => {
  const scrollContainerRef = useRef(null);
  const [payload, setPayload] = useState(null);
  const [isLoadingPayload, setIsLoadingPayload] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [retryCount, setRetryCount] = useState(0);

  const [activeTab, setActiveTab] = useState('scriptures');
  const [resolvedPromise, setResolvedPromise] = useState(null);
  const [resolvedPassages, setResolvedPassages] = useState({});
  const [expandedTexts, setExpandedTexts] = useState({});
  const [expandedInsights, setExpandedInsights] = useState({});
  const [reflections, setReflections] = useState({});
  const [copiedKey, setCopiedKey] = useState('');

  // Live Bible Study Sync (Highlights, Bookmarks, Notes, Collections)
  const [highlights, setHighlights] = useState(() => getVerseHighlights());
  const [bookmarks, setBookmarks] = useState(() => getVerseBookmarks());
  const [notes, setNotes] = useState(() => getVerseNotes());
  const [collections, setCollections] = useState(() => getBibleCollections());
  const [sheetVerses, setSheetVerses] = useState([]);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isSheetExpanded, setIsSheetExpanded] = useState(false);
  const [memoryTarget, setMemoryTarget] = useState(null);

  const isDarkMode =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-mode') !== 'light';

  const topicTheme = useMemo(() => {
    const base = DEFAULT_TOPIC_THEMES[topicMeta?.id] || DEFAULT_TOPIC_THEMES.peace;
    const raw = topicMeta?.theme || base;
    return isDarkMode
      ? {
          deep: raw.darkDeep || base.darkDeep,
          tint: raw.darkTint || base.darkTint,
          accent: raw.darkAccent || base.darkAccent,
        }
      : {
          deep: raw.deep || base.deep,
          tint: raw.lightTint || base.lightTint,
          accent: raw.accent || base.accent,
        };
  }, [topicMeta, isDarkMode]);

  // Reset UI state and load topic bundle whenever topicMeta changes
  useEffect(() => {
    if (!topicMeta?.id) return undefined;
    let alive = true;

    setActiveTab('scriptures');
    setExpandedTexts({});
    setExpandedInsights({});
    setIsSheetOpen(false);
    setIsSheetExpanded(false);
    setSheetVerses([]);
    setReflections(getTopicReflections(topicMeta.id));
    setIsLoadingPayload(true);
    setLoadError('');

    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }

    const biblePrefs = getBiblePrefs();
    const preferredTopicLang = biblePrefs.translationId === 'te-bsi' ? 'te' : 'en';

    ensureTopicDownloaded(topicMeta, preferredTopicLang)
      .then((bundle) => {
        if (alive) {
          setPayload(bundle);
          setLoadError('');
        }
      })
      .catch((err) => {
        if (alive) {
          setPayload(null);
          setLoadError(err?.message || 'Could not load this topic right now.');
        }
      })
      .finally(() => {
        if (alive) setIsLoadingPayload(false);
      });

    return () => {
      alive = false;
    };
  }, [topicMeta, retryCount]);

  // Resolve Featured Promise + Passage texts in active Bible translation
  useEffect(() => {
    if (!payload) {
      setResolvedPromise(null);
      setResolvedPassages({});
      return undefined;
    }
    let alive = true;
    const biblePrefs = getBiblePrefs();
    const translationId = biblePrefs.translationId || 'nkjv';
    const bibleCatalog = getBibleTranslationsCatalog();
    const trMeta =
      bibleCatalog.translations.find((t) => t.id === translationId) ||
      DEFAULT_TRANSLATIONS.find((t) => t.id === translationId) || {
        id: translationId,
        shortName: translationId.toUpperCase(),
        language: translationId === 'te-bsi' ? 'te' : 'en',
      };

    const resolveAll = async () => {
      const fpPromise = payload.featuredPromise
        ? resolvePassageDisplayInfo(translationId, trMeta, payload.featuredPromise)
        : Promise.resolve(null);

      const passagesList = Array.isArray(payload.passages) ? payload.passages : [];
      const passageEntries = await Promise.all(
        passagesList.map(async (p) => {
          const info = await resolvePassageDisplayInfo(translationId, trMeta, p);
          return [p.id || p.ref, info];
        })
      );

      const fpInfo = await fpPromise;
      if (!alive) return;
      setResolvedPromise(fpInfo);
      setResolvedPassages(Object.fromEntries(passageEntries));
    };

    resolveAll();
    return () => {
      alive = false;
    };
  }, [payload]);

  const handleCopyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // ignore clipboard fallback issues
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? '' : prev)), 1800);
  };

  const handleSharePrayer = async (prayerTitle, prayerText) => {
    const shareMsg = `${prayerTitle}\n\n${prayerText}\n\n— Faith Companion (${payload?.title || topicMeta.title})`;
    try {
      await Share.share({
        title: prayerTitle,
        text: shareMsg,
      });
    } catch {
      handleCopyText('prayer-share', shareMsg);
    }
  };

  const openPassageActions = (resolvedInfo, rawPassage) => {
    if (resolvedInfo?.verseItems?.length > 0) {
      setSheetVerses(resolvedInfo.verseItems);
      setIsSheetExpanded(false);
      setIsSheetOpen(true);
      return;
    }
    const parsed = parseBibleReference(rawPassage.jumpRef || rawPassage.ref);
    const osis = rawPassage.osis || parsed?.osis || 'PSA';
    const chapter = Number(rawPassage.chapter || parsed?.chapter || 1);
    const startVerse = Number(rawPassage.startVerse || parsed?.verse || 1);
    const bookMeta = BOOKS_BY_OSIS[osis];
    setSheetVerses([
      {
        canonicalId: `${osis}.${chapter}.${startVerse}`,
        osis,
        bookName: bookMeta?.name || osis,
        chapter,
        verse: startVerse,
        text: rawPassage.text,
        versionShort: 'NKJV',
      },
    ]);
    setIsSheetExpanded(false);
    setIsSheetOpen(true);
  };

  const togglePassageBookmark = (resolvedInfo, rawPassage) => {
    const items =
      resolvedInfo?.verseItems?.length > 0
        ? resolvedInfo.verseItems
        : [
            {
              canonicalId: `${rawPassage.osis}.${rawPassage.chapter}.${rawPassage.startVerse || 1}`,
              bookName: BOOKS_BY_OSIS[rawPassage.osis]?.name || rawPassage.osis,
              chapter: Number(rawPassage.chapter || 1),
              verse: Number(rawPassage.startVerse || 1),
              text: rawPassage.text,
              versionShort: 'NKJV',
            },
          ];

    const payloadItems = items.map((v) => ({
      canonicalId: v.canonicalId,
      ref: `${v.bookName} ${v.chapter}:${v.verse}`,
      text: v.text,
      versionShort: v.versionShort || 'NKJV',
    }));
    setBookmarks(toggleVerseBookmarks(payloadItems));
  };

  const relatedTopics = useMemo(() => {
    const ids = Array.isArray(payload?.relatedTopicIds) ? payload.relatedTopicIds : [];
    const map = new Map((catalog?.topics || []).map((t) => [t.id, t]));
    const resolved = ids.map((id) => map.get(id)).filter((t) => t && t.id !== topicMeta.id);
    if (resolved.length > 0) return resolved.slice(0, 4);
    return (catalog?.topics || [])
      .filter((t) => t.id !== topicMeta.id)
      .slice(0, 2);
  }, [payload?.relatedTopicIds, catalog?.topics, topicMeta.id]);

  const relatedPlans = useMemo(() => {
    const ids = Array.isArray(payload?.relatedPlanIds) ? payload.relatedPlanIds : [];
    if (ids.length === 0) return [];
    const { plansMap } = getCachedPlansCatalogSnapshot();
    return ids.map((id) => plansMap?.[id]).filter(Boolean).slice(0, 3);
  }, [payload?.relatedPlanIds]);

  const passagesList = useMemo(() => {
    if (Array.isArray(payload?.passages) && payload.passages.length > 0) {
      return payload.passages;
    }
    return [];
  }, [payload]);

  const heroTitle = payload?.title || topicMeta.title;
  const heroSubtitle = payload?.subtitle || topicMeta.subtitle;

  return (
    <>
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden flex flex-col"
      >
        {/* ======================== 1. COMPACT ATMOSPHERIC HERO ======================== */}
        <div className="relative h-[222px] sm:h-[244px] shrink-0 overflow-hidden bg-[#1a1630]">
          <TopicCoverImage
            coverUrl={topicMeta.coverUrl}
            localCoverFallback={topicMeta.localCoverFallback}
            accent={topicMeta.accent}
            className="w-full h-full object-cover"
            loading="eager"
          />
          <div
            className="absolute inset-0 flex flex-col justify-between px-4 pb-8 text-white"
            style={{
              paddingTop: 'calc(0.95rem + env(safe-area-inset-top, 0px))',
              background:
                'linear-gradient(180deg, rgba(16,13,30,0.48) 0%, rgba(16,13,30,0.20) 45%, rgba(16,13,30,0.90) 100%)',
            }}
          >
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to Bible Topics"
                className="w-9 h-9 rounded-full bg-black/40 backdrop-blur-md border border-white/20 flex items-center justify-center text-white active:scale-95 transition"
              >
                <ArrowLeft size={17} />
              </button>

              <button
                type="button"
                onClick={() => onToggleSaveTopic?.(topicMeta.id)}
                className={`h-9 px-3.5 rounded-full backdrop-blur-md border text-xs font-extrabold inline-flex items-center gap-1.5 transition active:scale-95 ${
                  isSaved
                    ? 'bg-white text-slate-900 border-white shadow-sm'
                    : 'bg-black/40 text-white border-white/25'
                }`}
              >
                <Bookmark size={14} className={isSaved ? 'fill-current' : ''} />
                <span>{isSaved ? 'Saved' : 'Save'}</span>
              </button>
            </div>

            <div className="min-w-0">
              <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-white/85">
                {topicMeta.category}
              </p>
              <h1 className="text-[23px] font-extrabold text-white leading-tight truncate mt-0.5">
                {heroTitle}
              </h1>
              {heroSubtitle && (
                <p className="text-xs text-white/85 truncate mt-0.5">{heroSubtitle}</p>
              )}
            </div>
          </div>
        </div>

        {/* ======================== 2. ROUNDED SHEET BODY ======================== */}
        <div className="fc-canvas rounded-t-[26px] -mt-5 px-4 pt-5 pb-[max(2rem,env(safe-area-inset-bottom))] flex-1 space-y-4 relative z-10">
          {isLoadingPayload && !payload ? (
            <div className="fc-card rounded-3xl p-6 text-center space-y-2 border border-[var(--surface-border)]">
              <RefreshCw size={20} className="mx-auto animate-spin text-accent-violet" />
              <p className="text-sm font-bold text-text-main">Loading topic study...</p>
            </div>
          ) : loadError && !payload ? (
            <div className="fc-card rounded-3xl p-6 text-center space-y-3 border border-[var(--surface-border)]">
              <p className="text-sm font-bold text-text-main">{loadError}</p>
              <button
                type="button"
                onClick={() => setRetryCount((c) => c + 1)}
                className="px-4 py-2 rounded-full fc-accent-bg text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <RefreshCw size={13} /> Retry
              </button>
            </div>
          ) : (
            <>
              {/* Warm Introduction */}
              {payload?.introduction && (
                <p className="text-[13.5px] leading-relaxed text-text-main">
                  {payload.introduction}
                </p>
              )}

              {/* Featured Promise Card */}
              {payload?.featuredPromise && (
                <div
                  className="rounded-2xl p-4 space-y-2.5 border border-[var(--surface-border)]"
                  style={{
                    backgroundColor: topicTheme.tint,
                    borderLeft: `4px solid ${topicTheme.accent}`,
                  }}
                >
                  <p
                    className="text-[10px] font-extrabold uppercase tracking-wider"
                    style={{ color: topicTheme.deep }}
                  >
                    A Promise to Remember
                  </p>
                  <p className="text-[15px] font-serif italic leading-relaxed text-text-main">
                    “{resolvedPromise?.text || payload.featuredPromise.text}”
                  </p>
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-xs font-extrabold" style={{ color: topicTheme.deep }}>
                      {resolvedPromise?.displayRef
                        ? `${resolvedPromise.displayRef} (${resolvedPromise.shortName})`
                        : payload.featuredPromise.ref}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const txt = resolvedPromise?.text || payload.featuredPromise.text;
                          const refLabel = resolvedPromise?.displayRef
                            ? `${resolvedPromise.displayRef} (${resolvedPromise.shortName})`
                            : payload.featuredPromise.ref;
                          handleCopyText('promise', `“${txt}” — ${refLabel}`);
                        }}
                        className="px-2.5 py-1 rounded-full fc-card border border-[var(--surface-border)] text-[11px] font-bold text-text-main inline-flex items-center gap-1 active:scale-95 transition"
                      >
                        {copiedKey === 'promise' ? <Check size={12} /> : <Copy size={12} />}
                        <span>{copiedKey === 'promise' ? 'Copied' : 'Copy'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => togglePassageBookmark(resolvedPromise, payload.featuredPromise)}
                        className={`px-2.5 py-1 rounded-full border text-[11px] font-bold inline-flex items-center gap-1 active:scale-95 transition ${
                          resolvedPromise?.verseItems?.length > 0 &&
                          resolvedPromise.verseItems.every((v) => Boolean(bookmarks[v.canonicalId]))
                            ? 'text-white border-transparent'
                            : 'fc-card border-[var(--surface-border)] text-text-main'
                        }`}
                        style={
                          resolvedPromise?.verseItems?.length > 0 &&
                          resolvedPromise.verseItems.every((v) => Boolean(bookmarks[v.canonicalId]))
                            ? { backgroundColor: topicTheme.accent }
                            : undefined
                        }
                      >
                        <Bookmark size={12} />
                        <span>
                          {resolvedPromise?.verseItems?.length > 0 &&
                          resolvedPromise.verseItems.every((v) => Boolean(bookmarks[v.canonicalId]))
                            ? 'Saved'
                            : 'Save'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Sticky 3 Tabs */}
              <div className="sticky top-0 z-20 fc-canvas -mx-4 px-4 border-b border-[var(--surface-border)] grid grid-cols-3">
                {[
                  { id: 'scriptures', label: 'Scriptures' },
                  { id: 'reflect', label: 'Reflect' },
                  { id: 'prayer', label: 'Prayer' },
                ].map((tab) => {
                  const isActive = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className="py-2.5 text-[13px] font-extrabold transition border-b-[2.5px]"
                      style={{
                        color: isActive ? topicTheme.deep : 'var(--text-muted)',
                        borderBottomColor: isActive ? topicTheme.accent : 'transparent',
                      }}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* ---------------- TAB 1: SCRIPTURES ---------------- */}
              {activeTab === 'scriptures' && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-text-main">Key Scriptures</h2>
                    <span className="text-xs font-bold text-text-muted">
                      {passagesList.length} {passagesList.length === 1 ? 'passage' : 'passages'}
                    </span>
                  </div>

                  {passagesList.map((p, idx) => {
                    const key = p.id || p.ref;
                    const live = resolvedPassages[key];
                    const displayRef = live?.displayRef
                      ? `${live.displayRef} (${live.shortName})`
                      : p.ref;
                    const displayText = live?.text || p.text || '';
                    const verseItems = live?.verseItems || [];
                    const firstHighlight =
                      verseItems.length > 0
                        ? highlights[verseItems[0].canonicalId] || null
                        : null;
                    const hlStyle = firstHighlight ? READER_HIGHLIGHT_STYLES[firstHighlight] : null;
                    const isPassageBookmarked =
                      verseItems.length > 0 && verseItems.every((v) => Boolean(bookmarks[v.canonicalId]));
                    const isLongText = displayText.length > 235;
                    const isTextExpanded = Boolean(expandedTexts[key]);
                    const isInsightOpen = Boolean(expandedInsights[key]);

                    return (
                      <div
                        key={key}
                        className="fc-card rounded-2xl p-4 space-y-3 border border-[var(--surface-border)]"
                      >
                        {/* Top Header */}
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-start gap-2.5 min-w-0 flex-1">
                            <span
                              className="w-6 h-6 rounded-lg text-[11px] font-extrabold inline-flex items-center justify-center shrink-0 mt-0.5"
                              style={{
                                backgroundColor: topicTheme.tint,
                                color: topicTheme.deep,
                              }}
                            >
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            <div className="min-w-0">
                              <h3 className="text-[13.5px] font-extrabold text-text-main leading-snug">
                                {p.title || displayRef}
                              </h3>
                              <p className="text-[11.5px] font-bold mt-0.5" style={{ color: topicTheme.deep }}>
                                {displayRef}
                              </p>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => togglePassageBookmark(live, p)}
                            aria-label={isPassageBookmarked ? 'Remove bookmark' : 'Bookmark verse'}
                            className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0 active:scale-95 transition"
                            style={
                              isPassageBookmarked
                                ? {
                                    backgroundColor: topicTheme.tint,
                                    color: topicTheme.deep,
                                    borderColor: topicTheme.accent,
                                  }
                                : { borderColor: 'var(--surface-border)', color: 'var(--text-muted)' }
                            }
                          >
                            <Bookmark size={14} className={isPassageBookmarked ? 'fill-current' : ''} />
                          </button>
                        </div>

                        {/* Verse Text (tap opens VerseExportSheet) */}
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => openPassageActions(live, p)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              openPassageActions(live, p);
                            }
                          }}
                          className="cursor-pointer rounded-xl transition active:opacity-80"
                          style={
                            hlStyle
                              ? {
                                  backgroundColor: isDarkMode ? hlStyle.darkBg : hlStyle.lightBg,
                                  borderLeft: `3px solid ${hlStyle.border}`,
                                  padding: '8px 10px',
                                }
                              : undefined
                          }
                        >
                          <p
                            className={`text-[15px] font-serif text-text-main leading-relaxed ${
                              isLongText && !isTextExpanded ? 'line-clamp-4' : ''
                            }`}
                          >
                            “{displayText}”
                          </p>
                          {isLongText && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setExpandedTexts((prev) => ({ ...prev, [key]: !prev[key] }));
                              }}
                              className="mt-1.5 text-xs font-bold inline-flex items-center gap-0.5"
                              style={{ color: topicTheme.deep }}
                            >
                              {isTextExpanded ? 'Show less' : 'Expand verse'}
                            </button>
                          )}
                        </div>

                        {/* Expandable Insight */}
                        {p.insight && isInsightOpen && (
                          <div
                            className="rounded-xl p-3 space-y-1 animate-fade-in"
                            style={{ backgroundColor: topicTheme.tint }}
                          >
                            <p
                              className="text-[10px] font-extrabold uppercase tracking-wider"
                              style={{ color: topicTheme.deep }}
                            >
                              Why this matters
                            </p>
                            <p className="text-xs leading-relaxed text-text-main">{p.insight}</p>
                          </div>
                        )}

                        {/* Card Footer */}
                        <div className="pt-2 border-t border-[var(--surface-border)] flex items-center justify-between gap-2">
                          <div className="flex items-center gap-4 min-w-0">
                            {p.insight && (
                              <button
                                type="button"
                                onClick={() =>
                                  setExpandedInsights((prev) => ({ ...prev, [key]: !prev[key] }))
                                }
                                className="text-xs font-bold inline-flex items-center gap-1 active:opacity-75"
                                style={{ color: topicTheme.deep }}
                              >
                                <Sparkles size={13} />
                                <span>Insight</span>
                                {isInsightOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              </button>
                            )}

                            {onReadVerseInBible && (
                              <button
                                type="button"
                                onClick={() => onReadVerseInBible(p.jumpRef || p.ref)}
                                className="text-xs font-bold inline-flex items-center gap-1 active:opacity-75"
                                style={{ color: topicTheme.deep }}
                              >
                                <BookOpen size={13} />
                                <span>Read in context</span>
                                <ArrowRight size={12} />
                              </button>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => openPassageActions(live, p)}
                            aria-label="Highlight, note, share, or memorize verse"
                            className="w-8 h-7 rounded-full bg-[var(--surface-elevated)] text-text-main inline-flex items-center justify-center shrink-0 active:scale-95 transition"
                          >
                            <MoreHorizontal size={15} />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ---------------- TAB 2: REFLECT ---------------- */}
              {activeTab === 'reflect' && (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold text-text-main">Reflect &amp; Apply</h2>
                    <span className="text-[11px] font-semibold text-text-muted">
                      Private on this device
                    </span>
                  </div>

                  {(payload?.reflectionPrompts || []).map((rp) => {
                    const draft = reflections[rp.id] || '';
                    return (
                      <div
                        key={rp.id}
                        className="fc-card rounded-2xl p-4 space-y-2.5 border border-[var(--surface-border)]"
                      >
                        <div className="flex items-start gap-2">
                          <PenLine size={15} className="shrink-0 mt-0.5" style={{ color: topicTheme.deep }} />
                          <p className="text-[13px] font-bold text-text-main leading-snug">
                            {rp.question}
                          </p>
                        </div>
                        <textarea
                          rows={3}
                          value={draft}
                          onChange={(e) => {
                            const val = e.target.value;
                            setReflections((prev) => ({ ...prev, [rp.id]: val }));
                            saveReflectionAnswer(topicMeta.id, rp.id, val);
                          }}
                          placeholder="Write your honest thoughts or prayer response..."
                          className="w-full rounded-xl bg-[var(--surface-canvas)] border border-[var(--surface-border)] p-3 text-xs text-text-main placeholder:text-text-muted/70 focus:outline-none focus:border-accent-violet resize-y"
                        />
                        <div className="flex items-center justify-between text-[10.5px] text-text-muted font-semibold">
                          <span>{draft.trim() ? 'Saved privately on device' : 'Optional private journal'}</span>
                          {draft.trim() && (
                            <button
                              type="button"
                              onClick={() => {
                                setReflections((prev) => ({ ...prev, [rp.id]: '' }));
                                saveReflectionAnswer(topicMeta.id, rp.id, '');
                              }}
                              className="inline-flex items-center gap-1 text-text-muted hover:text-text-main"
                            >
                              <Trash2 size={11} /> Clear
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ---------------- TAB 3: PRAYER ---------------- */}
              {activeTab === 'prayer' && payload?.prayer && (
                <div className="pt-1 space-y-3">
                  <div
                    className="rounded-3xl p-5 space-y-3 border border-[var(--surface-border)]"
                    style={{ backgroundColor: topicTheme.tint }}
                  >
                    <p
                      className="text-[10.5px] font-extrabold uppercase tracking-wider"
                      style={{ color: topicTheme.deep }}
                    >
                      Suggested Devotional Prayer
                    </p>
                    <h2 className="text-lg font-extrabold text-text-main leading-tight">
                      {payload.prayer.title}
                    </h2>
                    <p className="text-[15px] font-serif italic leading-relaxed text-text-main">
                      {payload.prayer.text}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyText(
                            'prayer-copy',
                            `${payload.prayer.title}\n\n${payload.prayer.text}`
                          )
                        }
                        className="px-3.5 py-2 rounded-full fc-card border border-[var(--surface-border)] text-xs font-extrabold text-text-main inline-flex items-center gap-1.5 active:scale-95 transition"
                      >
                        {copiedKey === 'prayer-copy' ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedKey === 'prayer-copy' ? 'Copied' : 'Copy Prayer'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSharePrayer(payload.prayer.title, payload.prayer.text)}
                        className="px-3.5 py-2 rounded-full text-xs font-extrabold text-white inline-flex items-center gap-1.5 active:scale-95 transition shadow-sm"
                        style={{ backgroundColor: topicTheme.accent }}
                      >
                        <Share2 size={13} />
                        <span>Share Prayer</span>
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* ---------------- FOOTER: RELATED TOPICS & READING PLANS ---------------- */}
              {(relatedTopics.length > 0 || relatedPlans.length > 0) && (
                <div className="pt-2 space-y-4">
                  {relatedTopics.length > 0 && (
                    <div className="space-y-2.5">
                      <h3 className="text-sm font-extrabold text-text-main">Related Topics</h3>
                      <div className="grid grid-cols-2 gap-2.5">
                        {relatedTopics.map((rt) => (
                          <button
                            key={rt.id}
                            type="button"
                            onClick={() => onSelectTopic?.(rt.id)}
                            className="relative h-24 rounded-2xl overflow-hidden text-left border border-black/10 dark:border-white/10 active:scale-[0.98] transition"
                          >
                            <TopicCoverImage
                              coverUrl={rt.coverUrl}
                              localCoverFallback={rt.localCoverFallback}
                              accent={rt.accent}
                              className="absolute inset-0 w-full h-full object-cover"
                            />
                            <div
                              className="absolute inset-0 p-3 flex flex-col justify-end text-white"
                              style={{
                                background:
                                  'linear-gradient(180deg, rgba(16,13,30,0.12) 0%, rgba(16,13,30,0.88) 100%)',
                              }}
                            >
                              <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-white/80 truncate">
                                {rt.category}
                              </p>
                              <p className="text-xs font-extrabold leading-tight line-clamp-2 mt-0.5">
                                {rt.title}
                              </p>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {relatedPlans.length > 0 && onOpenPlan && (
                    <div className="space-y-2.5">
                      <h3 className="text-sm font-extrabold text-text-main">Related Reading Plans</h3>
                      <div className="space-y-2">
                        {relatedPlans.map((rp) => (
                          <button
                            key={rp.id}
                            type="button"
                            onClick={() => onOpenPlan(rp.id)}
                            className="w-full fc-card rounded-2xl p-3 flex items-center justify-between gap-3 text-left border border-[var(--surface-border)] active:scale-[0.99] transition"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={rp.localCoverFallback || rp.coverUrl}
                                onError={(e) => {
                                  if (rp.coverUrl && e.currentTarget.src !== rp.coverUrl) {
                                    e.currentTarget.src = rp.coverUrl;
                                  }
                                }}
                                alt=""
                                aria-hidden="true"
                                className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#1a1630]"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-text-main truncate">
                                  {rp.title}
                                </p>
                                <p className="text-[11px] text-text-muted font-semibold mt-0.5">
                                  {rp.daysTotal} days · {rp.pace}
                                </p>
                              </div>
                            </div>
                            <span
                              className="text-xs font-extrabold shrink-0 inline-flex items-center gap-1"
                              style={{ color: topicTheme.deep }}
                            >
                              Start <ArrowRight size={13} />
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Verse Actions Dock & Expanded Study Sheet (shares live Bible storage) */}
      <VerseExportSheet
        isOpen={isSheetOpen && sheetVerses.length > 0}
        isExpanded={isSheetExpanded}
        onExpandedChange={setIsSheetExpanded}
        dockZIndexClass="z-[1640]"
        onClose={() => {
          setIsSheetOpen(false);
          setIsSheetExpanded(false);
          setSheetVerses([]);
        }}
        selectedVerses={sheetVerses}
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
        onAddToCollection={(colId, colPayload) => {
          const itemsToAdd = colPayload.versesList?.length
            ? colPayload.versesList.map((v) => ({
                id: v.canonicalId,
                ref: `${v.bookName} ${v.chapter}:${v.verse}`,
                text: v.text,
              }))
            : [{ id: colPayload.canonicalId, ref: colPayload.ref, text: colPayload.text }];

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
        onCreateCollection={(name, colPayload) => {
          const createdItems = colPayload.versesList?.length
            ? colPayload.versesList.map((v) => ({
                id: v.canonicalId,
                ref: `${v.bookName} ${v.chapter}:${v.verse}`,
                text: v.text,
              }))
            : [{ id: colPayload.canonicalId, ref: colPayload.ref, text: colPayload.text }];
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
        onOpenRelatedTopics={(ch, vNums) => {
          const firstV = sheetVerses[0];
          const found = firstV?.osis ? findRelatedTopicId(firstV.osis, ch, vNums) : null;
          setIsSheetOpen(false);
          setIsSheetExpanded(false);
          if (found && found !== topicMeta.id) {
            onSelectTopic?.(found);
          }
        }}
      />

      <MemoryTrainerModal
        isOpen={Boolean(memoryTarget)}
        onClose={() => setMemoryTarget(null)}
        refTitle={memoryTarget?.refTitle}
        verseText={memoryTarget?.verseText}
      />
    </>
  );
};

export default TopicDetailView;
