/**
 * Shared UI helpers for Reading Plans (no duplicated image fallback or ring SVG math).
 */
import React, { useEffect, useState } from 'react';
import { getInstalledPlanVersion } from './planDownloadManager';

/**
 * PlanCoverImage renders coverUrl with automatic fallback to localCoverFallback
 * (and clean gradient backdrop if both fail / while loading).
 */
export const PlanCoverImage = ({
  coverUrl,
  localCoverFallback,
  alt = '',
  className = '',
  loading = 'lazy',
}) => {
  const [src, setSrc] = useState(coverUrl || localCoverFallback || '');

  useEffect(() => {
    setSrc(coverUrl || localCoverFallback || '');
  }, [coverUrl, localCoverFallback]);

  const handleError = () => {
    if (localCoverFallback && src !== localCoverFallback) {
      setSrc(localCoverFallback);
    } else {
      setSrc('');
    }
  };

  if (!src) {
    return (
      <div
        className={`flex items-center justify-center ${className}`}
        style={{
          background: 'linear-gradient(135deg, #273720 0%, #3E5434 55%, #8A6A28 100%)',
        }}
        aria-label={alt}
      />
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      onError={handleError}
      className={className}
    />
  );
};

/**
 * SVG circular progress ring matching locked Page 1 & Saved/Overview rings.
 */
export const CircularProgressRing = ({ percent = 0, size = 44, stroke = 3.5 }) => {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div
      className="relative flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--plan-track)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--plan-accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.35s ease' }}
        />
      </svg>
      <span
        className="absolute text-[10px] font-bold tracking-tight"
        style={{ color: 'var(--plan-text)' }}
      >
        {clamped}%
      </span>
    </div>
  );
};

export const formatReminderLabel = (reminder) => {
  if (!reminder?.enabled) return 'Off';
  const h = Number(reminder.hour ?? 7);
  const m = Number(reminder.minute ?? 0);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${period}`;
};

export const getPlanOfflineBadge = (planId, lang = 'en') =>
  Boolean(getInstalledPlanVersion(planId, lang));
