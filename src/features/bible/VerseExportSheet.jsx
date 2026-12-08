import React, { useState, useRef, useEffect } from 'react';
import {
  X,
  Copy,
  Check,
  BookmarkPlus,
  FileSpreadsheet,
  Image as ImageIcon,
  Brain,
  StickyNote,
  Download,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { exportVersesToPptx } from './bibleStorage';

const HIGHLIGHT_SWATCHES = [
  { id: 'gold', label: 'Gold', bg: 'bg-amber-400' },
  { id: 'mint', label: 'Mint', bg: 'bg-emerald-400' },
  { id: 'sky', label: 'Sky', bg: 'bg-sky-400' },
  { id: 'rose', label: 'Rose', bg: 'bg-rose-400' },
];

/**
 * Verse Action Sheet & Export Modal:
 * Highlight, Copy, Save Note, Add to My Collections, Practice Memory Trainer,
 * Export Church Presentation (.pptx), and Share Visual Verse Card (.png).
 */
const VerseExportSheet = ({
  isOpen,
  onClose,
  selectedVerseObj, // { canonicalId, bookName, chapter, verse, text, versionShort }
  activeHighlight,
  activeNote,
  collections = [],
  onSetHighlight,
  onSaveNote,
  onAddToCollection,
  onCreateCollection,
  onOpenMemoryTrainer,
}) => {
  const [copied, setCopied] = useState(false);
  const [noteDraft, setNoteDraft] = useState(activeNote || '');
  const [showCollectionsPicker, setShowCollectionsPicker] = useState(false);
  const [newColName, setNewColName] = useState('');
  const [showShareCard, setShowShareCard] = useState(false);
  const [exportStatus, setExportStatus] = useState(null);
  const cardRef = useRef(null);

  useEffect(() => {
    setNoteDraft(activeNote || '');
    setShowCollectionsPicker(false);
    setShowShareCard(false);
    setExportStatus(null);
  }, [selectedVerseObj?.canonicalId, activeNote]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      if (showShareCard) setShowShareCard(false);
      else onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, showShareCard, onClose]);

  if (!isOpen || !selectedVerseObj) return null;

  const refTitle = `${selectedVerseObj.bookName} ${selectedVerseObj.chapter}:${selectedVerseObj.verse}`;

  const handleCopy = async () => {
    const txt = `“${selectedVerseObj.text}” — ${refTitle} (${selectedVerseObj.versionShort})`;
    try {
      await navigator.clipboard.writeText(txt);
    } catch {
      // Fallback ignored
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handlePptx = async () => {
    setExportStatus('Building .pptx...');
    await exportVersesToPptx({
      refTitle,
      versionLabel: selectedVerseObj.versionShort,
      verses: [{ verse: selectedVerseObj.verse, text: selectedVerseObj.text }],
    });
    setExportStatus('Slide .pptx exported!');
    setTimeout(() => setExportStatus(null), 2200);
  };

  const handleExportCard = async () => {
    if (!cardRef.current) return;
    setExportStatus('Rendering card...');
    try {
      const canvas = await html2canvas(cardRef.current, { scale: 2, backgroundColor: null });
      const dataUrl = canvas.toDataURL('image/png');
      const fileName = `verse-${selectedVerseObj.canonicalId.replace(/\./g, '-')}.png`;
      try {
        const res = await Filesystem.writeFile({
          path: fileName,
          data: dataUrl.split(',')[1],
          directory: Directory.Cache,
        });
        await Share.share({ title: refTitle, url: res.uri });
      } catch {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = fileName;
        a.click();
      }
      setExportStatus('Card ready!');
    } catch {
      setExportStatus('Failed to generate card');
    }
  };

  return (
    <div className="fixed inset-0 z-[1650] bg-black/65 backdrop-blur-sm flex items-end justify-center p-0 animate-fade-in">
      <div
        className="w-full max-w-md fc-solid rounded-t-[28px] p-5 space-y-4 max-h-[88vh] overflow-y-auto shadow-2xl"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-accent-violet">
              {refTitle} • {selectedVerseObj.versionShort}
            </span>
            <p className="text-xs text-text-muted line-clamp-2 mt-0.5 italic">
              “{selectedVerseObj.text}”
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full fc-card flex items-center justify-center text-text-main shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Highlight Swatches */}
        <div className="flex items-center justify-between fc-card rounded-2xl px-3.5 py-2.5">
          <span className="text-xs font-bold text-text-main">Highlight</span>
          <div className="flex items-center gap-2">
            {HIGHLIGHT_SWATCHES.map((sw) => (
              <button
                key={sw.id}
                type="button"
                onClick={() => onSetHighlight(activeHighlight === sw.id ? null : sw.id)}
                className={`w-6 h-6 rounded-full ${sw.bg} flex items-center justify-center transition ${
                  activeHighlight === sw.id ? 'ring-2 ring-offset-2 ring-[var(--accent-violet)] scale-110' : ''
                }`}
                aria-label={sw.label}
              >
                {activeHighlight === sw.id && <Check size={12} className="text-slate-950" />}
              </button>
            ))}
            {activeHighlight && (
              <button
                type="button"
                onClick={() => onSetHighlight(null)}
                className="text-[11px] font-bold text-text-muted pl-1"
              >
                Clear
              </button>
            )}
          </div>
        </div>

        {/* Share Card Visual Preview */}
        {showShareCard ? (
          <div className="space-y-3">
            <div
              ref={cardRef}
              className="fc-hero rounded-3xl p-6 text-white space-y-3 shadow-xl border border-white/15"
            >
              <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-amber-300">
                {refTitle} ({selectedVerseObj.versionShort})
              </span>
              <p className="text-base font-serif leading-relaxed text-white">
                “{selectedVerseObj.text}”
              </p>
              <div className="pt-2 border-t border-white/15 text-[10px] text-white/60 font-semibold">
                Faith Companion Bible
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleExportCard}
                className="flex-1 py-2.5 rounded-xl fc-accent-bg text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
              >
                <Download size={14} /> Share / Save PNG
              </button>
              <button
                type="button"
                onClick={() => setShowShareCard(false)}
                className="px-4 py-2.5 rounded-xl fc-card text-xs font-bold text-text-main"
              >
                Back
              </button>
            </div>
          </div>
        ) : showCollectionsPicker ? (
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
              const added = (col.items || []).some((i) => i.id === selectedVerseObj.canonicalId);
              return (
                <button
                  key={col.id}
                  type="button"
                  onClick={() => onAddToCollection(col.id, selectedVerseObj)}
                  className="w-full fc-solid rounded-xl px-3 py-2 flex items-center justify-between text-xs"
                >
                  <span className="font-bold text-text-main">{col.name}</span>
                  <span className={added ? 'text-emerald-500 font-bold' : 'text-accent-violet font-bold'}>
                    {added ? 'Saved ✓' : '+ Add'}
                  </span>
                </button>
              );
            })}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newColName.trim()) return;
                onCreateCollection(newColName.trim(), selectedVerseObj);
                setNewColName('');
              }}
              className="flex gap-2 pt-1"
            >
              <input
                type="text"
                value={newColName}
                onChange={(e) => setNewColName(e.target.value)}
                placeholder="New collection name..."
                className="flex-1 px-3 py-2 rounded-xl bg-black/5 border border-[var(--surface-border)] text-xs text-text-main focus:outline-none"
              />
              <button type="submit" className="px-3.5 py-2 rounded-xl fc-accent-bg text-xs font-bold">
                Add
              </button>
            </form>
          </div>
        ) : (
          <>
            {/* Quick Action Grid */}
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <button
                type="button"
                onClick={handleCopy}
                className="fc-card rounded-2xl p-3 font-bold text-text-main flex items-center gap-2"
              >
                {copied ? <Check size={15} className="text-emerald-500" /> : <Copy size={15} className="text-accent-violet" />}
                <span>{copied ? 'Copied Verse!' : 'Copy Verse'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCollectionsPicker(true)}
                className="fc-card rounded-2xl p-3 font-bold text-text-main flex items-center gap-2"
              >
                <BookmarkPlus size={15} className="text-accent-violet" />
                <span>My Collections</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onOpenMemoryTrainer?.();
                }}
                className="fc-card rounded-2xl p-3 font-bold text-text-main flex items-center gap-2"
              >
                <Brain size={15} className="text-amber-500" />
                <span>Memory Trainer</span>
              </button>

              <button
                type="button"
                onClick={() => setShowShareCard(true)}
                className="fc-card rounded-2xl p-3 font-bold text-text-main flex items-center gap-2"
              >
                <ImageIcon size={15} className="text-sky-500" />
                <span>Share Verse Card</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handlePptx}
              className="w-full py-3 rounded-2xl fc-accent-bg text-xs font-extrabold flex items-center justify-center gap-2 shadow"
            >
              <FileSpreadsheet size={15} />
              Export Church Slide (.pptx)
            </button>

            {/* Study Note Box */}
            <div className="fc-card rounded-2xl p-3 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-text-main">
                <span className="inline-flex items-center gap-1.5">
                  <StickyNote size={13} className="text-accent-violet" /> Study Note
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onSaveNote(noteDraft);
                    setExportStatus('Note saved');
                    setTimeout(() => setExportStatus(null), 1500);
                  }}
                  className="text-accent-violet font-extrabold"
                >
                  Save Note
                </button>
              </div>
              <textarea
                rows={2}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write a personal reflection on this verse..."
                className="w-full bg-transparent text-xs text-text-main placeholder:text-text-muted focus:outline-none resize-none"
              />
            </div>
          </>
        )}

        {exportStatus && (
          <p className="text-center text-[11px] font-bold text-accent-violet">{exportStatus}</p>
        )}
      </div>
    </div>
  );
};

export default VerseExportSheet;
