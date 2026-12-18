import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, ChevronLeft, Clock, Search, X } from 'lucide-react';
import {
  BIBLE_BOOKS,
  BOOKS_BY_OSIS,
  getRecentBibleRefs,
  loadBibleBook,
  parseBibleReference,
} from './bibleStorage';

/**
 * Two-pane Bible Book, Chapter & Verse Picker ("Go to Scripture"):
 * - Top (.fc-hero): Title, search/shorthand jump, horizontal Recent pills, and full-width OT/NT switch
 * - Left pane: Clean selectable book list with active checkmark pill
 * - Right pane: 4-column Chapter grid -> Verse grid (with 1-tap "Open Ch. X" option)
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
  const [testamentJumpNonce, setTestamentJumpNonce] = useState(0);

  const onCloseRef = useRef(onClose);
  const animateCloseRef = useRef(null);
  const rightModeRef = useRef(rightMode);
  const leftPaneRef = useRef(null);
  const rightPaneRef = useRef(null);
  const backdropRef = useRef(null);
  const sheetRef = useRef(null);
  const dragStateRef = useRef(null);
  const isClosingRef = useRef(false);
  const closeTimerRef = useRef(null);
  const ntDividerRef = useRef(null);
  const pendingScrollActionRef = useRef('center'); // 'center' | 'pick' | 'jump-OT' | 'jump-NT'
  const ignoreScrollSyncUntilRef = useRef(0);
  const hadSmartJumpRef = useRef(false);

  onCloseRef.current = onClose;
  rightModeRef.current = rightMode;

  const animateClose = () => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;
    const sheetEl = sheetRef.current;
    const backdropEl = backdropRef.current;
    if (sheetEl) {
      sheetEl.style.transition = 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
      sheetEl.style.transform = 'translateY(100%)';
    }
    if (backdropEl) {
      backdropEl.style.transition = 'opacity 220ms ease-out';
      backdropEl.style.opacity = '0';
    }
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null;
      isClosingRef.current = false;
      onCloseRef.current?.();
    }, 220);
  };
  animateCloseRef.current = animateClose;

  const centerInScrollPane = (paneEl, itemEl, { onlyIfOutside = false } = {}) => {
    if (!paneEl || !itemEl || paneEl.clientHeight <= 0) return;
    const paneRect = paneEl.getBoundingClientRect();
    const itemRect = itemEl.getBoundingClientRect();
    if (
      onlyIfOutside &&
      itemRect.top >= paneRect.top + 8 &&
      itemRect.bottom <= paneRect.bottom - 8
    ) {
      return;
    }
    const offsetTop = itemRect.top - paneRect.top + paneEl.scrollTop;
    const targetTop = offsetTop - paneEl.clientHeight / 2 + itemEl.offsetHeight / 2;
    paneEl.scrollTop = Math.max(0, targetTop);
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    pendingScrollActionRef.current = 'center';
    setBookFilter('');
    const initOsis = currentOsis || 'PSA';
    setDraftOsis(initOsis);
    setDraftChapter(currentChapter || 1);
    setViewTestament(BOOKS_BY_OSIS[initOsis]?.t || 'OT');
    setRightMode('ch');
    setRecentRefs(getRecentBibleRefs());
    return undefined;
  }, [isOpen, currentOsis, currentChapter]);

  const smartJump = useMemo(() => parseBibleReference(bookFilter), [bookFilter]);

  useEffect(() => {
    if (!isOpen) {
      hadSmartJumpRef.current = false;
      return undefined;
    }
    if (smartJump) {
      hadSmartJumpRef.current = true;
      pendingScrollActionRef.current = 'center';
      setDraftOsis(smartJump.osis);
      setDraftChapter(smartJump.chapter);
      setViewTestament(BOOKS_BY_OSIS[smartJump.osis]?.t || 'OT');
      setRightMode(smartJump.verse ? 'v' : 'ch');
      return undefined;
    }
    if (hadSmartJumpRef.current && !bookFilter.trim()) {
      hadSmartJumpRef.current = false;
      pendingScrollActionRef.current = 'center';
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

  // Left book list: honor explicit OT/NT jumps or keep active book centered (never fight manual scrolling)
  useEffect(() => {
    if (!isOpen) return undefined;
    const action = pendingScrollActionRef.current || 'center';
    pendingScrollActionRef.current = null;

    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const leftPane = leftPaneRef.current;
        if (!leftPane) return;

        ignoreScrollSyncUntilRef.current = Date.now() + 180;
        if (action === 'jump-OT') {
          leftPane.scrollTop = 0;
          return;
        }
        if (action === 'jump-NT') {
          const ntEl =
            ntDividerRef.current || leftPane.querySelector('[data-book-osis="MAT"]');
          if (ntEl) {
            const offset =
              ntEl.getBoundingClientRect().top -
              leftPane.getBoundingClientRect().top +
              leftPane.scrollTop;
            leftPane.scrollTop = Math.max(0, offset - 4);
          }
          return;
        }

        const bookEl = Array.from(leftPane.querySelectorAll('[data-book-osis]')).find(
          (el) => el.getAttribute('data-book-osis') === draftOsis
        );
        if (bookEl) {
          centerInScrollPane(leftPane, bookEl, { onlyIfOutside: action === 'pick' });
        } else {
          leftPane.scrollTop = 0;
        }
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [isOpen, draftOsis, smartJump?.osis, bookFilter, testamentJumpNonce]);

  // Right pane chapter centering
  useEffect(() => {
    if (!isOpen || rightMode !== 'ch') return undefined;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const rightPane = rightPaneRef.current;
        if (!rightPane) return;
        const targetCh =
          smartJump?.osis === draftOsis
            ? smartJump.chapter
            : draftOsis === currentOsis
              ? currentChapter
              : null;
        if (targetCh != null) {
          const chEl = rightPane.querySelector(`[data-chapter="${Number(targetCh)}"]`);
          centerInScrollPane(rightPane, chEl);
        } else {
          rightPane.scrollTop = 0;
        }
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [isOpen, rightMode, draftOsis, currentOsis, currentChapter, smartJump?.osis, smartJump?.chapter]);

  useEffect(() => {
    if (!isOpen || rightMode !== 'v' || loadingBook || !smartJump?.verse) return undefined;
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        const rightPane = rightPaneRef.current;
        const verseEl = rightPane?.querySelector(`[data-verse="${Number(smartJump.verse)}"]`);
        if (verseEl) {
          centerInScrollPane(rightPane, verseEl);
        }
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [isOpen, rightMode, loadingBook, draftOsis, draftChapter, smartJump?.verse]);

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

  useEffect(() => {
    if (!isOpen) {
      isClosingRef.current = false;
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      return undefined;
    }
    isClosingRef.current = false;
    const sheetEl = sheetRef.current;
    const backdropEl = backdropRef.current;
    if (sheetEl) {
      sheetEl.style.transition = 'none';
      sheetEl.style.transform = 'translateY(100%)';
    }
    if (backdropEl) {
      backdropEl.style.transition = 'none';
      backdropEl.style.opacity = '0';
    }
    const raf = requestAnimationFrame(() => {
      if (sheetRef.current) {
        sheetRef.current.style.transition = 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)';
        sheetRef.current.style.transform = 'translateY(0px)';
      }
      if (backdropRef.current) {
        backdropRef.current.style.transition = 'opacity 220ms ease-out';
        backdropRef.current.style.opacity = '1';
      }
    });
    return () => {
      cancelAnimationFrame(raf);
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverscroll = document.documentElement.style.overscrollBehavior;
    const prevBodyOverscroll = document.body.style.overscrollBehavior;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overscrollBehavior = 'none';
    document.body.style.overscrollBehavior = 'none';
    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overscrollBehavior = prevHtmlOverscroll;
      document.body.style.overscrollBehavior = prevBodyOverscroll;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onBack = (e) => {
      e.preventDefault();
      if (rightModeRef.current === 'v') setRightMode('ch');
      else animateCloseRef.current?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen]);

  const { visibleBooks, isFiltering } = useMemo(() => {
    const rawQ = bookFilter.trim().toLowerCase();
    if (!rawQ) {
      return {
        visibleBooks: BIBLE_BOOKS,
        isFiltering: false,
      };
    }

    const bookOnlyQ = smartJump
      ? rawQ.replace(/\s*\d{1,3}(?:[.:\s-]+\d{1,3})*\s*$/, '').trim()
      : rawQ;
    const tokenQ = bookOnlyQ.replace(/\s+/g, '');

    const matches = BIBLE_BOOKS.filter((b) => {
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
    });

    return { visibleBooks: matches, isFiltering: true };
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

  const switchTestament = (testament) => {
    hadSmartJumpRef.current = false;
    pendingScrollActionRef.current = testament === 'NT' ? 'jump-NT' : 'jump-OT';
    setViewTestament(testament);
    setTestamentJumpNonce((n) => n + 1);
    if (bookFilter.trim()) setBookFilter('');
  };

  const handleLeftPaneScroll = () => {
    if (isFiltering || Date.now() < ignoreScrollSyncUntilRef.current) return;
    const leftPane = leftPaneRef.current;
    const ntEl = ntDividerRef.current || leftPane?.querySelector('[data-book-osis="MAT"]');
    if (!leftPane || !ntEl) return;
    const ntRelTop = ntEl.getBoundingClientRect().top - leftPane.getBoundingClientRect().top;
    const nextTestament = ntRelTop <= leftPane.clientHeight * 0.45 ? 'NT' : 'OT';
    setViewTestament((prev) => (prev === nextTestament ? prev : nextTestament));
  };

  const handlePickBook = (b) => {
    pendingScrollActionRef.current = 'pick';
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

  const isLight =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-mode') === 'light';

  const startSheetDrag = (clientY, target) => {
    if (isClosingRef.current) return false;
    if (target?.closest('button, input, textarea, [data-no-sheet-drag="true"]')) {
      return false;
    }
    const now = performance.now();
    dragStateRef.current = {
      startY: clientY,
      lastY: clientY,
      lastTime: now,
      velocityY: 0,
      dy: 0,
    };
    if (sheetRef.current) sheetRef.current.style.transition = 'none';
    if (backdropRef.current) backdropRef.current.style.transition = 'none';
    return true;
  };

  const moveSheetDrag = (clientY) => {
    const state = dragStateRef.current;
    if (!state || isClosingRef.current) return;
    const now = performance.now();
    const dt = Math.max(1, now - state.lastTime);
    state.velocityY = (clientY - state.lastY) / dt;
    state.lastY = clientY;
    state.lastTime = now;

    const rawDy = clientY - state.startY;
    const dy = rawDy < 0 ? Math.max(-14, rawDy * 0.16) : rawDy;
    state.dy = dy;

    const sheetEl = sheetRef.current;
    const backdropEl = backdropRef.current;
    if (sheetEl) {
      sheetEl.style.transform = `translateY(${dy}px)`;
    }
    if (backdropEl) {
      const sheetH = sheetEl?.offsetHeight || 500;
      const fade = Math.max(0, Math.min(1, Math.max(0, dy) / (sheetH * 0.8)));
      backdropEl.style.opacity = String(1 - fade * 0.85);
    }
  };

  const endSheetDrag = () => {
    const state = dragStateRef.current;
    dragStateRef.current = null;
    if (!state || isClosingRef.current) return;

    const shouldClose = state.dy > 96 || (state.dy > 32 && state.velocityY > 0.35);
    if (shouldClose) {
      animateClose();
      return;
    }
    if (sheetRef.current) {
      sheetRef.current.style.transition = 'transform 240ms cubic-bezier(0.22, 1, 0.36, 1)';
      sheetRef.current.style.transform = 'translateY(0px)';
    }
    if (backdropRef.current) {
      backdropRef.current.style.transition = 'opacity 220ms ease-out';
      backdropRef.current.style.opacity = '1';
    }
  };

  const handleHeaderTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    startSheetDrag(e.touches[0].clientY, e.target);
  };

  const handleHeaderTouchMove = (e) => {
    if (!dragStateRef.current || e.touches.length !== 1) return;
    moveSheetDrag(e.touches[0].clientY);
  };

  const handleHeaderMouseDown = (e) => {
    if (e.button !== 0) return;
    if (!startSheetDrag(e.clientY, e.target)) return;
    const onMouseMove = (ev) => moveSheetDrag(ev.clientY);
    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
      endSheetDrag();
    };
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
  };

  return (
    <div
      ref={backdropRef}
      onClick={(e) => {
        if (e.target === e.currentTarget) animateClose();
      }}
      className="fixed inset-0 z-[1650] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 overscroll-none"
    >
      <div
        ref={sheetRef}
        className="w-full max-w-md fc-canvas rounded-t-[28px] sm:rounded-[28px] h-[88vh] max-h-[88vh] sm:h-[84vh] flex flex-col overflow-hidden overscroll-contain shadow-2xl border border-[var(--surface-border)] will-change-transform"
      >
        {/* Top Atmospheric Picker Header */}
        <div className="fc-hero px-4 pt-1 pb-3.5 shrink-0 space-y-2.5 border-b border-[var(--surface-border)]">
          {/* Swipe-Down Handle + Title Bar */}
          <div
            onTouchStart={handleHeaderTouchStart}
            onTouchMove={handleHeaderTouchMove}
            onTouchEnd={endSheetDrag}
            onTouchCancel={endSheetDrag}
            onMouseDown={handleHeaderMouseDown}
            style={{ touchAction: 'none' }}
            className="space-y-1.5 select-none"
          >
            {/* Drag Handle (generous touch zone around pill) */}
            <div className="flex justify-center pt-2 pb-1 cursor-grab active:cursor-grabbing">
              <span
                aria-hidden="true"
                className="w-10 h-1 rounded-full opacity-25"
                style={{
                  backgroundColor: 'var(--fc-header-text)',
                }}
              />
            </div>

            {/* Title + Close */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen
                  size={19}
                  aria-hidden="true"
                  className="text-accent-violet shrink-0"
                />
                <h2 className="text-[18px] font-extrabold tracking-tight truncate">
                  Go to Scripture
                </h2>
              </div>
              <button
                type="button"
                onClick={animateClose}
                aria-label="Close picker"
                className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 active:scale-90 transition fc-hero-subtitle"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Search Input */}
          <div className="fc-hero-control rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5">
            <Search size={15} className="fc-hero-subtitle shrink-0" aria-hidden="true" />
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
              placeholder="Find a book or verse (Jn 3 16, కీర్తనలు)"
              className="flex-1 bg-transparent text-sm focus:outline-none min-w-0"
              style={{ color: 'var(--fc-header-text)' }}
            />
            {bookFilter && (
              <button
                type="button"
                onClick={() => setBookFilter('')}
                aria-label="Clear search"
                className="fc-hero-subtitle shrink-0 p-0.5"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Direct Shorthand Jump Chip */}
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
                className="w-full px-3.5 py-2 rounded-2xl fc-accent-bg fc-hero-keep-white flex items-center justify-between gap-2 text-left shadow-sm active:scale-[0.98] transition"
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

          {/* Recent Passages Strip */}
          {recentRefs.length > 0 && (
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 [&::-webkit-scrollbar]:hidden"
              style={{ scrollbarWidth: 'none' }}
            >
              <span className="inline-flex items-center gap-1 text-xs font-medium fc-hero-subtitle shrink-0 pr-1">
                <Clock size={13} aria-hidden="true" />
                <span>Recent</span>
              </span>
              {recentRefs.map((refItem, idx) => {
                const meta = BOOKS_BY_OSIS[refItem.osis];
                if (!meta) return null;
                const label = language === 'te' ? meta.te : meta.name;
                const isFirst = idx === 0;
                return (
                  <button
                    key={`${refItem.osis}-${refItem.chapter}-${refItem.verse || 'all'}-${idx}`}
                    type="button"
                    onClick={() => {
                      onSelectLocation?.(refItem.osis, refItem.chapter, refItem.verse || null);
                      onClose?.();
                    }}
                    className="px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap shrink-0 transition active:scale-95 border"
                    style={
                      isFirst
                        ? {
                            backgroundColor: 'var(--picker-pill-bg)',
                            borderColor: 'var(--picker-pill-border)',
                            color: 'var(--picker-pill-text)',
                          }
                        : {
                            backgroundColor: 'var(--fc-header-control-fill)',
                            borderColor: 'var(--fc-header-control-outline)',
                            color: 'var(--fc-header-text)',
                          }
                    }
                  >
                    {label} {refItem.chapter}
                    {refItem.verse ? `:${refItem.verse}` : ''}
                  </button>
                );
              })}
            </div>
          )}

          {/* Full-Width Old Testament / New Testament Switch */}
          <div className="fc-hero-switch p-1 rounded-full grid grid-cols-2 gap-1 text-xs">
            {[
              { id: 'OT', label: 'Old Testament' },
              { id: 'NT', label: 'New Testament' },
            ].map((tab) => {
              const active = !isFiltering && viewTestament === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchTestament(tab.id)}
                  className="py-1.5 rounded-full text-center font-bold transition-all"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--picker-tab-bg)',
                          color: 'var(--picker-tab-text)',
                          boxShadow: isLight
                            ? '0 1px 4px rgba(22, 24, 41, 0.10)'
                            : '0 1px 4px rgba(0, 0, 0, 0.25)',
                        }
                      : {
                          color: 'var(--fc-header-muted)',
                        }
                  }
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Two-Pane Body */}
        <div className="flex-1 grid grid-cols-[44%_56%] min-h-0 fc-canvas">
          {/* Left Column: Clean Book List */}
          <div className="border-r border-[var(--surface-border)] flex flex-col min-h-0">
            <div className="px-3.5 pt-3 pb-1.5 text-xs font-bold text-text-muted shrink-0">
              {isFiltering ? 'Matches' : 'Books'}
            </div>

            <div
              ref={leftPaneRef}
              onScroll={handleLeftPaneScroll}
              className="flex-1 overflow-y-auto overscroll-contain px-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-0.5"
            >
              {visibleBooks.length === 0 ? (
                <p className="text-center text-xs text-text-muted py-8 px-2">
                  No matching books.
                </p>
              ) : (
                visibleBooks.map((b) => {
                  const isSelected = b.osis === draftOsis;
                  const isReadingCurrent = b.osis === currentOsis;
                  return (
                    <React.Fragment key={b.osis}>
                      {!isFiltering && b.osis === 'MAT' && (
                        <div
                          ref={ntDividerRef}
                          className="pt-2.5 pb-1 px-2.5 flex items-center gap-1.5"
                          aria-hidden="true"
                        >
                          <span className="text-[10px] font-bold uppercase tracking-wider text-text-muted/75 whitespace-nowrap">
                            New Testament
                          </span>
                          <div className="h-px flex-1 bg-[var(--surface-border)]" />
                        </div>
                      )}
                      <button
                        data-book-osis={b.osis}
                        type="button"
                        onClick={() => handlePickBook(b)}
                        className={`w-full rounded-xl px-2.5 py-2 text-left transition flex items-center gap-2 border ${
                          isSelected
                            ? 'border-[var(--picker-pill-border)]'
                            : 'border-transparent'
                        }`}
                        style={
                          isSelected
                            ? {
                                backgroundColor: 'var(--picker-book-bg)',
                                color: 'var(--picker-book-text)',
                              }
                            : isReadingCurrent
                              ? {
                                  backgroundColor: 'var(--surface-elevated)',
                                  color: 'var(--text-main)',
                                }
                              : { color: 'var(--text-main)' }
                        }
                      >
                        {isSelected && (
                          <span
                            aria-hidden="true"
                            className="w-[3px] h-4 rounded-full shrink-0"
                            style={{ backgroundColor: 'var(--accent-violet)' }}
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-[14px] truncate leading-snug ${
                              isSelected ? 'font-bold' : 'font-medium'
                            }`}
                          >
                            {language === 'te' ? b.te : b.name}
                          </p>
                          {language === 'te' && (
                            <p
                              className="text-[11px] truncate mt-0.5"
                              style={{ opacity: isSelected ? 0.85 : 0.6 }}
                            >
                              {b.name}
                            </p>
                          )}
                        </div>
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Chapters & Verses */}
          <div className="flex flex-col min-h-0">
            {rightMode === 'ch' ? (
              <>
                <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
                  <p className="text-sm font-extrabold text-text-main truncate">
                    {selectedBookLabel}
                  </p>
                  <span className="text-xs font-medium text-text-muted shrink-0">
                    {selectedBookMeta?.ch || 1}{' '}
                    {(selectedBookMeta?.ch || 1) === 1 ? 'chapter' : 'chapters'}
                  </span>
                </div>

                <div
                  ref={rightPaneRef}
                  className="flex-1 overflow-y-auto overscroll-contain px-3.5 pb-[max(1.25rem,env(safe-area-inset-bottom))] grid grid-cols-4 gap-2 content-start"
                >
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
                        data-chapter={chNum}
                        type="button"
                        onClick={() => handlePickChapter(chNum)}
                        className="min-h-[44px] rounded-xl text-sm font-bold transition active:scale-95"
                        style={
                          isActive
                            ? {
                                backgroundColor: 'var(--picker-active-bg)',
                                color: 'var(--picker-active-text)',
                                fontWeight: 800,
                                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.18)',
                              }
                            : {
                                backgroundColor: 'var(--picker-tile-bg)',
                                color: 'var(--picker-tile-text)',
                              }
                        }
                      >
                        {chNum}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : (
              <>
                <div className="px-3 pt-2.5 pb-2 border-b border-[var(--surface-border)] flex items-center justify-between gap-1.5 shrink-0">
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
                    className="px-3 py-1.5 rounded-full text-[11px] font-bold shrink-0 active:scale-95"
                    style={{
                      backgroundColor: 'var(--picker-active-bg)',
                      color: 'var(--picker-active-text)',
                    }}
                  >
                    Open Ch. {draftChapter}
                  </button>
                </div>

                <div ref={rightPaneRef} className="flex-1 overflow-y-auto overscroll-contain px-3.5 py-3">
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
                        className="px-4 py-2 rounded-full text-xs font-bold"
                        style={{
                          backgroundColor: 'var(--picker-active-bg)',
                          color: 'var(--picker-active-text)',
                        }}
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
                            data-verse={n}
                            type="button"
                            onClick={() => handlePickVerse(vNum)}
                            className="min-h-[44px] rounded-xl text-sm font-bold transition active:scale-95"
                            style={
                              isSmartVerse
                                ? {
                                    backgroundColor: 'var(--picker-active-bg)',
                                    color: 'var(--picker-active-text)',
                                    fontWeight: 800,
                                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.18)',
                                  }
                                : {
                                    backgroundColor: 'var(--picker-tile-bg)',
                                    color: 'var(--picker-tile-text)',
                                  }
                            }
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
