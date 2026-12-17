import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronRight,
  Download,
  Edit3,
  MoreVertical,
  RotateCcw,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import BookCover, { formatBookSize } from './BookCover';
import MyBooksEmptyState from './MyBooksEmptyState';
import SavedEmptyState from './SavedEmptyState';
import FinishedEmptyState from './FinishedEmptyState';
import {
  computeBookProgressPct,
  normalizeBookProgress,
} from './literatureStudyStorage';

const HIGHLIGHT_SWATCH = {
  gold: '#ddb36a',
  yellow: '#ddb36a',
  mint: '#5fa87c',
  green: '#4b7c54',
  sky: '#5ba0d0',
  blue: '#4a86d6',
  rose: '#d47492',
  pink: '#be6084',
  purple: '#9b7fd1',
};

const formatShortDate = (ts) => {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
};

const LiteratureDashboardView = ({
  books,
  catalogWorks,
  supportedLanguages,
  categories,
  featuredWorkIds,
  activeTab,
  onTabChange,
  savedBooksMap,
  progressMap,
  offlineMap,
  litHighlights,
  litBookmarks,
  litNotes,
  getBookLangLabel,
  normalizeLangCode,
  onToggleSaveBook,
  onOpenBook,
  onResumeChapter,
  onJumpToPassage,
  onReadAgain,
  onDownloadOffline,
  onRemoveOffline,
  onRemoveHighlight,
  onRemoveBookmark,
  onUpdateNote,
  onClose,
}) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [langFilter, setLangFilter] = useState('all');
  const [catFilter, setCatFilter] = useState('All');
  const [savedFilter, setSavedFilter] = useState('All');
  const [showAllActive, setShowAllActive] = useState(false);
  const [manageOffline, setManageOffline] = useState(false);
  const [confirmRemoveId, setConfirmRemoveId] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [editingNoteKey, setEditingNoteKey] = useState(null);
  const [editingNoteText, setEditingNoteText] = useState('');
  const searchInputRef = useRef(null);

  const toggleSearchDrawer = () => {
    setSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => searchInputRef.current?.focus?.(), 80);
      } else {
        setSearchQuery('');
      }
      return next;
    });
  };

  /* ---------------- Explore Filtering ---------------- */
  const qLower = searchQuery.trim().toLowerCase();

  const featuredWork = useMemo(() => {
    if (!catalogWorks.length) return null;
    for (const fid of featuredWorkIds || []) {
      const match = catalogWorks.find(
        (w) => w.workKey === fid || w.editions.some((e) => e.id === fid || e.featured)
      );
      if (match) return match;
    }
    return (
      catalogWorks.find((w) => w.editions.some((e) => e.featured)) || catalogWorks[0]
    );
  }, [catalogWorks, featuredWorkIds]);

  const featuredBook = useMemo(() => {
    if (!featuredWork) return null;
    if (langFilter !== 'all') {
      return (
        featuredWork.editions.find((e) => normalizeLangCode(e.language) === langFilter) ||
        featuredWork.editions[0]
      );
    }
    return featuredWork.editions[0];
  }, [featuredWork, langFilter, normalizeLangCode]);

  const visibleExploreWorks = useMemo(() => {
    return catalogWorks
      .map((w) => {
        const editionsMatchingSearch = w.editions.filter((ed) => {
          if (langFilter !== 'all' && normalizeLangCode(ed.language) !== langFilter) {
            return false;
          }
          if (catFilter !== 'All' && (ed.category || 'Christian Living') !== catFilter) {
            return false;
          }
          if (qLower) {
            const allTitles = w.editions.map((x) => x.title).join(' ');
            const hay = `${ed.title} ${allTitles} ${ed.author || ''} ${ed.category || ''}`.toLowerCase();
            if (!hay.includes(qLower)) return false;
          }
          return true;
        });

        if (!editionsMatchingSearch.length) return null;

        // Prefer user's active/saved edition in All languages view, else first matching
        const preferred =
          langFilter === 'all'
            ? editionsMatchingSearch.find((e) => progressMap[e.id] || savedBooksMap[e.id]) ||
              editionsMatchingSearch[0]
            : editionsMatchingSearch[0];

        return { ...w, primaryBook: preferred };
      })
      .filter(Boolean);
  }, [catalogWorks, langFilter, catFilter, qLower, progressMap, savedBooksMap, normalizeLangCode]);

  const isFilteringExplore = Boolean(qLower) || langFilter !== 'all' || catFilter !== 'All';
  const showFeaturedHero = Boolean(featuredBook && !isFilteringExplore);

  /* ---------------- My Books / Active / Offline / Finished ---------------- */
  const activeEditions = useMemo(() => {
    const out = [];
    for (const b of books) {
      const prog = normalizeBookProgress(progressMap[b.id]);
      if (!prog || prog.finishedAt) continue;
      const pct = computeBookProgressPct(prog, b.chapterCount || 1);
      if (pct <= 0 && !prog.lastReadAt) continue;
      out.push({ book: b, prog, pct });
    }
    return out.sort((a, b) => (b.prog.lastReadAt || 0) - (a.prog.lastReadAt || 0));
  }, [books, progressMap]);

  const offlineEditions = useMemo(() => {
    const out = [];
    for (const b of books) {
      const off = offlineMap[b.id];
      if (!off) continue;
      const prog = normalizeBookProgress(progressMap[b.id]);
      const pct = prog ? computeBookProgressPct(prog, b.chapterCount || 1) : 0;
      const bytes = Number(off.sizeBytes || b.downloadSizeBytes || b.sizeBytes || 0);
      out.push({ book: b, off, prog, pct, bytes });
    }
    return out.sort((a, b) => (b.off.savedAt || 0) - (a.off.savedAt || 0));
  }, [books, offlineMap, progressMap]);

  const totalOfflineBytes = useMemo(
    () => offlineEditions.reduce((sum, item) => sum + (item.bytes || 0), 0),
    [offlineEditions]
  );

  const finishedEditions = useMemo(() => {
    const out = [];
    for (const b of books) {
      const prog = normalizeBookProgress(progressMap[b.id]);
      if (!prog) continue;
      const hasFinished = Boolean(prog.finishedAt) || (prog.completionHistory?.length || 0) > 0;
      if (!hasFinished) continue;
      const finishedTs =
        prog.finishedAt || prog.completionHistory[prog.completionHistory.length - 1] || prog.lastReadAt;
      out.push({ book: b, prog, finishedTs });
    }
    return out.sort((a, b) => (b.finishedTs || 0) - (a.finishedTs || 0));
  }, [books, progressMap]);

  /* ---------------- Saved Collection ---------------- */
  const savedBookList = useMemo(
    () => books.filter((b) => Boolean(savedBooksMap[b.id])),
    [books, savedBooksMap]
  );

  const savedAnnotations = useMemo(() => {
    const items = [];
    const seenKeys = new Set();
    const resolveHlColor = (k) => {
      const entry = litHighlights?.[k];
      if (!entry) return null;
      return typeof entry === 'string' ? entry : entry.color || null;
    };

    for (const n of Object.values(litNotes || {})) {
      seenKeys.add(n.key);
      items.push({
        id: `note-${n.key}`,
        kind: 'note',
        key: n.key,
        bookId: n.bookId,
        bookTitle: n.bookTitle,
        chapterNo: n.chapterNo,
        chapterTitle: n.chapterTitle,
        blockIndex: n.blockIndex,
        ref: n.ref,
        text: n.text,
        excerpt: n.excerpt,
        hlColor: resolveHlColor(n.key),
        ts: n.updatedAt || 0,
      });
    }

    for (const bm of Object.values(litBookmarks || {})) {
      if (seenKeys.has(bm.key)) continue;
      seenKeys.add(bm.key);
      items.push({
        id: `bm-${bm.key}`,
        kind: 'highlight',
        key: bm.key,
        bookId: bm.bookId,
        bookTitle: bm.bookTitle,
        chapterNo: bm.chapterNo,
        chapterTitle: bm.chapterTitle,
        blockIndex: bm.blockIndex,
        ref: bm.ref,
        text: bm.excerpt,
        hlColor: resolveHlColor(bm.key) || 'gold',
        ts: bm.savedAt || 0,
      });
    }

    for (const [k, raw] of Object.entries(litHighlights || {})) {
      if (!raw || typeof raw !== 'object' || !raw.exactText) continue;
      const itemKey = raw.id || k;
      if (seenKeys.has(itemKey)) continue;
      seenKeys.add(itemKey);
      items.push({
        id: `hl-${itemKey}`,
        kind: 'highlight',
        key: itemKey,
        bookId: raw.bookId,
        bookTitle: raw.bookTitle,
        chapterNo: raw.chapterNo,
        chapterTitle: raw.chapterTitle,
        blockIndex: raw.blockIndex,
        ref: raw.ref,
        text: raw.exactText,
        hlColor: raw.color || 'gold',
        status: raw.status || 'active',
        ts: raw.updatedAt || raw.createdAt || 0,
      });
    }

    return items.sort((a, b) => b.ts - a.ts);
  }, [litNotes, litBookmarks, litHighlights]);

  const totalSavedItems = savedBookList.length + savedAnnotations.length;

  /* ---------------- Shared Cover Tile (Cover-First, No Outer Box) ---------------- */
  const renderCoverTile = (book, subtitleLangText) => {
    const isSaved = Boolean(savedBooksMap[book.id]);
    return (
      <div
        key={book.id}
        role="button"
        tabIndex={0}
        onClick={() => onOpenBook(book)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenBook(book);
          }
        }}
        className="flex flex-col text-left cursor-pointer group focus:outline-none"
      >
        <div
          className="relative w-full aspect-[2/3] rounded-[9px] overflow-hidden transition-transform duration-150 group-active:scale-[0.98]"
          style={{
            backgroundColor: 'var(--plan-tint)',
            boxShadow: '0 6px 16px rgba(18, 16, 13, 0.18)',
          }}
        >
          <BookCover book={book} useThumb={false} className="w-full h-full" iconSize={20} />
          <button
            type="button"
            aria-label={isSaved ? `Remove ${book.title} bookmark` : `Bookmark ${book.title}`}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSaveBook(book);
            }}
            className="absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center border backdrop-blur-md transition active:scale-90"
            style={{
              backgroundColor: 'rgba(20, 22, 20, 0.68)',
              borderColor: isSaved ? 'rgba(221, 179, 106, 0.7)' : 'rgba(255, 255, 255, 0.24)',
              color: isSaved ? '#ddb36a' : '#ffffff',
            }}
          >
            <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
        <h3 className="font-serif text-[15.5px] font-bold leading-snug mt-2 line-clamp-2">
          {book.title}
        </h3>
        <p className="text-[12px] truncate mt-0.5" style={{ color: 'var(--plan-muted)' }}>
          {book.author}
        </p>
        <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--plan-muted)' }}>
          {subtitleLangText}
        </p>
      </div>
    );
  };

  return (
    <div
      className="w-full h-full flex flex-col overflow-hidden"
      style={{ backgroundColor: 'var(--plan-canvas)', color: 'var(--plan-text)' }}
    >
      {/* Compact Sticky Header matching Reading Plans */}
      <header
        className="px-4 pb-2.5 shrink-0 border-b"
        style={{
          paddingTop: 'calc(0.65rem + env(safe-area-inset-top, 0px))',
          backgroundColor: 'var(--plan-canvas)',
          borderColor: 'var(--plan-border)',
        }}
      >
        <div className="max-w-lg mx-auto">
          <div className="flex items-center justify-between h-10">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={onClose}
                aria-label="Back to Discover"
                className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition active:scale-95"
                style={{
                  backgroundColor: 'var(--plan-card)',
                  borderColor: 'var(--plan-border)',
                  color: 'var(--plan-text)',
                }}
              >
                <ArrowLeft size={17} />
              </button>
              <h1 className="font-serif text-[24px] font-bold tracking-tight leading-none truncate">
                Literature
              </h1>
            </div>

            <button
              type="button"
              onClick={toggleSearchDrawer}
              aria-label="Search books"
              aria-expanded={searchOpen}
              className="w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition active:scale-95"
              style={
                searchOpen
                  ? {
                      backgroundColor: 'var(--plan-accent)',
                      borderColor: 'var(--plan-accent)',
                      color: 'var(--plan-accent-text)',
                    }
                  : {
                      backgroundColor: 'var(--plan-card)',
                      borderColor: 'var(--plan-border)',
                      color: 'var(--plan-text)',
                    }
              }
            >
              {searchOpen ? <X size={16} /> : <Search size={16} />}
            </button>
          </div>

          {/* Collapsible Search Drawer */}
          {searchOpen && (
            <div className="mt-2.5">
              <div
                className="flex items-center gap-2 rounded-xl border px-3 py-2"
                style={{
                  backgroundColor: 'var(--plan-card)',
                  borderColor: 'var(--plan-border)',
                }}
              >
                <Search size={14} style={{ color: 'var(--plan-muted)' }} className="shrink-0" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (activeTab !== 'explore') onTabChange('explore');
                  }}
                  placeholder="Search titles, authors, categories..."
                  className="w-full bg-transparent text-[13px] outline-none"
                  style={{ color: 'var(--plan-text)' }}
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Clear search"
                    style={{ color: 'var(--plan-muted)' }}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* 4 Compact Pill Tabs */}
          <div
            role="tablist"
            aria-label="Literature sections"
            className="grid grid-cols-4 gap-1.5 pt-2.5"
          >
            {[
              { id: 'mybooks', label: 'My Books' },
              { id: 'explore', label: 'Explore' },
              { id: 'saved', label: 'Saved' },
              { id: 'finished', label: 'Finished' },
            ].map((t) => {
              const active = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onTabChange(t.id)}
                  className="py-[7px] px-1 rounded-full text-[12px] font-semibold border whitespace-nowrap truncate text-center transition active:scale-[0.98]"
                  style={
                    active
                      ? {
                          backgroundColor: 'var(--plan-pill-bg)',
                          color: 'var(--plan-pill-text)',
                          borderColor: 'var(--plan-pill-bg)',
                        }
                      : {
                          backgroundColor: 'var(--plan-card)',
                          color: 'var(--plan-muted)',
                          borderColor: 'var(--plan-border)',
                        }
                  }
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Scrollable Content Body */}
      <main
        className="flex-1 overflow-y-auto px-4 pt-3.5 no-scrollbar"
        style={{ paddingBottom: 'calc(2.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="max-w-lg mx-auto">
          {/* -------------------- EXPLORE TAB -------------------- */}
          {activeTab === 'explore' && (
            <div className="space-y-4">
              {showFeaturedHero && featuredBook && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenBook(featuredBook)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenBook(featuredBook);
                    }
                  }}
                  className="relative rounded-[18px] p-3.5 text-white flex items-center gap-3.5 cursor-pointer border"
                  style={{
                    backgroundColor: '#242a24',
                    borderColor: 'rgba(255,255,255,0.08)',
                    boxShadow: '0 6px 20px rgba(0, 0, 0, 0.16)',
                  }}
                >
                  <div className="w-[88px] aspect-[2/3] rounded-[7px] overflow-hidden shrink-0 shadow-lg border border-white/15">
                    <BookCover book={featuredBook} useThumb={false} className="w-full h-full" iconSize={18} />
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col items-start gap-1">
                    <span
                      className="text-[10px] font-bold uppercase tracking-[0.09em]"
                      style={{ color: '#ddb36a' }}
                    >
                      Featured Book
                    </span>
                    <h2 className="font-serif text-[20px] font-bold leading-tight text-white pr-7">
                      {featuredBook.title}
                    </h2>
                    <p className="text-[12px] text-white/75 truncate max-w-full">
                      {featuredBook.author}
                    </p>
                    <p className="text-[11px] text-white/60">
                      {featuredWork.editions.map((e) => getBookLangLabel(e)).join(' · ')}
                    </p>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenBook(featuredBook);
                      }}
                      className="mt-1.5 px-4 py-2 rounded-full text-[12px] font-bold transition active:scale-95"
                      style={{ backgroundColor: '#ddb36a', color: '#1c1917' }}
                    >
                      Explore book →
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-label={savedBooksMap[featuredBook.id] ? 'Remove featured bookmark' : 'Bookmark featured book'}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSaveBook(featuredBook);
                    }}
                    className="absolute top-3 right-3 w-8 h-8 rounded-full flex items-center justify-center transition active:scale-90"
                    style={{ color: savedBooksMap[featuredBook.id] ? '#ddb36a' : 'rgba(255,255,255,0.82)' }}
                  >
                    <Bookmark
                      size={16}
                      fill={savedBooksMap[featuredBook.id] ? 'currentColor' : 'none'}
                    />
                  </button>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <h2 className="font-serif text-[19px] font-bold">
                    {qLower ? `Results (${visibleExploreWorks.length})` : 'Explore books'}
                  </h2>

                  {supportedLanguages.length > 0 && (
                    <select
                      aria-label="Filter by language"
                      value={langFilter}
                      onChange={(e) => setLangFilter(e.target.value)}
                      className="text-[12.5px] font-semibold bg-transparent outline-none cursor-pointer pr-1"
                      style={{ color: 'var(--plan-muted)' }}
                    >
                      <option value="all" style={{ backgroundColor: 'var(--plan-card)', color: 'var(--plan-text)' }}>
                        All languages
                      </option>
                      {supportedLanguages.map((lang) => (
                        <option
                          key={lang.code}
                          value={lang.code}
                          style={{ backgroundColor: 'var(--plan-card)', color: 'var(--plan-text)' }}
                        >
                          {lang.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                {/* Horizontally Scrollable Category Chips */}
                <div className="flex gap-1.5 overflow-x-auto pb-3.5 no-scrollbar">
                  {['All', ...categories].map((cat) => {
                    const active = catFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setCatFilter(cat)}
                        className="px-3.5 py-1.5 rounded-full text-[12px] font-medium border whitespace-nowrap shrink-0 transition"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--plan-accent)',
                                borderColor: 'var(--plan-accent)',
                                color: 'var(--plan-accent-text)',
                                fontWeight: 600,
                              }
                            : {
                                backgroundColor: 'var(--plan-card)',
                                borderColor: 'var(--plan-border)',
                                color: 'var(--plan-text)',
                              }
                        }
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>

                {visibleExploreWorks.length === 0 ? (
                  <div
                    className="rounded-2xl border border-dashed p-7 text-center space-y-2.5"
                    style={{
                      backgroundColor: 'var(--plan-card)',
                      borderColor: 'var(--plan-border)',
                    }}
                  >
                    <p className="text-[13px]" style={{ color: 'var(--plan-muted)' }}>
                      No books match your current search or filters.
                    </p>
                    {isFilteringExplore && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setLangFilter('all');
                          setCatFilter('All');
                        }}
                        className="px-4 py-1.5 rounded-full text-[12px] font-bold"
                        style={{
                          backgroundColor: 'var(--plan-accent-soft)',
                          color: 'var(--plan-accent)',
                        }}
                      >
                        Clear filters
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-x-3.5 gap-y-5">
                    {visibleExploreWorks.map(({ editions, primaryBook }) => {
                      const langText =
                        langFilter !== 'all'
                          ? getBookLangLabel(primaryBook)
                          : editions.map((e) => getBookLangLabel(e)).join(' · ');
                      return renderCoverTile(primaryBook, langText);
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* -------------------- MY BOOKS TAB -------------------- */}
          {activeTab === 'mybooks' && (
            activeEditions.length === 0 && offlineEditions.length === 0 ? (
              <MyBooksEmptyState
                hasCompletedHistory={finishedEditions.length > 0}
                onExplore={() => onTabChange('explore')}
                onViewFinished={() => onTabChange('finished')}
              />
            ) : (
              <div className="space-y-5">
                {activeEditions.length > 0 && (
                  <section>
                    <div className="flex items-center justify-between mb-2.5">
                      <h2 className="font-serif text-[19px] font-bold">Continue reading</h2>
                      <span className="text-[12px] font-semibold" style={{ color: 'var(--plan-muted)' }}>
                        {activeEditions.length} active
                      </span>
                    </div>

                    <div className="space-y-3">
                      {/* Primary Resume Card */}
                      {(() => {
                        const { book, prog, pct } = activeEditions[0];
                        const isOff = Boolean(offlineMap[book.id]);
                        return (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => onOpenBook(book)}
                            className="rounded-2xl border p-3.5 cursor-pointer"
                            style={{
                              backgroundColor: 'var(--plan-card)',
                              borderColor: 'var(--plan-border)',
                            }}
                          >
                            <div className="flex items-center gap-3.5">
                              <div
                                className="w-16 aspect-[2/3] rounded-[7px] overflow-hidden shrink-0"
                                style={{ boxShadow: '0 6px 14px rgba(0,0,0,0.16)' }}
                              >
                                <BookCover book={book} useThumb={false} className="w-full h-full" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p
                                  className="text-[10px] font-bold uppercase tracking-wider"
                                  style={{ color: 'var(--plan-accent)' }}
                                >
                                  Chapter {prog.chapterNo} of {book.chapterCount || 1}
                                </p>
                                <h3 className="font-serif text-[17.5px] font-bold leading-snug mt-0.5 truncate">
                                  {book.title}
                                </h3>
                                <p className="text-[11.5px] mt-0.5 mb-2" style={{ color: 'var(--plan-muted)' }}>
                                  {isOff ? '✓ Downloaded · ' : ''}
                                  {getBookLangLabel(book)}
                                </p>
                                <div className="flex items-center gap-2">
                                  <div
                                    className="flex-1 h-[5px] rounded-full overflow-hidden"
                                    style={{ backgroundColor: 'var(--plan-tint)' }}
                                  >
                                    <div
                                      className="h-full rounded-full transition-[width]"
                                      style={{
                                        width: `${pct}%`,
                                        backgroundColor: 'var(--plan-accent)',
                                      }}
                                    />
                                  </div>
                                  <span className="text-[11.5px] font-bold">{pct}%</span>
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onResumeChapter(book, prog.chapterNo);
                              }}
                              className="w-full mt-3 py-2.5 rounded-xl text-[13px] font-bold transition active:scale-[0.99]"
                              style={{
                                backgroundColor: 'var(--plan-accent)',
                                color: 'var(--plan-accent-text)',
                              }}
                            >
                              Continue Chapter {prog.chapterNo} →
                            </button>
                          </div>
                        );
                      })()}

                      {/* Secondary Active Horizontal Rows */}
                      {(showAllActive ? activeEditions.slice(1) : activeEditions.slice(1, 4)).map(
                        ({ book, prog, pct }) => {
                          const isOff = Boolean(offlineMap[book.id]);
                          return (
                            <button
                              key={book.id}
                              type="button"
                              onClick={() => onResumeChapter(book, prog.chapterNo)}
                              className="w-full rounded-2xl border p-3 flex items-center gap-3 text-left transition active:scale-[0.99]"
                              style={{
                                backgroundColor: 'var(--plan-card)',
                                borderColor: 'var(--plan-border)',
                              }}
                            >
                              <div className="w-12 aspect-[2/3] rounded-[6px] overflow-hidden shrink-0">
                                <BookCover book={book} useThumb className="w-full h-full" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <p
                                  className="text-[10px] font-bold uppercase tracking-wider"
                                  style={{ color: 'var(--plan-accent)' }}
                                >
                                  Chapter {prog.chapterNo} of {book.chapterCount || 1}
                                </p>
                                <h4 className="font-serif text-[16px] font-bold truncate mt-0.5">
                                  {book.title}
                                </h4>
                                <p className="text-[11px] mb-1.5" style={{ color: 'var(--plan-muted)' }}>
                                  {isOff ? '✓ Downloaded · ' : ''}
                                  {getBookLangLabel(book)}
                                </p>
                                <div className="flex items-center gap-2">
                                  <div
                                    className="flex-1 h-1 rounded-full overflow-hidden"
                                    style={{ backgroundColor: 'var(--plan-tint)' }}
                                  >
                                    <div
                                      className="h-full rounded-full"
                                      style={{
                                        width: `${pct}%`,
                                        backgroundColor: 'var(--plan-accent)',
                                      }}
                                    />
                                  </div>
                                  <span className="text-[11px] font-bold">{pct}%</span>
                                </div>
                              </div>
                              <ChevronRight size={16} style={{ color: 'var(--plan-muted)' }} className="shrink-0" />
                            </button>
                          );
                        }
                      )}

                      {activeEditions.length > 4 && (
                        <button
                          type="button"
                          onClick={() => setShowAllActive((v) => !v)}
                          className="w-full py-2 text-[12px] font-bold"
                          style={{ color: 'var(--plan-accent)' }}
                        >
                          {showAllActive ? 'Show fewer' : `See all (${activeEditions.length})`}
                        </button>
                      )}
                    </div>
                  </section>
                )}

                {/* Compact Offline Management Section (shown only when offline books exist) */}
                {offlineEditions.length > 0 && (
                  <section>
                    <div className="flex items-center justify-between mb-1">
                      <h2 className="font-serif text-[19px] font-bold">Downloaded offline</h2>
                      <button
                        type="button"
                        onClick={() => {
                          setManageOffline((v) => !v);
                          setConfirmRemoveId(null);
                        }}
                        className="text-[12px] font-semibold"
                        style={{ color: 'var(--plan-accent)' }}
                      >
                        {manageOffline ? 'Done' : 'Manage ›'}
                      </button>
                    </div>
                    <p className="text-[11.5px] mb-3" style={{ color: 'var(--plan-muted)' }}>
                      {offlineEditions.length} {offlineEditions.length === 1 ? 'book' : 'books'}
                      {totalOfflineBytes > 0 ? ` · ${formatBookSize(totalOfflineBytes)} on device` : ''}
                    </p>

                    <div className="space-y-2.5">
                      {offlineEditions.map(({ book, prog, pct, bytes }) => {
                        const confirming = confirmRemoveId === book.id;
                        const menuOpen = openMenuId === book.id;
                        return (
                          <div
                            key={book.id}
                            className="rounded-2xl border p-2.5"
                            style={{
                              backgroundColor: 'var(--plan-card)',
                              borderColor: 'var(--plan-border)',
                            }}
                          >
                            <div
                              role="button"
                              tabIndex={0}
                              onClick={() => onOpenBook(book)}
                              className="flex items-center gap-3 cursor-pointer"
                            >
                              <div className="w-11 aspect-[2/3] rounded-[5px] overflow-hidden shrink-0">
                                <BookCover book={book} useThumb className="w-full h-full" iconSize={14} />
                              </div>
                              <div className="flex-1 min-w-0">
                                <h4 className="font-serif text-[15.5px] font-bold truncate leading-snug">
                                  {book.title}
                                </h4>
                                <p className="text-[11.5px] mt-0.5" style={{ color: 'var(--plan-muted)' }}>
                                  {getBookLangLabel(book)} · {formatBookSize(bytes)}
                                  {prog?.finishedAt ? ' · Completed' : pct > 0 ? ` · ${pct}%` : ''}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <Check size={15} style={{ color: 'var(--plan-accent)' }} />
                                {manageOffline ? (
                                  <button
                                    type="button"
                                    aria-label={`Remove ${book.title} download`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setConfirmRemoveId(confirming ? null : book.id);
                                    }}
                                    className="p-1.5 rounded-lg"
                                    style={{ color: '#c2524c' }}
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`More actions for ${book.title}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setOpenMenuId(menuOpen ? null : book.id);
                                      setConfirmRemoveId(null);
                                    }}
                                    className="p-1.5 rounded-lg"
                                    style={{ color: 'var(--plan-muted)' }}
                                  >
                                    <MoreVertical size={15} />
                                  </button>
                                )}
                              </div>
                            </div>

                            {(menuOpen || confirming) && (
                              <div
                                className="mt-2.5 pt-2.5 border-t flex items-center justify-between gap-2 text-[11.5px]"
                                style={{ borderColor: 'var(--plan-border)' }}
                              >
                                {confirming ? (
                                  <>
                                    <span style={{ color: 'var(--plan-muted)' }}>
                                      Remove offline copy? Progress &amp; notes stay safe.
                                    </span>
                                    <div className="flex items-center gap-1.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => setConfirmRemoveId(null)}
                                        className="px-2.5 py-1 rounded-lg font-semibold"
                                        style={{ backgroundColor: 'var(--plan-tint)' }}
                                      >
                                        Cancel
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          onRemoveOffline(book.id);
                                          setConfirmRemoveId(null);
                                          setOpenMenuId(null);
                                        }}
                                        className="px-2.5 py-1 rounded-lg font-bold text-white"
                                        style={{ backgroundColor: '#b5453f' }}
                                      >
                                        Remove
                                      </button>
                                    </div>
                                  </>
                                ) : (
                                  <div className="flex items-center gap-2 w-full justify-end">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setOpenMenuId(null);
                                        onDownloadOffline(book);
                                      }}
                                      className="px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1"
                                      style={{ backgroundColor: 'var(--plan-tint)' }}
                                    >
                                      <Download size={12} /> Refresh
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmRemoveId(book.id)}
                                      className="px-2.5 py-1 rounded-lg font-semibold inline-flex items-center gap-1"
                                      style={{ backgroundColor: 'rgba(181, 69, 63, 0.12)', color: '#c2524c' }}
                                    >
                                      <Trash2 size={12} /> Remove download
                                    </button>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      <div
                        className="rounded-2xl border p-3 text-[11.5px] leading-relaxed"
                        style={{
                          backgroundColor: 'var(--plan-card)',
                          borderColor: 'var(--plan-border)',
                          color: 'var(--plan-muted)',
                        }}
                      >
                        Remove downloads anytime without deleting reading progress, notes, or bookmarks.
                      </div>
                    </div>
                  </section>
                )}
              </div>
            )
          )}

          {/* -------------------- SAVED TAB -------------------- */}
          {activeTab === 'saved' && (() => {
            const highlightItems = savedAnnotations.filter((a) => a.kind === 'highlight');
            const noteItems = savedAnnotations.filter((a) => a.kind === 'note');
            const showAnnotationsList =
              savedFilter === 'All'
                ? savedAnnotations.length > 0
                : savedFilter === 'Highlights'
                  ? highlightItems.length > 0
                  : savedFilter === 'Notes'
                    ? noteItems.length > 0
                    : false;
            const showSavedBooksGrid =
              (savedFilter === 'All' || savedFilter === 'Books') && savedBookList.length > 0;

            const isAllEmpty = savedFilter === 'All' && totalSavedItems === 0;
            const isFilteredEmpty =
              savedFilter === 'Books'
                ? savedBookList.length === 0
                : savedFilter === 'Highlights'
                  ? highlightItems.length === 0
                  : savedFilter === 'Notes'
                    ? noteItems.length === 0
                    : false;

            const activeFirst = activeEditions[0] || null;
            const visibleAnnotItems =
              savedFilter === 'Highlights'
                ? highlightItems
                : savedFilter === 'Notes'
                  ? noteItems
                  : savedAnnotations;

            return (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-[19px] font-bold">Saved collection</h2>
                  {totalSavedItems > 0 && (
                    <span className="text-[12px] font-semibold" style={{ color: 'var(--plan-muted)' }}>
                      {totalSavedItems} {totalSavedItems === 1 ? 'item' : 'items'}
                    </span>
                  )}
                </div>

                <div
                  role="group"
                  aria-label="Saved content filters"
                  className="grid grid-cols-4 gap-1.5 pb-1"
                >
                  {['All', 'Books', 'Highlights', 'Notes'].map((f) => {
                    const active = savedFilter === f;
                    return (
                      <button
                        key={f}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setSavedFilter(f)}
                        className="min-h-[40px] px-2 py-1.5 rounded-full text-[12px] font-medium border whitespace-nowrap truncate text-center transition"
                        style={
                          active
                            ? {
                                backgroundColor: 'var(--plan-accent)',
                                borderColor: 'var(--plan-accent)',
                                color: 'var(--plan-accent-text)',
                                fontWeight: 600,
                              }
                            : {
                                backgroundColor: 'var(--plan-card)',
                                borderColor: 'var(--plan-border)',
                                color: 'var(--plan-text)',
                              }
                        }
                      >
                        {f}
                      </button>
                    );
                  })}
                </div>

                {(isAllEmpty || isFilteredEmpty) && (
                  <SavedEmptyState
                    filter={savedFilter}
                    hasActiveBook={Boolean(activeFirst)}
                    onExplore={() => onTabChange('explore')}
                    onContinueReading={
                      activeFirst
                        ? () => onResumeChapter(activeFirst.book, activeFirst.prog.chapterNo)
                        : undefined
                    }
                  />
                )}

                {showAnnotationsList && (
                  <div className="space-y-2.5">
                    {visibleAnnotItems.map((item) => {
                      const isNote = item.kind === 'note';
                      const barColor = isNote
                        ? '#8f74b8'
                        : HIGHLIGHT_SWATCH[item.hlColor] || '#ddb36a';
                      const isEditing = editingNoteKey === item.key;

                      return (
                        <div
                          key={item.id}
                          className="relative rounded-2xl border p-3.5 pl-4"
                          style={{
                            backgroundColor: 'var(--plan-card)',
                            borderColor: 'var(--plan-border)',
                          }}
                        >
                          <span
                            className="absolute left-0 top-2.5 bottom-2.5 w-[3.5px] rounded-full"
                            style={{ backgroundColor: barColor }}
                          />

                          <div className="flex items-center justify-between gap-2 mb-1.5">
                            <span
                              className="text-[10.5px] font-bold uppercase tracking-wider inline-flex items-center gap-1"
                              style={{ color: barColor }}
                            >
                              {isNote ? <StickyNote size={11} /> : <Sparkles size={11} />}
                              {isNote ? 'Personal Note' : 'Highlight'}
                            </span>
                            <div className="flex items-center gap-1">
                              {isNote && (
                                <button
                                  type="button"
                                  aria-label="Edit note"
                                  onClick={() => {
                                    setEditingNoteKey(isEditing ? null : item.key);
                                    setEditingNoteText(item.text || '');
                                  }}
                                  className="p-1 rounded-lg"
                                  style={{ color: 'var(--plan-muted)' }}
                                >
                                  <Edit3 size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                aria-label={isNote ? 'Delete note' : 'Remove highlight'}
                                onClick={() => {
                                  if (isNote) {
                                    onUpdateNote(item.key, '', item);
                                  } else {
                                    onRemoveBookmark(item.key);
                                    onRemoveHighlight(item.key);
                                  }
                                }}
                                className="p-1 rounded-lg"
                                style={{ color: 'var(--plan-muted)' }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          {isEditing ? (
                            <div className="space-y-2 my-1">
                              <textarea
                                rows={2}
                                value={editingNoteText}
                                onChange={(e) => setEditingNoteText(e.target.value)}
                                className="w-full rounded-xl border p-2 text-[13px] outline-none"
                                style={{
                                  backgroundColor: 'var(--plan-tint)',
                                  borderColor: 'var(--plan-border)',
                                  color: 'var(--plan-text)',
                                }}
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingNoteKey(null)}
                                  className="px-3 py-1 rounded-lg text-[11px] font-semibold"
                                  style={{ backgroundColor: 'var(--plan-tint)' }}
                                >
                                  Cancel
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onUpdateNote(item.key, editingNoteText, item);
                                    setEditingNoteKey(null);
                                  }}
                                  className="px-3 py-1 rounded-lg text-[11px] font-bold"
                                  style={{
                                    backgroundColor: 'var(--plan-accent)',
                                    color: 'var(--plan-accent-text)',
                                  }}
                                >
                                  Save
                                </button>
                              </div>
                            </div>
                          ) : (
                            <>
                              <p className="font-serif text-[15px] leading-relaxed">{item.text}</p>
                              {item.status === 'needs_review' && (
                                <p className="text-[11px] mt-1 font-medium" style={{ color: 'var(--plan-muted)' }}>
                                  Passage updated · Original quote preserved
                                </p>
                              )}
                              {isNote && item.excerpt && (
                                <p className="text-[11.5px] mt-1 line-clamp-1" style={{ color: 'var(--plan-muted)' }}>
                                  “{item.excerpt}”
                                </p>
                              )}
                            </>
                          )}

                          <div
                            className="mt-2.5 pt-2 border-t flex items-center justify-between gap-2 text-[11.5px]"
                            style={{ borderColor: 'var(--plan-border)', color: 'var(--plan-muted)' }}
                          >
                            <span className="truncate">
                              {item.bookTitle} · Chapter {item.chapterNo}
                              {item.ts ? ` · ${formatShortDate(item.ts)}` : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => onJumpToPassage(item)}
                              className="font-semibold inline-flex items-center gap-0.5 shrink-0"
                              style={{ color: 'var(--plan-accent)' }}
                            >
                              Go to passage <ArrowUpRight size={12} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {showSavedBooksGrid && (
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-serif text-[18px] font-bold">Bookmarked books</h3>
                      <span className="text-[12px] font-semibold" style={{ color: 'var(--plan-muted)' }}>
                        {savedBookList.length} saved
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-x-3.5 gap-y-5">
                      {savedBookList.map((book) => {
                        const targetWork = catalogWorks.find((w) => w.editions.some((e) => e.id === book.id));
                        const langs = targetWork
                          ? targetWork.editions.map((e) => getBookLangLabel(e)).join(' · ')
                          : getBookLangLabel(book);
                        return renderCoverTile(book, langs);
                      })}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* -------------------- FINISHED TAB -------------------- */}
          {activeTab === 'finished' && (
            <div className="space-y-4">
              {finishedEditions.length === 0 ? (
                <FinishedEmptyState
                  hasActiveBook={activeEditions.length > 0}
                  onExplore={() => onTabChange('explore')}
                  onContinueReading={
                    activeEditions[0]
                      ? () => onResumeChapter(activeEditions[0].book, activeEditions[0].prog.chapterNo)
                      : undefined
                  }
                />
              ) : (
                <>
                  <div
                    className="rounded-2xl border p-3.5"
                    style={{
                      backgroundColor: 'var(--plan-accent-soft)',
                      borderColor: 'var(--plan-border)',
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 font-bold"
                        style={{
                          backgroundColor: 'var(--plan-card)',
                          color: 'var(--plan-accent)',
                        }}
                      >
                        <Check size={16} />
                      </div>
                      <div>
                        <p className="font-serif text-[18px] font-bold">
                          {finishedEditions.length} {finishedEditions.length === 1 ? 'book' : 'books'} finished
                        </p>
                        <p className="text-[12px]" style={{ color: 'var(--plan-muted)' }}>
                          Keep growing in His Word.
                        </p>
                      </div>
                    </div>
                    <div
                      className="mt-3 pt-2.5 border-t grid grid-cols-2 text-center"
                      style={{ borderColor: 'var(--plan-border)' }}
                    >
                      <div>
                        <p className="font-serif text-[19px] font-bold">
                          {finishedEditions.reduce((s, x) => s + (x.book.chapterCount || 0), 0)}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--plan-muted)' }}>
                          Chapters completed
                        </p>
                      </div>
                      <div>
                        <p className="font-serif text-[19px] font-bold">
                          {savedAnnotations.filter((a) => finishedEditions.some((f) => f.book.id === a.bookId)).length}
                        </p>
                        <p className="text-[11px]" style={{ color: 'var(--plan-muted)' }}>
                          Saved highlights &amp; notes
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-[19px] font-bold">Completed books</h2>
                    <span className="text-[12px] font-semibold" style={{ color: 'var(--plan-muted)' }}>
                      {finishedEditions.length} finished
                    </span>
                  </div>

                  <div className="space-y-3">
                    {finishedEditions.map(({ book, finishedTs }) => (
                      <div
                        key={book.id}
                        className="rounded-2xl border p-3.5"
                        style={{
                          backgroundColor: 'var(--plan-card)',
                          borderColor: 'var(--plan-border)',
                        }}
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => onOpenBook(book)}
                          className="flex items-center gap-3.5 cursor-pointer"
                        >
                          <div className="w-16 aspect-[2/3] rounded-[7px] overflow-hidden shrink-0">
                            <BookCover book={book} useThumb={false} className="w-full h-full" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-serif text-[17.5px] font-bold leading-snug">
                              {book.title}
                            </h3>
                            <p className="text-[12px]" style={{ color: 'var(--plan-muted)' }}>
                              {book.author}
                            </p>
                            <p
                              className="text-[11.5px] font-semibold mt-1"
                              style={{ color: 'var(--plan-accent)' }}
                            >
                              ✓ Completed · {getBookLangLabel(book)}
                            </p>
                            {finishedTs > 0 && (
                              <p className="text-[11px] mt-0.5" style={{ color: 'var(--plan-muted)' }}>
                                Finished {formatShortDate(finishedTs)}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 mt-3">
                          <button
                            type="button"
                            onClick={() => onTabChange('saved')}
                            className="py-2 rounded-xl border text-[12.5px] font-semibold"
                            style={{
                              backgroundColor: 'var(--plan-tint)',
                              borderColor: 'var(--plan-border)',
                            }}
                          >
                            View notes
                          </button>
                          <button
                            type="button"
                            onClick={() => onReadAgain(book)}
                            className="py-2 rounded-xl border text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5"
                            style={{
                              backgroundColor: 'var(--plan-tint)',
                              borderColor: 'var(--plan-border)',
                            }}
                          >
                            Read again <RotateCcw size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </main>
    </div>
  );
};

export default LiteratureDashboardView;
