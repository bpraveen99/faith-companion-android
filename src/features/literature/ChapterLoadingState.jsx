import React, { useEffect, useRef, useState } from 'react';
import { CloudOff, Loader2, RotateCcw, WifiOff } from 'lucide-react';

const SKELETON_PARAGRAPHS = [
  ['100%', '94%', '98%', '68%'],
  ['100%', '90%', '95%', '52%'],
];

const getSurfaceTokens = (usePlanTokens) =>
  usePlanTokens
    ? {
        accent: 'var(--lit-accent, var(--plan-accent))',
        accentText: 'var(--plan-accent-text)',
        card: 'var(--lit-card, var(--plan-card))',
        border: 'var(--lit-border, var(--plan-border))',
        text: 'var(--lit-text, var(--plan-text))',
        muted: 'var(--lit-muted, var(--plan-muted))',
        track: 'var(--plan-track)',
        gold: 'var(--plan-gold, #c88a2e)',
      }
    : {
        accent: 'var(--accent-violet, var(--accent-primary))',
        accentText: 'var(--text-on-accent, #ffffff)',
        card: 'var(--surface-card, var(--bg-card))',
        border: 'var(--surface-border, rgba(128, 128, 128, 0.2))',
        text: 'var(--text-main)',
        muted: 'var(--text-muted)',
        track: 'color-mix(in srgb, var(--text-main) 11%, transparent)',
        gold: 'var(--accent-violet, var(--accent-primary))',
      };

const OpenBookIllustration = ({ tokens }) => (
  <svg
    width="104"
    height="86"
    viewBox="0 0 104 86"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className="mx-auto block"
    aria-hidden="true"
  >
    {/* Ambient halo */}
    <circle cx="52" cy="40" r="32" fill={tokens.accent} fillOpacity="0.11" />
    {/* Soft drop shadow */}
    <ellipse cx="52" cy="69" rx="31" ry="4" fill={tokens.accent} fillOpacity="0.14" />

    {/* Sparkle accents */}
    <path
      d="M15 22v6M12 25h6"
      stroke={tokens.gold}
      strokeWidth="1.6"
      strokeLinecap="round"
      opacity="0.72"
    />
    <path
      d="M89 20v6M86 23h6"
      stroke={tokens.gold}
      strokeWidth="1.6"
      strokeLinecap="round"
      opacity="0.72"
    />

    {/* Book cover base */}
    <path
      d="M18 28.5C18 27 19.2 26 20.6 26.2L52 31.5L83.4 26.2C84.8 26 86 27 86 28.5V60C86 61.3 85 62.3 83.7 62.5L52 66.5L20.3 62.5C19 62.3 18 61.3 18 60V28.5Z"
      fill={tokens.accent}
    />

    {/* Left page */}
    <path
      d="M22 25.5C32 23 43 24.8 52 29.5V62.5C43 58 32 56.5 22 58.2V25.5Z"
      fill={tokens.card}
      stroke={tokens.accent}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    {/* Right page */}
    <path
      d="M82 25.5C72 23 61 24.8 52 29.5V62.5C61 58 72 56.5 82 58.2V25.5Z"
      fill={tokens.card}
      stroke={tokens.accent}
      strokeWidth="1.5"
      strokeLinejoin="round"
    />

    {/* Subtle left page lines */}
    <path
      d="M28 33.5C34 32.5 40 33.2 46 35.2M28 40C34 39 40 39.7 46 41.7M28 46.5C34 45.5 39.5 46.1 45 47.9"
      stroke={tokens.muted}
      strokeOpacity="0.45"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    {/* Subtle right page lines */}
    <path
      d="M76 33.5C70 32.5 64 33.2 58 35.2M76 40C70 39 64 39.7 58 41.7M76 46.5C70 45.5 64.5 46.1 59 47.9"
      stroke={tokens.muted}
      strokeOpacity="0.45"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </svg>
);

const ChapterLoadingState = ({
  chapterKey,
  loading,
  onRetry,
  usePlanTokens = true,
  loadingTitle = 'Preparing your chapter...',
  loadingSubtitle = 'Retrieving the content for your reading.',
  slowTitle = 'Still loading your chapter...',
  slowSubtitle = 'Your connection may be slow. This may take a little longer.',
  offlineTitle = "You're offline",
  offlineSubtitle = 'Connect to the internet to read this chapter.',
  offlineTip = "Download this book when you're online to read it anytime.",
  errorTitle = "Couldn't load this chapter",
  errorSubtitle = 'Please check your connection and try again.',
}) => {
  const [isSlow, setIsSlow] = useState(false);
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const reconnectTriedKeyRef = useRef('');
  const tokens = getSurfaceTokens(usePlanTokens);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    reconnectTriedKeyRef.current = '';
  }, [chapterKey]);

  useEffect(() => {
    if (!loading) {
      setIsSlow(false);
      return undefined;
    }
    const timer = setTimeout(() => setIsSlow(true), 5000);
    return () => clearTimeout(timer);
  }, [chapterKey, loading]);

  // One deduplicated automatic retry when connectivity returns on failure state
  useEffect(() => {
    if (!isOnline) {
      reconnectTriedKeyRef.current = '';
      return;
    }
    if (!loading && onRetry && reconnectTriedKeyRef.current !== chapterKey) {
      reconnectTriedKeyRef.current = chapterKey;
      onRetry();
    }
  }, [isOnline, loading, chapterKey, onRetry]);

  if (loading) {
    return (
      <div className="pt-4 pb-10 space-y-8 animate-fade-in" role="status" aria-live="polite">
        {/* Centered Header State */}
        <div className="text-center space-y-2.5 px-2">
          {isSlow ? (
            <div className="py-2 flex items-center justify-center">
              <Loader2
                size={28}
                className="animate-spin"
                style={{ color: tokens.accent }}
                aria-hidden="true"
              />
            </div>
          ) : (
            <OpenBookIllustration tokens={tokens} />
          )}

          <div className="space-y-1">
            <h2
              className="font-serif text-[21px] font-bold leading-snug"
              style={{ color: tokens.text }}
            >
              {isSlow ? slowTitle : loadingTitle}
            </h2>
            <p className="text-[13px] leading-relaxed" style={{ color: tokens.muted }}>
              {isSlow ? slowSubtitle : loadingSubtitle}
            </p>
          </div>
        </div>

        {/* Editorial Paragraph Skeletons */}
        <div className="space-y-6">
          <div
            className="fc-shimmer-card h-4 w-56 max-w-[75%] rounded-full mx-auto"
            style={{ backgroundColor: tokens.track }}
          />
          {SKELETON_PARAGRAPHS.map((lines, pIdx) => (
            <div key={`ch-skel-p-${pIdx}`} className="space-y-2.5">
              {lines.map((w, lIdx) => (
                <div
                  key={`ch-skel-l-${pIdx}-${lIdx}`}
                  className="fc-shimmer-card h-2.5 rounded-full"
                  style={{ width: w, backgroundColor: tokens.track }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Offline / Failed State
  return (
    <div
      className="py-12 px-4 text-center space-y-4 animate-fade-in"
      role="status"
      aria-live="polite"
    >
      <div
        className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center border"
        style={{
          backgroundColor: tokens.card,
          borderColor: tokens.border,
          color: tokens.muted,
        }}
      >
        {isOnline ? (
          <CloudOff size={22} aria-hidden="true" />
        ) : (
          <WifiOff size={22} aria-hidden="true" />
        )}
      </div>

      <div className="space-y-1 max-w-xs mx-auto">
        <h2
          className="font-serif text-[20px] font-bold leading-snug"
          style={{ color: tokens.text }}
        >
          {isOnline ? errorTitle : offlineTitle}
        </h2>
        <p className="text-[13px] leading-relaxed" style={{ color: tokens.muted }}>
          {isOnline ? errorSubtitle : offlineSubtitle}
        </p>
      </div>

      {onRetry && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              reconnectTriedKeyRef.current = chapterKey;
              onRetry();
            }}
            className="min-h-[44px] px-5 py-2.5 rounded-full text-[13.5px] font-bold inline-flex items-center justify-center gap-2 shadow transition active:scale-95"
            style={{
              backgroundColor: tokens.accent,
              color: tokens.accentText,
            }}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>Try again</span>
          </button>
        </div>
      )}

      {!isOnline && offlineTip && (
        <p className="text-[12px] pt-1 max-w-xs mx-auto" style={{ color: tokens.muted }}>
          {offlineTip}
        </p>
      )}
    </div>
  );
};

export default ChapterLoadingState;
