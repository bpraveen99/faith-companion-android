import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ChevronDown,
  MoreHorizontal,
  Shuffle,
  SkipBack,
  Play,
  Pause,
  SkipForward,
  Repeat,
  Heart,
  Mic,
  ListMusic,
  Download,
  Check,
  BookOpen,
  Music2,
  Disc3,
  Moon,
  ChevronUp,
} from 'lucide-react';
import { useAudioPlayer } from '../store/AudioPlayerContext';
import { audioBridge } from '../nativeAudioBridge';
import { formatDuration, formatTrackSubtitle, parseLrcLines } from '../audioService';
import QueueDrawer from './QueueDrawer';

/**
 * Full-screen Now Playing player modal with 3 selectable visual styles ('halo' | 'cover' | 'compact'),
 * circular live frequency wave visualizer, expandable synced .lrc lyrics, Sleep Timer & Queue Drawer.
 */
const NowPlayingModal = ({ onOpenBibleRef, onOpenLinkedSong, onOpenArtist }) => {
  const {
    queue,
    currentIndex,
    currentTrack,
    isPlaying,
    isBuffering,
    elapsed,
    duration,
    shuffle,
    repeat,
    speed,
    sleepTimer,
    isFullPlayerOpen,
    setIsFullPlayerOpen,
    isQueueOpen,
    setIsQueueOpen,
    albumsById,
    likedIds,
    offlineIndex,
    downloadProgress,
    togglePlay,
    nextTrack,
    prevTrack,
    seek,
    toggleLike,
    downloadTrack,
    removeOffline,
    setPlaybackSpeed,
    cycleRepeat,
    toggleShuffle,
    cycleSleepTimer,
  } = useAudioPlayer();

  const [playerStyle, setPlayerStyle] = useState(() => localStorage.getItem('fc_player_style') || 'halo');
  const [lyricsExpanded, setLyricsExpanded] = useState(false);
  const canvasRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('fc_player_style', playerStyle);
  }, [playerStyle]);

  useEffect(() => {
    if (!isFullPlayerOpen) return;
    const onBack = (e) => {
      if (isQueueOpen) return; // QueueDrawer handles its own back press
      e.preventDefault();
      if (lyricsExpanded) {
        setLyricsExpanded(false);
      } else {
        setIsFullPlayerOpen(false);
      }
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isFullPlayerOpen, isQueueOpen, lyricsExpanded, setIsFullPlayerOpen]);

  // Circular radial spectrum visualizer loop
  useEffect(() => {
    if (!isFullPlayerOpen || lyricsExpanded || playerStyle === 'cover') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;

    const unsub = audioBridge.subscribeVisualizer((bands) => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;
      ctx.clearRect(0, 0, w, h);

      const radius = playerStyle === 'halo' ? 84 : 74;
      const count = 36;
      ctx.save();
      ctx.translate(cx, cy);
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2;
        const amp = bands[i % bands.length] || 0;
        const barLen = 5 + amp * 26;
        const x1 = Math.cos(angle) * radius;
        const y1 = Math.sin(angle) * radius;
        const x2 = Math.cos(angle) * (radius + barLen);
        const y2 = Math.sin(angle) * (radius + barLen);

        ctx.strokeStyle = isPlaying
          ? `rgba(139, 110, 255, ${0.42 + amp * 0.58})`
          : 'rgba(139, 110, 255, 0.24)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
      ctx.restore();
    });

    return unsub;
  }, [isFullPlayerOpen, lyricsExpanded, playerStyle, isPlaying]);

  const parsedLyrics = useMemo(() => parseLrcLines(currentTrack?.lrcText || ''), [currentTrack?.lrcText]);
  const activeLyricIndex = useMemo(() => {
    let active = -1;
    for (let i = 0; i < parsedLyrics.length; i++) {
      if (parsedLyrics[i].hasTimestamp && parsedLyrics[i].timeSec <= elapsed) {
        active = i;
      }
    }
    return active;
  }, [parsedLyrics, elapsed]);

  if (!isFullPlayerOpen || !currentTrack) return null;

  const subtitle = formatTrackSubtitle(currentTrack, albumsById);
  const isLiked = likedIds.includes(currentTrack.id);
  const isSavedOffline = Boolean(offlineIndex[currentTrack.id]);
  const dlPct = downloadProgress[currentTrack.id];
  const safeDuration = Math.max(1, duration || currentTrack.durationSec || 1);
  const progressPct = Math.min(100, Math.max(0, (elapsed / safeDuration) * 100));
  const nextUp = queue[currentIndex + 1] || null;
  const albumTitle =
    currentTrack.albumTitle ||
    (currentTrack.primaryAlbumId && albumsById[currentTrack.primaryAlbumId]?.title) ||
    '';

  const cycleSpeed = () => {
    const speeds = [0.75, 1, 1.25, 1.5];
    const next = speeds[(speeds.indexOf(speed) + 1) % speeds.length];
    setPlaybackSpeed(next);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-[1700] fc-canvas flex flex-col justify-between px-5 pb-5 overflow-y-auto animate-fade-in"
        style={{
          paddingTop: 'calc(0.9rem + env(safe-area-inset-top, 0px))',
          paddingBottom: 'calc(1.1rem + env(safe-area-inset-bottom, 0px))',
          backgroundColor: 'var(--surface-canvas)',
          backgroundImage:
            'radial-gradient(circle at 50% 24%, color-mix(in srgb, var(--accent-primary) 16%, transparent) 0%, transparent 62%)',
        }}
      >
        {/* Top Bar + Visual Mode Pills */}
        <div className="space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setIsFullPlayerOpen(false)}
              className="w-10 h-10 rounded-full fc-card flex items-center justify-center text-text-main active:scale-95"
              aria-label="Minimize Player"
            >
              <ChevronDown size={20} />
            </button>

            <div className="text-center min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-text-muted">
                {albumTitle ? 'Playing From Album' : 'Now Playing'}
              </p>
              <p className="text-xs font-extrabold text-text-main truncate">
                {albumTitle || subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setIsQueueOpen(true)}
              className="w-10 h-10 rounded-full fc-card flex items-center justify-center text-text-main active:scale-95"
              aria-label="Queue & Song Options"
            >
              <MoreHorizontal size={19} />
            </button>
          </div>

          <div className="flex justify-center">
            <div className="inline-flex p-1 rounded-full fc-card gap-1">
              {[
                { id: 'halo', label: 'Wave Halo' },
                { id: 'cover', label: 'Square Art' },
                { id: 'compact', label: 'Minimal' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPlayerStyle(s.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${
                    playerStyle === s.id ? 'fc-accent-bg shadow-sm' : 'text-text-muted'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Center Stage: Live Visualizer / Art OR Expanded Synced Lyrics */}
        {lyricsExpanded ? (
          <div
            className="my-3 rounded-3xl p-4 text-white shadow-2xl flex-1 flex flex-col justify-between min-h-[250px] overflow-hidden"
            style={{ background: currentTrack.gradient || 'var(--hero-bg)' }}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
              <span className="px-2.5 py-0.5 rounded-full bg-black/25 text-[11px] font-bold">
                {parsedLyrics.some((l) => l.hasTimestamp) ? 'Live Synced Lyrics (.lrc)' : 'Worship Lyrics'}
              </span>
              <button
                type="button"
                onClick={() => setLyricsExpanded(false)}
                className="px-2.5 py-0.5 rounded-full bg-black/25 text-[11px] font-bold"
              >
                Show Art
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-3 space-y-2.5 no-scrollbar">
              {parsedLyrics.length === 0 ? (
                <div className="text-center py-8 text-white/75 text-xs space-y-1">
                  <p className="font-bold">Lyrics Not Embedded Yet</p>
                  <p className="text-white/60">Link this track to a songbook or upload a .lrc file.</p>
                </div>
              ) : (
                parsedLyrics.map((line, idx) => {
                  const isCurrent = idx === activeLyricIndex;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => line.hasTimestamp && seek(line.timeSec)}
                      className={`block w-full text-left transition-all leading-snug ${
                        isCurrent
                          ? 'text-base font-extrabold text-white scale-[1.01]'
                          : 'text-sm font-medium text-white/65 hover:text-white/90'
                      }`}
                    >
                      {line.text}
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/15">
              {(currentTrack.bibleRefs || []).length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsFullPlayerOpen(false);
                    onOpenBibleRef?.(currentTrack.bibleRefs[0]);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/15 text-[11px] font-bold inline-flex items-center gap-1"
                >
                  <BookOpen size={11} />
                  {currentTrack.bibleRefs[0]}
                </button>
              ) : (
                <span />
              )}

              {currentTrack.linkedSongId && (
                <button
                  type="button"
                  onClick={() => {
                    setIsFullPlayerOpen(false);
                    onOpenLinkedSong?.(currentTrack.linkedSongId);
                  }}
                  className="px-2.5 py-1 rounded-full bg-white/20 text-[11px] font-bold"
                >
                  Open Lyrics &amp; Chords →
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="relative flex items-center justify-center my-2 shrink-0 h-[230px]">
            {playerStyle !== 'cover' && (
              <canvas
                ref={canvasRef}
                width={230}
                height={230}
                className="absolute inset-0 m-auto pointer-events-none"
              />
            )}

            {playerStyle === 'cover' ? (
              <div
                className="w-48 h-48 rounded-[28px] shadow-2xl border border-white/15 flex flex-col items-center justify-center text-white relative z-10 overflow-hidden"
                style={{ background: currentTrack.gradient || 'var(--hero-bg)' }}
              >
                {currentTrack.artworkUrl ? (
                  <img
                    src={currentTrack.artworkUrl}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <Music2 size={44} className="opacity-90" />
                    <span className="text-[11px] font-bold uppercase tracking-wider opacity-80 mt-2">
                      {currentTrack.languageLabel || 'Worship Audio'}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <div
                className={`${
                  playerStyle === 'halo' ? 'w-36 h-36' : 'w-32 h-32'
                } rounded-full shadow-2xl border-4 border-white/20 flex flex-col items-center justify-center text-white relative z-10 overflow-hidden`}
                style={{ background: currentTrack.gradient || 'var(--hero-bg)' }}
              >
                {currentTrack.artworkUrl ? (
                  <img
                    src={currentTrack.artworkUrl}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <>
                    <Disc3 size={32} className={isPlaying ? 'animate-spin' : ''} style={{ animationDuration: '9s' }} />
                    <span className="text-[11px] font-bold opacity-85 mt-1">
                      {isBuffering ? 'Buffering' : isPlaying ? 'Playing' : 'Paused'}
                    </span>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* Title, Subtitle, Progress Bar & Transport */}
        <div className="space-y-3.5 shrink-0">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="text-lg font-extrabold text-text-main truncate">{currentTrack.title}</h2>
              {currentTrack.artistIds?.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsFullPlayerOpen(false);
                    onOpenArtist?.(currentTrack.artistIds[0]);
                  }}
                  className="text-xs text-text-muted hover:text-accent-violet font-semibold truncate"
                >
                  {subtitle} →
                </button>
              ) : (
                <p className="text-xs text-text-muted truncate">{subtitle}</p>
              )}
            </div>

            <button
              type="button"
              onClick={() => toggleLike(currentTrack.id)}
              className={`w-10 h-10 rounded-full fc-card flex items-center justify-center shrink-0 active:scale-90 ${
                isLiked ? 'text-rose-500' : 'text-text-muted'
              }`}
              aria-label="Like Track"
            >
              <Heart size={18} className={isLiked ? 'fill-current' : ''} />
            </button>
          </div>

          {/* Scrubber */}
          <div className="space-y-1">
            <input
              type="range"
              min={0}
              max={safeDuration}
              value={Math.min(elapsed, safeDuration)}
              onChange={(e) => seek(Number(e.target.value))}
              className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--accent-violet)]"
              style={{
                background: `linear-gradient(to right, var(--accent-violet) ${progressPct}%, rgba(128,128,160,0.25) ${progressPct}%)`,
              }}
            />
            <div className="flex justify-between text-[11px] font-bold text-text-muted tabular-nums">
              <span>{formatDuration(elapsed)}</span>
              <span>{formatDuration(safeDuration)}</span>
            </div>
          </div>

          {/* Main Transport Controls */}
          <div className="flex items-center justify-between px-2">
            <button
              type="button"
              onClick={toggleShuffle}
              className={`p-2 rounded-full ${shuffle ? 'text-accent-violet' : 'text-text-muted'}`}
              aria-label="Shuffle"
            >
              <Shuffle size={18} />
            </button>

            <button
              type="button"
              onClick={prevTrack}
              className="p-2 text-text-main active:scale-90"
              aria-label="Previous"
            >
              <SkipBack size={24} className="fill-current" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              className="w-16 h-16 rounded-full fc-accent-bg flex items-center justify-center shadow-xl active:scale-95 transition-transform"
              aria-label={isPlaying ? 'Pause' : 'Play'}
            >
              {isPlaying ? (
                <Pause size={24} className="fill-current" />
              ) : (
                <Play size={24} className="fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={nextTrack}
              className="p-2 text-text-main active:scale-90"
              aria-label="Next"
            >
              <SkipForward size={24} className="fill-current" />
            </button>

            <button
              type="button"
              onClick={cycleRepeat}
              className={`p-2 rounded-full relative ${repeat !== 'off' ? 'text-accent-violet' : 'text-text-muted'}`}
              aria-label="Repeat Mode"
            >
              <Repeat size={18} />
              {repeat === 'one' && (
                <span className="absolute -top-0.5 -right-0.5 text-[9px] font-black">1</span>
              )}
            </button>
          </div>

          {/* Utility Row: Speed | Lyrics | Sleep | Offline | Queue */}
          <div className="grid grid-cols-5 gap-1 pt-2 border-t border-[var(--surface-border)] text-[11px] font-semibold text-text-muted">
            <button
              type="button"
              onClick={cycleSpeed}
              className="flex flex-col items-center gap-1 py-1 text-text-main"
            >
              <span className="text-xs font-extrabold">{speed}x</span>
              <span>Speed</span>
            </button>

            <button
              type="button"
              onClick={() => setLyricsExpanded((v) => !v)}
              className={`flex flex-col items-center gap-1 py-1 ${lyricsExpanded ? 'text-accent-violet font-bold' : ''}`}
            >
              <Mic size={16} />
              <span>Lyrics</span>
            </button>

            <button
              type="button"
              onClick={cycleSleepTimer}
              className={`flex flex-col items-center gap-1 py-1 ${sleepTimer !== 'off' ? 'text-amber-500 font-bold' : ''}`}
            >
              <Moon size={16} />
              <span>{sleepTimer === 'off' ? 'Sleep' : sleepTimer}</span>
            </button>

            <button
              type="button"
              onClick={() => (isSavedOffline ? removeOffline(currentTrack.id) : downloadTrack(currentTrack))}
              className={`flex flex-col items-center gap-1 py-1 ${isSavedOffline ? 'text-emerald-500 font-bold' : ''}`}
            >
              {isSavedOffline ? <Check size={16} /> : <Download size={16} />}
              <span>{dlPct !== undefined ? `${dlPct}%` : isSavedOffline ? 'Saved' : 'Save'}</span>
            </button>

            <button
              type="button"
              onClick={() => setIsQueueOpen(true)}
              className="flex flex-col items-center gap-1 py-1"
            >
              <ListMusic size={16} />
              <span>Queue</span>
            </button>
          </div>

          {/* Up Next Pill Peek */}
          {nextUp && (
            <button
              type="button"
              onClick={() => setIsQueueOpen(true)}
              className="w-full fc-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
            >
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase text-text-muted">Up Next</p>
                <p className="text-xs font-bold text-text-main truncate">{nextUp.title}</p>
              </div>
              <span className="text-xs font-bold text-accent-violet inline-flex items-center gap-1 shrink-0">
                Queue <ChevronUp size={14} />
              </span>
            </button>
          )}
        </div>
      </div>

      <QueueDrawer
        isOpen={isQueueOpen}
        onClose={() => setIsQueueOpen(false)}
        onOpenArtist={(artistId) => {
          setIsQueueOpen(false);
          setIsFullPlayerOpen(false);
          onOpenArtist?.(artistId);
        }}
      />
    </>
  );
};

export default NowPlayingModal;
