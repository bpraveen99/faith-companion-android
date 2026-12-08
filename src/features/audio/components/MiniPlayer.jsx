import React from 'react';
import { Disc3, Music, Pause, Play, SkipForward } from 'lucide-react';
import { useAudioPlayer } from '../store/AudioPlayerContext';

/**
 * Persistent floating audio mini-player docked directly above BottomNav.
 * Hidden automatically when no track is queued or when the full Now Playing view is open.
 */
const MiniPlayer = ({ onOpenFullPlayer }) => {
    const {
        currentTrack,
        isPlaying,
        elapsed,
        duration,
        togglePlay,
        nextTrack,
        setIsFullPlayerOpen,
    } = useAudioPlayer();

    if (!currentTrack) return null;

    const totalSec = duration || currentTrack.durationSec || 0;
    const pct = totalSec > 0 ? Math.min(100, Math.round((elapsed / totalSec) * 100)) : 0;

    // Graceful subtitle fallback (never display "Unknown Artist")
    const artistText = currentTrack.artistNames?.length
        ? currentTrack.artistNames.join(', ')
        : currentTrack.albumTitle || (currentTrack.language === 'te' ? 'Telugu Worship' : 'Worship Audio');

    const handleOpen = () => {
        if (onOpenFullPlayer) onOpenFullPlayer();
        else setIsFullPlayerOpen(true);
    };

    return (
        <div className="pointer-events-auto max-w-md mx-auto w-full px-3 pb-2">
            <div className="fc-solid rounded-2xl overflow-hidden shadow-xl">
                <div className="px-3 py-2 flex items-center justify-between gap-2.5">
                    <button
                        type="button"
                        onClick={handleOpen}
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left focus:outline-none"
                    >
                        <div className="w-9 h-9 rounded-full shrink-0 fc-accent-bg flex items-center justify-center shadow">
                            {currentTrack.coverUrl ? (
                                <img
                                    src={currentTrack.coverUrl}
                                    alt=""
                                    className="w-full h-full object-cover rounded-full"
                                />
                            ) : currentTrack.primaryAlbumId ? (
                                <Disc3 size={16} />
                            ) : (
                                <Music size={15} />
                            )}
                        </div>
                        <div className="min-w-0">
                            <div className="text-xs font-extrabold text-text-main truncate">
                                {currentTrack.title}
                            </div>
                            <div className="text-[11px] text-text-muted truncate">
                                {artistText}
                            </div>
                        </div>
                    </button>

                    <div className="flex items-center gap-1.5 shrink-0">
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                togglePlay();
                            }}
                            aria-label={isPlaying ? 'Pause' : 'Play'}
                            className="w-8 h-8 rounded-full fc-accent-soft flex items-center justify-center transition active:scale-95 focus:outline-none"
                        >
                            {isPlaying ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                        </button>
                        <button
                            type="button"
                            onClick={(e) => {
                                e.stopPropagation();
                                nextTrack();
                            }}
                            aria-label="Next track"
                            className="w-8 h-8 rounded-full text-text-muted hover:text-text-main flex items-center justify-center transition active:scale-95 focus:outline-none"
                        >
                            <SkipForward size={14} />
                        </button>
                    </div>
                </div>
                <div className="h-0.5 w-full bg-black/15">
                    <div className="h-full fc-accent-bg transition-[width] duration-200" style={{ width: `${pct}%` }} />
                </div>
            </div>
        </div>
    );
};

export default MiniPlayer;
