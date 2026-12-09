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
  loadBibleBook,
  getLoadedBooksSnapshot,
  getVerseHighlights,
  setVerseHighlight,
  getVerseNotes,
  saveVerseNote,
  getBibleCollections,
  saveBibleCollections,
  getBiblePrefs,
  saveBiblePrefs,
} from './bibleStorage';
import VersionPickerModal from './VersionPickerModal';
import VerseExportSheet from './VerseExportSheet';
import MemoryTrainerModal from './MemoryTrainerModal';

const HIGHLIGHT_CLASSES = {
  gold: 'bg-amber-400/20 border-l-2 border-amber-400 pl-2.5 rounded-r-xl',
  mint: 'bg-emerald-400/18 border-l-2 border-emerald-400 pl-2.5 rounded-r-xl',
  sky: 'bg-sky-400/18 border-l-2 border-sky-400 pl-2.5 rounded-r-xl',
  rose: 'bg-rose-400/18 border-l-2 border-rose-400 pl-2.5 rounded-r-xl',
};

/**
 * Full Standalone Bible Reader Tab:
 * - Split 66-book online/offline JSON reader (KJV, NKJV, Telugu BSI)
 * - Compare any 2 versions side-by-side / interleaved
 * - Web Worker full-text keyword search + shorthand ref jump ("jn 3 16")
 * - Highlights, Notes, My Collections, .pptx Church Slide export & Memory Verse Trainer
 */
const BibleTab = ({ externalRefJump = null, onConsumeRefJump }) => {
  const [prefs, setPrefs] = useState(() => getBiblePrefs());
  const [translations, setTranslations] = useState(DEFAULT_TRANSLATIONS);

  const [osis, setOsis] = useState(prefs.lastPosition?.osis || 'PSA');
  const [chapter, setChapter] = useState(prefs.lastPosition?.chapter || 23);
  const [highlightVerseNum, setHighlightVerseNum] = useState(null);

  const [primaryBookData, setPrimaryBookData] = useState(null);
  const [secondaryBookData, setSecondaryBookData] = useState(null);
  const [isLoadingChapter, setIsLoadingChapter] = useState(false);

  const [showAa, setShowAa] = useState(false);
  const [pickerTarget, setPickerTarget] = useState(null); // null | 'primary' | 'secondary'
  const [showBookModal, setShowBookModal] = useState(false);
  const [bookTestament, setBookTestament] = useState('OT');
  const [pickerOsis, setPickerOsis] = useState(null);

  const [showSearchModal, setShowSearchModal] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [workerResults, setWorkerResults] = useState([]);

  const [showCollections, setShowCollections] = useState(false);
  const [highlights, setHighlights] = useState(() => getVerseHighlights());
  const [notes, setNotes] = useState(() => getVerseNotes());
  const [collections, setCollections] = useState(() => getBibleCollections());
  const [selectedVerseObj, setSelectedVerseObj] = useState(null);
  const [memoryTarget, setMemoryTarget] = useState(null);

  const workerRef = useRef(null);
  const readerScrollRef = useRef(null);

  // Persist prefs + last position
  useEffect(() => {
    saveBiblePrefs({
      ...prefs,
      lastPosition: { osis, chapter },
    });
  }, [prefs, osis, chapter]);

  // Handle incoming cross-feature verse navigation ("Read in Bible ->")
  useEffect(() => {
    if (!externalRefJump) return;
    const parsed = parseBibleReference(externalRefJump);
    if (parsed) {
      setOsis(parsed.osis);
      setChapter(parsed.chapter);
      if (parsed.verse) setHighlightVerseNum(parsed.verse);
    }
    onConsumeRefJump?.();
  }, [externalRefJump, onConsumeRefJump]);

  // Fetch Bible manifest on mount
  useEffect(() => {
    fetchBibleManifest().then(setTranslations);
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
  }, [prefs.translationId, prefs.secondaryTranslationId, prefs.compareEnabled, osis]);

  useEffect(() => {
    if (readerScrollRef.current) {
      readerScrollRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [osis, chapter]);

  // Initialize & clean up search Web Worker
  useEffect(() => {
    if (!showSearchModal) return undefined;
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
    return () => {
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, [showSearchModal]);

  // Dispatch search query to worker whenever input updates
  useEffect(() => {
    if (!showSearchModal) return;
    const q = searchInput.trim();
    if (q.length < 2) {
      setWorkerResults([]);
      return;
    }
    const booksSnapshot = getLoadedBooksSnapshot(prefs.translationId);
    if (workerRef.current) {
      workerRef.current.postMessage({ query: q, booksData: booksSnapshot });
    }
  }, [searchInput, showSearchModal, prefs.translationId]);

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
    return Object.entries(chapterMap)
      .map(([vKey, text]) => ({
        verse: Number(vKey),
        text: String(text),
        secondaryText: secondaryChapterMap?.[vKey] ? String(secondaryChapterMap[vKey]) : null,
      }))
      .sort((a, b) => a.verse - b.verse);
  }, [chapterMap, secondaryChapterMap]);

  const shorthandMatch = useMemo(() => parseBibleReference(searchInput), [searchInput]);

  const stepChapter = (delta) => {
    const nextCh = chapter + delta;
    if (nextCh >= 1 && nextCh <= bookMeta.ch) {
      setChapter(nextCh);
      setHighlightVerseNum(null);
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
    setHighlightVerseNum(null);
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-hidden flex flex-col animate-fade-in">
      {/* Sanctuary Header Bar */}
      <div
        className="fc-hero px-4 pb-10 text-white shrink-0"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="space-y-2.5">
          {/* Row 1: Book + Chapter Selector & Translation Picker */}
          <div className="flex items-center justify-between gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                setBookTestament(bookMeta.t);
                setPickerOsis(null);
                setShowBookModal(true);
              }}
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
              className="shrink-0 max-w-[44%] px-3 py-2 rounded-full bg-white/15 border border-white/20 text-white text-xs font-extrabold inline-flex items-center gap-1 active:scale-95"
            >
              <span className="truncate">{primaryTrans.shortName}</span>
              <ChevronDown size={13} className="shrink-0 opacity-80" />
            </button>
          </div>

          {/* Row 2: Compare, Search, Saved Collections, Display Size (Aa) */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPrefs((p) => ({ ...p, compareEnabled: !p.compareEnabled }))}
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

        {/* Compare Swap Sub-Bar */}
        {prefs.compareEnabled && (
          <div className="mt-3 px-3 py-1.5 rounded-full bg-black/25 border border-white/15 flex items-center justify-between text-xs gap-2">
            <span className="font-bold text-amber-200 truncate">
              Parallel: {primaryTrans.shortName} + {secondaryTrans.shortName}
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPickerTarget('secondary')}
                className="font-bold text-white underline"
              >
                Swap 2nd
              </button>
              <button
                type="button"
                onClick={() =>
                  setPrefs((p) => ({
                    ...p,
                    translationId: p.secondaryTranslationId,
                    secondaryTranslationId: p.translationId,
                  }))
                }
                className="p-1 rounded-full bg-white/15 text-white"
                title="Swap Primary & Secondary"
              >
                <ArrowLeftRight size={12} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Sheet */}
      <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 pt-4 px-5 pb-28 flex-1 flex flex-col">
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
        <div className="flex items-start justify-between gap-2 mb-4">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-wider text-accent-violet">
              {primaryTrans.name}
            </p>
            <h1 className="text-2xl font-serif font-extrabold text-text-main">
              {displayBookName} {chapter}
            </h1>
          </div>
          {primaryBookData?.isStarterPartial && (
            <button
              type="button"
              onClick={() => setPickerTarget('primary')}
              className="text-xs font-bold px-3 py-1.5 rounded-full fc-accent-soft text-accent-violet shrink-0"
            >
              Download Full Bible
            </button>
          )}
        </div>

        {/* Reading Canvas */}
        <div ref={readerScrollRef} className="space-y-3 flex-1">
          {isLoadingChapter ? (
            <div className="py-12 text-center text-xs text-text-muted">Loading scripture...</div>
          ) : verseEntries.length === 0 ? (
            <div className="fc-card rounded-3xl p-6 text-center space-y-3 my-4">
              <BookOpen size={32} className="mx-auto text-accent-violet/60" />
              <p className="text-sm font-bold text-text-main">
                {displayBookName} {chapter} Not Cached Locally Yet
              </p>
              <p className="text-xs text-text-muted leading-relaxed">
                Sample chapters (Psalm 23, John 3, Philippians 4) are bundled offline across KJV, NKJV &amp; Telugu BSI.
                Download a full translation from the Version Picker once your CDN is live, or jump to Psalm 23 / John 3 / Philippians 4 to read right away.
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {[
                  { label: 'Psalm 23', osis: 'PSA', ch: 23 },
                  { label: 'John 3', osis: 'JHN', ch: 3 },
                  { label: 'Philippians 4', osis: 'PHP', ch: 4 },
                ].map((sample) => (
                  <button
                    key={sample.label}
                    type="button"
                    onClick={() => {
                      setOsis(sample.osis);
                      setChapter(sample.ch);
                    }}
                    className="px-3.5 py-2 rounded-full fc-accent-bg text-xs font-bold"
                  >
                    Read {sample.label}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div
              className={`space-y-2.5 text-left ${prefs.useSerif ? 'font-serif' : 'font-sans'}`}
              style={{
                fontSize: `${prefs.fontSize}px`,
                lineHeight: primaryTrans.language === 'te' ? 1.85 : 1.72,
              }}
            >
              {verseEntries.map((item) => {
                const canonicalId = `${osis}.${chapter}.${item.verse}`;
                const hl = highlights[canonicalId];
                const noteObj = notes[canonicalId];
                const isJumped = highlightVerseNum === item.verse;

                return (
                  <button
                    key={canonicalId}
                    type="button"
                    onClick={() =>
                      setSelectedVerseObj({
                        canonicalId,
                        bookName: displayBookName,
                        chapter,
                        verse: item.verse,
                        text: item.text,
                        versionShort: primaryTrans.shortName,
                      })
                    }
                    className={`block w-full text-left py-1.5 px-1 transition rounded-xl hover:bg-black/[0.03] ${
                      hl ? HIGHLIGHT_CLASSES[hl] : ''
                    } ${isJumped ? 'ring-2 ring-[var(--accent-violet)] px-2.5' : ''}`}
                  >
                    <p className="text-text-main">
                      <sup className="text-[0.65em] font-sans font-extrabold text-accent-violet mr-1.5 select-none">
                        {item.verse}
                      </sup>
                      <span>{item.text}</span>
                      {noteObj && (
                        <StickyNote
                          size={13}
                          className="inline ml-1.5 text-amber-500 align-middle"
                        />
                      )}
                    </p>

                    {prefs.compareEnabled && (
                      <div className="mt-1.5 pl-3 border-l-2 border-[var(--accent-violet)]/35">
                        <span className="text-[10px] font-sans font-extrabold uppercase tracking-wider text-text-muted block">
                          {secondaryTrans.shortName}
                        </span>
                        <p className="text-[0.88em] text-text-muted leading-relaxed">
                          {item.secondaryText || '— (Chapter not downloaded in secondary version) —'}
                        </p>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Bottom Prev / Next Chapter Switcher */}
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
      </div>

      {/* Book & Chapter Picker Modal */}
      {showBookModal && (
        <div className="fixed inset-0 z-[1650] bg-black/70 backdrop-blur-sm flex items-end justify-center animate-fade-in">
          <div className="w-full max-w-md fc-solid rounded-t-[28px] max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-[var(--surface-border)] flex items-center justify-between">
              <div className="flex items-center gap-2">
                {pickerOsis ? (
                  <button
                    type="button"
                    onClick={() => setPickerOsis(null)}
                    className="text-xs font-extrabold text-accent-violet inline-flex items-center gap-1"
                  >
                    <ChevronLeft size={15} /> Books
                  </button>
                ) : (
                  <div className="flex p-0.5 rounded-full fc-card">
                    {['OT', 'NT'].map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setBookTestament(t)}
                        className={`px-3 py-1 rounded-full text-xs font-bold ${
                          bookTestament === t ? 'fc-accent-bg' : 'text-text-muted'
                        }`}
                      >
                        {t === 'OT' ? 'Old Testament' : 'New Testament'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setShowBookModal(false)}
                className="w-8 h-8 rounded-full fc-card flex items-center justify-center text-text-main"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-4 overflow-y-auto">
              {pickerOsis ? (
                <div>
                  <h3 className="text-sm font-extrabold text-text-main mb-3">
                    {BOOKS_BY_OSIS[pickerOsis]?.name} — Select Chapter
                  </h3>
                  <div className="grid grid-cols-5 gap-2">
                    {Array.from({ length: BOOKS_BY_OSIS[pickerOsis]?.ch || 1 }).map((_, idx) => {
                      const chNum = idx + 1;
                      const isActive = osis === pickerOsis && chapter === chNum;
                      return (
                        <button
                          key={chNum}
                          type="button"
                          onClick={() => {
                            setOsis(pickerOsis);
                            setChapter(chNum);
                            setHighlightVerseNum(null);
                            setShowBookModal(false);
                          }}
                          className={`py-3 rounded-xl text-xs font-extrabold ${
                            isActive ? 'fc-accent-bg' : 'fc-card text-text-main'
                          }`}
                        >
                          {chNum}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {BIBLE_BOOKS.filter((b) => b.t === bookTestament).map((b) => (
                    <button
                      key={b.osis}
                      type="button"
                      onClick={() => setPickerOsis(b.osis)}
                      className={`fc-card rounded-2xl p-3 text-left ${
                        osis === b.osis ? 'ring-2 ring-[var(--accent-violet)]' : ''
                      }`}
                    >
                      <p className="text-xs font-extrabold text-text-main truncate">
                        {primaryTrans.language === 'te' ? b.te : b.name}
                      </p>
                      <p className="text-[10px] text-text-muted">{b.ch} chapters</p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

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
                  setOsis(shorthandMatch.osis);
                  setChapter(shorthandMatch.chapter);
                  setHighlightVerseNum(shorthandMatch.verse);
                  setShowSearchModal(false);
                }}
                className="w-full fc-accent-bg rounded-2xl p-3.5 flex items-center justify-between text-left shadow"
              >
                <div>
                  <p className="text-[10px] font-bold uppercase opacity-80">Direct Scripture Jump</p>
                  <p className="text-sm font-extrabold">
                    {BOOKS_BY_OSIS[shorthandMatch.osis]?.name} {shorthandMatch.chapter}
                    {shorthandMatch.verse ? `:${shorthandMatch.verse}` : ''}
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
                  setOsis(res.osis);
                  setChapter(res.chapter);
                  setHighlightVerseNum(res.verse);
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

            {!shorthandMatch && searchInput.trim().length >= 2 && workerResults.length === 0 && (
              <p className="text-center text-xs text-text-muted py-8">
                No matches in cached chapters yet. Try &ldquo;shepherd&rdquo;, &ldquo;loved&rdquo;, &ldquo;jn 3 16&rdquo;, or download full translations offline.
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
          setPrefs((p) =>
            pickerTarget === 'secondary' ? { ...p, secondaryTranslationId: id } : { ...p, translationId: id }
          );
        }}
      />

      {/* Verse Action & Export Sheet */}
      <VerseExportSheet
        isOpen={Boolean(selectedVerseObj)}
        onClose={() => setSelectedVerseObj(null)}
        selectedVerseObj={selectedVerseObj}
        activeHighlight={selectedVerseObj ? highlights[selectedVerseObj.canonicalId] : null}
        activeNote={selectedVerseObj ? notes[selectedVerseObj.canonicalId]?.text : ''}
        collections={collections}
        onSetHighlight={(color) => {
          if (!selectedVerseObj) return;
          setHighlights(setVerseHighlight(selectedVerseObj.canonicalId, color));
        }}
        onSaveNote={(txt) => {
          if (!selectedVerseObj) return;
          setNotes(saveVerseNote(selectedVerseObj.canonicalId, txt));
        }}
        onAddToCollection={(colId, vObj) => {
          const refTitle = `${vObj.bookName} ${vObj.chapter}:${vObj.verse}`;
          setCollections((prev) => {
            const next = prev.map((c) => {
              if (c.id !== colId) return c;
              const exists = (c.items || []).some((i) => i.id === vObj.canonicalId);
              return {
                ...c,
                items: exists
                  ? c.items.filter((i) => i.id !== vObj.canonicalId)
                  : [...(c.items || []), { id: vObj.canonicalId, ref: refTitle, text: vObj.text }],
              };
            });
            saveBibleCollections(next);
            return next;
          });
        }}
        onCreateCollection={(name, vObj) => {
          const refTitle = `${vObj.bookName} ${vObj.chapter}:${vObj.verse}`;
          const created = {
            id: `col-${Date.now()}`,
            name,
            items: [{ id: vObj.canonicalId, ref: refTitle, text: vObj.text }],
          };
          setCollections((prev) => {
            const next = [created, ...prev];
            saveBibleCollections(next);
            return next;
          });
        }}
        onOpenMemoryTrainer={() => {
          if (!selectedVerseObj) return;
          setMemoryTarget({
            refTitle: `${selectedVerseObj.bookName} ${selectedVerseObj.chapter}:${selectedVerseObj.verse}`,
            verseText: selectedVerseObj.text,
          });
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
