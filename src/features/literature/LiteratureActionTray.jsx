import React, { useEffect, useMemo, useState } from 'react';
import { Share } from '@capacitor/share';
import {
  Bookmark,
  BookOpen,
  Check,
  Copy,
  Eraser,
  ExternalLink,
  PenLine,
  Share2,
  X,
} from 'lucide-react';

import { getHighlightColor } from './literatureAnchorUtils';

const HIGHLIGHT_SWATCHES = [
  { id: 'gold', label: 'Yellow highlight', hex: '#F5CF65' },
  { id: 'mint', label: 'Green highlight', hex: '#83CFA4' },
  { id: 'sky', label: 'Blue highlight', hex: '#86C5ED' },
  { id: 'rose', label: 'Pink highlight', hex: '#F2A0B5' },
  { id: 'purple', label: 'Purple highlight', hex: '#B7A1E8' },
];

const stripFormatting = (raw = '') =>
  String(raw || '')
    .replace(/\[\/?accent\]/gi, '')
    .replace(/\^(\d+)\^/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .trim();

/**
 * Compact non-blocking bottom study & action tray for Literature passages,
 * matching BibleTab's 5-swatch Highlight, Bookmark, Note, Copy, Share, and Read-in-Bible flow.
 */
const LiteratureActionTray = ({
  selectedItems = [],
  highlights = {},
  bookmarks = {},
  notes = {},
  bookId,
  bookTitle,
  chapterNo,
  chapterTitle,
  initialShowNote = false,
  onSetHighlight,
  onToggleBookmark,
  onSaveNote,
  onReadInBible,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const [showNoteEditor, setShowNoteEditor] = useState(initialShowNote);

  const primary = selectedItems[0] || null;
  const primaryKey = primary?.key || '';
  const savedNoteText = primaryKey ? notes?.[primaryKey]?.text || '' : '';
  const [noteDraft, setNoteDraft] = useState(savedNoteText);

  useEffect(() => {
    setNoteDraft(savedNoteText);
  }, [primaryKey, savedNoteText]);

  useEffect(() => {
    if (initialShowNote) setShowNoteEditor(true);
  }, [initialShowNote, primaryKey]);

  const keys = useMemo(() => selectedItems.map((it) => it.key), [selectedItems]);

  const activeHighlight = useMemo(() => {
    if (!keys.length) return null;
    const first = getHighlightColor(highlights?.[keys[0]]) || selectedItems[0]?.color || null;
    if (!first) return null;
    return keys.every((k, idx) => (getHighlightColor(highlights?.[k]) || selectedItems[idx]?.color) === first)
      ? first
      : null;
  }, [keys, highlights, selectedItems]);

  const hasAnyHighlight = useMemo(
    () => keys.some((k, idx) => Boolean(getHighlightColor(highlights?.[k]) || selectedItems[idx]?.color)),
    [keys, highlights, selectedItems]
  );

  const isBookmarked = useMemo(
    () => keys.length > 0 && keys.every((k) => Boolean(bookmarks?.[k])),
    [keys, bookmarks]
  );

  const bibleTarget = useMemo(() => {
    for (const it of selectedItems) {
      if (it?.bibleTarget) return it.bibleTarget;
    }
    return null;
  }, [selectedItems]);

  if (!selectedItems.length || !primary) return null;

  const buildFormattedQuote = () => {
    const body = selectedItems
      .map((it) => {
        const clean = stripFormatting(it.text);
        return it.ref ? `${it.ref}\n${clean}` : clean;
      })
      .join('\n\n');
    return `${body}\n\n— ${bookTitle}, Ch. ${chapterNo} (${chapterTitle})`;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard?.writeText?.(buildFormattedQuote());
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard blocked
    }
  };

  const handleShare = async () => {
    const text = buildFormattedQuote();
    try {
      await Share.share({
        title: `${bookTitle} · Ch. ${chapterNo}`,
        text,
      });
    } catch {
      if (navigator.share) {
        navigator.share({ title: `${bookTitle} · Ch. ${chapterNo}`, text }).catch(() => {});
      }
    }
  };

  const handleSaveNote = () => {
    onSaveNote?.(primary.key, noteDraft, {
      bookId,
      bookTitle,
      chapterNo,
      chapterTitle,
      blockIndex: primary.blockIndex,
      blockId: primary.blockId || null,
      startOffset: primary.startOffset ?? null,
      endOffset: primary.endOffset ?? null,
      exactText: primary.exactText || null,
      prefix: primary.prefix || null,
      suffix: primary.suffix || null,
      contentVersion: primary.contentVersion || null,
      ref: primary.ref || null,
      excerpt: stripFormatting(primary.text),
    });
    setShowNoteEditor(false);
  };

  const handleBookmarkClick = () => {
    onToggleBookmark?.(
      selectedItems.map((it) => ({
        key: it.key,
        bookId,
        bookTitle,
        chapterNo,
        chapterTitle,
        blockIndex: it.blockIndex,
        blockId: it.blockId || null,
        startOffset: it.startOffset ?? null,
        endOffset: it.endOffset ?? null,
        exactText: it.exactText || null,
        prefix: it.prefix || null,
        suffix: it.suffix || null,
        contentVersion: it.contentVersion || null,
        ref: it.ref || null,
        excerpt: stripFormatting(it.text),
      }))
    );
  };

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 pointer-events-none flex justify-center px-3 animate-fade-in"
      style={{ paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))' }}
    >
      <div
        className="pointer-events-auto w-full max-w-md rounded-3xl border shadow-2xl p-3.5 space-y-3 backdrop-blur-md"
        style={{
          backgroundColor: 'color-mix(in srgb, var(--lit-card) 97%, transparent)',
          borderColor: 'var(--lit-border)',
          color: 'var(--lit-text)',
        }}
      >
        {/* Header Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--lit-accent)' }}>
              {selectedItems.length > 1
                ? `${selectedItems.length} Passages Selected`
                : primary.ref || 'Selected Passage'}
            </p>
            <p className="text-xs truncate" style={{ color: 'var(--lit-muted)' }}>
              {stripFormatting(primary.text)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Clear selection"
            className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 border"
            style={{ backgroundColor: 'var(--lit-quote-bg)', borderColor: 'var(--lit-border)' }}
          >
            <X size={14} />
          </button>
        </div>

        {/* Highlight Swatch Row (Matches BibleTab 5-Color Adaptive Focus Palette) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            {HIGHLIGHT_SWATCHES.map((sw) => {
              const isActive = activeHighlight === sw.id;
              return (
                <button
                  key={sw.id}
                  type="button"
                  aria-label={sw.label}
                  onClick={() => onSetHighlight?.(isActive ? null : sw.id, keys)}
                  className={`w-7 h-7 rounded-full flex items-center justify-center transition active:scale-90 ${
                    isActive ? 'scale-110 ring-2 ring-offset-2' : 'opacity-90 hover:opacity-100'
                  }`}
                  style={{
                    backgroundColor: sw.hex,
                    ringColor: 'var(--lit-text)',
                  }}
                >
                  {isActive && <Check size={13} strokeWidth={3} color="#161829" />}
                </button>
              );
            })}
            {hasAnyHighlight && (
              <button
                type="button"
                aria-label="Clear highlight"
                onClick={() => onSetHighlight?.(null, keys)}
                className="w-7 h-7 rounded-full border flex items-center justify-center transition active:scale-90"
                style={{
                  backgroundColor: 'var(--lit-quote-bg)',
                  borderColor: 'var(--lit-border)',
                  color: 'var(--lit-muted)',
                }}
              >
                <Eraser size={13} />
              </button>
            )}
          </div>

          {bibleTarget && (
            <button
              type="button"
              onClick={() => onReadInBible?.(bibleTarget)}
              className="px-3 py-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center gap-1.5 transition active:scale-95 shrink-0"
              style={{
                backgroundColor: 'var(--lit-accent)',
                color: 'var(--lit-accent-text)',
              }}
            >
              <BookOpen size={12} />
              <span>Read in Bible</span>
              <ExternalLink size={11} />
            </button>
          )}
        </div>

        {/* Study Note Inline Editor */}
        {showNoteEditor && (
          <div className="space-y-2 pt-1">
            <textarea
              rows={2}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Write a personal study note on this passage..."
              className="w-full rounded-2xl p-2.5 text-xs border focus:outline-none resize-none"
              style={{
                backgroundColor: 'var(--lit-quote-bg)',
                borderColor: 'var(--lit-border)',
                color: 'var(--lit-text)',
              }}
            />
            <div className="flex justify-end gap-2">
              {savedNoteText && (
                <button
                  type="button"
                  onClick={() => {
                    setNoteDraft('');
                    onSaveNote?.(primary.key, '', {});
                    setShowNoteEditor(false);
                  }}
                  className="px-3 py-1 rounded-full text-[11px] font-bold border"
                  style={{ borderColor: 'var(--lit-border)', color: 'var(--lit-muted)' }}
                >
                  Delete Note
                </button>
              )}
              <button
                type="button"
                onClick={handleSaveNote}
                className="px-3.5 py-1 rounded-full text-[11px] font-extrabold"
                style={{ backgroundColor: 'var(--lit-accent)', color: 'var(--lit-accent-text)' }}
              >
                Save Note
              </button>
            </div>
          </div>
        )}

        {/* Action Strip: Save / Note / Copy / Share */}
        <div className="grid grid-cols-4 gap-2 pt-0.5">
          <button
            type="button"
            onClick={handleBookmarkClick}
            className="py-2 rounded-2xl text-[11px] font-bold border flex flex-col items-center justify-center gap-1 transition active:scale-95"
            style={{
              backgroundColor: isBookmarked ? 'var(--lit-accent-soft)' : 'var(--lit-quote-bg)',
              borderColor: isBookmarked ? 'var(--lit-accent)' : 'var(--lit-border)',
              color: isBookmarked ? 'var(--lit-accent)' : 'var(--lit-text)',
            }}
          >
            <Bookmark size={14} fill={isBookmarked ? 'currentColor' : 'none'} />
            <span>{isBookmarked ? 'Saved' : 'Save'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowNoteEditor((v) => !v)}
            className="py-2 rounded-2xl text-[11px] font-bold border flex flex-col items-center justify-center gap-1 transition active:scale-95"
            style={{
              backgroundColor: savedNoteText || showNoteEditor ? 'var(--lit-accent-soft)' : 'var(--lit-quote-bg)',
              borderColor: savedNoteText || showNoteEditor ? 'var(--lit-accent)' : 'var(--lit-border)',
              color: savedNoteText || showNoteEditor ? 'var(--lit-accent)' : 'var(--lit-text)',
            }}
          >
            <PenLine size={14} />
            <span>{savedNoteText ? 'Edit Note' : 'Note'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopy}
            className="py-2 rounded-2xl text-[11px] font-bold border flex flex-col items-center justify-center gap-1 transition active:scale-95"
            style={{
              backgroundColor: 'var(--lit-quote-bg)',
              borderColor: 'var(--lit-border)',
              color: copied ? 'var(--lit-accent)' : 'var(--lit-text)',
            }}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="py-2 rounded-2xl text-[11px] font-bold border flex flex-col items-center justify-center gap-1 transition active:scale-95"
            style={{
              backgroundColor: 'var(--lit-quote-bg)',
              borderColor: 'var(--lit-border)',
              color: 'var(--lit-text)',
            }}
          >
            <Share2 size={14} />
            <span>Share</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default LiteratureActionTray;
