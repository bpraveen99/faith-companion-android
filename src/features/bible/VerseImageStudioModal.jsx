import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Shuffle,
  ImagePlus,
  Download,
  Share2,
  AlignCenter,
  AlignLeft,
  AlignVerticalJustifyEnd,
  AlignVerticalJustifyCenter,
  BookOpen,
  Check,
  Sparkles,
} from 'lucide-react';
import html2canvas from 'html2canvas';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { ALL_BACKDROPS, getDailyScenicBackdrop } from './verseBackdrops';

const FONT_MODES = [
  { id: 'serif', label: 'Classic Serif', className: 'font-serif font-bold' },
  { id: 'sans', label: 'Modern Sans', className: 'font-sans font-extrabold' },
  { id: 'editorial', label: 'Warm Italic', className: 'font-serif italic font-semibold' },
];

/**
 * YouVersion-style Verse Image Studio modal.
 * Lets users browse scenic images + atmospheric gradients, upload their own photo,
 * customize font/alignment/contrast, and share or save crisp PNG verse cards.
 */
const VerseImageStudioModal = ({
  isOpen,
  onClose,
  verseText,
  verseRef,
  subtitle = 'Verse of the Day',
  initialBackdropId = null,
}) => {
  const defaultBackdrop = initialBackdropId || getDailyScenicBackdrop().id;
  const [selectedId, setSelectedId] = useState(defaultBackdrop);
  const [customPhoto, setCustomPhoto] = useState(null); // { id: 'custom-photo', kind: 'image', label: 'My Photo', imageUrl }
  const [aspectRatio, setAspectRatio] = useState('square'); // 'square' | 'story'
  const [fontMode, setFontMode] = useState('serif');
  const [textAlign, setTextAlign] = useState('center');
  const [textPosition, setTextPosition] = useState('center'); // 'center' | 'bottom'
  const [scrimLevel, setScrimLevel] = useState(32); // 0..70 %
  const [statusMsg, setStatusMsg] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  const cardRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setSelectedId(initialBackdropId || getDailyScenicBackdrop().id);
      setStatusMsg(null);
    }
  }, [isOpen, initialBackdropId, verseRef]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, onClose]);

  if (!isOpen || !verseText) return null;

  const backdropList = customPhoto ? [customPhoto, ...ALL_BACKDROPS] : ALL_BACKDROPS;
  const activeBackdrop = backdropList.find((b) => b.id === selectedId) || backdropList[0];
  const isLightCard = Boolean(activeBackdrop?.isLight);
  const activeFont = FONT_MODES.find((f) => f.id === fontMode) || FONT_MODES[0];

  const handleShuffle = () => {
    const pool = backdropList.filter((b) => b.id !== selectedId);
    if (pool.length === 0) return;
    const next = pool[Math.floor(Math.random() * pool.length)];
    setSelectedId(next.id);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomPhoto({
          id: 'custom-photo',
          isCustom: true,
          kind: 'image',
          label: 'My Photo',
          imageUrl: reader.result,
          fallbackGradient: 'linear-gradient(145deg, #16153c 0%, #1e293b 100%)',
        });
        setSelectedId('custom-photo');
        // Keep faces/subjects clear at top by defaulting custom photos to lower-third quote layout
        setTextPosition('bottom');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleRemoveCustomPhoto = () => {
    setCustomPhoto(null);
    if (selectedId === 'custom-photo') {
      setSelectedId(initialBackdropId || getDailyScenicBackdrop().id);
      setTextPosition('center');
    }
  };

  const captureAndExport = async (mode = 'share') => {
    if (!cardRef.current || isExporting) return;
    setIsExporting(true);
    setStatusMsg(mode === 'share' ? 'Preparing image...' : 'Saving PNG...');

    try {
      const canvas = await html2canvas(cardRef.current, {
        scale: 2,
        backgroundColor: null,
        useCORS: true,
        allowTaint: true,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const slug = String(verseRef || 'verse')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const fileName = `faith-companion-${slug || 'verse'}.png`;

      if (mode === 'save') {
        try {
          await Filesystem.writeFile({
            path: fileName,
            data: dataUrl.split(',')[1],
            directory: Directory.Documents,
          });
          setStatusMsg('Saved to Documents!');
        } catch {
          const a = document.createElement('a');
          a.href = dataUrl;
          a.download = fileName;
          a.click();
          setStatusMsg('Image downloaded!');
        }
      } else {
        try {
          const res = await Filesystem.writeFile({
            path: fileName,
            data: dataUrl.split(',')[1],
            directory: Directory.Cache,
          });
          await Share.share({
            title: verseRef || 'Verse Card',
            text: `“${verseText}” — ${verseRef}`,
            url: res.uri,
            dialogTitle: 'Share Verse Image',
          });
          setStatusMsg('Shared!');
        } catch (err) {
          if (err?.message !== 'Share canceled') {
            const a = document.createElement('a');
            a.href = dataUrl;
            a.download = fileName;
            a.click();
            setStatusMsg('Image downloaded!');
          } else {
            setStatusMsg(null);
          }
        }
      }
    } catch (err) {
      console.error('Verse studio export error:', err);
      setStatusMsg('Could not export image');
    } finally {
      setIsExporting(false);
      setTimeout(() => setStatusMsg(null), 2200);
    }
  };

  const textColor = isLightCard ? '#1e1b2e' : '#ffffff';
  const mutedColor = isLightCard ? 'rgba(30,27,46,0.70)' : 'rgba(255,255,255,0.78)';
  const accentColor = isLightCard ? '#b45309' : '#fde68a';
  const scrimAlpha = isLightCard ? 0 : scrimLevel / 100;

  return createPortal(
    <div className="fixed inset-0 z-[1700] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      {/* Header */}
      <div
        className="fc-hero px-4 pb-10 text-white shrink-0"
        style={{ paddingTop: 'calc(0.9rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0 active:scale-95"
              aria-label="Close Verse Studio"
            >
              <X size={18} />
            </button>
            <div className="min-w-0">
              <h1 className="text-base font-extrabold text-white truncate flex items-center gap-1.5">
                <Sparkles size={15} className="text-amber-300 shrink-0" />
                <span>Verse Image Studio</span>
              </h1>
              <p className="text-xs text-white/75 truncate">{verseRef}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleShuffle}
            className="px-3 py-1.5 rounded-full bg-white/15 border border-white/20 text-xs font-bold text-white inline-flex items-center gap-1.5 active:scale-95 shrink-0"
          >
            <Shuffle size={13} />
            <span>Shuffle</span>
          </button>
        </div>
      </div>

      {/* Main Studio Canvas */}
      <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 flex-1 overflow-y-auto px-4 pt-4 pb-6 space-y-4">
        {statusMsg && (
          <div className="fc-accent-bg rounded-full px-4 py-1.5 text-xs font-bold text-center shadow">
            {statusMsg}
          </div>
        )}

        {/* Live Share Card Preview */}
        <div className="flex justify-center">
          <div
            ref={cardRef}
            className={`relative w-full overflow-hidden rounded-3xl shadow-2xl flex flex-col justify-between transition-all ${
              aspectRatio === 'story' ? 'max-w-[270px] aspect-[9/14] p-6' : 'max-w-[340px] aspect-square p-6'
            }`}
            style={{
              background: activeBackdrop.fallbackGradient || activeBackdrop.gradient,
              color: textColor,
            }}
          >
            {activeBackdrop.kind === 'image' && (
              <img
                src={activeBackdrop.imageUrl}
                alt={activeBackdrop.label}
                crossOrigin="anonymous"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}

            {/* Dynamic Readability Scrim */}
            {!isLightCard && scrimAlpha > 0 && (
              <div
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    textPosition === 'bottom'
                      ? `linear-gradient(180deg, rgba(8,10,20,${Math.min(0.65, scrimAlpha * 0.95).toFixed(
                          2
                        )}) 0%, rgba(8,10,20,${(scrimAlpha * 0.25).toFixed(
                          2
                        )}) 34%, rgba(8,10,20,${Math.min(0.92, scrimAlpha * 1.45 + 0.2).toFixed(2)}) 72%, rgba(8,10,20,${Math.min(0.95, scrimAlpha * 1.55 + 0.25).toFixed(2)}) 100%)`
                      : `linear-gradient(180deg, rgba(10,12,24,${(scrimAlpha * 0.7).toFixed(
                          2
                        )}) 0%, rgba(10,12,24,${(scrimAlpha * 0.6).toFixed(
                          2
                        )}) 48%, rgba(10,12,24,${Math.min(0.86, scrimAlpha * 1.25).toFixed(2)}) 100%)`,
                }}
              />
            )}

            {/* Editorial Top Header */}
            <div
              className="relative z-10 flex items-center justify-between gap-2.5"
              style={{ textShadow: isLightCard ? 'none' : '0 1px 6px rgba(0,0,0,0.65)' }}
            >
              <div className="flex items-center gap-2 shrink-0">
                <span
                  className="w-[3px] h-6 rounded-full shrink-0"
                  style={{ backgroundColor: accentColor }}
                />
                {String(subtitle).trim().toLowerCase() === 'verse of the day' ? (
                  <div
                    className="text-[10px] font-extrabold uppercase tracking-[0.14em] leading-[1.25]"
                    style={{ color: accentColor }}
                  >
                    <div>Verse of</div>
                    <div>the Day</div>
                  </div>
                ) : (
                  <span
                    className="text-[10px] font-extrabold uppercase tracking-[0.14em] leading-tight"
                    style={{ color: accentColor }}
                  >
                    {subtitle}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 min-w-0 justify-end">
                <BookOpen size={13} style={{ color: accentColor }} className="shrink-0" />
                <span
                  className="text-[11px] font-bold truncate"
                  style={{ color: textColor }}
                >
                  {verseRef}
                </span>
              </div>
            </div>

            {/* Verse Copy + Ornamental Divider + Branded Footer */}
            <div
              className={`relative z-10 flex flex-col ${
                textPosition === 'bottom' ? 'mt-auto pt-6' : 'my-auto py-3'
              }`}
            >
              <div className={textAlign === 'center' ? 'text-center' : 'text-left'}>
                <p
                  className={`${activeFont.className} ${
                    /[\u0C00-\u0C7F]/.test(verseText) ? 'leading-[1.7]' : 'leading-relaxed'
                  } ${verseText.length > 140 ? 'text-[15px]' : 'text-[17px]'}`}
                  style={{
                    color: textColor,
                    textShadow: isLightCard ? 'none' : '0 2px 14px rgba(0,0,0,0.78)',
                  }}
                >
                  <span style={{ color: accentColor }} className="font-serif font-extrabold mr-0.5">
                    “
                  </span>
                  {verseText}
                  <span style={{ color: accentColor }} className="font-serif font-extrabold ml-0.5">
                    ”
                  </span>
                </p>
              </div>
            </div>

            {/* Ornamental Gold Divider + Centered App Brand Footer */}
            <div className="relative z-10 space-y-2.5">
              <div className="flex items-center gap-2.5 px-4">
                <div
                  className="h-[1px] flex-1"
                  style={{
                    backgroundColor: isLightCard ? 'rgba(180,83,9,0.28)' : 'rgba(253,230,138,0.35)',
                  }}
                />
                <span className="text-[11px] leading-none" style={{ color: accentColor }}>
                  ❖
                </span>
                <div
                  className="h-[1px] flex-1"
                  style={{
                    backgroundColor: isLightCard ? 'rgba(180,83,9,0.28)' : 'rgba(253,230,138,0.35)',
                  }}
                />
              </div>

              <div className="flex items-center justify-center gap-2">
                <img
                  src="/assets/app-icon.png"
                  alt=""
                  crossOrigin="anonymous"
                  className="w-6 h-6 rounded-lg object-cover shadow-sm"
                />
                <span
                  className="w-[1px] h-3.5"
                  style={{
                    backgroundColor: isLightCard ? 'rgba(30,27,46,0.22)' : 'rgba(255,255,255,0.28)',
                  }}
                />
                <span
                  className="text-xs font-extrabold tracking-wide"
                  style={{
                    color: textColor,
                    textShadow: isLightCard ? 'none' : '0 1px 6px rgba(0,0,0,0.65)',
                  }}
                >
                  Faith Companion
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Backdrop Chooser Strip */}
        <div className="fc-card rounded-2xl p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold text-text-main">Choose Background</span>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="text-xs font-bold text-accent-violet inline-flex items-center gap-1 active:scale-95"
            >
              <ImagePlus size={14} />
              <span>Your Photo</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </div>

          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {backdropList.map((item) => {
              const active = item.id === activeBackdrop.id;
              return (
                <div key={item.id} className="relative w-16 h-16 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`relative w-full h-full rounded-2xl overflow-hidden border-2 transition active:scale-95 ${
                      active
                        ? 'border-accent-violet ring-2 ring-[var(--accent-primary)]/40'
                        : 'border-[var(--surface-border)]'
                    }`}
                    style={{ background: item.fallbackGradient || item.gradient }}
                  >
                    {item.kind === 'image' && (
                      <img
                        src={item.imageUrl}
                        alt={item.label}
                        className="w-full h-full object-cover"
                      />
                    )}
                    <span className="absolute inset-x-0 bottom-0 bg-black/55 px-1 py-0.5 text-[10px] font-bold text-white truncate">
                      {item.label}
                    </span>
                    {active && (
                      <span className="absolute top-1 right-1 w-4 h-4 rounded-full fc-accent-bg flex items-center justify-center shadow">
                        <Check size={10} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                  {item.isCustom && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleRemoveCustomPhoto();
                      }}
                      aria-label="Remove uploaded photo"
                      title="Remove uploaded photo"
                      className="absolute top-1 left-1 w-5 h-5 rounded-full bg-black/75 border border-white/30 text-white flex items-center justify-center shadow active:scale-90"
                    >
                      <X size={11} strokeWidth={2.5} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Typography, Ratio & Scrim Controls */}
        <div className="fc-card rounded-2xl p-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1.5">
              {FONT_MODES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFontMode(f.id)}
                  className={`px-2.5 py-1.5 rounded-full text-xs font-bold transition ${
                    fontMode === f.id ? 'fc-accent-bg' : 'bg-[var(--surface-elevated)] text-text-muted'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTextPosition((p) => (p === 'center' ? 'bottom' : 'center'))}
                className="p-2 rounded-full bg-[var(--surface-elevated)] text-text-main active:scale-95"
                title={textPosition === 'center' ? 'Move Verse to Lower Third' : 'Center Verse'}
              >
                {textPosition === 'center' ? (
                  <AlignVerticalJustifyCenter size={15} />
                ) : (
                  <AlignVerticalJustifyEnd size={15} />
                )}
              </button>
              <button
                type="button"
                onClick={() => setTextAlign((a) => (a === 'center' ? 'left' : 'center'))}
                className="p-2 rounded-full bg-[var(--surface-elevated)] text-text-main active:scale-95"
                title="Toggle Alignment"
              >
                {textAlign === 'center' ? <AlignCenter size={15} /> : <AlignLeft size={15} />}
              </button>
              <button
                type="button"
                onClick={() => setAspectRatio((r) => (r === 'square' ? 'story' : 'square'))}
                className="px-2.5 py-1.5 rounded-full bg-[var(--surface-elevated)] text-text-main text-xs font-bold active:scale-95"
              >
                {aspectRatio === 'square' ? '1:1 Square' : '9:14 Story'}
              </button>
            </div>
          </div>

          {!isLightCard && (
            <div className="flex items-center gap-3 text-xs">
              <span className="font-bold text-text-muted shrink-0">Backdrop Shade</span>
              <input
                type="range"
                min="0"
                max="70"
                value={scrimLevel}
                onChange={(e) => setScrimLevel(Number(e.target.value))}
                className="flex-1 accent-[var(--accent-primary)]"
              />
            </div>
          )}
        </div>
      </div>

      {/* Bottom Export Actions */}
      <div
        className="px-4 py-3 fc-nav flex items-center gap-2.5 shrink-0"
        style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <button
          type="button"
          onClick={() => captureAndExport('save')}
          disabled={isExporting}
          className="px-4 py-3 rounded-2xl fc-card text-text-main text-xs font-extrabold inline-flex items-center justify-center gap-1.5 active:scale-95"
        >
          <Download size={15} />
          <span>Save PNG</span>
        </button>

        <button
          type="button"
          onClick={() => captureAndExport('share')}
          disabled={isExporting}
          className="flex-1 py-3 rounded-2xl fc-accent-bg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-lg active:scale-95"
        >
          <Share2 size={15} />
          <span>{isExporting ? 'Generating...' : 'Share Verse Image'}</span>
        </button>
      </div>
    </div>,
    document.body
  );
};

export default VerseImageStudioModal;
