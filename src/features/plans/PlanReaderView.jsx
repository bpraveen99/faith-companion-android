import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ExternalLink,
  Heart,
  MessageSquareHeart,
  Sparkles,
  Type,
  X,
} from 'lucide-react';
import BibleTab from '../bible/BibleTab';
import { PlanCoverImage } from './planUiUtils';

const MIN_FONT_SIZE = 13;
const MAX_FONT_SIZE = 24;
const DEFAULT_FONT_SIZE = 16;

const resolveFontSizePx = (prefs) => {
  if (Number.isFinite(Number(prefs?.fontSize))) {
    return Math.min(MAX_FONT_SIZE, Math.max(MIN_FONT_SIZE, Number(prefs.fontSize)));
  }
  if (prefs?.fontScale === 'sm') return 14;
  if (prefs?.fontScale === 'lg') return 18;
  return DEFAULT_FONT_SIZE;
};

const PlanReaderView = ({
  plan,
  dayObj,
  dayNumber,
  stepNumber,
  isPreviewMode,
  isAlreadyCompleted,
  savedNoteText,
  readerPrefs,
  onChangeReaderPrefs,
  onChangeStep,
  onBack,
  onMarkStepDone,
  onSaveNote,
  onCompleteDay,
  onStartFromPreview,
  onReadVerseInBible,
}) => {
  const [showAaPopover, setShowAaPopover] = useState(false);

  const passages = useMemo(
    () => (Array.isArray(dayObj?.passages) ? dayObj.passages : []),
    [dayObj?.passages]
  );
  const [activePassageIdx, setActivePassageIdx] = useState(0);

  // Reflection note draft (debounced auto-save)
  const [noteDraft, setNoteDraft] = useState(savedNoteText || '');
  const [noteSavedTick, setNoteSavedTick] = useState(false);
  const scrollContainerRef = useRef(null);

  useEffect(() => {
    setNoteDraft(savedNoteText || '');
  }, [savedNoteText, dayNumber]);

  useEffect(() => {
    setActivePassageIdx(0);
  }, [dayNumber, plan.id]);

  // Scroll to top when changing step, day, or passage chip
  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [stepNumber, dayNumber, activePassageIdx]);

  // Debounce private note saving
  useEffect(() => {
    if (isPreviewMode) return undefined;
    if (noteDraft === (savedNoteText || '')) return undefined;
    const t = setTimeout(() => {
      onSaveNote(dayNumber, noteDraft, dayObj?.title || '');
      setNoteSavedTick(true);
      setTimeout(() => setNoteSavedTick(false), 1800);
    }, 350);
    return () => clearTimeout(t);
  }, [noteDraft, savedNoteText, dayNumber, dayObj?.title, isPreviewMode, onSaveNote]);

  const activePassage = passages[activePassageIdx] || passages[0] || null;
  const fontSizePx = resolveFontSizePx(readerPrefs);
  const bodyTextStyle = { fontSize: `${fontSizePx}px`, lineHeight: 1.78 };
  const [isAppLight, setIsAppLight] = useState(
    () =>
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-mode') === 'light'
  );
  const paperTone = isAppLight
    ? readerPrefs?.lightPaper || 'light'
    : readerPrefs?.darkPaper || 'dark';

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    const syncMode = () => {
      setIsAppLight(document.documentElement.getAttribute('data-mode') === 'light');
    };
    syncMode();
    const observer = new MutationObserver(syncMode);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode'],
    });
    return () => observer.disconnect();
  }, []);

  const stepSubtitle =
    stepNumber === 1
      ? 'Devotional · 1 of 3'
      : stepNumber === 2
      ? 'Scripture · 2 of 3'
      : 'Reflection · 3 of 3';

  return (
    <div
      className="flex flex-col h-full w-full overflow-hidden"
      style={{ backgroundColor: 'var(--plan-canvas)', color: 'var(--plan-text)' }}
    >
      {/* Top Reader Header + 3-Segment Progress Bar */}
      <header
        className="shrink-0 px-4 pt-[max(0.8rem,env(safe-area-inset-top))] pb-2.5 border-b space-y-2.5 relative z-30"
        style={{ backgroundColor: 'var(--plan-canvas)', borderColor: 'var(--plan-border)' }}
      >
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to Overview"
            className="w-9 h-9 rounded-full flex items-center justify-center transition active:scale-95"
            style={{ backgroundColor: 'var(--plan-card)', border: '1px solid var(--plan-border)' }}
          >
            <ArrowLeft size={18} />
          </button>

          <div className="text-center min-w-0">
            <h1 className="text-sm font-bold truncate">
              Day {dayNumber} {isPreviewMode ? '(Preview)' : ''}
            </h1>
            <p className="text-[11px] font-medium" style={{ color: 'var(--plan-muted)' }}>
              {stepSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-1.5 relative">
            <button
              type="button"
              onClick={() => setShowAaPopover((prev) => !prev)}
              aria-label="Reader Typography and Paper Tone"
              className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold transition active:scale-95"
              style={{
                backgroundColor: showAaPopover ? 'var(--plan-accent)' : 'var(--plan-card)',
                color: showAaPopover ? 'var(--plan-accent-text)' : 'var(--plan-text)',
                border: '1px solid var(--plan-border)',
              }}
            >
              Aa
            </button>

            {/* Aa Paper & Font Scale Popover */}
            {showAaPopover && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setShowAaPopover(false)} />
                <div
                  className="absolute right-0 top-11 w-64 rounded-2xl border shadow-2xl p-4 space-y-3.5 z-40"
                  style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1"
                      style={{ color: 'var(--plan-muted)' }}
                    >
                      <Type size={12} /> Reading Appearance
                    </span>
                    <button type="button" onClick={() => setShowAaPopover(false)}>
                      <X size={14} />
                    </button>
                  </div>

                  {/* Multi-Step Font Size Controls */}
                  <div className="space-y-1.5">
                    <span className="text-[10px] font-bold uppercase" style={{ color: 'var(--plan-muted)' }}>
                      Text Size ({fontSizePx}px)
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 items-center">
                      <button
                        type="button"
                        disabled={fontSizePx <= MIN_FONT_SIZE}
                        onClick={() =>
                          onChangeReaderPrefs({ fontSize: Math.max(MIN_FONT_SIZE, fontSizePx - 1) })
                        }
                        className="py-1.5 rounded-xl text-xs font-bold border transition active:scale-95 disabled:opacity-40"
                        style={{
                          backgroundColor: 'var(--plan-tint)',
                          color: 'var(--plan-text)',
                          borderColor: 'var(--plan-border)',
                        }}
                      >
                        A-
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeReaderPrefs({ fontSize: DEFAULT_FONT_SIZE })}
                        title="Reset to default size"
                        className="py-1.5 rounded-xl text-[11px] font-bold border transition"
                        style={{
                          backgroundColor:
                            fontSizePx === DEFAULT_FONT_SIZE ? 'var(--plan-accent)' : 'var(--plan-tint)',
                          color:
                            fontSizePx === DEFAULT_FONT_SIZE
                              ? 'var(--plan-accent-text)'
                              : 'var(--plan-text)',
                          borderColor:
                            fontSizePx === DEFAULT_FONT_SIZE ? 'var(--plan-accent)' : 'var(--plan-border)',
                        }}
                      >
                        {fontSizePx}px
                      </button>
                      <button
                        type="button"
                        disabled={fontSizePx >= MAX_FONT_SIZE}
                        onClick={() =>
                          onChangeReaderPrefs({ fontSize: Math.min(MAX_FONT_SIZE, fontSizePx + 1) })
                        }
                        className="py-1.5 rounded-xl text-xs font-bold border transition active:scale-95 disabled:opacity-40"
                        style={{
                          backgroundColor: 'var(--plan-tint)',
                          color: 'var(--plan-text)',
                          borderColor: 'var(--plan-border)',
                        }}
                      >
                        A+
                      </button>
                    </div>
                  </div>

                  {/* YouVersion-style Mode-Aware Paper Preview Cards */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase" style={{ color: 'var(--plan-muted)' }}>
                      {isAppLight ? 'Light Paper Style' : 'Dark Paper Style'}
                    </span>
                    <div className="grid grid-cols-2 gap-2.5">
                      {(isAppLight
                        ? [
                            {
                              id: 'light',
                              label: 'Alabaster',
                              bg: '#f9f8f6',
                              border: '#dad4ca',
                              line: '#2d312c',
                              accent: '#3d4f32',
                              checkText: '#ffffff',
                            },
                            {
                              id: 'parchment',
                              label: 'Parchment',
                              bg: '#f6efe2',
                              border: '#dccbb2',
                              line: '#3d3022',
                              accent: '#8b5a19',
                              checkText: '#ffffff',
                            },
                          ]
                        : [
                            {
                              id: 'dark',
                              label: 'Slate Gold',
                              bg: '#141618',
                              border: '#2f3339',
                              line: '#d6d4ce',
                              accent: '#e2a84b',
                              checkText: '#121314',
                            },
                            {
                              id: 'midnight',
                              label: 'Midnight',
                              bg: '#10192b',
                              border: '#293c5e',
                              line: '#dbe6f7',
                              accent: '#60a5fa',
                              checkText: '#0b1424',
                            },
                          ]
                      ).map((tone) => {
                        const active = paperTone === tone.id;
                        return (
                          <button
                            key={tone.id}
                            type="button"
                            onClick={() =>
                              onChangeReaderPrefs(
                                isAppLight
                                  ? { lightPaper: tone.id }
                                  : { darkPaper: tone.id }
                              )
                            }
                            aria-pressed={active}
                            className="flex flex-col items-center gap-1.5 group focus:outline-none active:scale-95 transition"
                          >
                            <div
                              className="w-full rounded-2xl px-3 pt-3 pb-2.5 flex flex-col items-center gap-3 transition"
                              style={{
                                backgroundColor: tone.bg,
                                border: active
                                  ? `2px solid ${tone.accent}`
                                  : `1px solid ${tone.border}`,
                              }}
                            >
                              {/* Staggered mini-page text preview */}
                              <div className="w-full space-y-1.5">
                                <span
                                  className="block h-[2.5px] w-full rounded-full"
                                  style={{ backgroundColor: tone.accent }}
                                />
                                <span
                                  className="block h-[2px] w-4/5 rounded-full opacity-75"
                                  style={{ backgroundColor: tone.line }}
                                />
                                <span
                                  className="block h-[2px] w-3/5 rounded-full opacity-60"
                                  style={{ backgroundColor: tone.line }}
                                />
                                <span
                                  className="block h-[2px] w-2/5 rounded-full opacity-45"
                                  style={{ backgroundColor: tone.line }}
                                />
                              </div>

                              {/* Bottom circular check indicator */}
                              <span
                                className="w-6 h-6 rounded-full flex items-center justify-center transition"
                                style={
                                  active
                                    ? {
                                        backgroundColor: tone.accent,
                                        color: tone.checkText,
                                      }
                                    : {
                                        border: `1.5px solid ${tone.border}`,
                                      }
                                }
                              >
                                {active && <Check size={13} strokeWidth={3} />}
                              </span>
                            </div>
                            <span
                              className="text-[11px] font-semibold leading-none"
                              style={{
                                color: active ? 'var(--plan-accent)' : 'var(--plan-muted)',
                              }}
                            >
                              {tone.label}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* 3-Segment Step Bar */}
        <div className="grid grid-cols-3 gap-1.5">
          {[1, 2, 3].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onChangeStep(s)}
              aria-label={`Go to step ${s}`}
              className="h-1.5 rounded-full transition-all"
              style={{
                backgroundColor: s <= stepNumber ? 'var(--plan-accent)' : 'var(--plan-track)',
              }}
            />
          ))}
        </div>
      </header>

      {/* Main Scroll Area */}
      <main
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto px-4 pt-4"
        style={{ paddingBottom: 'calc(6.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        {/* ======================== STEP 1: DAILY DEVOTIONAL ======================== */}
        {stepNumber === 1 && (
          <article className="max-w-2xl mx-auto space-y-5">
            <div className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--plan-border)' }}>
              <PlanCoverImage
                coverUrl={dayObj?.bannerImageUrl || plan.coverUrl}
                localCoverFallback={plan.localCoverFallback}
                alt={dayObj?.title || plan.title}
                className="w-full h-36 object-cover"
                loading="eager"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span
                  className="text-[11px] font-bold uppercase tracking-widest"
                  style={{ color: 'var(--plan-accent)' }}
                >
                  Daily Devotional
                </span>
                {dayObj?.readTime && (
                  <span className="text-[11px] font-medium" style={{ color: 'var(--plan-muted)' }}>
                    {dayObj.readTime}
                  </span>
                )}
              </div>
              <h2
                className="text-2xl font-bold leading-snug"
                style={{ fontFamily: 'Georgia, Cambria, serif' }}
              >
                {dayObj?.title || `Day ${dayNumber}`}
              </h2>
            </div>

            {/* Highlighted Callout Quote */}
            {dayObj?.callout?.quote && (
              <blockquote
                className="rounded-2xl p-4 border-l-4 space-y-1.5"
                style={{
                  backgroundColor: 'var(--plan-accent-soft)',
                  borderLeftColor: 'var(--plan-accent)',
                }}
              >
                <p
                  className="text-[15px] italic leading-relaxed"
                  style={{ fontFamily: 'Georgia, Cambria, serif' }}
                >
                  &ldquo;{dayObj.callout.quote}&rdquo;
                </p>
                {dayObj.callout.ref && (
                  <footer className="text-xs font-bold" style={{ color: 'var(--plan-accent)' }}>
                    — {dayObj.callout.ref}
                  </footer>
                )}
              </blockquote>
            )}

            {/* Rich Blocks (future inline images + quotes + paragraphs) OR Standard Devotional Array */}
            <div className="space-y-4">
              {Array.isArray(dayObj?.blocks) && dayObj.blocks.length > 0
                ? dayObj.blocks.map((blk, i) => {
                    if (blk.type === 'image' && blk.url) {
                      return (
                        <figure key={i} className="space-y-1.5">
                          <img
                            src={blk.url}
                            alt={blk.caption || 'Devotional illustration'}
                            className="w-full rounded-2xl object-cover max-h-64"
                          />
                          {blk.caption && (
                            <figcaption className="text-xs text-center" style={{ color: 'var(--plan-muted)' }}>
                              {blk.caption}
                            </figcaption>
                          )}
                        </figure>
                      );
                    }
                    if (blk.type === 'quote' && blk.text) {
                      return (
                        <blockquote
                          key={i}
                          className="rounded-xl p-3.5 border-l-4 italic text-sm"
                          style={{
                            backgroundColor: 'var(--plan-tint)',
                            borderLeftColor: 'var(--plan-gold)',
                          }}
                        >
                          {blk.text}
                        </blockquote>
                      );
                    }
                    return (
                      <p key={i} style={bodyTextStyle}>
                        {blk.text}
                      </p>
                    );
                  })
                : (dayObj?.devotional || []).map((para, idx) => (
                    <p key={idx} style={bodyTextStyle}>
                      {para}
                    </p>
                  ))}
            </div>

            {/* Pause & Reflect Prompt */}
            {dayObj?.pausePrompt && (
              <div
                className="rounded-2xl p-4 border space-y-1.5"
                style={{ backgroundColor: 'var(--plan-tint)', borderColor: 'var(--plan-border)' }}
              >
                <p
                  className="text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                  style={{ color: 'var(--plan-accent)' }}
                >
                  <MessageSquareHeart size={13} /> Pause & Reflect
                </p>
                <p className="text-sm font-medium leading-relaxed">{dayObj.pausePrompt}</p>
              </div>
            )}
          </article>
        )}

        {/* ======================== STEP 2: SCRIPTURE (EMBEDDED BIBLE TAB) ======================== */}
        {stepNumber === 2 && (
          <div className="max-w-2xl mx-auto space-y-4">
            {/* Multi-Chapter Passage Chips */}
            {passages.length > 1 && (
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {passages.map((p, idx) => {
                  const selected = idx === activePassageIdx;
                  return (
                    <button
                      key={p.id || `${p.osis}-${p.chapter}-${idx}`}
                      type="button"
                      onClick={() => setActivePassageIdx(idx)}
                      className="shrink-0 px-3 py-1.5 rounded-full text-xs font-bold border transition"
                      style={{
                        backgroundColor: selected ? 'var(--plan-pill-bg)' : 'var(--plan-card)',
                        color: selected ? 'var(--plan-pill-text)' : 'var(--plan-muted)',
                        borderColor: selected ? 'var(--plan-pill-bg)' : 'var(--plan-border)',
                      }}
                    >
                      {p.label || `${p.book} ${p.chapter}`}
                    </button>
                  );
                })}
              </div>
            )}

            {activePassage && (
              <>
                <BibleTab
                  embeddedPassage={activePassage}
                  embeddedPaper={paperTone}
                  embeddedFontSize={fontSizePx}
                />

                {/* Deep-link to Full Bible Tab */}
                <button
                  type="button"
                  onClick={() =>
                    onReadVerseInBible?.({
                      osis: activePassage.osis,
                      chapter: activePassage.chapter,
                      verse: activePassage.startVerse || 1,
                    })
                  }
                  className="w-full py-3 rounded-2xl border text-xs font-bold flex items-center justify-center gap-2 transition active:scale-[0.99]"
                  style={{
                    backgroundColor: 'var(--plan-tint)',
                    borderColor: 'var(--plan-border)',
                    color: 'var(--plan-accent)',
                  }}
                >
                  <BookOpen size={14} />
                  <span>Read Full Chapter in Bible Tab</span>
                  <ExternalLink size={13} />
                </button>
              </>
            )}
          </div>
        )}

        {/* ======================== STEP 3: REFLECTION & PRAYER ======================== */}
        {stepNumber === 3 && (
          <div className="max-w-2xl mx-auto space-y-5">
            <div className="relative rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--plan-border)' }}>
              <PlanCoverImage
                coverUrl={dayObj?.bannerImageUrl || plan.coverUrl}
                localCoverFallback={plan.localCoverFallback}
                alt="Reflection"
                className="w-full h-32 object-cover"
              />
              <div
                className="absolute inset-0 flex flex-col items-center justify-center text-white text-center px-4"
                style={{ backgroundColor: 'rgba(18, 22, 18, 0.62)' }}
              >
                <div className="w-10 h-10 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center mb-1.5">
                  <Heart size={18} />
                </div>
                <h2
                  className="text-xl font-bold"
                  style={{ fontFamily: 'Georgia, Cambria, serif' }}
                >
                  Reflection & Prayer
                </h2>
                <p className="text-[11px] opacity-90">Spend a quiet moment in God&apos;s presence</p>
              </div>
            </div>

            {/* Reflection Prompt & Auto-Saved Note */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--plan-accent)' }}>
                  Today&apos;s Reflection
                </h3>
                {noteSavedTick && (
                  <span className="text-[11px] font-semibold" style={{ color: 'var(--plan-done)' }}>
                    Saved privately ✓
                  </span>
                )}
              </div>
              <p className="text-sm font-medium leading-relaxed">
                {dayObj?.reflectionPrompt || 'What is God speaking to your heart through today’s reading?'}
              </p>

              <textarea
                rows={4}
                disabled={isPreviewMode}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder={
                  isPreviewMode
                    ? 'Start this plan to write and save private reflection notes...'
                    : 'Write your personal reflection (saved privately on this device)...'
                }
                className="w-full rounded-2xl p-3.5 text-sm border focus:outline-none resize-none"
                style={{
                  backgroundColor: 'var(--plan-card)',
                  borderColor: 'var(--plan-border)',
                  color: 'var(--plan-text)',
                }}
              />
            </section>

            {/* Guided Prayer */}
            {dayObj?.prayer && (
              <section
                className="rounded-2xl p-4 border space-y-2"
                style={{ backgroundColor: 'var(--plan-accent-soft)', borderColor: 'var(--plan-border)' }}
              >
                <p
                  className="text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5"
                  style={{ color: 'var(--plan-accent)' }}
                >
                  <Sparkles size={13} /> ✝ Guided Prayer
                </p>
                <p className="italic" style={{ ...bodyTextStyle, fontFamily: 'Georgia, Cambria, serif' }}>
                  {dayObj.prayer}
                </p>
              </section>
            )}
          </div>
        )}
      </main>

      {/* Sticky Bottom Action Bar */}
      <footer
        className="fixed bottom-0 inset-x-0 px-4 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t backdrop-blur-md flex items-center gap-2.5 z-20"
        style={{ backgroundColor: 'var(--plan-footer)', borderColor: 'var(--plan-border)' }}
      >
        {stepNumber > 1 && (
          <button
            type="button"
            onClick={() => onChangeStep(stepNumber - 1)}
            aria-label="Previous step"
            className="w-12 h-12 rounded-full border flex items-center justify-center shrink-0 transition active:scale-95"
            style={{ backgroundColor: 'var(--plan-card)', borderColor: 'var(--plan-border)' }}
          >
            <ArrowLeft size={18} />
          </button>
        )}

        {stepNumber === 1 && (
          <button
            type="button"
            onClick={() => {
              if (!isPreviewMode) onMarkStepDone(dayNumber, 'devotional');
              onChangeStep(2);
            }}
            className="flex-1 h-12 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
            style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
          >
            <span>Continue to Scripture</span>
            <ArrowRight size={16} />
          </button>
        )}

        {stepNumber === 2 && (
          <button
            type="button"
            onClick={() => {
              if (!isPreviewMode) onMarkStepDone(dayNumber, 'scripture');
              onChangeStep(3);
            }}
            className="flex-1 h-12 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
            style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
          >
            <span>Continue to Reflection</span>
            <ArrowRight size={16} />
          </button>
        )}

        {stepNumber === 3 && (
          <button
            type="button"
            onClick={() => {
              if (isPreviewMode) {
                onStartFromPreview();
              } else {
                onCompleteDay(dayNumber);
              }
            }}
            className="flex-1 h-12 rounded-full font-bold text-sm flex items-center justify-center gap-2 transition active:scale-[0.98]"
            style={{ backgroundColor: 'var(--plan-accent)', color: 'var(--plan-accent-text)' }}
          >
            <Check size={17} />
            <span>
              {isPreviewMode
                ? 'Start This Plan'
                : isAlreadyCompleted
                ? `Done Reviewing Day ${dayNumber}`
                : `Complete Day ${dayNumber}`}
            </span>
          </button>
        )}
      </footer>
    </div>
  );
};

export default PlanReaderView;
