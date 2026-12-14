import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BookOpen,
  Download,
  Check,
  ChevronLeft,
  ChevronRight,
  List,
  Clock,
  Headphones,
} from 'lucide-react';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import starterManifest from './starterManifest.json';
import starterChapter001 from './starterChapter001.json';
import { useAudioPlayer } from '../audio/store/AudioPlayerContext';

const R2_BASE = (import.meta.env.VITE_R2_PUBLIC_URL || '').replace(/\/+$/, '');
const OFFLINE_BOOKS_KEY = 'fc_offline_books_v1';
const BOOK_PROGRESS_KEY = 'fc_book_progress_v1';

const normalizeKey = (key) => String(key || '').replace(/^\/+/, '').replace(/^public\//, '');

const buildAssetCandidates = (key) => {
  const clean = normalizeKey(key);
  if (!clean) return [];
  const urls = [];
  if (R2_BASE) urls.push(`${R2_BASE}/${clean}`);
  urls.push(`/${clean}`);
  return urls;
};

const fetchJsonWithFallback = async (key) => {
  for (const url of buildAssetCandidates(key)) {
    try {
      const res = await fetch(url);
      if (res.ok) return await res.json();
    } catch {
      // Try next source
    }
  }
  return null;
};

const BookCover = ({ book, useThumb = true, className = '', iconSize = 18 }) => {
  const key = useThumb ? book?.thumbKey || book?.coverKey : book?.coverKey || book?.thumbKey;
  const candidates = buildAssetCandidates(key);
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    setIdx(0);
  }, [key]);

  if (candidates[idx]) {
    return (
      <img
        src={candidates[idx]}
        alt={book?.title || 'Book cover'}
        onError={() => setIdx((i) => i + 1)}
        className={`object-cover ${className}`}
      />
    );
  }

  return (
    <div className={`fc-hero p-2 flex flex-col justify-between text-white ${className}`}>
      <BookOpen size={iconSize} className="text-amber-300" />
      <span className="text-[9px] font-bold leading-tight line-clamp-2">{book?.title}</span>
    </div>
  );
};

const fetchBooksCatalog = async () => {
  const json = await fetchJsonWithFallback('books/catalog.json');
  if (Array.isArray(json?.books) && json.books.length > 0) return json.books;
  return [starterManifest];
};

const fetchBookManifest = async (book) => {
  if (!book) return starterManifest;
  const key = book.manifestKey || `books/${book.id}/manifest.json`;
  const json = await fetchJsonWithFallback(key);
  if (json) return json;
  return book.id === starterManifest.id ? starterManifest : book;
};

const fetchBookChapter = async (bookId, chapterNo, chapterKey) => {
  const padded = String(chapterNo).padStart(3, '0');
  const relPath = `offline_books/${bookId}/chapters/${padded}.json`;

  if (Capacitor.isNativePlatform()) {
    try {
      const f = await Filesystem.readFile({
        path: relPath,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      return JSON.parse(f.data);
    } catch {
      // Not cached locally yet
    }
  }

  const key = chapterKey || `books/${bookId}/chapters/${padded}.json`;
  const parsed = await fetchJsonWithFallback(key);
  if (parsed) {
    if (Capacitor.isNativePlatform()) {
      Filesystem.writeFile({
        path: relPath,
        data: JSON.stringify(parsed),
        directory: Directory.Data,
        encoding: Encoding.UTF8,
        recursive: true,
      }).catch(() => {});
    }
    return parsed;
  }

  if (bookId === starterManifest.id && chapterNo === 1) {
    return starterChapter001;
  }

  return null;
};

/**
 * Christian Literature Shelf, Zero-Writing Book Intro / TOC & Shared JSON Chapter Reader.
 */
const LiteratureHub = ({ isOpen, onClose }) => {
  const { tracksById, playTrack } = useAudioPlayer();

  const [books, setBooks] = useState([starterManifest]);
  const [selectedManifest, setSelectedManifest] = useState(null);
  const [activeChapterNo, setActiveChapterNo] = useState(null);
  const [chapterData, setChapterData] = useState(null);
  const [loadingChapter, setLoadingChapter] = useState(false);

  const [offlineMap, setOfflineMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(OFFLINE_BOOKS_KEY)) || {};
    } catch {
      return {};
    }
  });
  const [progressMap, setProgressMap] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(BOOK_PROGRESS_KEY)) || {};
    } catch {
      return {};
    }
  });
  const [dlPct, setDlPct] = useState(null);
  const [fontSize, setFontSize] = useState(17);
  const [useSerif, setUseSerif] = useState(true);
  const [showAa, setShowAa] = useState(false);

  const readerRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    fetchBooksCatalog().then(setBooks);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      if (activeChapterNo !== null) {
        setActiveChapterNo(null);
        setChapterData(null);
      } else if (selectedManifest) {
        setSelectedManifest(null);
      } else {
        onClose?.();
      }
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, activeChapterNo, selectedManifest, onClose]);

  useEffect(() => {
    if (readerRef.current) readerRef.current.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeChapterNo]);

  if (!isOpen) return null;

  const openBook = async (book) => {
    const manifest = await fetchBookManifest(book);
    setSelectedManifest(manifest);
  };

  const openChapter = async (manifest, chMeta) => {
    setLoadingChapter(true);
    setActiveChapterNo(chMeta.chapterNo);
    const data = await fetchBookChapter(manifest.id, chMeta.chapterNo, chMeta.key);
    setChapterData(data);
    setLoadingChapter(false);

    setProgressMap((prev) => {
      const next = { ...prev, [manifest.id]: chMeta.chapterNo };
      localStorage.setItem(BOOK_PROGRESS_KEY, JSON.stringify(next));
      return next;
    });
  };

  const downloadBookOffline = async (manifest) => {
    const chapters = manifest.chapters || [];
    if (!chapters.length) return;
    setDlPct(1);
    let done = 0;
    for (const ch of chapters) {
      await fetchBookChapter(manifest.id, ch.chapterNo, ch.key);
      done += 1;
      setDlPct(Math.round((done / chapters.length) * 100));
    }
    const nextOffline = { ...offlineMap, [manifest.id]: { savedAt: Date.now() } };
    setOfflineMap(nextOffline);
    localStorage.setItem(OFFLINE_BOOKS_KEY, JSON.stringify(nextOffline));
    setDlPct(null);
  };

  /* -------------------- 3. SHARED CHAPTER READER -------------------- */
  if (selectedManifest && activeChapterNo !== null) {
    const chapters = selectedManifest.chapters || [];
    const curIndex = chapters.findIndex((c) => c.chapterNo === activeChapterNo);
    const curMeta = chapters[curIndex];
    const hasPrev = curIndex > 0;
    const hasNext = curIndex >= 0 && curIndex < chapters.length - 1;
    const linkedAudio =
      selectedManifest.linkedAudioTrackId && tracksById[selectedManifest.linkedAudioTrackId];

    return createPortal(
      <div className="fixed inset-0 z-[1550] fc-canvas flex flex-col animate-fade-in overflow-hidden">
        <div
          className="fc-hero px-4 pb-10 text-white shrink-0"
          style={{ paddingTop: 'calc(0.9rem + env(safe-area-inset-top, 0px))' }}
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setActiveChapterNo(null);
                setChapterData(null);
              }}
              className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0"
            >
              <ArrowLeft size={17} />
            </button>

            <div className="text-center min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/70 truncate">
                {selectedManifest.title}
              </p>
              <p className="text-xs font-extrabold text-white truncate">
                Ch. {activeChapterNo} — {curMeta?.title || ''}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAa((v) => !v)}
              className={`px-2.5 py-1.5 rounded-full text-xs font-extrabold border ${
                showAa ? 'bg-white text-slate-900 border-white' : 'bg-white/15 border-white/20 text-white'
              }`}
            >
              Aa
            </button>
          </div>
        </div>

        <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 pt-4 flex-1 flex flex-col overflow-hidden">
          {showAa && (
            <div className="mx-4 mb-3 p-3.5 rounded-2xl fc-solid shadow-lg space-y-2.5 shrink-0">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-text-main">Font</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setUseSerif(true)}
                    className={`px-3 py-1 rounded-full font-bold ${
                      useSerif ? 'fc-accent-bg' : 'fc-card text-text-muted'
                    }`}
                  >
                    Serif
                  </button>
                  <button
                    type="button"
                    onClick={() => setUseSerif(false)}
                    className={`px-3 py-1 rounded-full font-bold ${
                      !useSerif ? 'fc-accent-bg' : 'fc-card text-text-muted'
                    }`}
                  >
                    Sans
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-text-main">Size ({fontSize}px)</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setFontSize((s) => Math.max(14, s - 1))}
                    className="px-3 py-1 rounded-full fc-card font-bold text-text-main"
                  >
                    A-
                  </button>
                  <button
                    type="button"
                    onClick={() => setFontSize((s) => Math.min(24, s + 1))}
                    className="px-3 py-1 rounded-full fc-card font-bold text-text-main"
                  >
                    A+
                  </button>
                </div>
              </div>
            </div>
          )}

          {linkedAudio && (
            <button
              type="button"
              onClick={() => playTrack(linkedAudio)}
              className="mx-4 mb-3 px-3.5 py-2.5 rounded-2xl fc-accent-soft text-accent-violet text-xs font-bold flex items-center justify-between shrink-0"
            >
              <span className="inline-flex items-center gap-2">
                <Headphones size={14} /> Listen Audio Narration
              </span>
              <span>Play ▶</span>
            </button>
          )}

          <div ref={readerRef} className="px-5 pt-1 pb-6 overflow-y-auto flex-1 space-y-4">
            {loadingChapter ? (
              <div className="py-16 text-center text-xs text-text-muted">Loading chapter...</div>
            ) : !chapterData ? (
              <div className="fc-card rounded-3xl p-6 text-center space-y-2 my-6">
                <BookOpen size={30} className="mx-auto text-accent-violet/60" />
                <p className="text-sm font-bold text-text-main">Chapter {activeChapterNo} Requires Network / Download</p>
                <p className="text-xs text-text-muted leading-relaxed">
                  Chapter 1 is bundled offline as a sample. Remaining chapters load automatically once online or cached offline.
                </p>
              </div>
            ) : (
              <div
                className={`space-y-4 text-left text-text-main ${useSerif ? 'font-serif' : 'font-sans'}`}
                style={{ fontSize: `${fontSize}px`, lineHeight: 1.72 }}
              >
                {(chapterData.blocks || []).map((b, i) => {
                  if (b.type === 'heading') {
                    return (
                      <h2 key={i} className="text-xl font-extrabold text-text-main pt-1">
                        {b.text}
                      </h2>
                    );
                  }
                  if (b.type === 'quote') {
                    return (
                      <blockquote
                        key={i}
                        className="fc-card rounded-2xl p-4 border-l-4 border-l-[var(--accent-violet)] text-text-main space-y-1.5"
                      >
                        {b.ref && (
                          <div className="text-xs font-extrabold uppercase tracking-wide text-accent-violet">
                            {b.ref}
                          </div>
                        )}
                        <div className="italic whitespace-pre-line">{b.text}</div>
                      </blockquote>
                    );
                  }
                  return (
                    <p key={i} className="text-text-main">
                      {b.text}
                    </p>
                  );
                })}
              </div>
            )}
          </div>

          <div
            className="px-4 py-2.5 fc-nav flex items-center justify-between gap-2 shrink-0"
            style={{ paddingBottom: 'calc(0.65rem + env(safe-area-inset-bottom, 0px))' }}
          >
            <button
              type="button"
              disabled={!hasPrev}
              onClick={() => hasPrev && openChapter(selectedManifest, chapters[curIndex - 1])}
              className="px-3.5 py-2 rounded-full fc-card text-xs font-bold text-text-main inline-flex items-center gap-1 disabled:opacity-35"
            >
              <ChevronLeft size={14} /> Prev
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveChapterNo(null);
                setChapterData(null);
              }}
              className="px-3.5 py-2 rounded-full fc-accent-soft text-accent-violet text-xs font-bold inline-flex items-center gap-1.5"
            >
              <List size={14} /> Contents
            </button>

            <button
              type="button"
              disabled={!hasNext}
              onClick={() => hasNext && openChapter(selectedManifest, chapters[curIndex + 1])}
              className="px-3.5 py-2 rounded-full fc-accent-bg text-xs font-bold inline-flex items-center gap-1 disabled:opacity-35"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  /* -------------------- 2. BOOK INTRO & TABLE OF CONTENTS -------------------- */
  if (selectedManifest) {
    const isSaved = Boolean(offlineMap[selectedManifest.id]);
    const resumeCh = progressMap[selectedManifest.id] || 1;
    const chapters = selectedManifest.chapters || [];

    return createPortal(
      <div className="fixed inset-0 z-[1550] fc-canvas flex flex-col animate-fade-in overflow-hidden">
        <div
          className="fc-hero px-5 pb-10 text-white shrink-0"
          style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
        >
          <div className="flex items-center justify-between gap-2 mb-4">
            <button
              type="button"
              onClick={() => setSelectedManifest(null)}
              className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white"
            >
              <ArrowLeft size={17} />
            </button>
            <button
              type="button"
              onClick={() => downloadBookOffline(selectedManifest)}
              className="px-3.5 py-1.5 rounded-full bg-white/15 border border-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5"
            >
              {dlPct !== null ? (
                <span>Saving {dlPct}%</span>
              ) : isSaved ? (
                <>
                  <Check size={14} className="text-emerald-300" />
                  <span>Saved Offline</span>
                </>
              ) : (
                <>
                  <Download size={14} />
                  <span>Download All</span>
                </>
              )}
            </button>
          </div>

          <div className="flex items-end gap-3.5">
            <BookCover
              book={selectedManifest}
              useThumb={false}
              className="w-20 h-[120px] rounded-2xl shadow-xl border border-white/20 shrink-0"
              iconSize={20}
            />
            <div className="min-w-0 flex-1 pb-0.5">
              <span className="text-[10px] font-bold uppercase tracking-wider bg-black/25 px-2.5 py-0.5 rounded-full">
                {selectedManifest.category || 'Christian Living'}
              </span>
              <h1 className="text-xl font-extrabold text-white mt-1.5 leading-snug">
                {selectedManifest.title}
              </h1>
              <p className="text-xs text-white/75 mt-0.5">
                {selectedManifest.author} • {selectedManifest.chapterCount} chapters •{' '}
                {selectedManifest.totalReadMinutes} min
              </p>
            </div>
          </div>
        </div>

        <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 p-4 flex-1 overflow-y-auto space-y-4">
          {selectedManifest.summary && (
            <div className="fc-card rounded-3xl p-4 space-y-2">
              <p className="text-xs text-text-muted leading-relaxed">{selectedManifest.summary}</p>
              <button
                type="button"
                onClick={() => {
                  const target = chapters.find((c) => c.chapterNo === resumeCh) || chapters[0];
                  if (target) openChapter(selectedManifest, target);
                }}
                className="w-full py-3 rounded-2xl fc-accent-bg text-xs font-extrabold shadow"
              >
                {progressMap[selectedManifest.id]
                  ? `Continue Reading (Ch. ${resumeCh})`
                  : 'Start Chapter 1'}
              </button>
            </div>
          )}

          <div className="space-y-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-text-muted px-1">
              Chapters ({chapters.length})
            </h2>
            {chapters.map((ch) => (
              <button
                key={ch.chapterNo}
                type="button"
                onClick={() => openChapter(selectedManifest, ch)}
                className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl fc-accent-soft text-accent-violet font-extrabold text-xs flex items-center justify-center shrink-0">
                    {ch.chapterNo}
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-text-main truncate">{ch.title}</p>
                    <p className="text-[11px] text-text-muted inline-flex items-center gap-1.5 mt-0.5">
                      <Clock size={10} /> {ch.readMinutes} min • {ch.wordCount} words
                    </p>
                  </div>
                </div>
                <ChevronRight size={16} className="text-text-muted shrink-0" />
              </button>
            ))}
          </div>
        </div>
      </div>,
      document.body
    );
  }

  /* -------------------- 1. LITERATURE BOOKSHELF -------------------- */
  return createPortal(
    <div className="fixed inset-0 z-[1550] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      <div
        className="fc-hero px-5 pb-10 text-white shrink-0"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white"
          >
            <ArrowLeft size={17} />
          </button>
          <div>
            <h1 className="text-lg font-extrabold text-white">Christian Literature</h1>
            <p className="text-xs text-white/75">Clean chapter-by-chapter spiritual books</p>
          </div>
        </div>
      </div>

      <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 p-4 flex-1 overflow-y-auto space-y-3">
        {books.map((book) => {
          const isOffline = Boolean(offlineMap[book.id]);
          const sizeKb = book.sizeBytes ? `${Math.round(book.sizeBytes / 1024)} KB` : 'Offline Ready';
          return (
            <button
              key={book.id}
              type="button"
              onClick={() => openBook(book)}
              className="w-full fc-card rounded-3xl p-4 flex items-start gap-3.5 text-left active:scale-[0.99]"
            >
              <BookCover
                book={book}
                useThumb
                className="w-16 h-24 rounded-2xl shrink-0 shadow border border-[var(--surface-border)]"
                iconSize={18}
              />
              <div className="flex-1 min-w-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full fc-accent-soft text-accent-violet">
                    {book.category || 'Christian Living'}
                  </span>
                  <span className="text-[10px] font-bold text-text-muted">
                    {isOffline ? '✓ Offline' : sizeKb}
                  </span>
                </div>
                <h2 className="text-sm font-extrabold text-text-main leading-snug">{book.title}</h2>
                <p className="text-xs text-text-muted">
                  {book.author} • {book.chapterCount} ch • {book.totalReadMinutes} min
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>,
    document.body
  );
};

export default LiteratureHub;
