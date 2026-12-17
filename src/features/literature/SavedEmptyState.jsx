import React, { useEffect, useState } from 'react';
import { Bookmark, Highlighter, NotebookPen } from 'lucide-react';

const SAVED_ANIM_SEEN_KEY = 'fc_lit_saved_anim_done_v1';

const FILTER_META = {
  Books: {
    Icon: Bookmark,
    title: 'Your favourite books, together.',
    desc: 'Bookmark books you would like to read or revisit later.',
    ctaKind: 'explore',
  },
  Highlights: {
    Icon: Highlighter,
    title: 'Remember what inspires you.',
    desc: 'Highlight meaningful passages while reading to revisit them here.',
    ctaKind: 'resumeOrExplore',
  },
  Notes: {
    Icon: NotebookPen,
    title: 'A space for your reflections.',
    desc: 'Capture your thoughts and lessons as you grow through reading.',
    ctaKind: 'resumeOrExplore',
  },
};

const SavedEmptyState = ({
  filter = 'All',
  hasActiveBook = false,
  onExplore,
  onContinueReading,
}) => {
  const [shouldAnimate] = useState(() => {
    if (filter !== 'All') return false;
    try {
      return sessionStorage.getItem(SAVED_ANIM_SEEN_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [settled, setSettled] = useState(!shouldAnimate);

  useEffect(() => {
    if (filter !== 'All') {
      setSettled(true);
      return undefined;
    }
    if (!shouldAnimate) return undefined;
    try {
      sessionStorage.setItem(SAVED_ANIM_SEEN_KEY, '1');
    } catch {
      // ignore
    }
    const timer = setTimeout(() => setSettled(true), 2050);
    return () => clearTimeout(timer);
  }, [filter, shouldAnimate]);

  if (filter !== 'All') {
    const cfg = FILTER_META[filter] || FILTER_META.Books;
    const Icon = cfg.Icon;
    const useContinue = cfg.ctaKind === 'resumeOrExplore' && hasActiveBook && onContinueReading;

    return (
      <div className="px-2 pt-5 pb-6 text-center">
        <div
          className="w-[72px] h-[72px] rounded-full mx-auto mb-5 flex items-center justify-center"
          style={{
            backgroundColor: 'var(--lit-shelf-halo)',
            color: 'var(--plan-accent)',
          }}
        >
          <Icon size={32} strokeWidth={1.7} />
        </div>
        <h3
          className="font-serif text-[25px] font-bold leading-[1.2] max-w-[320px] mx-auto mb-2.5"
          style={{ color: 'var(--plan-accent)' }}
        >
          {cfg.title}
        </h3>
        <p
          className="text-[14px] leading-relaxed max-w-[320px] mx-auto mb-5"
          style={{ color: 'var(--plan-muted)' }}
        >
          {cfg.desc}
        </p>
        <button
          type="button"
          onClick={useContinue ? onContinueReading : onExplore}
          className="px-7 min-h-[48px] rounded-full text-[14.5px] font-bold shadow-sm transition active:scale-95"
          style={{
            backgroundColor: 'var(--plan-accent)',
            color: 'var(--plan-accent-text)',
          }}
        >
          {useContinue ? 'Continue reading →' : 'Explore books →'}
        </button>
      </div>
    );
  }

  return (
    <div className="px-1 pt-1 pb-6 text-center">
      {/* Centered Book + Ribbon + Notebook + Highlights + Pencil SVG Illustration */}
      <svg
        className={`block w-full max-w-[280px] h-auto mx-auto mb-3 ${
          shouldAnimate && !settled ? 'fc-lit-saved-anim' : 'fc-lit-saved-settled'
        }`}
        viewBox="0 0 300 225"
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="150" cy="111" r="91" style={{ fill: 'var(--lit-shelf-halo)' }} />
        <circle
          cx="150"
          cy="111"
          r="77"
          strokeDasharray="2 6"
          fill="none"
          style={{ stroke: 'var(--lit-shelf-ring)' }}
        />
        <ellipse cx="150" cy="188" rx="112" ry="8" style={{ fill: 'var(--lit-shelf-shadow)' }} />

        <g transform="translate(63 48) rotate(-12 45 66)">
          <g className="fc-lit-saved-enter">
            <rect x="4" y="4" width="90" height="132" rx="5" fill="#9c977d" />
            <rect width="90" height="132" rx="5" fill="#607655" />
            <rect x="7" y="8" width="76" height="116" rx="3" fill="none" stroke="#b5c6a5" />
            <path d="M45 26V61M31 38H59" stroke="#e2e8d4" strokeWidth="2" />
            <path d="M22 82H68M28 90H62M29 107H61" stroke="#cbd8bd" strokeWidth="1.5" />
            <path className="fc-lit-ribbon-in" d="M62 0H78V45L70 38 62 45Z" fill="#d9b776" />
          </g>
        </g>

        <g transform="translate(138 65) rotate(9 47 58)">
          <g className="fc-lit-saved-enter fc-lit-note-enter">
            <rect x="3" y="4" width="96" height="119" rx="5" fill="#b5aa91" />
            <rect width="96" height="119" rx="5" fill="#f5ebd7" />
            <path d="M13 0V119" stroke="#d5c6a8" strokeWidth="1.5" />
            <path
              d="M24 20H82M24 31H82M24 42H82M24 53H82M24 64H82M24 75H82M24 86H82M24 97H82"
              stroke="#c8baa0"
              strokeWidth="1.3"
            />
            <rect
              className="fc-lit-hl-in"
              x="23"
              y="36"
              width="59"
              height="8"
              rx="2"
              fill="#e8c878"
              opacity=".8"
            />
            <rect
              className="fc-lit-hl-in fc-lit-hl-second"
              x="23"
              y="69"
              width="44"
              height="8"
              rx="2"
              fill="#e8c878"
              opacity=".8"
            />
            <path
              d="M7 15V100"
              stroke="#a79676"
              strokeWidth="5"
              strokeDasharray=".1 16.9"
              strokeLinecap="round"
            />
          </g>
        </g>

        <g transform="translate(228 98) rotate(26)">
          <g className="fc-lit-pen-in">
            <rect width="13" height="75" rx="5" fill="#ba9c63" />
            <rect y="12" width="13" height="45" fill="#d8ba79" />
            <path d="M0 71L6.5 87 13 71Z" fill="#e8d6ae" />
            <path d="M4 81L6.5 87 9 81Z" fill="#575d4e" />
          </g>
        </g>

        <g className="fc-lit-saved-spark">
          <circle cx="202" cy="43" r="22" fill="#d8e2cc" />
          <path
            d="M194 32H210V54L202 48 194 54Z"
            stroke="#627c54"
            strokeWidth="1.8"
            fill="none"
            strokeLinejoin="round"
          />
          <path
            d="M49 45V59M42 52H56M248 58V68M243 63H253"
            stroke="#bba471"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle cx="116" cy="20" r="3" fill="#bba471" />
          <circle cx="257" cy="135" r="3" fill="#bba471" />
        </g>
      </svg>

      {/* Headline & Supporting Copy */}
      <h3
        className="font-serif text-[26px] font-bold leading-[1.2] max-w-[320px] mx-auto mb-2.5"
        style={{ color: 'var(--plan-accent)' }}
      >
        Keep what speaks to your heart.
      </h3>
      <p
        className="text-[14px] leading-relaxed max-w-[325px] mx-auto mb-5"
        style={{ color: 'var(--plan-muted)' }}
      >
        Save inspiring books, highlight meaningful passages and capture the thoughts that stay with you.
      </p>

      {/* Primary CTA */}
      <button
        type="button"
        onClick={onExplore}
        className="px-7 min-h-[48px] rounded-full text-[14.5px] font-bold shadow-sm transition active:scale-95"
        style={{
          backgroundColor: 'var(--plan-accent)',
          color: 'var(--plan-accent-text)',
        }}
      >
        Explore books →
      </button>

      {/* 3-Benefit Surface Panel */}
      <div
        className="rounded-2xl px-4 py-1 mt-5 text-left border"
        style={{
          backgroundColor: 'var(--lit-shelf-panel)',
          borderColor: 'var(--plan-border)',
        }}
      >
        {[
          {
            Icon: Bookmark,
            title: 'Bookmark books',
            desc: 'Keep your favourites within reach.',
          },
          {
            Icon: Highlighter,
            title: 'Highlight passages',
            desc: 'Remember teachings that inspire you.',
          },
          {
            Icon: NotebookPen,
            title: 'Write personal notes',
            desc: 'Reflect on what you learn as you read.',
          },
        ].map((item, idx) => {
          const RowIcon = item.Icon;
          return (
            <div
              key={item.title}
              className={`flex items-center gap-3.5 py-3 ${idx > 0 ? 'border-t' : ''}`}
              style={idx > 0 ? { borderColor: 'var(--plan-border)' } : undefined}
            >
              <div
                className="w-9 h-9 rounded-[10px] flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: 'var(--lit-shelf-halo)',
                  color: 'var(--plan-accent)',
                }}
              >
                <RowIcon size={18} strokeWidth={1.8} />
              </div>
              <div className="min-w-0">
                <strong className="block text-[13px] font-bold" style={{ color: 'var(--plan-text)' }}>
                  {item.title}
                </strong>
                <span className="block text-[12px]" style={{ color: 'var(--plan-muted)' }}>
                  {item.desc}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Scripture Footer */}
      <p
        className="mt-5 font-serif italic text-[14.5px] leading-relaxed"
        style={{ color: 'var(--plan-muted)' }}
      >
        Thy word have I hid in mine heart, that I might not sin against thee.
        <span className="block not-italic font-sans text-[11px] mt-1.5 opacity-85">
          Psalm 119:11 · KJV
        </span>
      </p>
    </div>
  );
};

export default SavedEmptyState;
