import React, { useEffect, useLayoutEffect, useRef } from 'react';
import { Disc3, Music, Pause, Play, SkipForward } from 'lucide-react';
import { useAudioPlayer } from '../store/AudioPlayerContext';

/**
 * Compact embedded MiniPlayer strip docked inside BottomNav's unified capsule.
 * Matches Spotify's lightweight visual density: square rounded artwork, 1-line title & artist,
 * Play/Pause + Next controls, thin bottom progress line, GPU left/right track swipe, and swipe-down dismiss.
 */
const MiniPlayer = ({ onOpenFullPlayer }) => {
    const {
        queue,
        currentIndex,
        repeat,
        autoplayRadio,
        currentTrack,
        isPlaying,
        elapsed,
        duration,
        togglePlay,
        nextTrack,
        prevTrack,
        stop,
        setIsFullPlayerOpen,
    } = useAudioPlayer();

    const trackRowRef = useRef(null);
    const stripRef = useRef(null);
    const touchRef = useRef({ startX: 0, startY: 0, tracking: false, swiped: false, axis: null });
    const pendingDirRef = useRef(0);
    const prevTrackIdRef = useRef(currentTrack?.id || null);
    const timerRef = useRef(null);
    const safetyTimerRef = useRef(null);

    const canGoPrev = queue.length > 1 && (currentIndex > 0 || repeat === 'all');
    const canGoNext =
        currentIndex < queue.length - 1 ||
        (repeat === 'all' && queue.length > 1) ||
        (repeat === 'off' && autoplayRadio && queue.length > 0);

    const clearTimers = () => {
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        if (safetyTimerRef.current) {
            clearTimeout(safetyTimerRef.current);
            safetyTimerRef.current = null;
        }
    };

    const snapBack = () => {
        if (trackRowRef.current) {
            trackRowRef.current.style.transition =
                'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out';
            trackRowRef.current.style.transform = 'translate3d(0, 0, 0)';
            trackRowRef.current.style.opacity = '1';
        }
        if (stripRef.current) {
            stripRef.current.style.transition =
                'transform 240ms cubic-bezier(0.22, 1, 0.36, 1), opacity 200ms ease-out';
            stripRef.current.style.transform = 'translate3d(0, 0, 0)';
            stripRef.current.style.opacity = '1';
        }
    };

    useEffect(() => {
        return clearTimers;
    }, []);

    useLayoutEffect(() => {
        const currentId = currentTrack?.id || null;
        const el = trackRowRef.current;
        if (!el || !currentId) return;

        if (prevTrackIdRef.current && prevTrackIdRef.current !== currentId) {
            if (safetyTimerRef.current) {
                clearTimeout(safetyTimerRef.current);
                safetyTimerRef.current = null;
            }
            const dir = pendingDirRef.current || -1;
            pendingDirRef.current = 0;

            el.style.transition = 'none';
            el.style.transform = `translate3d(${dir < 0 ? 44 : -44}px, 0, 0)`;
            el.style.opacity = '0';

            requestAnimationFrame(() => {
                requestAnimationFrame(() => {
                    if (!trackRowRef.current) return;
                    trackRowRef.current.style.transition =
                        'transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease-out';
                    trackRowRef.current.style.transform = 'translate3d(0, 0, 0)';
                    trackRowRef.current.style.opacity = '1';
                });
            });
        }
        prevTrackIdRef.current = currentId;
    }, [currentTrack?.id]);

    if (!currentTrack) return null;

    const totalSec = duration || currentTrack.durationSec || 0;
    const pct = totalSec > 0 ? Math.min(100, Math.round((elapsed / totalSec) * 100)) : 0;

    const artistText = currentTrack.artistNames?.length
        ? currentTrack.artistNames.join(', ')
        : currentTrack.albumTitle || (currentTrack.language === 'te' ? 'Telugu Worship' : 'Worship Audio');

    const canSwipeDir = (dir) => (dir < 0 ? canGoNext : canGoPrev);

    const triggerDirectionalSwitch = (dir) => {
        if (!canSwipeDir(dir)) {
            snapBack();
            return;
        }

        const el = trackRowRef.current;
        pendingDirRef.current = dir;
        clearTimers();

        if (el) {
            el.style.transition = 'transform 115ms ease-in, opacity 105ms ease-in';
            el.style.transform = `translate3d(${dir * 64}px, 0, 0)`;
            el.style.opacity = '0';
        }

        timerRef.current = setTimeout(() => {
            if (dir < 0) nextTrack();
            else prevTrack();
        }, 90);

        safetyTimerRef.current = setTimeout(() => {
            pendingDirRef.current = 0;
            snapBack();
        }, 280);
    };

    const handleOpen = () => {
        if (touchRef.current.swiped) {
            touchRef.current.swiped = false;
            return;
        }
        if (onOpenFullPlayer) onOpenFullPlayer();
        else setIsFullPlayerOpen(true);
    };

    const handleTouchStart = (e) => {
        const t = e.touches?.[0];
        if (!t) return;
        touchRef.current = { startX: t.clientX, startY: t.clientY, tracking: true, swiped: false, axis: null };
        if (trackRowRef.current) trackRowRef.current.style.transition = 'none';
        if (stripRef.current) stripRef.current.style.transition = 'none';
    };

    const handleTouchMove = (e) => {
        if (!touchRef.current.tracking) return;
        const t = e.touches?.[0];
        if (!t) return;
        const dx = t.clientX - touchRef.current.startX;
        const dy = t.clientY - touchRef.current.startY;

        if (!touchRef.current.axis && (Math.abs(dx) > 7 || Math.abs(dy) > 7)) {
            touchRef.current.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
        }

        if (touchRef.current.axis === 'x') {
            touchRef.current.swiped = true;
            const dir = dx < 0 ? -1 : 1;
            const allowed = canSwipeDir(dir);
            const damped = allowed
                ? Math.max(-72, Math.min(72, dx * 0.72))
                : Math.max(-18, Math.min(18, dx * 0.22));
            if (trackRowRef.current) {
                trackRowRef.current.style.transform = `translate3d(${damped}px, 0, 0)`;
                trackRowRef.current.style.opacity = allowed
                    ? String(Math.max(0.35, 1 - Math.abs(damped) / 96))
                    : '1';
            }
        } else if (touchRef.current.axis === 'y' && dy > 0) {
            touchRef.current.swiped = true;
            const dampedY = Math.min(40, dy * 0.65);
            if (stripRef.current) {
                stripRef.current.style.transform = `translate3d(0, ${dampedY}px, 0)`;
                stripRef.current.style.opacity = String(Math.max(0.35, 1 - dampedY / 56));
            }
        }
    };

    const handleTouchEnd = (e) => {
        if (!touchRef.current.tracking) return;
        touchRef.current.tracking = false;
        const t = e.changedTouches?.[0];
        const dx = t ? t.clientX - touchRef.current.startX : 0;
        const dy = t ? t.clientY - touchRef.current.startY : 0;

        if (touchRef.current.axis === 'y' && dy >= 36) {
            touchRef.current.swiped = true;
            stop();
            return;
        }

        if (touchRef.current.axis === 'x' && Math.abs(dx) >= 36) {
            const dir = dx < 0 ? -1 : 1;
            touchRef.current.swiped = true;
            if (canSwipeDir(dir)) {
                triggerDirectionalSwitch(dir);
                return;
            }
        }
        snapBack();
    };

    return (
        <div
            ref={stripRef}
            className="rounded-2xl overflow-hidden will-change-transform"
            style={{ background: 'var(--accent-soft)' }}
        >
            <div className="px-2.5 py-2 flex items-center justify-between gap-2">
                <div
                    className="min-w-0 flex-1 overflow-hidden"
                    style={{ touchAction: 'none' }}
                    onTouchStart={handleTouchStart}
                    onTouchMove={handleTouchMove}
                    onTouchEnd={handleTouchEnd}
                    onTouchCancel={() => {
                        touchRef.current.tracking = false;
                        snapBack();
                    }}
                >
                    <button
                        ref={trackRowRef}
                        type="button"
                        onClick={handleOpen}
                        className="flex items-center gap-2.5 w-full min-w-0 text-left focus:outline-none select-none will-change-transform"
                    >
                        <div
                            className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-white shadow-sm overflow-hidden"
                            style={{ background: currentTrack.gradient || 'linear-gradient(135deg, var(--accent-primary), var(--accent-secondary))' }}
                        >
                            {currentTrack.coverUrl ? (
                                <img
                                    src={currentTrack.coverUrl}
                                    alt=""
                                    className="w-full h-full object-cover"
                                />
                            ) : currentTrack.primaryAlbumId ? (
                                <Disc3 size={18} />
                            ) : (
                                <Music size={17} />
                            )}
                        </div>
                        <div className="min-w-0 flex-1">
                            <div className="text-sm font-extrabold text-text-main truncate">
                                {currentTrack.title}
                            </div>
                            <div className="text-xs text-text-muted truncate">
                                {artistText}
                            </div>
                        </div>
                    </button>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            togglePlay();
                        }}
                        aria-label={isPlaying ? 'Pause' : 'Play'}
                        className="w-10 h-10 rounded-xl text-accent-violet hover:bg-black/5 flex items-center justify-center transition active:scale-95 focus:outline-none"
                    >
                        {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
                    </button>
                    <button
                        type="button"
                        onClick={(e) => {
                            e.stopPropagation();
                            triggerDirectionalSwitch(-1);
                        }}
                        disabled={!canGoNext}
                        aria-label="Next track"
                        className={`w-10 h-10 rounded-xl flex items-center justify-center transition focus:outline-none ${
                            canGoNext ? 'text-text-main hover:bg-black/5 active:scale-95' : 'text-text-muted/30 cursor-not-allowed'
                        }`}
                    >
                        <SkipForward size={19} fill="currentColor" />
                    </button>
                </div>
            </div>

            {/* Thin Playback Progress Indicator */}
            <div className="h-[3px] w-full bg-black/15">
                <div className="h-full fc-accent-bg transition-[width] duration-200" style={{ width: `${pct}%` }} />
            </div>
        </div>
    );
};

export default MiniPlayer;
