import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Download } from 'lucide-react';

const SHELF_ANIM_SEEN_KEY = 'fc_lit_shelf_anim_done_v1';

const MyBooksEmptyState = ({
  hasCompletedHistory = false,
  onExplore,
  onViewFinished,
}) => {
  // Play the restrained entrance animation once per session when entering the genuinely empty shelf
  const [shouldAnimate] = useState(() => {
    if (hasCompletedHistory) return false;
    try {
      return sessionStorage.getItem(SHELF_ANIM_SEEN_KEY) !== '1';
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (!shouldAnimate) return undefined;
    try {
      sessionStorage.setItem(SHELF_ANIM_SEEN_KEY, '1');
    } catch {
      // ignore
    }
    return undefined;
  }, [shouldAnimate]);

  if (hasCompletedHistory) {
    return (
      <div
        className="rounded-2xl border p-6 text-center space-y-3.5 my-2"
        style={{
          backgroundColor: 'var(--plan-card)',
          borderColor: 'var(--plan-border)',
        }}
      >
        <div
          className="w-11 h-11 rounded-full mx-auto flex items-center justify-center"
          style={{
            backgroundColor: 'var(--plan-accent-soft)',
            color: 'var(--plan-accent)',
          }}
        >
          <Check size={20} />
        </div>
        <div className="space-y-1">
          <h2
            className="font-serif text-[21px] font-bold leading-snug"
            style={{ color: 'var(--plan-accent)' }}
          >
            Ready for your next book?
          </h2>
          <p className="text-[13px] leading-relaxed" style={{ color: 'var(--plan-muted)' }}>
            Explore the library to begin a new study, or revisit books you have already completed.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={onExplore}
            className="px-5 py-2.5 rounded-full text-[13px] font-bold transition active:scale-95"
            style={{
              backgroundColor: 'var(--plan-accent)',
              color: 'var(--plan-accent-text)',
            }}
          >
            Explore books →
          </button>
          <button
            type="button"
            onClick={onViewFinished}
            className="px-4 py-2.5 rounded-full border text-[12.5px] font-semibold transition active:scale-95"
            style={{
              backgroundColor: 'var(--plan-tint)',
              borderColor: 'var(--plan-border)',
              color: 'var(--plan-text)',
            }}
          >
            View Finished
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="px-1.5 pt-3 pb-6 text-center">
      {/* Centered Bookshelf SVG Illustration */}
      <svg
        className={`block w-full max-w-[272px] h-auto mx-auto mb-3.5 ${
          shouldAnimate ? 'fc-lit-shelf-anim' : ''
        }`}
        viewBox="0 0 280 220"
        aria-hidden="true"
        xmlns="http://www.w3.org/2000/svg"
      >
        <circle cx="140" cy="108" r="88" style={{ fill: 'var(--lit-shelf-halo)' }} />
        <circle
          cx="140"
          cy="108"
          r="73"
          fill="none"
          strokeDasharray="2 6"
          style={{ stroke: 'var(--lit-shelf-ring)' }}
        />
        <ellipse cx="140" cy="185" rx="111" ry="8" style={{ fill: 'var(--lit-shelf-shadow)' }} />
        <rect x="38" y="170" width="204" height="8" rx="3" fill="#a5977b" />
        <rect x="51" y="178" width="7" height="14" rx="2" fill="#a5977b" />
        <rect x="222" y="178" width="7" height="14" rx="2" fill="#a5977b" />

        <g className="fc-lit-book-in fc-lit-b1">
          <rect x="62" y="90" width="23" height="80" rx="3" fill="#8b9d7d" />
          <path d="M67 101H80M67 158H80" stroke="#f3e9cb" opacity=".7" />
        </g>

        <g className="fc-lit-book-in fc-lit-b2">
          <rect x="88" y="75" width="29" height="95" rx="3" fill="#465c40" />
          <path d="M93 86H112M93 158H112" stroke="#f3e9cb" opacity=".7" />
          <path d="M102 104v20m-7-13h14" stroke="#d8bd83" strokeWidth="1.5" />
        </g>

        <g className="fc-lit-book-in fc-lit-b3">
          <rect x="120" y="100" width="21" height="70" rx="3" fill="#c2ae87" />
          <path d="M125 111H136M125 158H136" stroke="#f3e9cb" opacity=".7" />
        </g>

        <g transform="translate(153 77) rotate(12 18 93)">
          <g className="fc-lit-book-in fc-lit-b4">
            <rect width="34" height="93" rx="3" fill="#d8c5a0" />
            <rect x="5" y="6" width="24" height="81" rx="2" stroke="#f7e9cc" fill="none" />
            <path d="M17 22V41M10 28H24" stroke="#8a795a" strokeWidth="1.5" />
          </g>
        </g>

        <g className="fc-lit-plant">
          <path
            d="M209 147Q195 113 213 89M208 127Q183 123 189 105Q208 109 208 127M208 115Q230 110 228 94Q211 95 208 115"
            fill="#8c9e7f"
            stroke="#8c9e7f"
            strokeWidth="1.5"
          />
          <path d="M194 144H222L218 170H198Z" fill="#c6ad89" />
        </g>

        <g className="fc-lit-spark">
          <path d="M143 45V61M135 53H151" stroke="#b5a274" strokeWidth="1.5" />
          <circle cx="51" cy="75" r="3" fill="#c0ae85" />
          <circle cx="228" cy="57" r="3" fill="#c0ae85" />
        </g>
      </svg>

      {/* Headline & Copy */}
      <h2
        className="font-serif text-[26px] font-bold leading-[1.2] max-w-[320px] mx-auto mb-2.5"
        style={{ color: 'var(--plan-accent)' }}
      >
        Your reading journey starts here.
      </h2>
      <p
        className="text-[14px] leading-relaxed max-w-[320px] mx-auto mb-5"
        style={{ color: 'var(--plan-muted)' }}
      >
        Books you begin reading or download will appear here, ready whenever you need them.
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
        Explore books &nbsp;→
      </button>

      {/* Combined 2-Benefit Surface Panel */}
      <div
        className="rounded-2xl px-4 py-1 mt-6 text-left border"
        style={{
          backgroundColor: 'var(--lit-shelf-panel)',
          borderColor: 'var(--plan-border)',
        }}
      >
        <div className="flex items-center gap-3.5 py-3">
          <BookOpen size={20} style={{ color: 'var(--plan-accent)' }} className="shrink-0" />
          <div className="min-w-0">
            <strong className="block text-[13px] font-bold" style={{ color: 'var(--plan-text)' }}>
              Pick up where you left off
            </strong>
            <span className="block text-[12px]" style={{ color: 'var(--plan-muted)' }}>
              Your reading progress is saved automatically.
            </span>
          </div>
        </div>

        <div
          className="flex items-center gap-3.5 py-3 border-t"
          style={{ borderColor: 'var(--plan-border)' }}
        >
          <Download size={20} style={{ color: 'var(--plan-accent)' }} className="shrink-0" />
          <div className="min-w-0">
            <strong className="block text-[13px] font-bold" style={{ color: 'var(--plan-text)' }}>
              Read anywhere
            </strong>
            <span className="block text-[12px]" style={{ color: 'var(--plan-muted)' }}>
              Download your favourite books for offline reading.
            </span>
          </div>
        </div>
      </div>

      {/* Scripture Footer */}
      <p
        className="mt-6 font-serif italic text-[14.5px] leading-relaxed"
        style={{ color: 'var(--plan-muted)' }}
      >
        Grow in grace, and in the knowledge of our Lord and Saviour Jesus Christ.
        <span className="block not-italic font-sans text-[11px] mt-1.5 opacity-85">
          2 Peter 3:18 · KJV excerpt
        </span>
      </p>
    </div>
  );
};

export default MyBooksEmptyState;
