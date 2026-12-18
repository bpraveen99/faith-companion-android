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
  X,
} from 'lucide-react';
import { useAudioPlayer } from '../store/AudioPlayerContext';
import { audioBridge } from '../nativeAudioBridge';
import { formatDuration, formatTrackSubtitle, parseLrcLines } from '../audioService';
import QueueDrawer from './QueueDrawer';

/**
 * Full-screen Now Playing player modal with 3 selectable control dock styles
 * ('glass' Glass Dock | 'pill' Control Pill | 'halo' Halo + Peek),
 * circular live frequency wave visualizer, expandable synced .lrc lyrics & Scripture peek.
 */
const VALID_PLAYER_STYLES = ['glass', 'pill', 'halo'];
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
    stop,
  } = useAudioPlayer();

  const [playerStyle, setPlayerStyle] = useState(() => {
    const saved = localStorage.getItem('fc_player_style');
    return VALID_PLAYER_STYLES.includes(saved) ? saved : 'glass';
  });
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

  // Circular radial spectrum visualizer loop (always active behind art when lyrics are collapsed)
  useEffect(() => {
    if (!isFullPlayerOpen || lyricsExpanded) return undefined;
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

      const radius = playerStyle === 'halo' ? 86 : 78;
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

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setIsQueueOpen(true)}
                className="w-10 h-10 rounded-full fc-card flex items-center justify-center text-text-main active:scale-95"
                aria-label="Queue & Song Options"
                title="Queue & Options"
              >
                <MoreHorizontal size={19} />
              </button>
              <button
                type="button"
                onClick={stop}
                className="w-10 h-10 rounded-full fc-card flex items-center justify-center text-text-muted hover:text-rose-500 active:scale-95"
                aria-label="Stop & Close Player"
                title="Stop & Close Player"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          <div className="flex justify-center">
            <div className="inline-flex p-1 rounded-full fc-card gap-1">
              {[
                { id: 'glass', label: 'Glass Dock' },
                { id: 'pill', label: 'Control Pill' },
                { id: 'halo', label: 'Halo + Peek' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setPlayerStyle(s.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition ${
                    playerStyle === s.id ? 'fc-accent-bg shadow-sm' : 'text-text-muted'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Center Stage: Live Circular Wave Visualizer OR Expanded Synced Lyrics */}
        {lyricsExpanded ? (
          <div
            className="my-3 rounded-3xl p-4 text-white shadow-2xl flex-1 flex flex-col justify-between min-h-[240px] overflow-hidden"
            style={{ background: currentTrack.gradient || 'var(--fc-dark-hero-bg)' }}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/15">
              <span className="px-2.5 py-0.5 rounded-full bg-black/25 text-xs font-bold">
                {parsedLyrics.some((l) => l.hasTimestamp) ? 'Live Synced Lyrics (.lrc)' : 'Worship Lyrics'}
              </span>
              <button
                type="button"
                onClick={() => setLyricsExpanded(false)}
                className="px-2.5 py-0.5 rounded-full bg-black/25 text-xs font-bold"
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
                  className="px-2.5 py-1 rounded-full bg-white/15 text-xs font-bold inline-flex items-center gap-1"
                >
                  <BookOpen size={12} />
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
                  className="px-2.5 py-1 rounded-full bg-white/20 text-xs font-bold"
                >
                  Open Lyrics &amp; Chords →
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="relative flex items-center justify-center my-1 shrink-0 h-[232px]">
            <canvas
              ref={canvasRef}
              width={232}
              height={232}
              className="absolute inset-0 m-auto pointer-events-none"
            />
            <div
              className={`${
                playerStyle === 'halo' ? 'w-40 h-40' : 'w-36 h-36'
              } rounded-full shadow-2xl border-4 border-white/20 flex flex-col items-center justify-center text-white relative z-10 overflow-hidden transition-all`}
              style={{ background: currentTrack.gradient || 'var(--fc-dark-hero-bg)' }}
            >
              {currentTrack.artworkUrl ? (
                <img
                  src={currentTrack.artworkUrl}
                  alt={currentTrack.title}
                  className="w-full h-full object-cover"
                />
              ) : (
                <>
                  <Disc3 size={34} className={isPlaying ? 'animate-spin' : ''} style={{ animationDuration: '9s' }} />
                  <span className="text-xs font-bold opacity-85 mt-1">
                    {isBuffering ? 'Buffering' : isPlaying ? 'Playing' : 'Paused'}
                  </span>
                </>
              )}
            </div>
          </div>
        )}

        {/* Controls Section — switches cleanly between Glass Dock, Control Pill, and Halo + Peek */}
        <div className="space-y-3 shrink-0">
          {playerStyle === 'glass' && (
            <>
              <div className="fc-card rounded-3xl p-4 space-y-3 shadow-xl backdrop-blur-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-extrabold text-text-main truncate">{currentTrack.title}</h2>
                    {currentTrack.artistIds?.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setIsFullPlayerOpen(false);
                          onOpenArtist?.(currentTrack.artistIds[0]);
                        }}
                        className="text-xs text-text-muted hover:text-accent-violet font-semibold truncate text-left"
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
                    className={`w-10 h-10 rounded-full fc-solid flex items-center justify-center shrink-0 active:scale-90 ${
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
                      background: `linear-gradient(to right, var(--accent-violet) ${progressPct}%, rgba(128,128,160,0.28) ${progressPct}%)`,
                    }}
                  />
                  <div className="flex justify-between text-xs font-bold text-text-muted tabular-nums">
                    <span>{formatDuration(elapsed)}</span>
                    <span>{formatDuration(safeDuration)}</span>
                  </div>
                </div>

                {/* 5-Control Circular Dock */}
                <div className="flex items-center justify-center gap-4 pt-0.5">
                  <button
                    type="button"
                    onClick={toggleShuffle}
                    className={`w-9 h-9 rounded-full flex items-center justify-center ${shuffle ? 'fc-accent-soft text-accent-violet' : 'text-text-muted'}`}
                    aria-label="Shuffle"
                  >
                    <Shuffle size={17} />
                  </button>
                  <button
                    type="button"
                    onClick={prevTrack}
                    className="w-10 h-10 rounded-full fc-solid flex items-center justify-center text-text-main active:scale-90"
                    aria-label="Previous"
                  >
                    <SkipBack size={19} className="fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={togglePlay}
                    className="w-14 h-14 rounded-full fc-accent-bg flex items-center justify-center shadow-lg active:scale-95 transition-transform"
                    aria-label={isPlaying ? 'Pause' : 'Play'}
                  >
                    {isPlaying ? <Pause size={22} className="fill-current" /> : <Play size={22} className="fill-current ml-0.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={nextTrack}
                    className="w-10 h-10 rounded-full fc-solid flex items-center justify-center text-text-main active:scale-90"
                    aria-label="Next"
                  >
                    <SkipForward size={19} className="fill-current" />
                  </button>
                  <button
                    type="button"
                    onClick={cycleRepeat}
                    className={`w-9 h-9 rounded-full flex items-center justify-center relative ${repeat !== 'off' ? 'fc-accent-soft text-accent-violet' : 'text-text-muted'}`}
                    aria-label="Repeat Mode"
                  >
                    <Repeat size={17} />
                    {repeat === 'one' && <span className="absolute -top-0.5 -right-0.5 text-[10px] font-black">1</span>}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between px-1 text-xs">
                <button
                  type="button"
                  onClick={() => setIsQueueOpen(true)}
                  className="font-bold text-accent-violet inline-flex items-center gap-1.5"
                >
                  <ListMusic size={15} />
                  <span>Up Next ({Math.max(0, queue.length - currentIndex - 1)})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLyricsExpanded((v) => !v)}
                  className={`font-semibold inline-flex items-center gap-1.5 ${lyricsExpanded ? 'text-accent-violet' : 'text-text-muted'}`}
                >
                  <Mic size={14} />
                  <span>Synced Lyrics</span>
                </button>
                <button
                  type="button"
                  onClick={cycleSleepTimer}
                  className={`font-semibold inline-flex items-center gap-1.5 ${sleepTimer !== 'off' ? 'text-amber-500' : 'text-text-muted'}`}
                >
                  <Moon size={14} />
                  <span>{sleepTimer === 'off' ? 'Sleep' : sleepTimer}</span>
                </button>
              </div>
            </>
          )}

          {playerStyle === 'pill' && (
            <>
              <div className="min-w-0">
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

              <div className="space-y-1">
                <input
                  type="range"
                  min={0}
                  max={safeDuration}
                  value={Math.min(elapsed, safeDuration)}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--accent-violet)]"
                  style={{
                    background: `linear-gradient(to right, var(--accent-violet) ${progressPct}%, rgba(128,128,160,0.28) ${progressPct}%)`,
                  }}
                />
                <div className="flex justify-between text-xs font-bold text-text-muted tabular-nums">
                  <span>{formatDuration(elapsed)}</span>
                  <span>{formatDuration(safeDuration)}</span>
                </div>
              </div>

              {/* Floating Pill Transport */}
              <div className="flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  className={`w-9 h-9 rounded-full flex items-center justify-center ${shuffle ? 'fc-accent-soft text-accent-violet' : 'text-text-muted'}`}
                  aria-label="Shuffle"
                >
                  <Shuffle size={17} />
                </button>
                <div className="fc-card rounded-full px-3 py-1.5 flex items-center gap-3 shadow-lg">
                  <button type="button" onClick={prevTrack} className="w-10 h-10 rounded-full flex items-center justify-center text-text-main active:scale-90" aria-label="Previous">
                    <SkipBack size={20} className="fill-current" />
                  </button>
                  <button type="button" onClick={togglePlay} className="w-14 h-14 rounded-full fc-accent-bg flex items-center justify-center shadow active:scale-95" aria-label={isPlaying ? 'Pause' : 'Play'}>
                    {isPlaying ? <Pause size={22} className="fill-current" /> : <Play size={22} className="fill-current ml-0.5" />}
                  </button>
                  <button type="button" onClick={nextTrack} className="w-10 h-10 rounded-full flex items-center justify-center text-text-main active:scale-90" aria-label="Next">
                    <SkipForward size={20} className="fill-current" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={cycleRepeat}
                  className={`w-9 h-9 rounded-full flex items-center justify-center relative ${repeat !== 'off' ? 'fc-accent-soft text-accent-violet' : 'text-text-muted'}`}
                  aria-label="Repeat Mode"
                >
                  <Repeat size={17} />
                  {repeat === 'one' && <span className="absolute -top-0.5 -right-0.5 text-[10px] font-black">1</span>}
                </button>
              </div>

              <div className="grid grid-cols-5 pt-2 border-t border-[var(--surface-border)] text-xs font-semibold text-text-muted">
                <button type="button" onClick={() => toggleLike(currentTrack.id)} className={`flex flex-col items-center gap-1 py-1 ${isLiked ? 'text-rose-500 font-bold' : ''}`}>
                  <Heart size={16} className={isLiked ? 'fill-current' : ''} />
                  <span>Like</span>
                </button>
                <button type="button" onClick={() => setLyricsExpanded((v) => !v)} className={`flex flex-col items-center gap-1 py-1 ${lyricsExpanded ? 'text-accent-violet font-bold' : ''}`}>
                  <Mic size={16} />
                  <span>Lyrics</span>
                </button>
                <button type="button" onClick={cycleSpeed} className="flex flex-col items-center gap-1 py-1 text-text-main">
                  <span className="text-xs font-extrabold">{speed}x</span>
                  <span>Speed</span>
                </button>
                <button type="button" onClick={() => setIsQueueOpen(true)} className="flex flex-col items-center gap-1 py-1">
                  <ListMusic size={16} />
                  <span>Queue</span>
                </button>
                <button type="button" onClick={() => (isSavedOffline ? removeOffline(currentTrack.id) : downloadTrack(currentTrack))} className={`flex flex-col items-center gap-1 py-1 ${isSavedOffline ? 'text-emerald-500 font-bold' : ''}`}>
                  {isSavedOffline ? <Check size={16} /> : <Download size={16} />}
                  <span>{dlPct !== undefined ? `${dlPct}%` : isSavedOffline ? 'Saved' : 'Save'}</span>
                </button>
              </div>
            </>
          )}

          {playerStyle === 'halo' && (
            <>
              <div className="text-center min-w-0">
                <h2 className="text-lg font-extrabold text-text-main truncate px-2">{currentTrack.title}</h2>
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

              <div className="space-y-1">
                <input
                  type="range"
                  min={0}
                  max={safeDuration}
                  value={Math.min(elapsed, safeDuration)}
                  onChange={(e) => seek(Number(e.target.value))}
                  className="w-full h-1.5 rounded-lg appearance-none cursor-pointer accent-[var(--accent-violet)]"
                  style={{
                    background: `linear-gradient(to right, var(--accent-violet) ${progressPct}%, rgba(128,128,160,0.28) ${progressPct}%)`,
                  }}
                />
                <div className="flex justify-between text-xs font-bold text-text-muted tabular-nums">
                  <span>{formatDuration(elapsed)}</span>
                  <span>{formatDuration(safeDuration)}</span>
                </div>
              </div>

              <div className="flex items-center justify-center gap-6">
                <button type="button" onClick={toggleShuffle} className={`p-2 rounded-full ${shuffle ? 'text-accent-violet' : 'text-text-muted'}`} aria-label="Shuffle">
                  <Shuffle size={18} />
                </button>
                <button type="button" onClick={prevTrack} className="p-2 text-text-main active:scale-90" aria-label="Previous">
                  <SkipBack size={24} className="fill-current" />
                </button>
                <button type="button" onClick={togglePlay} className="w-16 h-16 rounded-full fc-accent-bg flex items-center justify-center shadow-xl active:scale-95 transition-transform" aria-label={isPlaying ? 'Pause' : 'Play'}>
                  {isPlaying ? <Pause size={24} className="fill-current" /> : <Play size={24} className="fill-current ml-0.5" />}
                </button>
                <button type="button" onClick={nextTrack} className="p-2 text-text-main active:scale-90" aria-label="Next">
                  <SkipForward size={24} className="fill-current" />
                </button>
                <button type="button" onClick={() => toggleLike(currentTrack.id)} className={`p-2 rounded-full ${isLiked ? 'text-rose-500' : 'text-text-muted'}`} aria-label="Like Track">
                  <Heart size={20} className={isLiked ? 'fill-current' : ''} />
                </button>
              </div>

              {nextUp && (
                <button
                  type="button"
                  onClick={() => setIsQueueOpen(true)}
                  className="w-full fc-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-8 h-8 rounded-lg shrink-0 flex items-center justify-center text-white"
                      style={{ background: nextUp.gradient || 'var(--fc-dark-hero-bg)' }}
                    >
                      <Music2 size={14} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase text-text-muted">Up Next</p>
                      <p className="text-xs font-bold text-text-main truncate">{nextUp.title}</p>
                    </div>
                  </div>
                  <span className="text-xs font-bold text-accent-violet inline-flex items-center gap-1 shrink-0">
                    Queue <ChevronUp size={14} />
                  </span>
                </button>
              )}
            </>
          )}

          {/* Standout Peek Row below Controls (Bible Link + Lyrics Card) */}
          <div className="pt-2 border-t border-[var(--surface-border)] space-y-2">
            <div className="flex items-center justify-between gap-2 text-xs">
              {(currentTrack.bibleRefs || []).length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setIsFullPlayerOpen(false);
                    onOpenBibleRef?.(currentTrack.bibleRefs[0]);
                  }}
                  className="px-2.5 py-1 rounded-full font-bold inline-flex items-center gap-1"
                  style={{ background: 'var(--gold-soft)', color: 'var(--gold-ink)' }}
                >
                  <BookOpen size={12} />
                  <span>{currentTrack.bibleRefs[0]} → Bible</span>
                </button>
              ) : (
                <span />
              )}
              <span className="text-xs text-text-muted font-semibold">{speed}x · AAC</span>
            </div>

            {parsedLyrics.length > 0 && (
              <button
                type="button"
                onClick={() => setLyricsExpanded((v) => !v)}
                className="w-full fc-card rounded-2xl p-3 flex items-center justify-between gap-2 text-left active:scale-[0.99]"
              >
                <div className="min-w-0">
                  <div className="text-xs text-accent-violet font-bold">Worship Lyrics &amp; Synced Verse</div>
                  <div className="text-xs text-text-muted truncate">{parsedLyrics[0]?.text}</div>
                </div>
                <span className="text-xs text-accent-violet font-bold shrink-0">
                  {lyricsExpanded ? 'Close' : 'Expand ↗'}
                </span>
              </button>
            )}
          </div>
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
