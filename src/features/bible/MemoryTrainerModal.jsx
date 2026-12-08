import React, { useState, useMemo, useEffect } from 'react';
import { X, Brain, RotateCcw, Eye, CheckCircle2 } from 'lucide-react';

/**
 * Progressive Scripture Recall Trainer (4 stages of word-blanking).
 * Users can tap any hidden blank word to reveal a hint.
 */
const MemoryTrainerModal = ({ isOpen, onClose, refTitle, verseText }) => {
  const [stage, setStage] = useState(1); // 1: 25%, 2: 50%, 3: 75%, 4: 100% (first-letter hints)
  const [revealedIndices, setRevealedIndices] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    setRevealedIndices({});
    const onBack = (e) => {
      e.preventDefault();
      onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, onClose]);

  const words = useMemo(() => String(verseText || '').trim().split(/\s+/).filter(Boolean), [verseText]);

  const hiddenMask = useMemo(() => {
    const ratioMap = { 1: 0.25, 2: 0.5, 3: 0.78, 4: 1.0 };
    const ratio = ratioMap[stage] ?? 0.25;
    return words.map((_, i) => {
      if (stage === 4) return true;
      // Deterministic spread across verse so toggling back/forth feels predictable
      const hash = ((i * 37 + stage * 13) % 100) / 100;
      return hash < ratio;
    });
  }, [words, stage]);

  if (!isOpen || !verseText) return null;

  const revealAll = () => {
    const all = {};
    words.forEach((_, idx) => {
      all[idx] = true;
    });
    setRevealedIndices(all);
  };

  return (
    <div className="fixed inset-0 z-[1700] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      <div
        className="fc-hero px-5 pb-5 text-white shrink-0"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Brain size={18} className="text-amber-300" />
            <div>
              <h2 className="text-base font-extrabold text-white">Memory Verse Trainer</h2>
              <p className="text-[11px] text-white/75">{refTitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white"
          >
            <X size={17} />
          </button>
        </div>
      </div>

      <div className="fc-canvas rounded-t-[26px] -mt-3 p-5 flex-1 flex flex-col justify-between overflow-y-auto space-y-5">
        <div className="space-y-4">
          {/* Difficulty Stage Switcher */}
          <div className="fc-card rounded-2xl p-3 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-text-main">Recall Stage</span>
              <span className="font-bold text-accent-violet">Stage {stage} of 4</span>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 1, label: '25%' },
                { id: 2, label: '50%' },
                { id: 3, label: '78%' },
                { id: 4, label: '100%' },
              ].map((st) => (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => {
                    setStage(st.id);
                    setRevealedIndices({});
                  }}
                  className={`py-2 rounded-xl text-xs font-extrabold transition ${
                    stage === st.id ? 'fc-accent-bg shadow-sm' : 'fc-card text-text-muted'
                  }`}
                >
                  {st.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive Word Canvas */}
          <div className="fc-card rounded-3xl p-5 leading-loose text-base font-serif text-text-main flex flex-wrap gap-x-2 gap-y-2.5">
            {words.map((word, idx) => {
              const isHidden = hiddenMask[idx] && !revealedIndices[idx];
              if (!isHidden) {
                return (
                  <span key={idx} className="inline-block">
                    {word}
                  </span>
                );
              }
              const firstChar = word.replace(/^[^\p{L}\p{N}]+/u, '').charAt(0);
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setRevealedIndices((r) => ({ ...r, [idx]: true }))}
                  className="px-2.5 py-0.5 rounded-lg fc-accent-soft text-accent-violet font-sans font-bold text-sm border border-dashed border-[var(--accent-violet)] active:scale-95"
                >
                  {stage === 4 && firstChar ? `${firstChar}___` : '____'}
                </button>
              );
            })}
          </div>
          <p className="text-[11px] text-center text-text-muted">
            Tap any blank word above to peek when practicing aloud.
          </p>
        </div>

        {/* Controls */}
        <div className="flex gap-2.5 pt-2">
          <button
            type="button"
            onClick={() => setRevealedIndices({})}
            className="px-4 py-3 rounded-2xl fc-card text-xs font-bold text-text-main inline-flex items-center gap-1.5"
          >
            <RotateCcw size={14} /> Reset
          </button>
          <button
            type="button"
            onClick={revealAll}
            className="px-4 py-3 rounded-2xl fc-card text-xs font-bold text-text-main inline-flex items-center gap-1.5"
          >
            <Eye size={14} /> Reveal
          </button>
          <button
            type="button"
            onClick={() => {
              if (stage < 4) {
                setStage((s) => s + 1);
                setRevealedIndices({});
              } else {
                onClose?.();
              }
            }}
            className="flex-1 py-3 rounded-2xl fc-accent-bg text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow"
          >
            <CheckCircle2 size={15} />
            {stage < 4 ? 'Next Stage →' : 'Mastered!'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default MemoryTrainerModal;
