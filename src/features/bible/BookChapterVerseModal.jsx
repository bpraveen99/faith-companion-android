import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, Clock, Search, X } from 'lucide-react';
import {
  BIBLE_BOOKS,
  BOOKS_BY_OSIS,
  getRecentBibleRefs,
  loadBibleBook,
  parseBibleReference,
} from './bibleStorage';

/**
 * Two-pane Bible Book, Chapter & Verse Picker:
 * - Top: Book/shorthand quick jump + last 10 recent passages strip
 * - Left pane: Scrollable OT / NT distinguished books with instant OT & NT jump tabs
 * - Right pane: Chapter grid -> Verse grid (with 1-tap "Open Ch. X" option)
 */
const BookChapterVerseModal = ({
  isOpen,
  onClose,
  currentOsis,
  currentChapter,
  translationId,
  language = 'en',
  onSelectLocation,
}) => {
  const [bookFilter, setBookFilter] = useState('');
  const [draftOsis, setDraftOsis] = useState(currentOsis || 'PSA');
  const [draftChapter, setDraftChapter] = useState(currentChapter || 1);
  const [rightMode, setRightMode] = useState('ch'); // 'ch' | 'v'
  const [draftBookData, setDraftBookData] = useState(null);
  const [loadingBook, setLoadingBook] = useState(false);
  const [recentRefs, setRecentRefs] = useState([]);
  const [viewTestament, setViewTestament] = useState('OT');

  const onCloseRef = useRef(onClose);
  const rightModeRef = useRef(rightMode);
  const leftPaneRef = useRef(null);
  const rightPaneRef = useRef(null);
  const ntSectionRef = useRef(null);
  const scrollLockUntilRef = useRef(0);
  const activeBookBtnRef = useRef(null);
  const activeChapterBtnRef = useRef(null);
  const activeVerseBtnRef = useRef(null);
  const hadSmartJumpRef = useRef(false);

  onCloseRef.current = onClose;
  rightModeRef.current = rightMode;

  const centerInScrollPane = (paneEl, itemEl) => {
    if (!paneEl || !itemEl) return;
    if (paneEl === leftPaneRef.current) {
      scrollLockUntilRef.current = Date.now() + 400;
    }
    const paneRect = paneEl.getBoundingClientRect();
    const itemRect = itemEl.getBoundingClientRect();
    const offsetTop = itemRect.top - paneRect.top + paneEl.scrollTop;
    const targetTop = offsetTop - paneEl.clientHeight / 2 + itemEl.offsetHeight / 2;
    paneEl.scrollTop = Math.max(0, targetTop);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    setBookFilter('');
    const initOsis = currentOsis || 'PSA';
    setDraftOsis(initOsis);
    setDraftChapter(currentChapter || 1);
    setViewTestament(BOOKS_BY_OSIS[initOsis]?.t || 'OT');
    setRightMode('ch');
    setRecentRefs(getRecentBibleRefs());

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        centerInScrollPane(leftPaneRef.current, activeBookBtnRef.current);
        centerInScrollPane(rightPaneRef.current, activeChapterBtnRef.current);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [isOpen, currentOsis, currentChapter]);

  const smartJump = useMemo(() => parseBibleReference(bookFilter), [bookFilter]);

  // Auto-select, switch pane, and scroll/highlight when typing shorthand refs like "isa 43 1"
  useEffect(() => {
    if (!isOpen) {
      hadSmartJumpRef.current = false;
      return undefined;
    }
    if (smartJump) {
      hadSmartJumpRef.current = true;
      setDraftOsis(smartJump.osis);
      setDraftChapter(smartJump.chapter);
      setViewTestament(BOOKS_BY_OSIS[smartJump.osis]?.t || 'OT');
      setRightMode(smartJump.verse ? 'v' : 'ch');
      return undefined;
    }
    if (hadSmartJumpRef.current && !bookFilter.trim()) {
      hadSmartJumpRef.current = false;
      const initOsis = currentOsis || 'PSA';
      setDraftOsis(initOsis);
      setDraftChapter(currentChapter || 1);
      setViewTestament(BOOKS_BY_OSIS[initOsis]?.t || 'OT');
      setRightMode('ch');
    }
    return undefined;
  }, [
    isOpen,
    smartJump?.osis,
    smartJump?.chapter,
    smartJump?.verse,
    smartJump?.endVerse,
    bookFilter,
    currentOsis,
    currentChapter,
  ]);

  // Center active book & active chapter/verse cleanly on smart filter or book switch
  useEffect(() => {
    if (!isOpen) return undefined;
    const raf = requestAnimationFrame(() => {
      if (activeBookBtnRef.current) {
        centerInScrollPane(leftPaneRef.current, activeBookBtnRef.current);
      }
      if (rightMode === 'ch') {
        if (smartJump?.osis === draftOsis || draftOsis === currentOsis) {
          centerInScrollPane(rightPaneRef.current, activeChapterBtnRef.current);
        } else if (rightPaneRef.current) {
          rightPaneRef.current.scrollTop = 0;
        }
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, rightMode, draftOsis, currentOsis, smartJump?.osis, smartJump?.chapter, bookFilter]);

  // Center smart-matched verse inside the verse grid once chapter verses load
  useEffect(() => {
    if (!isOpen || rightMode !== 'v' || loadingBook || !smartJump?.verse) return undefined;
    const raf = requestAnimationFrame(() => {
      if (activeVerseBtnRef.current) {
        centerInScrollPane(rightPaneRef.current, activeVerseBtnRef.current);
      }
    });
    return () => cancelAnimationFrame(raf);
  }, [isOpen, rightMode, loadingBook, draftOsis, draftChapter, smartJump?.verse]);

  // Load selected draft book chapters so verse numbers populate reliably
  useEffect(() => {
    if (!isOpen || !draftOsis) return undefined;
    let active = true;
    setLoadingBook(true);
    loadBibleBook(translationId, draftOsis)
      .then((data) => {
        if (active) setDraftBookData(data);
      })
      .finally(() => {
        if (active) setLoadingBook(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, translationId, draftOsis]);

  // Android hardware back goes back from Verse -> Chapter before closing
  useEffect(() => {
    if (!isOpen) return undefined;
    const onBack = (e) => {
      e.preventDefault();
      if (rightModeRef.current === 'v') setRightMode('ch');
      else onCloseRef.current?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen]);

  const { otBooks, ntBooks } = useMemo(() => {
    const rawQ = bookFilter.trim().toLowerCase();
    const bookOnlyQ = smartJump
      ? rawQ.replace(/\s*\d{1,3}(?:[.:\s-]+\d{1,3})*\s*$/, '').trim()
      : rawQ;
    const tokenQ = bookOnlyQ.replace(/\s+/g, '');

    const matches = rawQ
      ? BIBLE_BOOKS.filter((b) => {
          if (smartJump?.osis === b.osis) return true;
          if (!bookOnlyQ) return false;
          const enNorm = b.name.toLowerCase().replace(/\s+/g, '');
          const teNorm = b.te.toLowerCase().replace(/\s+/g, '');
          return (
            b.name.toLowerCase().includes(bookOnlyQ) ||
            enNorm.includes(tokenQ) ||
            b.te.toLowerCase().includes(bookOnlyQ) ||
            teNorm.includes(tokenQ) ||
            b.osis.toLowerCase().includes(tokenQ) ||
            (Array.isArray(b.a) && b.a.some((alias) => alias.startsWith(tokenQ)))
          );
        })
      : BIBLE_BOOKS;
    return {
      otBooks: matches.filter((b) => b.t === 'OT'),
      ntBooks: matches.filter((b) => b.t === 'NT'),
    };
  }, [bookFilter, smartJump]);

  const verseNumbers = useMemo(() => {
    const chObj = draftBookData?.chapters?.[String(draftChapter)];
    if (!chObj || typeof chObj !== 'object') return [];
    return Object.keys(chObj).sort((a, b) => Number(a) - Number(b));
  }, [draftBookData, draftChapter]);

  if (!isOpen) return null;

  const selectedBookMeta = BOOKS_BY_OSIS[draftOsis] || BIBLE_BOOKS[0];
  const selectedBookLabel =
    language === 'te' ? selectedBookMeta?.te || selectedBookMeta?.name : selectedBookMeta?.name;

  const jumpLeftPaneTo = (testament) => {
    setViewTestament(testament);
    if (bookFilter.trim()) setBookFilter('');
    scrollLockUntilRef.current = Date.now() + 500;
    requestAnimationFrame(() => {
      const pane = leftPaneRef.current;
      if (!pane) return;
      if (testament === 'OT') {
        pane.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (ntSectionRef.current) {
        const targetTop = Math.max(0, ntSectionRef.current.offsetTop - 6);
        pane.scrollTo({ top: targetTop, behavior: 'smooth' });
      }
    });
  };

  const handleLeftPaneScroll = () => {
    if (Date.now() < scrollLockUntilRef.current) return;
    const pane = leftPaneRef.current;
    const ntEl = ntSectionRef.current;
    if (!pane || !ntEl) return;
    const midpoint = pane.scrollTop + pane.clientHeight * 0.45;
    const next = midpoint >= ntEl.offsetTop ? 'NT' : 'OT';
    setViewTestament((prev) => (prev === next ? prev : next));
  };

  const handlePickBook = (b) => {
    setDraftOsis(b.osis);
    setDraftChapter(b.osis === currentOsis ? currentChapter : 1);
    setViewTestament(b.t || 'OT');
    setRightMode('ch');
  };

  const handlePickChapter = (chNum) => {
    const hasVerses = Boolean(
      draftBookData?.chapters?.[String(chNum)] &&
        Object.keys(draftBookData.chapters[String(chNum)]).length > 0
    );
    if (!hasVerses && !loadingBook) {
      onSelectLocation?.(draftOsis, chNum, null);
      onClose?.();
      return;
    }
    setDraftChapter(chNum);
    setRightMode('v');
  };

  const handlePickVerse = (verseNum) => {
    onSelectLocation?.(draftOsis, draftChapter, verseNum ? Number(verseNum) : null);
    onClose?.();
  };

  const handleTriggerSmartJump = () => {
    if (!smartJump) return;
    onSelectLocation?.(
      smartJump.osis,
      smartJump.chapter,
      smartJump.verse || null,
      smartJump.endVerse || smartJump.verse || null
    );
    onClose?.();
  };

  const renderBookRow = (b) => {
    const isSelected = b.osis === draftOsis;
    const isReadingCurrent = b.osis === currentOsis;
    const isOT = b.t === 'OT';
    return (
      <button
        key={b.osis}
        ref={isSelected ? activeBookBtnRef : undefined}
        type="button"
        onClick={() => handlePickBook(b)}
        className={`w-full rounded-xl px-2.5 py-2.5 text-left transition flex items-center gap-2 ${
          isSelected
            ? 'fc-accent-bg shadow-sm'
            : isReadingCurrent
              ? 'fc-card ring-1 ring-[var(--accent-violet)] text-text-main'
              : 'hover:bg-[var(--surface-elevated)] text-text-main'
        }`}
      >
        <span
          className={`w-1 self-stretch rounded-full shrink-0 ${
            isSelected
              ? 'bg-white/80'
              : isOT
                ? 'bg-amber-400/75'
                : 'bg-sky-400/80'
          }`}
        />
        <div className="min-w-0 flex-1">
          <p className="text-[15px] font-bold truncate leading-snug">
            {language === 'te' ? b.te : b.name}
          </p>
          {language === 'te' && (
            <p className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-white/80' : 'text-text-muted'}`}>
              {b.name}
            </p>
          )}
        </div>
      </button>
    );
  };

  return (
    <div className="fixed inset-0 z-[1650] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-md fc-solid rounded-t-[28px] sm:rounded-[28px] h-[84vh] max-h-[86vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Top Bar: Filter + Close */}
        <div className="px-4 pt-3.5 pb-2.5 border-b border-[var(--surface-border)] space-y-2.5 shrink-0">
          <div className="flex items-center gap-2">
            <div className="flex-1 fc-card rounded-full px-3.5 py-2 flex items-center gap-2">
              <Search size={14} className="text-text-muted shrink-0" />
              <input
                type="text"
                value={bookFilter}
                onChange={(e) => setBookFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && smartJump) {
                    e.preventDefault();
                    handleTriggerSmartJump();
                  }
                }}
                placeholder="Find book or jump (Jn 3 16, కీర్తనలు)..."
                className="flex-1 bg-transparent text-xs text-text-main placeholder:text-text-muted focus:outline-none min-w-0"
              />
              {bookFilter && (
                <button
                  type="button"
                  onClick={() => setBookFilter('')}
                  className="text-text-muted shrink-0"
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full fc-card flex items-center justify-center text-text-main shrink-0"
              aria-label="Close picker"
            >
              <X size={16} />
            </button>
          </div>

          {/* Direct Shorthand Reference Suggestion ("isa 43 1" -> Jump straight there) */}
          {smartJump && (() => {
            const jBook = BOOKS_BY_OSIS[smartJump.osis];
            const jLabel = language === 'te' ? jBook?.te || jBook?.name : jBook?.name;
            const verseSuffix = smartJump.verse
              ? `:${smartJump.verse}${
                  smartJump.endVerse && smartJump.endVerse > smartJump.verse
                    ? `–${smartJump.endVerse}`
                    : ''
                }`
              : '';
            return (
              <button
                type="button"
                onClick={handleTriggerSmartJump}
                className="w-full px-3.5 py-2 rounded-2xl fc-accent-bg flex items-center justify-between gap-2 text-left shadow-sm active:scale-[0.98] transition"
              >
                <div className="min-w-0 flex items-center gap-2">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider opacity-85 shrink-0">
                    Jump
                  </span>
                  <span className="text-xs font-extrabold truncate">
                    {jLabel} {smartJump.chapter}
                    {verseSuffix}
                  </span>
                </div>
                <ArrowRight size={14} className="shrink-0" />
              </button>
            );
          })()}

          {/* Up to 10 Recent Verses / Passages (horizontally scrollable) */}
          {recentRefs.length > 0 && (
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [&::-webkit-scrollbar]:hidden"
              style={{ scrollbarWidth: 'none' }}
            >
              <span
                className="inline-flex items-center justify-center text-text-muted shrink-0 pr-0.5"
                aria-label="Recent passages"
                title="Recent passages"
              >
                <Clock size={14} />
              </span>
              {recentRefs.map((refItem, idx) => {
                const meta = BOOKS_BY_OSIS[refItem.osis];
                if (!meta) return null;
                const label = language === 'te' ? meta.te : meta.name;
                return (
                  <button
                    key={`${refItem.osis}-${refItem.chapter}-${refItem.verse || 'all'}-${idx}`}
                    type="button"
                    onClick={() => {
                      onSelectLocation?.(refItem.osis, refItem.chapter, refItem.verse || null);
                      onClose?.();
                    }}
                    className={`px-3 py-1 rounded-full text-[13px] font-bold whitespace-nowrap shrink-0 transition active:scale-95 ${
                      idx === 0
                        ? 'bg-amber-500/15 border border-amber-500/30 text-amber-600'
                        : 'fc-card text-text-main'
                    }`}
                  >
                    {label} {refItem.chapter}
                    {refItem.verse ? `:${refItem.verse}` : ''}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Two-Pane Instant Split */}
        <div className="flex-1 grid grid-cols-[46%_54%] min-h-0">
          {/* Left Column: OT / NT Distinguished Books */}
          <div className="border-r border-[var(--surface-border)] flex flex-col min-h-0 bg-[var(--surface-card)]/40">
            {/* Quick OT / NT Jump Strip */}
            <div className="grid grid-cols-2 gap-1 p-1.5 border-b border-[var(--surface-border)] shrink-0">
              <button
                type="button"
                onClick={() => jumpLeftPaneTo('OT')}
                className={`py-1.5 rounded-lg text-[14px] font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  viewTestament === 'OT'
                    ? 'bg-amber-500 text-slate-950 shadow-sm'
                    : 'fc-card text-text-muted opacity-75'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${viewTestament === 'OT' ? 'bg-slate-950/70' : 'bg-amber-400'}`} />
                OT
              </button>
              <button
                type="button"
                onClick={() => jumpLeftPaneTo('NT')}
                className={`py-1.5 rounded-lg text-[14px] font-extrabold inline-flex items-center justify-center gap-1.5 transition ${
                  viewTestament === 'NT'
                    ? 'bg-sky-400 text-slate-950 shadow-sm'
                    : 'fc-card text-text-muted opacity-75'
                }`}
              >
                <span className={`w-2 h-2 rounded-full ${viewTestament === 'NT' ? 'bg-slate-950/70' : 'bg-sky-400'}`} />
                NT
              </button>
            </div>

            <div
              ref={leftPaneRef}
              onScroll={handleLeftPaneScroll}
              className="relative flex-1 overflow-y-auto p-1.5 space-y-1"
            >
              {otBooks.length === 0 && ntBooks.length === 0 ? (
                <p className="text-center text-[11px] text-text-muted py-8 px-2">
                  No matching books.
                </p>
              ) : (
                <>
                  {otBooks.length > 0 && (
                    <div>
                      <div className="px-2 py-1 mb-1 rounded-md fc-card border-l-2 border-amber-400">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-500">
                          Old Testament
                        </span>
                      </div>
                      <div className="space-y-0.5">{otBooks.map(renderBookRow)}</div>
                    </div>
                  )}

                  {ntBooks.length > 0 && (
                    <div ref={ntSectionRef} className={otBooks.length > 0 ? 'pt-2' : ''}>
                      <div className="px-2 py-1 mb-1 rounded-md fc-card border-l-2 border-sky-400">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-400">
                          New Testament
                        </span>
                      </div>
                      <div className="space-y-0.5">{ntBooks.map(renderBookRow)}</div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Right Column: Chapters & Verses */}
          <div className="flex flex-col min-h-0">
            {rightMode === 'ch' ? (
              <>
                <div className="px-3 py-2 border-b border-[var(--surface-border)] flex items-center justify-between gap-1.5 shrink-0 min-h-[42px]">
                  <p className="text-sm font-extrabold text-text-main truncate">
                    {selectedBookLabel}
                  </p>
                  <span className="text-[11px] font-bold text-text-muted shrink-0">
                    Chapters
                  </span>
                </div>

                <div ref={rightPaneRef} className="flex-1 overflow-y-auto p-3 grid grid-cols-4 gap-2 content-start">
                  {Array.from({ length: selectedBookMeta?.ch || 1 }).map((_, idx) => {
                    const chNum = idx + 1;
                    const isSmartChapter = Boolean(
                      smartJump && smartJump.osis === draftOsis && smartJump.chapter === chNum
                    );
                    const isCurrentReading = draftOsis === currentOsis && currentChapter === chNum;
                    const isActive = isSmartChapter || (!smartJump && isCurrentReading);
                    return (
                      <button
                        key={chNum}
                        ref={isActive ? activeChapterBtnRef : undefined}
                        type="button"
                        onClick={() => handlePickChapter(chNum)}
                        className={`min-h-[44px] rounded-xl text-sm font-extrabold transition active:scale-95 ${
                          isActive
                            ? 'fc-accent-bg shadow-sm'
                            : isCurrentReading
                              ? 'fc-card ring-1 ring-[var(--accent-violet)] text-text-main'
                              : 'fc-card text-text-main hover:ring-1 hover:ring-[var(--accent-violet)]'
                        }`}
                      >
                        {chNum}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="px-3 py-2 border-b border-[var(--surface-border)] flex items-center justify-between gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setRightMode('ch')}
                    className="text-xs font-extrabold text-accent-violet inline-flex items-center gap-0.5 min-w-0"
                  >
                    <ChevronLeft size={14} className="shrink-0" />
                    <span className="truncate">
                      {selectedBookLabel} {draftChapter}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePickVerse(null)}
                    className="px-2.5 py-1.5 rounded-full fc-accent-bg text-[11px] font-bold shrink-0 active:scale-95"
                  >
                    Open Ch. {draftChapter}
                  </button>
                </div>

                <div ref={rightPaneRef} className="flex-1 overflow-y-auto p-3">
                  {loadingBook ? (
                    <p className="text-center text-xs text-text-muted py-10">Loading verses...</p>
                  ) : verseNumbers.length === 0 ? (
                    <div className="text-center py-10 space-y-3">
                      <p className="text-xs text-text-muted">
                        Verses aren&apos;t cached locally for this chapter yet.
                      </p>
                      <button
                        type="button"
                        onClick={() => handlePickVerse(null)}
                        className="px-3.5 py-2 rounded-full fc-accent-bg text-xs font-bold"
                      >
                        Open {selectedBookLabel} {draftChapter}
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 gap-2">
                      {verseNumbers.map((vNum) => {
                        const n = Number(vNum);
                        const isSmartVerse = Boolean(
                          smartJump &&
                            smartJump.osis === draftOsis &&
                            smartJump.chapter === draftChapter &&
                            smartJump.verse &&
                            n >= smartJump.verse &&
                            n <= (smartJump.endVerse || smartJump.verse)
                        );
                        return (
                          <button
                            key={vNum}
                            ref={n === smartJump?.verse ? activeVerseBtnRef : undefined}
                            type="button"
                            onClick={() => handlePickVerse(vNum)}
                            className={`min-h-[44px] rounded-xl text-sm font-extrabold transition active:scale-95 ${
                              isSmartVerse
                                ? 'fc-accent-bg shadow-sm ring-2 ring-[var(--accent-glow)]'
                                : 'fc-card text-text-main hover:ring-1 hover:ring-[var(--accent-violet)]'
                            }`}
                          >
                            {vNum}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BookChapterVerseModal;
