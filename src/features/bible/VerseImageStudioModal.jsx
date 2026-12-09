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
  const [scrimLevel, setScrimLevel] = useState(24); // 0..70 %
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
          kind: 'image',
          label: 'My Photo',
          imageUrl: reader.result,
          fallbackGradient: 'linear-gradient(145deg, #16153c 0%, #1e293b 100%)',
        });
        setSelectedId('custom-photo');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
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
                  background: `linear-gradient(180deg, rgba(10,12,24,${(scrimAlpha * 0.65).toFixed(
                    2
                  )}) 0%, rgba(10,12,24,${(scrimAlpha * 0.55).toFixed(
                    2
                  )}) 48%, rgba(10,12,24,${Math.min(0.8, scrimAlpha * 1.15).toFixed(2)}) 100%)`,
                }}
              />
            )}

            {/* Top Label */}
            <div
              className="relative z-10 flex items-center justify-between text-xs font-extrabold uppercase tracking-[0.14em]"
              style={{ textShadow: isLightCard ? 'none' : '0 1px 6px rgba(0,0,0,0.55)' }}
            >
              <span style={{ color: accentColor }}>{subtitle}</span>
              <span style={{ color: mutedColor }}>{verseRef}</span>
            </div>

            {/* Verse Copy */}
            <div
              className={`relative z-10 my-auto py-3 ${
                textAlign === 'center' ? 'text-center' : 'text-left'
              }`}
            >
              <p
                className={`${activeFont.className} leading-relaxed ${
                  verseText.length > 140 ? 'text-base' : 'text-lg'
                }`}
                style={{
                  color: textColor,
                  textShadow: isLightCard ? 'none' : '0 2px 12px rgba(0,0,0,0.68)',
                }}
              >
                “{verseText}”
              </p>
            </div>

            {/* Bottom Branding */}
            <div
              className="relative z-10 pt-2.5 border-t flex items-center justify-between text-xs font-semibold"
              style={{
                borderColor: isLightCard ? 'rgba(30,27,46,0.14)' : 'rgba(255,255,255,0.18)',
                color: mutedColor,
              }}
            >
              <span>Faith Companion</span>
              <span>{verseRef}</span>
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
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`relative w-16 h-16 rounded-2xl overflow-hidden shrink-0 border-2 transition active:scale-95 ${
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
