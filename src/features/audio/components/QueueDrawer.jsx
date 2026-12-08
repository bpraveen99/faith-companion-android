import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  Play,
  Pause,
  ListPlus,
  Download,
  Check,
  Moon,
  ArrowUp,
  ArrowDown,
  Trash2,
  Radio,
  Music2,
  Plus,
} from 'lucide-react';
import { useAudioPlayer } from '../store/AudioPlayerContext';
import { formatDuration, formatTrackSubtitle } from '../audioService';

/**
 * Full-screen Up Next Queue, Song Quick-Options, Add-to-Playlist Picker & Autoplay Radio drawer.
 */
const QueueDrawer = ({ isOpen, onClose, onOpenArtist }) => {
  const {
    queue,
    currentIndex,
    currentTrack,
    isPlaying,
    togglePlay,
    playTrackList,
    albumsById,
    offlineIndex,
    downloadProgress,
    downloadTrack,
    removeOffline,
    sleepTimer,
    cycleSleepTimer,
    userPlaylists,
    createUserPlaylist,
    togglePlaylistTrack,
    moveQueueItem,
    removeQueueItem,
    clearUpcomingQueue,
    autoplayRadio,
    setAutoplayRadio,
  } = useAudioPlayer();

  const [editMode, setEditMode] = useState(false);
  const [moreView, setMoreView] = useState('main'); // 'main' | 'playlists'
  const [newPlaylistTitle, setNewPlaylistTitle] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      if (moreView === 'playlists') {
        setMoreView('main');
      } else {
        onClose?.();
      }
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, moreView, onClose]);

  if (!isOpen || !currentTrack) return null;

  const upcoming = queue.slice(currentIndex + 1);
  const isSavedOffline = Boolean(offlineIndex[currentTrack.id]);
  const pct = downloadProgress[currentTrack.id];
  const hasArtist = Array.isArray(currentTrack.artistIds) && currentTrack.artistIds.length > 0;

  return (
    <div className="fixed inset-0 z-[1750] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      <div
        className="px-4 pb-3 flex items-center justify-between shrink-0"
        style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
      >
        <div>
          <h2 className="text-base font-extrabold text-text-main">Queue &amp; Song Options</h2>
          <p className="text-xs text-text-muted">{upcoming.length} upcoming</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditMode(false);
            setMoreView('main');
            onClose?.();
          }}
          className="px-3.5 py-1.5 rounded-full fc-card text-xs font-bold text-text-main inline-flex items-center gap-1"
        >
          <ChevronDown size={14} />
          <span>Player</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-4 pb-8 space-y-4">
        {/* Track Options / Playlist Picker Card */}
        <div className="fc-solid rounded-3xl p-4 space-y-3 shadow-lg">
          {moreView === 'playlists' ? (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-text-main truncate pr-2">
                  Save “{currentTrack.title}” to Playlist
                </span>
                <button
                  type="button"
                  onClick={() => setMoreView('main')}
                  className="text-xs text-accent-violet font-bold shrink-0"
                >
                  Done
                </button>
              </div>

              <div className="space-y-2">
                {userPlaylists.map((pl) => {
                  const added = pl.trackIds.includes(currentTrack.id);
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => togglePlaylistTrack(pl.id, currentTrack.id)}
                      className="w-full fc-card rounded-2xl px-3.5 py-2.5 flex items-center justify-between text-left"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-text-main truncate">{pl.title}</p>
                        <p className="text-[11px] text-text-muted">{pl.trackIds.length} songs</p>
                      </div>
                      <span
                        className={`w-7 h-7 rounded-full flex items-center justify-center ${
                          added ? 'fc-accent-bg' : 'fc-accent-soft text-accent-violet'
                        }`}
                      >
                        {added ? <Check size={13} /> : <Plus size={13} />}
                      </span>
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!newPlaylistTitle.trim()) return;
                  createUserPlaylist(newPlaylistTitle.trim(), currentTrack.id);
                  setNewPlaylistTitle('');
                }}
                className="flex gap-2"
              >
                <input
                  type="text"
                  value={newPlaylistTitle}
                  onChange={(e) => setNewPlaylistTitle(e.target.value)}
                  placeholder="New playlist title..."
                  className="flex-1 px-3 py-2 rounded-xl bg-black/5 border border-[var(--surface-border)] text-xs text-text-main focus:outline-none"
                />
                <button type="submit" className="px-3.5 py-2 rounded-xl fc-accent-bg text-xs font-bold">
                  Create
                </button>
              </form>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center text-white"
                    style={{ background: currentTrack.gradient || 'var(--hero-bg)' }}
                  >
                    <Music2 size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] text-accent-violet font-extrabold uppercase tracking-wider">
                      Now Playing
                    </div>
                    <div className="text-xs font-bold text-text-main truncate">{currentTrack.title}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={togglePlay}
                  className="w-9 h-9 rounded-full fc-accent-bg flex items-center justify-center shrink-0 shadow"
                >
                  {isPlaying ? <Pause size={14} className="fill-current" /> : <Play size={14} className="fill-current ml-0.5" />}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setMoreView('playlists')}
                  className="fc-card rounded-xl p-2.5 text-left font-semibold text-text-main flex items-center gap-2"
                >
                  <ListPlus size={14} className="text-accent-violet" />
                  <span>Add to Playlist</span>
                </button>

                <button
                  type="button"
                  onClick={() => (isSavedOffline ? removeOffline(currentTrack.id) : downloadTrack(currentTrack))}
                  className="fc-card rounded-xl p-2.5 text-left font-semibold text-text-main flex items-center gap-2"
                >
                  {isSavedOffline ? (
                    <Check size={14} className="text-emerald-500" />
                  ) : (
                    <Download size={14} className="text-accent-violet" />
                  )}
                  <span>
                    {pct !== undefined
                      ? `Saving ${pct}%`
                      : isSavedOffline
                        ? 'Saved Offline'
                        : 'Download Offline'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={cycleSleepTimer}
                  className="fc-card rounded-xl p-2.5 text-left font-semibold text-text-main flex items-center gap-2"
                >
                  <Moon size={14} className={sleepTimer !== 'off' ? 'text-amber-500' : 'text-text-muted'} />
                  <span>Sleep: {sleepTimer === 'off' ? 'Off' : sleepTimer}</span>
                </button>

                {hasArtist && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose?.();
                      onOpenArtist?.(currentTrack.artistIds[0]);
                    }}
                    className="fc-card rounded-xl p-2.5 text-left font-semibold text-text-main flex items-center gap-2"
                  >
                    <Music2 size={14} className="text-accent-violet" />
                    <span>View Artist</span>
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        {/* Up Next Header */}
        <div className="flex items-center justify-between px-1">
          <span className="text-xs font-extrabold text-text-muted uppercase tracking-wider">
            Up Next ({upcoming.length})
          </span>
          <div className="flex items-center gap-2">
            {editMode && upcoming.length > 0 && (
              <button
                type="button"
                onClick={clearUpcomingQueue}
                className="text-xs text-rose-500 font-bold"
              >
                Clear
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className={`px-3 py-1 rounded-full text-xs font-bold ${
                editMode ? 'fc-accent-bg' : 'fc-card text-text-muted'
              }`}
            >
              {editMode ? 'Done' : 'Edit'}
            </button>
          </div>
        </div>

        {/* Upcoming Items */}
        <div className="space-y-2">
          {upcoming.length === 0 ? (
            <div className="fc-card rounded-2xl p-6 text-center text-xs text-text-muted">
              Queue ends after this track. Toggle Autoplay Radio below to keep worship flowing.
            </div>
          ) : (
            upcoming.map((tr, offset) => {
              const realIdx = currentIndex + 1 + offset;
              return (
                <div key={`${tr.id}-${realIdx}`} className="fc-card rounded-2xl p-2.5 flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => playTrackList(queue, realIdx)}
                    className="flex-1 flex items-center gap-2.5 min-w-0 text-left"
                  >
                    <div
                      className="w-10 h-10 rounded-xl shrink-0 flex items-center justify-center text-white"
                      style={{ background: tr.gradient || 'var(--hero-bg)' }}
                    >
                      <Music2 size={15} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-text-main truncate">{tr.title}</p>
                      <p className="text-[11px] text-text-muted truncate">
                        {formatTrackSubtitle(tr, albumsById)} • {formatDuration(tr.durationSec)}
                      </p>
                    </div>
                  </button>

                  {editMode && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        disabled={offset === 0}
                        onClick={() => moveQueueItem(realIdx, realIdx - 1)}
                        className="w-7 h-7 rounded-full fc-accent-soft text-accent-violet flex items-center justify-center disabled:opacity-30"
                      >
                        <ArrowUp size={13} />
                      </button>
                      <button
                        type="button"
                        disabled={realIdx === queue.length - 1}
                        onClick={() => moveQueueItem(realIdx, realIdx + 1)}
                        className="w-7 h-7 rounded-full fc-accent-soft text-accent-violet flex items-center justify-center disabled:opacity-30"
                      >
                        <ArrowDown size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeQueueItem(realIdx)}
                        className="w-7 h-7 rounded-full bg-rose-500/15 text-rose-500 flex items-center justify-center"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Autoplay Similar Worship Radio */}
        <div className="fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl fc-accent-soft text-accent-violet flex items-center justify-center">
              <Radio size={17} />
            </div>
            <div>
              <p className="text-xs font-bold text-text-main">Autoplay Similar Worship</p>
              <p className="text-[11px] text-text-muted">Continue radio when queue finishes</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAutoplayRadio(!autoplayRadio)}
            className={`w-11 h-6 rounded-full relative transition-colors ${
              autoplayRadio ? 'bg-[var(--accent-violet)]' : 'bg-black/20'
            }`}
          >
            <div
              className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                autoplayRadio ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </div>
    </div>
  );
};

export default QueueDrawer;
