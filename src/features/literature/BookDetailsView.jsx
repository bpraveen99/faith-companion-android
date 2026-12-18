import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  Check,
  ChevronRight,
  CloudOff,
  Download,
  Loader2,
  MoreVertical,
  RotateCcw,
  Trash2,
  WifiOff,
} from 'lucide-react';
import BookCover, { formatBookSize } from './BookCover';
import {
  computeBookProgressPct,
  normalizeBookProgress,
} from './literatureStudyStorage';

const BookDetailsView = ({
  manifest,
  siblingEditions,
  isSavedBook,
  isOffline,
  offlineEntry,
  dlPct,
  dlError = '',
  progressEntry,
  activeLangCode,
  activeLangLabel,
  getBookLangLabel,
  normalizeLangCode,
  manifestLoading = false,
  manifestStatus = 'ready',
  cachedChapterNos = [],
  onBack,
  onSelectEdition,
  onToggleSaveBook,
  onDownloadOffline,
  onRemoveOffline,
  onStartOrContinue,
  onOpenChapter,
  onReadAgain,
  onOpenSavedTab,
  onRetryManifest,
}) => {
  const [heroArtUrl, setHeroArtUrl] = useState('');
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [confirmRemoveOffline, setConfirmRemoveOffline] = useState(false);
  const [isSlowLoad, setIsSlowLoad] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const scrollContainerRef = useRef(null);
  const inlineCtaRef = useRef(null);
  const reconnectTriedForIdRef = useRef('');

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const normProg = normalizeBookProgress(progressEntry);
  const totalChapters = manifest.chapterCount || (manifest.chapters || []).length || 1;
  const pct = normProg ? computeBookProgressPct(normProg, totalChapters) : 0;
  const completedSet = new Set(normProg?.completedChapters || []);
  const resumeCh = normProg?.chapterNo || 1;
  const isFinished = Boolean(normProg?.finishedAt);
  const chapters = Array.isArray(manifest.chapters) ? manifest.chapters : [];
  const hasChapters = chapters.length > 0;
  const isFetchingManifest = Boolean(isOnline && manifestLoading && !hasChapters);
  const cachedChapterSet = new Set(cachedChapterNos || []);
  const isChapterLocallyReadable = (chNo) => Boolean(isOffline || cachedChapterSet.has(chNo));
  const targetChapterNo = isFinished ? 1 : resumeCh;
  const isTargetLocallyReadable = isChapterLocallyReadable(targetChapterNo);
  const manifestFailed = !hasChapters && !manifestLoading && manifestStatus !== 'ready';
  const confirmedOffline = !isOnline || manifestStatus === 'offline';
  const downloadDisabled =
    dlPct !== null || (!isOffline && (!isOnline || (manifestFailed && confirmedOffline)));
  const sizeBytes = offlineEntry?.sizeBytes || manifest.downloadSizeBytes || manifest.sizeBytes || 0;

  useEffect(() => {
    setHeroArtUrl('');
    setShowStickyBar(false);
    setShowMenu(false);
    setConfirmRemoveOffline(false);
    setIsSlowLoad(false);
    reconnectTriedForIdRef.current = '';
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
  }, [manifest.id]);

  useEffect(() => {
    if (!isFetchingManifest) {
      setIsSlowLoad(false);
      return undefined;
    }
    const timer = setTimeout(() => setIsSlowLoad(true), 5000);
    return () => clearTimeout(timer);
  }, [manifest.id, isFetchingManifest]);

  // Trigger one deduplicated automatic refresh when connectivity returns and TOC is missing
  useEffect(() => {
    if (!isOnline) {
      reconnectTriedForIdRef.current = '';
      return;
    }
    if (
      !hasChapters &&
      !manifestLoading &&
      manifestStatus !== 'ready' &&
      onRetryManifest &&
      reconnectTriedForIdRef.current !== manifest.id
    ) {
      reconnectTriedForIdRef.current = manifest.id;
      onRetryManifest();
    }
  }, [isOnline, manifest.id, hasChapters, manifestLoading, manifestStatus, onRetryManifest]);

  useEffect(() => {
    const rootEl = scrollContainerRef.current;
    const ctaEl = inlineCtaRef.current;
    if (!rootEl || !ctaEl || typeof IntersectionObserver === 'undefined') return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const rootTop = entry.rootBounds?.top ?? 0;
        const scrolledPast = !entry.isIntersecting && entry.boundingClientRect.bottom <= rootTop + 40;
        setShowStickyBar(scrolledPast);
      },
      { root: rootEl, threshold: 0.05 }
    );

    observer.observe(ctaEl);
    return () => observer.disconnect();
  }, [manifest.id, chapters.length]);

  let ctaMode = 'ready';
  if (!isTargetLocallyReadable) {
    if (!isOnline) {
      ctaMode = 'offline';
    } else if (isFetchingManifest) {
      ctaMode = 'loading';
    } else if (manifestStatus === 'offline') {
      ctaMode = 'offline';
    } else if (manifestStatus === 'error' && !hasChapters) {
      ctaMode = 'error';
    }
  }
  const ctaDisabled = ctaMode !== 'ready';

  const inlineCtaLabel =
    ctaMode === 'offline'
      ? normProg && !isFinished
        ? 'Connect to continue reading'
        : 'Connect to start reading'
      : ctaMode === 'loading'
        ? 'Loading book...'
        : ctaMode === 'error'
          ? 'Chapters unavailable'
          : isFinished
            ? 'Read Again · Chapter 1 →'
            : normProg
              ? `Continue Chapter ${resumeCh}${pct > 0 ? ` (${pct}%)` : ''} →`
              : 'Start Chapter 1 →';

  const stickyCtaLabel =
    ctaMode === 'offline'
      ? normProg && !isFinished
        ? 'Connect to continue'
        : 'Connect to read'
      : ctaMode === 'loading'
        ? 'Loading book...'
        : ctaMode === 'error'
          ? 'Chapters unavailable'
          : isFinished
            ? 'Read Again →'
            : normProg
              ? `Continue Chapter ${resumeCh} →`
              : 'Start Chapter 1 →';

  const displayChapterCount = chapters.length || manifest.chapterCount || 0;

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--plan-canvas)', color: 'var(--plan-text)' }}
    >
      {/* Top status-bar protector once scrolled past blurred cover hero */}
      <div
        aria-hidden="true"
        className={`fixed top-0 left-0 right-0 z-30 pointer-events-none transition-opacity duration-200 ${
          scrolledPastHero ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          height: 'env(safe-area-inset-top, 0px)',
          background: 'rgba(18, 17, 22, 0.94)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      />
      <div
        ref={scrollContainerRef}
        onScroll={(e) => {
          const next = e.currentTarget.scrollTop > 180;
          setScrolledPastHero((prev) => (prev !== next ? next : prev));
        }}
        className="flex-1 overflow-y-auto no-scrollbar"
      >
        {/* Step 2 Immersive Cover-Tinted Header */}
        <header
          className="relative px-4 pb-7 text-white isolate overflow-hidden"
          style={{
            paddingTop: 'calc(0.75rem + env(safe-area-inset-top, 0px))',
            background: 'linear-gradient(150deg, #3c3448 0%, #5b4338 55%, #23202a 100%)',
          }}
        >
          {heroArtUrl && (
            <img
              src={heroArtUrl}
              alt=""
              aria-hidden="true"
              className="absolute -inset-8 w-[calc(100%+4rem)] h-[calc(100%+4rem)] object-cover object-center pointer-events-none animate-fade-in"
              style={{
                filter: 'blur(28px) saturate(1.55) brightness(0.84)',
                opacity: 0.9,
                zIndex: -2,
              }}
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                'linear-gradient(180deg, rgba(16,14,18,0.28) 0%, rgba(16,14,18,0.36) 62%, rgba(16,14,18,0.58) 100%)',
              zIndex: -1,
            }}
          />

          {/* Top Glass Controls */}
          <div className="max-w-lg mx-auto">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <button
                type="button"
                onClick={onBack}
                className="relative h-[36px] px-3 rounded-full border border-white/25 bg-black/30 backdrop-blur-md text-xs font-semibold text-white inline-flex items-center gap-1.5 transition active:scale-95 before:content-[''] before:absolute before:-inset-1.5"
              >
                <ArrowLeft size={15} aria-hidden="true" />
                <span>Back</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-label={isSavedBook ? 'Remove bookmark' : 'Bookmark book'}
                  onClick={onToggleSaveBook}
                  className="relative w-[36px] h-[36px] rounded-full border backdrop-blur-md inline-flex items-center justify-center transition active:scale-95 before:content-[''] before:absolute before:-inset-1.5"
                  style={
                    isSavedBook
                      ? {
                          backgroundColor: 'rgba(221, 179, 106, 0.28)',
                          borderColor: 'rgba(221, 179, 106, 0.72)',
                          color: '#ffe3aa',
                        }
                      : {
                          backgroundColor: 'rgba(18, 17, 20, 0.34)',
                          borderColor: 'rgba(255, 255, 255, 0.26)',
                          color: '#ffffff',
                        }
                  }
                >
                  <Bookmark size={14} fill={isSavedBook ? 'currentColor' : 'none'} aria-hidden="true" />
                </button>

                <button
                  type="button"
                  disabled={downloadDisabled}
                  aria-label={
                    dlPct !== null
                      ? `Saving offline ${dlPct}%`
                      : isOffline
                        ? 'Available offline. Tap to manage download'
                        : !isOnline
                          ? 'Download when online'
                          : 'Download book for offline reading'
                  }
                  title={!isOffline && !isOnline ? 'Download when online' : undefined}
                  onClick={() => {
                    if (downloadDisabled) return;
                    if (isOffline) {
                      setConfirmRemoveOffline((v) => !v);
                    } else {
                      onDownloadOffline();
                    }
                  }}
                  className={`relative h-[36px] px-3 rounded-full border backdrop-blur-md text-xs font-semibold inline-flex items-center gap-1.5 transition before:content-[''] before:absolute before:-inset-1.5 ${
                    downloadDisabled ? 'opacity-50 cursor-not-allowed' : 'active:scale-95'
                  }`}
                  style={
                    isOffline
                      ? {
                          backgroundColor: 'rgba(65, 160, 95, 0.34)',
                          borderColor: 'rgba(145, 238, 178, 0.52)',
                          color: '#e2ffec',
                        }
                      : {
                          backgroundColor: 'rgba(18, 17, 20, 0.34)',
                          borderColor: 'rgba(255, 255, 255, 0.26)',
                          color: '#ffffff',
                        }
                  }
                >
                  {dlPct !== null ? (
                    <span>Saving {dlPct}%</span>
                  ) : isOffline ? (
                    <>
                      <Check size={13} aria-hidden="true" />
                      <span>Offline{sizeBytes ? ` · ${formatBookSize(sizeBytes)}` : ''}</span>
                    </>
                  ) : (
                    <>
                      <Download size={13} aria-hidden="true" />
                      <span>Download</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {confirmRemoveOffline && isOffline && (
              <div className="mb-3 rounded-xl border border-white/20 bg-black/55 backdrop-blur-md px-3 py-2 flex items-center justify-between gap-2 text-[11.5px]">
                <span className="text-white/90">Remove offline files? Progress &amp; notes stay safe.</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmRemoveOffline(false)}
                    className="px-2.5 py-1 rounded-lg bg-white/15 font-semibold"
                  >
                    Keep
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmRemoveOffline(false);
                      onRemoveOffline();
                    }}
                    className="px-2.5 py-1 rounded-lg bg-red-500/80 text-white font-bold"
                  >
                    Remove
                  </button>
                </div>
              </div>
            )}

            {/* Centered Cover + Metadata (Zero dead space above title) */}
            <div className="flex items-center gap-4">
              <div
                className="w-[104px] aspect-[2/3] rounded-[9px] overflow-hidden shrink-0 border border-white/25"
                style={{ boxShadow: '0 14px 30px rgba(0, 0, 0, 0.5)' }}
              >
                <BookCover
                  book={manifest}
                  useThumb={false}
                  className="w-full h-full"
                  iconSize={22}
                  onResolvedSrc={setHeroArtUrl}
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                <span
                  className="self-start text-[10px] font-bold uppercase tracking-[0.08em] px-2 py-0.5 rounded-full border border-white/20 bg-white/15 backdrop-blur-sm"
                  style={{ color: '#ffe2a8' }}
                >
                  {manifest.category || 'Christian Living'}
                </span>
                <h1
                  className="font-serif text-[23px] font-bold leading-[1.1] text-white"
                  style={{ textShadow: '0 2px 10px rgba(0,0,0,0.35)' }}
                >
                  {manifest.title}
                </h1>
                <p className="text-[12.5px] font-medium text-white/90 truncate">
                  by {manifest.author}
                </p>
                <p className="text-[11px] text-white/80">
                  {totalChapters} Chapters · ~{manifest.totalReadMinutes || 1} min read
                </p>

                {normProg && (
                  <div className="mt-1 inline-flex items-center gap-2 self-start bg-black/35 border border-white/20 px-2.5 py-1 rounded-full text-[11px] font-semibold">
                    <span className="w-10 h-1 rounded-full bg-white/25 overflow-hidden block">
                      <span
                        className="block h-full rounded-full"
                        style={{ width: `${pct}%`, backgroundColor: '#ddb36a' }}
                      />
                    </span>
                    <span>
                      {isFinished ? 'Completed' : `Ch. ${resumeCh} · ${pct}%`}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Curved Sheet Content */}
        <div
          className="rounded-t-[22px] -mt-3 relative z-10 px-4 pt-4"
          style={{
            backgroundColor: 'var(--plan-canvas)',
            paddingBottom: 'calc(5.5rem + env(safe-area-inset-bottom, 0px))',
          }}
        >
          <div className="max-w-lg mx-auto space-y-4">
            {/* Multi-Language Switcher (Shown only when >1 editions exist) */}
            {siblingEditions.length > 1 && (
              <div
                className="rounded-2xl border p-3"
                style={{
                  backgroundColor: 'var(--plan-card)',
                  borderColor: 'var(--plan-border)',
                }}
              >
                <div
                  className="flex items-center justify-between text-[10.5px] font-bold uppercase tracking-wider mb-2"
                  style={{ color: 'var(--plan-muted)' }}
                >
                  <span>Available Languages</span>
                  <span>{siblingEditions.length} Editions</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {siblingEditions.map((ed) => {
                    const edCode = normalizeLangCode(ed.language);
                    const edLabel = getBookLangLabel(ed);
                    const isSelectedEd = ed.id === manifest.id || edCode === activeLangCode;
                    return (
                      <button
                        key={ed.id}
                        type="button"
                        onClick={() => {
                          if (ed.id !== manifest.id) onSelectEdition(ed);
                        }}
                        className="px-3 py-1.5 rounded-full text-[12px] font-semibold border transition"
                        style={
                          isSelectedEd
                            ? {
                                backgroundColor: 'var(--plan-pill-bg)',
                                color: 'var(--plan-pill-text)',
                                borderColor: 'var(--plan-pill-bg)',
                              }
                            : {
                                backgroundColor: 'var(--plan-tint)',
                                color: 'var(--plan-text)',
                                borderColor: 'var(--plan-border)',
                              }
                        }
                      >
                        {isSelectedEd ? `● ${edLabel}` : edLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Book Summary */}
            {manifest.summary && (
              <p className="text-[13px] leading-relaxed" style={{ color: 'var(--plan-muted)' }}>
                {manifest.summary}
              </p>
            )}

            {/* Primary Reading CTA (Observed by IntersectionObserver for Sticky Bar) */}
            <button
              ref={inlineCtaRef}
              type="button"
              disabled={ctaDisabled}
              aria-label={inlineCtaLabel}
              onClick={() => {
                if (ctaDisabled) return;
                if (isFinished) {
                  onReadAgain();
                } else {
                  onStartOrContinue(resumeCh);
                }
              }}
              className={`w-full min-h-[48px] py-3.5 px-4 rounded-2xl text-[14px] font-bold flex items-center justify-center gap-2 transition ${
                ctaDisabled ? 'border cursor-not-allowed' : 'shadow active:scale-[0.99]'
              }`}
              style={
                ctaDisabled
                  ? {
                      backgroundColor: 'var(--plan-tint)',
                      color: 'var(--plan-muted)',
                      borderColor: 'var(--plan-border)',
                    }
                  : {
                      backgroundColor: 'var(--plan-accent)',
                      color: 'var(--plan-accent-text)',
                    }
              }
            >
              {ctaMode === 'offline' && <WifiOff size={15} className="shrink-0" aria-hidden="true" />}
              {ctaMode === 'loading' && <Loader2 size={15} className="animate-spin shrink-0" aria-hidden="true" />}
              {ctaMode === 'error' && <CloudOff size={15} className="shrink-0" aria-hidden="true" />}
              <span>{inlineCtaLabel}</span>
            </button>

            {dlError && (
              <p
                role="status"
                aria-live="polite"
                className="text-[12px] text-center"
                style={{ color: 'var(--plan-muted)' }}
              >
                {dlError}
              </p>
            )}

            {/* Table of Contents */}
            <section className="pt-2">
              <div className="flex items-center justify-between gap-2 mb-2.5">
                <h2 className="font-serif text-[19px] font-bold">Table of Contents</h2>
                <div aria-live="polite">
                  {isFetchingManifest && !isSlowLoad ? (
                    <span
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-semibold shrink-0"
                      style={{
                        backgroundColor: 'var(--plan-accent-soft)',
                        color: 'var(--plan-accent)',
                      }}
                    >
                      <Loader2 size={12} className="animate-spin shrink-0" aria-hidden="true" />
                      <span>Retrieving chapters...</span>
                    </span>
                  ) : displayChapterCount > 0 ? (
                    <span className="text-[12px] font-semibold" style={{ color: 'var(--plan-muted)' }}>
                      {displayChapterCount} Chapters
                    </span>
                  ) : null}
                </div>
              </div>

              {isFetchingManifest && isSlowLoad && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-2.5 rounded-2xl border px-3.5 py-2.5 flex items-center gap-2.5 animate-fade-in"
                  style={{
                    backgroundColor: 'var(--plan-accent-soft)',
                    borderColor: 'var(--plan-accent)',
                  }}
                >
                  <Loader2
                    size={14}
                    className="animate-spin shrink-0"
                    style={{ color: 'var(--plan-accent)' }}
                    aria-hidden="true"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-[12.5px] font-bold">Still retrieving chapters...</p>
                    <p className="text-[11.5px]" style={{ color: 'var(--plan-muted)' }}>
                      Your connection may be slow.
                    </p>
                  </div>
                </div>
              )}

              {!hasChapters && !isFetchingManifest && manifestFailed && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-2.5 rounded-2xl border px-3.5 py-3 space-y-2.5 animate-fade-in"
                  style={{
                    backgroundColor: 'var(--plan-card)',
                    borderColor: 'var(--plan-border)',
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <CloudOff
                      size={16}
                      className="mt-0.5 shrink-0"
                      style={{ color: 'var(--plan-muted)' }}
                      aria-hidden="true"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[13px] font-bold">
                        {confirmedOffline ? "You're offline" : "Couldn't load chapters"}
                      </p>
                      <p className="text-[12px] mt-0.5" style={{ color: 'var(--plan-muted)' }}>
                        {confirmedOffline
                          ? 'Connect to the internet to view chapters.'
                          : 'Please try again.'}
                      </p>
                    </div>
                    {onRetryManifest && (
                      <button
                        type="button"
                        onClick={() => {
                          reconnectTriedForIdRef.current = manifest.id;
                          onRetryManifest();
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl text-[12px] font-bold shrink-0 transition active:scale-95 relative before:content-[''] before:absolute before:-inset-1"
                        style={{
                          backgroundColor: 'var(--plan-accent)',
                          color: 'var(--plan-accent-text)',
                        }}
                      >
                        Retry
                      </button>
                    )}
                  </div>

                  {confirmedOffline && (
                    <div
                      className="pt-2.5 border-t flex items-center gap-2 text-[11.5px]"
                      style={{
                        borderColor: 'var(--plan-border)',
                        color: 'var(--plan-muted)',
                      }}
                    >
                      <Download size={13} className="shrink-0" aria-hidden="true" />
                      <span>Download this book when you're online to read it anytime.</span>
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2">
                {isFetchingManifest &&
                  ['62%', '78%', '54%', '70%', '60%']
                    .slice(0, Math.min(Math.max(manifest.chapterCount || 5, 3), 5))
                    .map((barW, i) => (
                      <div
                        key={`toc-skel-${i}`}
                        className="fc-shimmer-card w-full rounded-2xl border p-3 flex items-center gap-3"
                        style={{
                          backgroundColor: 'var(--plan-card)',
                          borderColor: 'var(--plan-border)',
                        }}
                      >
                        <span
                          className="w-[30px] h-[30px] rounded-full shrink-0"
                          style={{ backgroundColor: 'var(--plan-track)' }}
                        />
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <div
                            className="h-3.5 rounded-full"
                            style={{ width: barW, backgroundColor: 'var(--plan-track)' }}
                          />
                          <div
                            className="h-2.5 rounded-full w-16"
                            style={{ backgroundColor: 'var(--plan-track)', opacity: 0.7 }}
                          />
                        </div>
                      </div>
                    ))}
                {chapters.map((ch) => {
                  const isDone = isFinished || completedSet.has(ch.chapterNo);
                  const isCurrent = Boolean(normProg && !isFinished && ch.chapterNo === resumeCh);
                  const isChapterBlocked = !isOnline && !isChapterLocallyReadable(ch.chapterNo);
                  return (
                    <button
                      key={ch.chapterNo}
                      type="button"
                      disabled={isChapterBlocked}
                      aria-label={
                        isChapterBlocked
                          ? `${ch.title} — Connect to read this chapter`
                          : ch.title
                      }
                      onClick={() => {
                        if (isChapterBlocked) return;
                        onOpenChapter(ch);
                      }}
                      className={`w-full min-h-[56px] rounded-2xl border p-3 flex items-center gap-3 text-left transition ${
                        isChapterBlocked ? 'opacity-65 cursor-not-allowed' : 'active:scale-[0.99]'
                      }`}
                      style={
                        isCurrent && !isChapterBlocked
                          ? {
                              backgroundColor: 'var(--plan-accent-soft)',
                              borderColor: 'var(--plan-accent)',
                            }
                          : {
                              backgroundColor: 'var(--plan-card)',
                              borderColor: 'var(--plan-border)',
                            }
                      }
                    >
                      <span
                        className="w-[30px] h-[30px] rounded-full text-[12px] font-bold flex items-center justify-center shrink-0"
                        style={
                          isCurrent && !isChapterBlocked
                            ? {
                                backgroundColor: 'var(--plan-accent)',
                                color: 'var(--plan-accent-text)',
                              }
                            : isDone
                              ? {
                                  backgroundColor: 'var(--plan-accent-soft)',
                                  color: 'var(--plan-accent)',
                                }
                              : {
                                  backgroundColor: 'var(--plan-tint)',
                                  color: 'var(--plan-muted)',
                                }
                        }
                      >
                        {isDone ? <Check size={14} strokeWidth={2.5} aria-hidden="true" /> : ch.chapterNo}
                      </span>

                      <div className="flex-1 min-w-0">
                        <p className="font-serif text-[16px] font-bold leading-snug truncate">
                          {ch.title}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                          <span className="text-[11.5px]" style={{ color: 'var(--plan-muted)' }}>
                            {isChapterBlocked
                              ? 'Connect to read this chapter'
                              : `${ch.readMinutes || 1} min read`}
                          </span>
                          {isCurrent && !isChapterBlocked && (
                            <span
                              className="px-2 py-0.5 rounded-full text-[10px] font-bold"
                              style={{
                                backgroundColor: 'var(--plan-accent)',
                                color: 'var(--plan-accent-text)',
                              }}
                            >
                              Reading now
                            </span>
                          )}
                        </div>
                      </div>

                      {isChapterBlocked ? (
                        <WifiOff size={15} style={{ color: 'var(--plan-muted)' }} className="shrink-0" aria-hidden="true" />
                      ) : (
                        <ChevronRight size={16} style={{ color: 'var(--plan-muted)' }} className="shrink-0" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* About the Author */}
            <section
              className="pt-4 mt-2 border-t"
              style={{ borderColor: 'var(--plan-border)' }}
            >
              <h3 className="text-[13.5px] font-bold mb-1">About the author</h3>
              <p className="text-[12.5px] leading-relaxed" style={{ color: 'var(--plan-muted)' }}>
                {manifest.author} · {activeLangLabel} Edition
              </p>
            </section>
          </div>
        </div>
      </div>

      {/* Sticky Bottom Action Bar (Only shown once inline CTA scrolls out of view) */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-30 border-t backdrop-blur-md transition-all duration-200 ${
          showStickyBar
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{
          backgroundColor: 'color-mix(in srgb, var(--plan-canvas) 92%, transparent)',
          borderColor: 'var(--plan-border)',
          paddingTop: '0.6rem',
          paddingLeft: '0.9rem',
          paddingRight: '0.9rem',
          paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom, 0px))',
        }}
      >
        {showMenu && (
          <div
            className="max-w-lg mx-auto mb-2 rounded-2xl border p-2 shadow-xl space-y-1"
            style={{
              backgroundColor: 'var(--plan-card)',
              borderColor: 'var(--plan-border)',
            }}
          >
            <button
              type="button"
              disabled={downloadDisabled}
              onClick={() => {
                if (downloadDisabled) return;
                setShowMenu(false);
                if (isOffline) onRemoveOffline();
                else onDownloadOffline();
              }}
              className={`w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-[12.5px] font-semibold flex items-center gap-2 ${
                downloadDisabled ? 'opacity-45 cursor-not-allowed' : ''
              }`}
              style={{ color: isOffline ? '#c2524c' : 'var(--plan-text)' }}
            >
              {isOffline ? <Trash2 size={14} aria-hidden="true" /> : <Download size={14} aria-hidden="true" />}
              <span>{isOffline ? 'Remove offline download' : 'Download all chapters'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setShowMenu(false);
                onOpenSavedTab();
              }}
              className="w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-[12.5px] font-semibold flex items-center gap-2"
            >
              <Bookmark size={14} aria-hidden="true" />
              <span>View saved notes &amp; highlights</span>
            </button>
            {normProg && (
              <button
                type="button"
                onClick={() => {
                  setShowMenu(false);
                  onReadAgain();
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-[12.5px] font-semibold flex items-center gap-2"
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>Start over from Chapter 1</span>
              </button>
            )}
          </div>
        )}

        <div className="max-w-lg mx-auto flex items-center gap-2.5">
          <button
            type="button"
            disabled={ctaDisabled}
            aria-label={stickyCtaLabel}
            onClick={() => {
              if (ctaDisabled) return;
              if (isFinished) onReadAgain();
              else onStartOrContinue(resumeCh);
            }}
            className={`flex-1 min-h-[48px] relative overflow-hidden py-3 px-4 rounded-xl text-[13.5px] font-bold flex items-center justify-center gap-2 transition ${
              ctaDisabled ? 'border cursor-not-allowed' : 'shadow active:scale-[0.99]'
            }`}
            style={
              ctaDisabled
                ? {
                    backgroundColor: 'var(--plan-tint)',
                    color: 'var(--plan-muted)',
                    borderColor: 'var(--plan-border)',
                  }
                : {
                    backgroundColor: 'var(--plan-accent)',
                    color: 'var(--plan-accent-text)',
                  }
            }
          >
            {ctaMode === 'offline' ? (
              <WifiOff size={15} aria-hidden="true" />
            ) : ctaMode === 'loading' ? (
              <Loader2 size={15} className="animate-spin shrink-0" aria-hidden="true" />
            ) : ctaMode === 'error' ? (
              <CloudOff size={15} aria-hidden="true" />
            ) : (
              <BookOpen size={15} aria-hidden="true" />
            )}
            <span>{stickyCtaLabel}</span>
            {pct > 0 && !ctaDisabled && (
              <span className="absolute left-4 right-4 bottom-[4px] h-[2.5px] rounded-full bg-black/20 overflow-hidden block">
                <span
                  className="block h-full rounded-full"
                  style={{
                    width: `${pct}%`,
                    backgroundColor: 'var(--plan-accent-text)',
                    opacity: 0.85,
                  }}
                />
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label="More book actions"
            onClick={() => setShowMenu((v) => !v)}
            className="w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 transition active:scale-95"
            style={{
              backgroundColor: 'var(--plan-tint)',
              borderColor: 'var(--plan-border)',
              color: 'var(--plan-text)',
            }}
          >
            <MoreVertical size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};

export default BookDetailsView;
