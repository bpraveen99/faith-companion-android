import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Share } from '@capacitor/share';
import {
  X,
  Copy,
  Check,
  Bookmark,
  FolderPlus,
  Share2,
  PenLine,
  Brain,
  Columns2,
  Compass,
  Image as ImageIcon,
  FileSpreadsheet,
  ChevronRight,
  ChevronUp,
  ChevronDown,
  Eraser,
} from 'lucide-react';
import { exportVersesToPptx } from './bibleStorage';
import VerseImageStudioModal from './VerseImageStudioModal';

// Exact 5-color Adaptive Focus Palette (order preserved)
const ADAPTIVE_PALETTE = [
  { id: 'gold', label: 'Yellow highlight', hex: '#F5CF65', lightWash: 'rgba(245, 207, 101, 0.34)', darkWash: 'rgba(245, 207, 101, 0.25)', lightCapsule: 'rgba(245, 207, 101, 0.22)', darkCapsule: 'rgba(245, 207, 101, 0.14)' },
  { id: 'mint', label: 'Green highlight', hex: '#83CFA4', lightWash: 'rgba(131, 207, 164, 0.33)', darkWash: 'rgba(131, 207, 164, 0.24)', lightCapsule: 'rgba(131, 207, 164, 0.21)', darkCapsule: 'rgba(131, 207, 164, 0.13)' },
  { id: 'sky', label: 'Blue highlight', hex: '#86C5ED', lightWash: 'rgba(134, 197, 237, 0.33)', darkWash: 'rgba(134, 197, 237, 0.24)', lightCapsule: 'rgba(134, 197, 237, 0.21)', darkCapsule: 'rgba(134, 197, 237, 0.13)' },
  { id: 'rose', label: 'Pink highlight', hex: '#F2A0B5', lightWash: 'rgba(242, 160, 181, 0.34)', darkWash: 'rgba(242, 160, 181, 0.24)', lightCapsule: 'rgba(242, 160, 181, 0.22)', darkCapsule: 'rgba(242, 160, 181, 0.14)' },
  { id: 'purple', label: 'Purple highlight', hex: '#B7A1E8', lightWash: 'rgba(183, 161, 232, 0.33)', darkWash: 'rgba(183, 161, 232, 0.24)', lightCapsule: 'rgba(183, 161, 232, 0.21)', darkCapsule: 'rgba(183, 161, 232, 0.14)' },
];

const renderPreviewText = (rawText) => {
  const str = String(rawText || '');
  if (!str.includes('[')) return str;
  return str.split(/(\[[^\]\n]{1,60}\])/g).map((part, i) =>
    part.startsWith('[') && part.endsWith(']') ? (
      <em key={i} className="italic opacity-85">
        {part.slice(1, -1)}
      </em>
    ) : (
      part
    )
  );
};

const formatVerseNumbersLabel = (nums = []) => {
  if (nums.length === 0) return '';
  if (nums.length === 1) return `${nums[0]}`;
  const sorted = [...nums].sort((a, b) => a - b);
  const ranges = [];
  let start = sorted[0];
  let end = sorted[0];
  for (let i = 1; i < sorted.length; i += 1) {
    if (sorted[i] === end + 1) {
      end = sorted[i];
    } else {
      ranges.push(start === end ? `${start}` : `${start}–${end}`);
      start = sorted[i];
      end = sorted[i];
    }
  }
  ranges.push(start === end ? `${start}` : `${start}–${end}`);
  return ranges.join(', ');
};

/**
 * YouVersion-inspired Non-Blocking Verse Dock + Expandable Full Study Sheet:
 * - Default compact bottom tray (~22% height) leaves the Bible reader live so users can tap additional verses anytime.
 * - Swiping up or tapping More/Note/Collections expands smoothly into the rich Study & Export sheet.
 */
const VerseExportSheet = ({
  isOpen,
  isExpanded = false,
  onExpandedChange,
  onClose,
  selectedVerses = [],
  selectedVerseObj = null,
  highlights = {},
  activeHighlight = null,
  bookmarks = {},
  notes = {},
  activeNote = '',
  collections = [],
  onSetHighlight,
  onToggleBookmark,
  onSaveNote,
  onAddToCollection,
  onCreateCollection,
  onOpenMemoryTrainer,
  onEnableCompare,
  onOpenRelatedTopics,
  dockZIndexClass = 'z-[130]',
}) => {
  const versesList = useMemo(() => {
    if (Array.isArray(selectedVerses) && selectedVerses.length > 0) {
      return [...selectedVerses].sort((a, b) => a.verse - b.verse);
    }
    return selectedVerseObj ? [selectedVerseObj] : [];
  }, [selectedVerses, selectedVerseObj]);

  const primaryVerse = versesList[0] || null;
  const primaryId = primaryVerse?.canonicalId || '';

  const savedNoteForPrimary = primaryVerse
    ? notes?.[primaryId]?.text ?? activeNote ?? ''
    : '';

  const resolvedHighlight = useMemo(() => {
    if (versesList.length === 0) return activeHighlight || null;
    if (versesList.length === 1) {
      return highlights?.[versesList[0].canonicalId] ?? activeHighlight ?? null;
    }
    const first = highlights?.[versesList[0].canonicalId] || null;
    if (!first) return null;
    return versesList.every((v) => (highlights?.[v.canonicalId] || null) === first) ? first : null;
  }, [versesList, highlights, activeHighlight]);

  const hasAnyHighlight = useMemo(
    () => versesList.some((v) => Boolean(highlights?.[v.canonicalId])) || Boolean(activeHighlight),
    [versesList, highlights, activeHighlight]
  );

  const isBookmarked = useMemo(
    () => versesList.length > 0 && versesList.every((v) => Boolean(bookmarks?.[v.canonicalId])),
    [versesList, bookmarks]
  );

  const isDarkMode =
    typeof document !== 'undefined' &&
    document.documentElement.getAttribute('data-mode') !== 'light';

  const [copied, setCopied] = useState(false);
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [noteDraft, setNoteDraft] = useState(savedNoteForPrimary);
  const draftsMemoryRef = useRef({});
  const [showCollectionsPicker, setShowCollectionsPicker] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [showShareCard, setShowShareCard] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState(null);
  const [confirmDiscardOpen, setConfirmDiscardOpen] = useState(false);

  const touchStartYRef = useRef(null);

  useEffect(() => {
    if (!isOpen || !primaryId) return;
    const rememberedDraft = draftsMemoryRef.current[primaryId];
    const initial = rememberedDraft !== undefined ? rememberedDraft : savedNoteForPrimary;
    setNoteDraft(initial);
    setShowNoteEditor(Boolean(rememberedDraft !== undefined));
    setShowCollectionsPicker(false);
    setShowShareCard(false);
    setStatusFeedback(null);
    setConfirmDiscardOpen(false);
  }, [isOpen, primaryId, savedNoteForPrimary]);

  const hasUnsavedNote = showNoteEditor && noteDraft.trim() !== savedNoteForPrimary.trim();

  const attemptClose = () => {
    if (hasUnsavedNote && !confirmDiscardOpen) {
      onExpandedChange?.(true);
      setConfirmDiscardOpen(true);
      return;
    }
    if (primaryId) delete draftsMemoryRef.current[primaryId];
    onExpandedChange?.(false);
    onClose?.();
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const onBack = (e) => {
      e.preventDefault();
      if (showShareCard) setShowShareCard(false);
      else if (showCollectionsPicker) setShowCollectionsPicker(false);
      else if (isExpanded) {
        if (hasUnsavedNote && !confirmDiscardOpen) setConfirmDiscardOpen(true);
        else onExpandedChange?.(false);
      } else {
        attemptClose();
      }
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  });

  if (!isOpen || !primaryVerse) return null;

  const verseNumsLabel = formatVerseNumbersLabel(versesList.map((v) => v.verse));
  const refTitle = `${primaryVerse.bookName} ${primaryVerse.chapter}:${verseNumsLabel}`;
  const combinedText = versesList
    .map((v) => (versesList.length > 1 ? `${v.verse}. ${v.text}` : v.text))
    .join(' ');

  const activeSwatch = ADAPTIVE_PALETTE.find((p) => p.id === resolvedHighlight) || null;
  const capsuleStyle = activeSwatch
    ? { backgroundColor: isDarkMode ? activeSwatch.darkCapsule : activeSwatch.lightCapsule }
    : undefined;
  const previewWashStyle = activeSwatch
    ? {
        backgroundColor: isDarkMode ? activeSwatch.darkWash : activeSwatch.lightWash,
        boxDecorationBreak: 'clone',
        WebkitBoxDecorationBreak: 'clone',
        padding: '1px 5px',
        borderRadius: '5px',
      }
    : undefined;

  const showTempStatus = (msg) => {
    setStatusFeedback(msg);
    setTimeout(() => setStatusFeedback(null), 1800);
  };

  const handleSelectHighlight = (colorId) => {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(8);
      } catch {
        // Optional haptics
      }
    }
    const nextColor = resolvedHighlight === colorId ? null : colorId;
    onSetHighlight?.(nextColor, versesList.map((v) => v.canonicalId));
  };

  const handleCopy = async () => {
    const txt = `“${combinedText}” — ${refTitle} (${primaryVerse.versionShort})`;
    try {
      await navigator.clipboard.writeText(txt);
    } catch {
      // Ignored
    }
    setCopied(true);
    showTempStatus('Copied');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleShareText = async () => {
    const txt = `“${combinedText}”\n— ${refTitle} (${primaryVerse.versionShort})\n\nShared via Faith Companion`;
    try {
      await Share.share({ title: refTitle, text: txt });
    } catch {
      try {
        await navigator.clipboard.writeText(txt);
        showTempStatus('Copied text to share');
      } catch {
        // Ignored
      }
    }
  };

  const handlePptx = async () => {
    setStatusFeedback('Creating slide...');
    try {
      await exportVersesToPptx({
        refTitle,
        versionLabel: primaryVerse.versionShort,
        verses: versesList.map((v) => ({ verse: v.verse, text: v.text })),
      });
      showTempStatus('Slide (.pptx) exported');
    } catch {
      showTempStatus('Export failed');
    }
  };

  const handleNoteChange = (val) => {
    setNoteDraft(val);
    if (primaryId) {
      if (val.trim() !== savedNoteForPrimary.trim()) {
        draftsMemoryRef.current[primaryId] = val;
      } else {
        delete draftsMemoryRef.current[primaryId];
      }
    }
  };

  const handleCommitNote = () => {
    onSaveNote?.(noteDraft, primaryId);
    if (primaryId) delete draftsMemoryRef.current[primaryId];
    setConfirmDiscardOpen(false);
    showTempStatus(noteDraft.trim() ? 'Note saved' : 'Note cleared');
  };

  if (showShareCard) {
    return (
      <VerseImageStudioModal
        isOpen={showShareCard}
        onClose={() => setShowShareCard(false)}
        verseText={combinedText}
        verseRef={refTitle}
        subtitle={`${primaryVerse.versionShort} Scripture`}
      />
    );
  }

  /* ---------------- ADAPTIVE HIGHLIGHT PALETTE RENDERER ---------------- */
  const renderPalette = (compact = false) => (
    <div className="flex items-center gap-1 shrink-0">
      <div
        className={`rounded-full p-[4px] flex items-center gap-[4px] transition-colors duration-300 motion-reduce:transition-none ${
          activeSwatch ? '' : 'bg-[var(--surface-elevated)]'
        }`}
        style={capsuleStyle}
        role="group"
        aria-label="Highlight color options"
      >
        {ADAPTIVE_PALETTE.map((sw) => {
          const isSelected = resolvedHighlight === sw.id;
          const sizeClass = compact
            ? activeSwatch
              ? isSelected
                ? 'w-[34px] h-[34px]'
                : 'w-[22px] h-[22px]'
              : 'w-[26px] h-[26px]'
            : activeSwatch
              ? isSelected
                ? 'w-[40px] h-[40px]'
                : 'w-[25px] h-[25px]'
              : 'w-[28px] h-[28px]';

          return (
            <button
              key={sw.id}
              type="button"
              onClick={() => handleSelectHighlight(sw.id)}
              aria-label={sw.label}
              aria-pressed={isSelected}
              className={`${sizeClass} rounded-full flex items-center justify-center shrink-0 transition-all duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none active:scale-95`}
              style={{ backgroundColor: sw.hex }}
            >
              {isSelected && <Check size={compact ? 14 : 16} strokeWidth={2.75} className="text-[#252131]" />}
            </button>
          );
        })}
      </div>

      {(!compact || hasAnyHighlight) && (
        <button
          type="button"
          onClick={() => onSetHighlight?.(null, versesList.map((v) => v.canonicalId))}
          disabled={!hasAnyHighlight}
          aria-label="Clear highlight"
          title="Clear highlight"
          className={`${compact ? 'w-8 h-8' : 'w-10 h-10'} rounded-full flex items-center justify-center transition-opacity shrink-0 ${
            hasAnyHighlight
              ? 'text-text-muted hover:text-text-main hover:bg-[var(--surface-elevated)]'
              : 'text-text-muted/35'
          }`}
        >
          <Eraser size={compact ? 15 : 18} />
        </button>
      )}
    </div>
  );

  /* ---------------- 1. NON-BLOCKING COMPACT BOTTOM TRAY (DEFAULT) ---------------- */
  if (!isExpanded) {
    return createPortal(
      <div className={`fixed bottom-0 left-0 right-0 ${dockZIndexClass} pointer-events-none`}>
        <div
          onTouchStart={(e) => {
            touchStartYRef.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            const startY = touchStartYRef.current;
            const endY = e.changedTouches[0]?.clientY ?? null;
            touchStartYRef.current = null;
            if (startY === null || endY === null) return;
            const dy = endY - startY;
            if (dy < -32) {
              onExpandedChange?.(true);
            } else if (dy > 48) {
              attemptClose();
            }
          }}
          className="max-w-md mx-auto fc-solid rounded-t-[26px] border-t border-x border-[var(--surface-border)] shadow-2xl px-4 pt-2 pointer-events-auto animate-slide-up"
          style={{ paddingBottom: 'calc(0.8rem + env(safe-area-inset-bottom, 0px))' }}
        >
          {/* Handle + Reference + Clear */}
          <div className="flex items-center justify-between gap-2 pb-2">
            <button
              type="button"
              onClick={() => onExpandedChange?.(true)}
              className="w-8 h-6 flex items-center justify-start text-text-muted shrink-0"
              aria-label="Expand verse actions"
            >
              <ChevronUp size={16} />
            </button>

            <button
              type="button"
              onClick={() => onExpandedChange?.(true)}
              className="flex-1 min-w-0 text-center"
            >
              <div className="w-9 h-1 rounded-full bg-[var(--surface-border)] mx-auto mb-1" />
              <span className="text-xs font-extrabold text-text-main truncate block">
                {refTitle}
                {statusFeedback && (
                  <span className="text-accent-violet font-bold ml-1.5">
                    · {statusFeedback}
                  </span>
                )}
              </span>
            </button>

            <button
              type="button"
              onClick={attemptClose}
              aria-label="Clear selection"
              className="w-7 h-7 rounded-full bg-[var(--surface-elevated)] flex items-center justify-center text-text-muted hover:text-text-main shrink-0 active:scale-95"
            >
              <X size={14} />
            </button>
          </div>

          {/* Horizontal Scrollable Dock: Adaptive Palette + Quick Action Tiles */}
          <div
            className="flex items-center gap-2 overflow-x-auto pb-1.5"
            style={{ scrollbarWidth: 'none' }}
          >
            {renderPalette(true)}

            <button
              type="button"
              onClick={() =>
                onToggleBookmark?.(
                  versesList.map((v) => ({
                    canonicalId: v.canonicalId,
                    ref: `${v.bookName} ${v.chapter}:${v.verse}`,
                    text: v.text,
                    versionShort: v.versionShort,
                  }))
                )
              }
              className="h-12 min-w-[54px] px-2.5 rounded-2xl bg-[var(--surface-elevated)] flex flex-col items-center justify-center gap-0.5 shrink-0 active:scale-95"
            >
              <Bookmark
                size={16}
                className="text-accent-violet"
                fill={isBookmarked ? 'currentColor' : 'none'}
              />
              <span className="text-[11px] font-semibold text-text-main leading-none">
                {isBookmarked ? 'Saved' : 'Save'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowNoteEditor(true);
                onExpandedChange?.(true);
              }}
              className="h-12 min-w-[54px] px-2.5 rounded-2xl bg-[var(--surface-elevated)] flex flex-col items-center justify-center gap-0.5 shrink-0 active:scale-95"
            >
              <PenLine size={16} className="text-accent-violet" />
              <span className="text-[11px] font-semibold text-text-main leading-none">Note</span>
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="h-12 min-w-[54px] px-2.5 rounded-2xl bg-[var(--surface-elevated)] flex flex-col items-center justify-center gap-0.5 shrink-0 active:scale-95"
            >
              {copied ? (
                <Check size={16} className="text-emerald-500" />
              ) : (
                <Copy size={16} className="text-accent-violet" />
              )}
              <span className="text-[11px] font-semibold text-text-main leading-none">
                {copied ? 'Copied' : 'Copy'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowShareCard(true)}
              className="h-12 min-w-[54px] px-2.5 rounded-2xl bg-[var(--surface-elevated)] flex flex-col items-center justify-center gap-0.5 shrink-0 active:scale-95"
            >
              <ImageIcon size={16} className="text-sky-500" />
              <span className="text-[11px] font-semibold text-text-main leading-none">Image</span>
            </button>

            <button
              type="button"
              onClick={handleShareText}
              className="h-12 min-w-[54px] px-2.5 rounded-2xl bg-[var(--surface-elevated)] flex flex-col items-center justify-center gap-0.5 shrink-0 active:scale-95"
            >
              <Share2 size={16} className="text-accent-violet" />
              <span className="text-[11px] font-semibold text-text-main leading-none">Share</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowCollectionsPicker(true);
                onExpandedChange?.(true);
              }}
              className="h-12 min-w-[58px] px-2.5 rounded-2xl bg-[var(--surface-elevated)] flex flex-col items-center justify-center gap-0.5 shrink-0 active:scale-95"
            >
              <FolderPlus size={16} className="text-accent-violet" />
              <span className="text-[11px] font-semibold text-text-main leading-none">Collect</span>
            </button>
          </div>

          {/* Swipe up for more cue */}
          <button
            type="button"
            onClick={() => onExpandedChange?.(true)}
            className="w-full pt-1 flex items-center justify-center gap-1 text-[11px] font-semibold text-text-muted hover:text-text-main"
          >
            <ChevronUp size={13} />
            <span>Swipe up for more (Compare, Memory, Topics &amp; Slide)</span>
          </button>
        </div>
      </div>,
      document.body
    );
  }

  /* ---------------- 2. EXPANDED STUDY & EXPORT SHEET ---------------- */
  return createPortal(
    <div
      onClick={() => {
        if (hasUnsavedNote && !confirmDiscardOpen) setConfirmDiscardOpen(true);
        else onExpandedChange?.(false);
      }}
      className="fixed inset-0 z-[1650] bg-black/45 backdrop-blur-[2px] flex items-end justify-center p-0 animate-fade-in"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartYRef.current = e.touches[0]?.clientY ?? null;
        }}
        onTouchEnd={(e) => {
          const startY = touchStartYRef.current;
          const endY = e.changedTouches[0]?.clientY ?? null;
          touchStartYRef.current = null;
          if (startY !== null && endY !== null && endY - startY > 70 && e.currentTarget.scrollTop <= 4) {
            if (hasUnsavedNote && !confirmDiscardOpen) setConfirmDiscardOpen(true);
            else onExpandedChange?.(false);
          }
        }}
        className="w-full max-w-md fc-solid rounded-t-[28px] px-5 pt-2 max-h-[88vh] overflow-y-auto shadow-2xl space-y-3.5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* Drag Handle -> Collapse back to Tray */}
        <button
          type="button"
          onClick={() => onExpandedChange?.(false)}
          aria-label="Collapse to compact dock"
          className="w-full py-1 flex items-center justify-center gap-1 text-text-muted"
        >
          <span className="w-10 h-1 rounded-full bg-[var(--surface-border)] block" />
        </button>

        {/* Header & Highlighted Scripture Preview */}
        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-[1.3rem] font-bold text-text-main leading-tight">{refTitle}</h2>
              <p className="text-xs font-semibold text-accent-violet mt-0.5">
                {primaryVerse.versionShort} · {versesList.length}{' '}
                {versesList.length === 1 ? 'verse' : 'verses'} selected
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onExpandedChange?.(false)}
                aria-label="Minimize to verse dock"
                title="Minimize"
                className="w-8 h-8 rounded-full fc-card flex items-center justify-center text-text-muted hover:text-text-main active:scale-95"
              >
                <ChevronDown size={16} />
              </button>
              <button
                type="button"
                onClick={attemptClose}
                aria-label="Close and clear selection"
                className="w-8 h-8 rounded-full fc-card flex items-center justify-center text-text-muted hover:text-text-main active:scale-95"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="max-h-36 overflow-y-auto pr-1">
            <p className="text-[15.5px] leading-relaxed text-text-main">
              <span style={previewWashStyle}>{renderPreviewText(combinedText)}</span>
            </p>
          </div>
        </div>

        <div className="h-px bg-[var(--surface-border)]" />

        {/* Highlight Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 min-h-[48px]">
          <span className="text-sm font-bold text-text-main">Highlight</span>
          {renderPalette(false)}
        </div>

        {/* Unsaved Draft Confirmation Banner */}
        {confirmDiscardOpen && (
          <div className="rounded-2xl p-3 bg-amber-500/12 border border-amber-500/25 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-text-main">Save your study note?</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (primaryId) delete draftsMemoryRef.current[primaryId];
                  setConfirmDiscardOpen(false);
                  onExpandedChange?.(false);
                }}
                className="px-2.5 py-1 rounded-full bg-[var(--surface-elevated)] text-xs font-semibold text-text-muted"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => {
                  handleCommitNote();
                  onExpandedChange?.(false);
                }}
                className="px-2.5 py-1 rounded-full fc-accent-bg text-xs font-bold"
              >
                Save
              </button>
            </div>
          </div>
        )}

        {/* Collections Picker OR Expanded Tools */}
        {showCollectionsPicker ? (
          <div className="fc-card rounded-2xl p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-text-main">Save to My Collections</span>
              <button
                type="button"
                onClick={() => setShowCollectionsPicker(false)}
                className="text-xs font-bold text-accent-violet"
              >
                Done
              </button>
            </div>
            {collections.map((col) => {
              const added = versesList.every((v) =>
                (col.items || []).some((i) => i.id === v.canonicalId)
              );
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() =>
                    onAddToCollection?.(col.id, {
                      ...primaryVerse,
                      canonicalId: primaryId,
                      ref: refTitle,
                      text: combinedText,
                      versesList,
                    })
                  }
                  className="w-full fc-solid rounded-xl px-3 py-2.5 flex items-center justify-between text-xs"
                >
                  <span className="font-bold text-text-main">{col.name}</span>
                  <span className={added ? 'text-emerald-600 font-bold' : 'text-accent-violet font-bold'}>
                    {added ? 'Saved ✓' : '+ Add'}
                  </span>
                </button>
              );
            })}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newColName.trim()) return;
                onCreateCollection?.(newColName.trim(), {
                  ...primaryVerse,
                  canonicalId: primaryId,
                  ref: refTitle,
                  text: combinedText,
                  versesList,
                });
                setNewColName('');
              }}
              className="flex gap-2 pt-1"
            >
              <input
                type="text"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="New collection name..."
                className="flex-1 px-3 py-2 rounded-xl bg-[var(--surface-elevated)] border border-[var(--surface-border)] text-xs text-text-main focus:outline-none"
              />
              <button type="submit" className="px-3.5 py-2 rounded-xl fc-accent-bg text-xs font-bold">
                Add
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Quick Actions */}
            <div className="grid grid-cols-4 gap-2 text-center">
              <button
                type="button"
                onClick={handleCopy}
                className="flex flex-col items-center gap-1 py-0.5 active:scale-95 transition-transform"
              >
                <span className="w-12 h-12 rounded-2xl fc-accent-soft text-accent-violet flex items-center justify-center">
                  {copied ? <Check size={19} className="text-emerald-500" /> : <Copy size={19} />}
                </span>
                <span className="text-xs font-semibold text-text-main">
                  {copied ? 'Copied' : 'Copy'}
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  onToggleBookmark?.(
                    versesList.map((v) => ({
                      canonicalId: v.canonicalId,
                      ref: `${v.bookName} ${v.chapter}:${v.verse}`,
                      text: v.text,
                      versionShort: v.versionShort,
                    }))
                  )
                }
                className="flex flex-col items-center gap-1 py-0.5 active:scale-95 transition-transform"
              >
                <span className="w-12 h-12 rounded-2xl fc-accent-soft text-accent-violet flex items-center justify-center">
                  <Bookmark size={19} fill={isBookmarked ? 'currentColor' : 'none'} />
                </span>
                <span className="text-xs font-semibold text-text-main">
                  {isBookmarked ? 'Saved' : 'Save'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShowCollectionsPicker(true)}
                className="flex flex-col items-center gap-1 py-0.5 active:scale-95 transition-transform"
              >
                <span className="w-12 h-12 rounded-2xl fc-accent-soft text-accent-violet flex items-center justify-center">
                  <FolderPlus size={19} />
                </span>
                <span className="text-xs font-semibold text-text-main">Collections</span>
              </button>

              <button
                type="button"
                onClick={handleShareText}
                className="flex flex-col items-center gap-1 py-0.5 active:scale-95 transition-transform"
              >
                <span className="w-12 h-12 rounded-2xl fc-accent-soft text-accent-violet flex items-center justify-center">
                  <Share2 size={19} />
                </span>
                <span className="text-xs font-semibold text-text-main">Share</span>
              </button>
            </div>

            {/* STUDY & EXPLORE */}
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-text-muted pt-1">
                Study &amp; Explore
              </p>

              <div className="fc-card rounded-2xl overflow-hidden divide-y divide-[var(--surface-border)]">
                <div>
                  <button
                    type="button"
                    onClick={() => setShowNoteEditor((open) => !open)}
                    className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--surface-elevated)] transition-colors"
                  >
                    <span className="w-11 h-11 rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                      <PenLine size={19} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-text-main">Study Note</p>
                      <p className="text-xs text-text-muted truncate">
                        {savedNoteForPrimary
                          ? savedNoteForPrimary
                          : 'Record your personal reflection'}
                      </p>
                    </div>
                    <ChevronRight
                      size={16}
                      className={`text-text-muted shrink-0 transition-transform ${showNoteEditor ? 'rotate-90' : ''}`}
                    />
                  </button>

                  {showNoteEditor && (
                    <div className="px-3.5 pb-3.5 pt-1 space-y-2 bg-[var(--surface-elevated)]/40">
                      <textarea
                        rows={3}
                        value={noteDraft}
                        onChange={(e) => handleNoteChange(e.target.value)}
                        placeholder={`Write your reflection on ${refTitle}...`}
                        className="w-full fc-solid rounded-xl p-3 text-sm text-text-main placeholder:text-text-muted focus:outline-none focus:border-accent-violet resize-none"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-text-muted">
                          {hasUnsavedNote ? 'Unsaved draft' : 'Stored privately offline'}
                        </span>
                        <button
                          type="button"
                          onClick={handleCommitNote}
                          className="px-4 py-1.5 rounded-full fc-accent-bg text-xs font-bold active:scale-95"
                        >
                          Save Note
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onExpandedChange?.(false);
                    onClose?.();
                    onOpenMemoryTrainer?.({ refTitle, verseText: combinedText });
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--surface-elevated)] transition-colors"
                >
                  <span className="w-11 h-11 rounded-2xl bg-amber-500/14 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                    <Brain size={19} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-text-main">Memory Trainer</p>
                    <p className="text-xs text-text-muted truncate">Memorize this scripture</p>
                  </div>
                  <ChevronRight size={16} className="text-text-muted shrink-0" />
                </button>

                {onEnableCompare && (
                  <button
                    type="button"
                    onClick={() => {
                      onExpandedChange?.(false);
                      onClose?.();
                      onEnableCompare?.();
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--surface-elevated)] transition-colors"
                  >
                    <span className="w-11 h-11 rounded-2xl bg-cyan-500/14 text-cyan-600 dark:text-cyan-300 flex items-center justify-center shrink-0">
                      <Columns2 size={19} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-text-main">Compare Translations</p>
                      <p className="text-xs text-text-muted truncate">Read in other Bible versions</p>
                    </div>
                    <ChevronRight size={16} className="text-text-muted shrink-0" />
                  </button>
                )}

                {onOpenRelatedTopics && (
                  <button
                    type="button"
                    onClick={() => {
                      onExpandedChange?.(false);
                      onClose?.();
                      onOpenRelatedTopics?.(primaryVerse.chapter, versesList.map((v) => v.verse));
                    }}
                    className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--surface-elevated)] transition-colors"
                  >
                    <span className="w-11 h-11 rounded-2xl bg-emerald-500/14 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                      <Compass size={19} />
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-bold text-text-main">Related Bible Topics</p>
                      <p className="text-xs text-text-muted truncate">
                        Explore scriptures on similar topics
                      </p>
                    </div>
                    <ChevronRight size={16} className="text-text-muted shrink-0" />
                  </button>
                )}
              </div>
            </div>

            {/* CREATE & EXPORT */}
            <div className="space-y-1.5">
              <p className="text-xs font-extrabold uppercase tracking-wider text-text-muted pt-1">
                Create &amp; Export
              </p>

              <div className="fc-card rounded-2xl overflow-hidden divide-y divide-[var(--surface-border)]">
                <button
                  type="button"
                  onClick={() => setShowShareCard(true)}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--surface-elevated)] transition-colors"
                >
                  <span className="w-11 h-11 rounded-2xl bg-blue-500/14 text-blue-600 dark:text-blue-300 flex items-center justify-center shrink-0">
                    <ImageIcon size={19} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-text-main">Create Verse Image</p>
                    <p className="text-xs text-text-muted truncate">
                      Design a beautiful scripture card
                    </p>
                  </div>
                  <ChevronRight size={16} className="text-text-muted shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={handlePptx}
                  className="w-full px-3.5 py-2.5 flex items-center gap-3 text-left hover:bg-[var(--surface-elevated)] transition-colors"
                >
                  <span className="w-11 h-11 rounded-2xl bg-violet-500/12 text-violet-600 dark:text-violet-300 flex items-center justify-center shrink-0">
                    <FileSpreadsheet size={19} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-bold text-text-main">Export Church Slide</p>
                    <p className="text-xs text-text-muted truncate">Create a PowerPoint slide</p>
                  </div>
                  <ChevronRight size={16} className="text-text-muted shrink-0" />
                </button>
              </div>
            </div>
          </>
        )}

        {statusFeedback && (
          <p className="text-center text-xs font-bold text-accent-violet pt-1">{statusFeedback}</p>
        )}
      </div>
    </div>,
    document.body
  );
};

export default VerseExportSheet;
