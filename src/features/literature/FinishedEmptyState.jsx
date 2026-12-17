import React, { useEffect, useState } from 'react';
import { BookOpen, NotebookPen, RotateCcw } from 'lucide-react';

const FINISHED_ANIM_SEEN_KEY = 'fc_lit_finished_anim_done_v1';

const FinishedEmptyState = ({
  hasActiveBook = false,
  onExplore,
  onContinueReading,
}) => {
  const [shouldAnimate] = useState(() => {
    try {
      return sessionStorage.getItem(FINISHED_ANIM_SEEN_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [settled, setSettled] = useState(!shouldAnimate);

  useEffect(() => {
    if (!shouldAnimate) return undefined;
    try {
      sessionStorage.setItem(FINISHED_ANIM_SEEN_KEY, '1');
    } catch {
      // ignore
    }
    const timer = setTimeout(() => setSettled(true), 2150);
    return () => clearTimeout(timer);
  }, [shouldAnimate]);

  return (
    <div className="px-1 pt-2 pb-6 text-center">
      {/* Transparent Illustration Wrapper blending into --plan-canvas */}
      <div className="bg-transparent">
        <svg
          className={`block w-full max-w-[280px] h-auto mx-auto mb-3 bg-transparent ${
            shouldAnimate && !settled ? 'fc-lit-finished-anim' : 'fc-lit-finished-settled'
          }`}
          viewBox="0 0 300 240"
          aria-hidden="true"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="150" cy="115" r="94" style={{ fill: 'var(--lit-shelf-halo)' }} />
          <circle
            cx="150"
            cy="115"
            r="81"
            fill="none"
            strokeDasharray="2 6"
            style={{ stroke: 'var(--lit-shelf-ring)' }}
          />
          <ellipse cx="150" cy="212" rx="106" ry="7" style={{ fill: 'var(--lit-shelf-shadow)' }} />

          <g className="fc-lit-fin-book">
            <rect x="65" y="181" width="170" height="28" rx="5" fill="#455C3E" />
            <rect x="74" y="187" width="154" height="16" rx="2" fill="#EEE5CF" />
            <path d="M80 192 H222 M80 197 H222" stroke="#C8BDA3" strokeWidth=".8" />
            <rect x="65" y="181" width="10" height="28" rx="3" fill="#354B30" />
          </g>

          <g className="fc-lit-fin-book fc-lit-fin-mid">
            <rect x="81" y="155" width="153" height="26" rx="4" fill="#BA9F6D" />
            <rect x="88" y="161" width="140" height="14" rx="2" fill="#F2E8D3" />
            <path d="M96 166 H221 M96 170 H221" stroke="#D1C2A2" strokeWidth=".8" />
            <rect x="81" y="155" width="10" height="26" rx="3" fill="#A98C55" />
          </g>

          <g className="fc-lit-fin-book fc-lit-fin-top">
            <path
              d="M150 154 Q114 137 72 147 L72 115 Q110 105 150 126 Q190 105 228 115 L228 147 Q186 137 150 154Z"
              fill="#637A56"
            />
            <path
              d="M150 145 Q113 130 79 139 V109 Q116 102 150 120 Q184 102 221 109 V139 Q187 130 150 145Z"
              fill="#F7EEDB"
              stroke="#BFB79F"
            />
            <path
              d="M150 120 V145 M89 117 Q117 114 140 127 M89 125 Q117 122 140 134 M160 127 Q187 114 210 117 M160 134 Q187 122 210 125"
              fill="none"
              stroke="#C0B599"
              strokeWidth="1.2"
            />
            <path d="M180 114 V145 L186 141 L192 148 V111" fill="#CBA45F" />
          </g>

          <g className="fc-lit-fin-plant">
            <path
              d="M150 111 Q143 77 156 37"
              stroke="#718D62"
              strokeWidth="2.7"
              fill="none"
              strokeLinecap="round"
            />
            <path d="M151 83 Q115 83 109 55 Q141 54 151 83Z" fill="#91A583" />
            <path d="M151 67 Q181 70 190 41 Q160 38 151 67Z" fill="#6D895E" />
            <path d="M154 48 Q133 37 142 17 Q162 26 154 48Z" fill="#A5B596" />
            <path d="M148 101 Q176 101 184 79 Q160 77 148 101Z" fill="#A5B596" />
          </g>

          <g className="fc-lit-fin-medal">
            <path d="M216 80 L207 113 L222 106 L233 119 L240 83" fill="#BE9C5F" />
            <circle cx="226" cy="65" r="29" fill="#DCC18B" stroke="#BCA06A" strokeWidth="1.5" />
            <circle cx="226" cy="65" r="22" fill="#EAD6A9" stroke="#C6A56A" />
            <path
              className="fc-lit-fin-check"
              d="M215 65 L223 73 L238 55"
              stroke="#627B52"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>

          <g className="fc-lit-fin-sparkles" fill="#BAA16D" stroke="#BAA16D" strokeLinecap="round">
            <path
              d="M61 57 V73 M53 65 H69 M244 132 V146 M237 139 H251 M99 23 V33 M94 28 H104"
              strokeWidth="1.6"
            />
            <circle cx="52" cy="117" r="2.4" />
            <circle cx="204" cy="19" r="2.6" />
          </g>
        </svg>
      </div>

      <h2
        className="font-serif text-[26px] font-bold leading-[1.2] max-w-[320px] mx-auto mb-2.5"
        style={{ color: 'var(--plan-accent)' }}
      >
        One chapter at a time.
      </h2>
      <p
        className="text-[14px] leading-relaxed max-w-[325px] mx-auto mb-5"
        style={{ color: 'var(--plan-muted)' }}
      >
        Every book you finish becomes a milestone in your journey of faith and spiritual growth.
      </p>

      <button
        type="button"
        onClick={hasActiveBook && onContinueReading ? onContinueReading : onExplore}
        className="px-7 min-h-[48px] rounded-full text-[14.5px] font-bold shadow-sm transition active:scale-95"
        style={{
          backgroundColor: 'var(--plan-accent)',
          color: 'var(--plan-accent-text)',
        }}
      >
        {hasActiveBook ? 'Continue reading →' : 'Find your first book →'}
      </button>

      {/* 3-Benefit Surface Panel */}
      <div
        className="rounded-2xl px-4 py-1 mt-6 text-left border"
        style={{
          backgroundColor: 'var(--lit-shelf-panel)',
          borderColor: 'var(--plan-border)',
        }}
      >
        {[
          {
            Icon: BookOpen,
            title: 'Celebrate your progress',
            desc: 'Completed books will appear here.',
          },
          {
            Icon: RotateCcw,
            title: 'Revisit what you’ve learned',
            desc: 'Read your favourite books again anytime.',
          },
          {
            Icon: NotebookPen,
            title: 'Carry the lessons with you',
            desc: 'Return to your highlights and personal notes.',
          },
        ].map((item, idx) => {
          const RowIcon = item.Icon;
          return (
            <div
              key={item.title}
              className={`flex items-center gap-3.5 py-3 ${idx > 0 ? 'border-t' : ''}`}
              style={idx > 0 ? { borderColor: 'var(--plan-border)' } : undefined}
            >
              <RowIcon size={20} style={{ color: 'var(--plan-accent)' }} className="shrink-0" />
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

      <p
        className="mt-5 font-serif italic text-[14.5px] leading-relaxed"
        style={{ color: 'var(--plan-muted)' }}
      >
        Meditate upon these things; give thyself wholly to them; that thy profiting may appear to all.
        <span className="block not-italic font-sans text-[11px] mt-1.5 opacity-85">
          1 Timothy 4:15 · KJV
        </span>
      </p>
    </div>
  );
};

export default FinishedEmptyState;
