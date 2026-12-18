import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpen,
  Music2,
  Search as SearchIcon,
  Heart,
  ListMusic,
  Plus,
  Play,
  Trash2,
  Clock,
} from 'lucide-react';
import { CATEGORIES } from '../../data/categories';
import { getCustomBooks } from '../../services/customBooksStorage';
import { getSearchHistory } from '../../utils/history';
import { useAudioPlayer } from '../audio/store/AudioPlayerContext';
import AudioPlayerRoot from '../audio/AudioPlayerRoot';
import ConfirmModal from '../../components/ConfirmModal';

const getFirstLyricLine = (lyrics) => {
  if (!lyrics) return '';
  if (typeof lyrics === 'string') {
    const clean = lyrics
      .split('\n')
      .map((l) => l.replace(/^\[.*?\]\s*/, '').trim())
      .find(Boolean);
    return clean || '';
  }
  if (Array.isArray(lyrics)) {
    return String(lyrics[0] || '').trim();
  }
  return '';
};

/**
 * Unified Songs & Audio hub tab (`songs`).
 * Matches the Spotify-grade 2-column Songbooks grid, Continue Singing featured card,
 * 4 sub-tabs (Books | Favorites | Recent | Playlists), and Audio Streaming hub.
 */
const SongsTab = ({
  initialMode = 'songbooks',
  lastReadSong = null,
  favorites = [],
  playlists = [],
  onCategoryClick,
  onSongClick,
  onOpenSearch,
  onAddCustomBook,
  onCreatePlaylist,
  onDeletePlaylist,
}) => {
  const [mode, setMode] = useState(() => initialMode || sessionStorage.getItem('songs_tab_mode') || 'songbooks');
  const [songSubTab, setSongSubTab] = useState('books'); // 'books' | 'favorites' | 'recent' | 'playlists'
  const [customBooks, setCustomBooks] = useState([]);
  const [recentSongs, setRecentSongs] = useState(() =>
    getSearchHistory().filter((item) => item && typeof item === 'object' && item.title)
  );
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [playlistToDelete, setPlaylistToDelete] = useState(null);

  const { catalog, playTrack } = useAudioPlayer();

  useEffect(() => {
    if (initialMode) setMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    sessionStorage.setItem('songs_tab_mode', mode);
  }, [mode]);

  useEffect(() => {
    const loadBooks = async () => {
      try {
        const books = await getCustomBooks();
        setCustomBooks(Array.isArray(books) ? books : []);
      } catch {
        setCustomBooks([]);
      }
    };
    const refreshRecent = () => {
      setRecentSongs(
        getSearchHistory().filter((item) => item && typeof item === 'object' && item.title)
      );
    };
    loadBooks();
    refreshRecent();
    window.addEventListener('app:custom_books_updated', loadBooks);
    window.addEventListener('searchHistoryUpdated', refreshRecent);
    return () => {
      window.removeEventListener('app:custom_books_updated', loadBooks);
      window.removeEventListener('searchHistoryUpdated', refreshRecent);
    };
  }, []);

  const linkedContinueTrack = useMemo(() => {
    if (!lastReadSong) return null;
    const tracks = catalog?.tracks || [];
    const byId = tracks.find((t) => t.linkedSongId && t.linkedSongId === lastReadSong.id);
    if (byId) return byId;
    const normTitle = String(lastReadSong.title || '').toLowerCase();
    return tracks.find((t) => normTitle && t.title.toLowerCase().includes(normTitle)) || null;
  }, [lastReadSong, catalog?.tracks]);

  const handlePlaylistSubmit = (e) => {
    e.preventDefault();
    if (newPlaylistName.trim() && onCreatePlaylist) {
      onCreatePlaylist(newPlaylistName.trim());
      setNewPlaylistName('');
      setIsCreatingPlaylist(false);
    }
  };

  return (
    <div className="min-h-screen animate-fade-in">
      {/* Shared Songs Hero + Top Frosted Switch */}
      <div
        className="fc-hero relative overflow-hidden px-4 pb-10 text-white"
        style={{ paddingTop: 'calc(1.1rem + env(safe-area-inset-top, 0px))' }}
      >
        {/* Subtle Worship Note & Soundwaves Watermark */}
        <svg
          aria-hidden="true"
          className="fc-header-watermark absolute right-20 w-36 h-24 pointer-events-none"
          style={{ top: 'calc(0.35rem + env(safe-area-inset-top, 0px))' }}
          viewBox="0 0 180 110"
          fill="none"
        >
          <circle cx="96" cy="52" r="24" fill="currentColor" opacity="0.16" />
          <path d="M78 72 V34 L118 26 V64" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" opacity="0.55" />
          <circle cx="70" cy="72" r="8" fill="currentColor" opacity="0.55" />
          <circle cx="110" cy="64" r="8" fill="currentColor" opacity="0.55" />
          <path d="M132 34 C140 42, 140 56, 132 64 M142 26 C154 38, 154 60, 142 72" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" opacity="0.38" />
        </svg>

        <div className="relative z-10 px-1 pb-3 flex items-center justify-between gap-2">
          <div>
            <h1 className="text-xl font-extrabold text-white leading-tight">Songs</h1>
            <p className="text-xs fc-hero-subtitle">Songbooks &amp; Worship Audio</p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setMode('songbooks');
                setSongSubTab('playlists');
              }}
              className="w-9 h-9 rounded-full fc-hero-control flex items-center justify-center text-white active:scale-95 transition"
              title="Playlists & Setlists"
            >
              <ListMusic size={16} />
            </button>
            <button
              type="button"
              onClick={onOpenSearch}
              className="w-9 h-9 rounded-full fc-hero-control flex items-center justify-center text-white active:scale-95 transition"
              aria-label="Search Songs"
            >
              <SearchIcon size={16} />
            </button>
          </div>
        </div>

        {/* Songbooks (Lyrics) | Audio Streaming Switch */}
        <div className="relative z-10 fc-hero-switch p-1 rounded-full grid grid-cols-2 gap-1 text-xs">
          <button
            type="button"
            onClick={() => setMode('songbooks')}
            className={`py-1.5 rounded-full text-center transition-all ${
              mode === 'songbooks'
                ? 'bg-white text-[#15131C] font-bold shadow'
                : 'fc-hero-subtitle font-semibold hover:text-white'
            }`}
          >
            Songbooks (Lyrics)
          </button>
          <button
            type="button"
            onClick={() => setMode('audio')}
            className={`py-1.5 rounded-full text-center transition-all ${
              mode === 'audio'
                ? 'bg-white text-[#15131C] font-bold shadow'
                : 'fc-hero-subtitle font-semibold hover:text-white'
            }`}
          >
            Audio Streaming
          </button>
        </div>
      </div>

      {/* Main Sheet */}
      <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 px-4 pt-3.5 pb-28 min-h-[72vh]">
        {mode === 'songbooks' ? (
          <div className="space-y-3.5">
            {/* 4 Sub-Tab Pills matching mockup */}
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'books', label: 'Books' },
                { id: 'favorites', label: `Favorites${favorites.length ? ` (${favorites.length})` : ''}` },
                { id: 'recent', label: 'Recent' },
                { id: 'playlists', label: `Playlists${playlists.length ? ` (${playlists.length})` : ''}` },
              ].map((pill) => {
                const active = songSubTab === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setSongSubTab(pill.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                      active ? 'fc-accent-bg shadow-sm' : 'fc-card text-text-muted'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {songSubTab === 'books' && (
              <div className="space-y-3">
                {/* CONTINUE SINGING Hero Card */}
                {lastReadSong && (
                  <div
                    onClick={() => onSongClick?.(lastReadSong)}
                    className="rounded-3xl p-4 relative overflow-hidden cursor-pointer shadow-lg text-white active:scale-[0.99] transition"
                    style={{
                      background:
                        'radial-gradient(circle at 90% 15%, rgba(245, 183, 49, 0.28) 0%, transparent 48%), linear-gradient(135deg, #2a1f5d 0%, #171c3a 62%, #2b1d45 100%)',
                      border: '1px solid rgba(255,255,255,0.14)',
                    }}
                  >
                    <div className="absolute -right-2 -bottom-3 opacity-10 pointer-events-none">
                      <Music2 size={76} />
                    </div>
                    <div className="relative z-10 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 text-xs font-bold tracking-wide uppercase truncate">
                          Continue Singing
                          {lastReadSong.category ? ` · ${lastReadSong.category}` : ''}
                          {lastReadSong.number ? ` #${lastReadSong.number}` : ''}
                        </span>
                        <span className="text-xs text-white/65 shrink-0">Recent</span>
                      </div>

                      <div>
                        <div className="text-base font-extrabold leading-snug text-white truncate">
                          {lastReadSong.title}
                        </div>
                        {getFirstLyricLine(lastReadSong.lyrics) && (
                          <p className="text-xs text-white/75 truncate mt-0.5">
                            {getFirstLyricLine(lastReadSong.lyrics)}
                          </p>
                        )}
                      </div>

                      <div className="pt-0.5 flex items-center justify-between gap-2">
                        <span className="px-3.5 py-1.5 rounded-full fc-accent-bg text-xs font-bold inline-flex items-center gap-1.5 shadow">
                          <BookOpen size={13} />
                          <span>Open Lyrics</span>
                        </span>

                        {linkedContinueTrack && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              playTrack(linkedContinueTrack, null, { openPlayer: true });
                            }}
                            className="px-3 py-1.5 rounded-full bg-white/15 text-xs font-semibold inline-flex items-center gap-1 text-white"
                          >
                            <Play size={11} className="fill-current" />
                            <span>Listen Audio</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* 2-Column Gradient Card Grid (Core Books + Custom Books + Add Book) */}
                <div className="grid grid-cols-2 gap-2.5">
                  {CATEGORIES.map((cat) => {
                    const CatIcon = cat.icon || Music2;
                    return (
                      <button
                        key={cat.id || cat.name}
                        type="button"
                        onClick={() => onCategoryClick?.(cat)}
                        className="fc-card rounded-2xl p-3 space-y-2 text-left cursor-pointer active:scale-[0.98] transition-all"
                      >
                        <div
                          className={`w-10 h-10 rounded-xl bg-gradient-to-br ${cat.color || 'from-indigo-500 to-violet-600'} flex items-center justify-center text-white shadow`}
                        >
                          <CatIcon size={18} />
                        </div>
                        <div>
                          <div className="text-sm font-bold text-text-main truncate">
                            {cat.name || cat.title}
                          </div>
                          <div className="text-xs text-text-muted truncate">
                            {cat.description || cat.subtitle || 'Songbook'}
                          </div>
                        </div>
                      </button>
                    );
                  })}

                  {customBooks.map((book) => (
                    <button
                      key={book.id}
                      type="button"
                      onClick={() =>
                        onCategoryClick?.({
                          id: book.id,
                          name: book.name,
                          title: book.name,
                          icon: book.icon,
                          isCustom: true,
                          isCustomBook: true,
                          bookData: book,
                        })
                      }
                      className="fc-card rounded-2xl p-3 space-y-2 text-left cursor-pointer active:scale-[0.98] transition-all"
                    >
                      <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center text-white shadow">
                        <BookOpen size={18} />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-text-main truncate">{book.name}</div>
                        <div className="text-xs text-text-muted truncate">Custom Book</div>
                      </div>
                    </button>
                  ))}

                  {/* Dashed + Add Book tile matching mockup */}
                  <button
                    type="button"
                    onClick={onAddCustomBook}
                    className="rounded-2xl p-3 border border-dashed flex flex-col items-center justify-center text-center gap-1.5 cursor-pointer text-text-muted active:scale-[0.98] transition-all min-h-[104px]"
                    style={{ borderColor: 'var(--surface-border)' }}
                  >
                    <div className="w-9 h-9 rounded-xl fc-card flex items-center justify-center text-text-main">
                      <Plus size={17} />
                    </div>
                    <span className="text-sm font-semibold">Add Book</span>
                  </button>
                </div>
              </div>
            )}

            {songSubTab === 'favorites' && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-text-muted uppercase tracking-wide">
                  Favorite Lyrics ({favorites.length})
                </div>
                {favorites.length === 0 ? (
                  <div className="fc-card rounded-2xl p-8 text-center">
                    <Heart size={34} className="mx-auto text-accent-violet/50 mb-2.5" />
                    <p className="text-sm font-bold text-text-main">No Favourite Songs Yet</p>
                    <p className="text-xs text-text-muted mt-1">
                      Tap the heart icon inside any song to pin it here.
                    </p>
                  </div>
                ) : (
                  favorites.map((song) => (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => onSongClick?.(song, favorites)}
                      className="w-full fc-card rounded-2xl p-3 flex items-center justify-between gap-2.5 text-left active:scale-[0.99]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--gold-ink)' }}>
                          {song.category || 'SONGBOOK'}
                          {song.number ? ` #${song.number}` : ''}
                        </div>
                        <div className="text-xs font-bold text-text-main truncate mt-0.5">
                          {song.title}
                        </div>
                        {getFirstLyricLine(song.lyrics) && (
                          <div className="text-xs text-text-muted truncate">
                            {getFirstLyricLine(song.lyrics)}
                          </div>
                        )}
                      </div>
                      <Heart size={16} className="text-accent-violet fill-accent-violet shrink-0" />
                    </button>
                  ))
                )}
              </div>
            )}

            {songSubTab === 'recent' && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-text-muted uppercase tracking-wide">
                  Recent Lyrics ({recentSongs.length})
                </div>
                {recentSongs.length === 0 ? (
                  <div className="fc-card rounded-2xl p-8 text-center">
                    <Clock size={32} className="mx-auto text-text-muted/50 mb-2.5" />
                    <p className="text-sm font-bold text-text-main">No Recent Songs Yet</p>
                    <p className="text-xs text-text-muted mt-1">
                      Songs you open from any book or search appear here automatically.
                    </p>
                  </div>
                ) : (
                  recentSongs.map((song) => (
                    <button
                      key={song.id || song.title}
                      type="button"
                      onClick={() => onSongClick?.(song, recentSongs)}
                      className="w-full fc-card rounded-2xl p-3 flex items-center justify-between gap-2.5 text-left active:scale-[0.99]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold uppercase" style={{ color: 'var(--gold-ink)' }}>
                          {song.category || 'RECENT'}
                          {song.number ? ` #${song.number}` : ''}
                        </div>
                        <div className="text-xs font-bold text-text-main truncate mt-0.5">
                          {song.title}
                        </div>
                        {getFirstLyricLine(song.lyrics) && (
                          <div className="text-xs text-text-muted truncate">
                            {getFirstLyricLine(song.lyrics)}
                          </div>
                        )}
                      </div>
                      <BookOpen size={15} className="text-accent-violet shrink-0" />
                    </button>
                  ))
                )}
              </div>
            )}

            {songSubTab === 'playlists' && (
              <div className="space-y-3">
                {isCreatingPlaylist ? (
                  <form onSubmit={handlePlaylistSubmit} className="fc-card rounded-2xl p-4 space-y-3">
                    <input
                      type="text"
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      placeholder="Setlist / Playlist name (e.g. Sunday Service)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/5 border border-[var(--surface-border)] text-sm text-text-main focus:outline-none"
                      autoFocus
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsCreatingPlaylist(false)}
                        className="px-4 py-2 rounded-xl text-xs font-semibold text-text-muted"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl text-xs font-bold fc-accent-bg"
                      >
                        Create
                      </button>
                    </div>
                  </form>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsCreatingPlaylist(true)}
                    className="w-full py-3 rounded-2xl fc-accent-bg font-bold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
                  >
                    <Plus size={16} />
                    Create New Song Playlist
                  </button>
                )}

                {playlists.length === 0 ? (
                  <div className="fc-card rounded-2xl p-8 text-center">
                    <ListMusic size={34} className="mx-auto text-text-muted/50 mb-3" />
                    <p className="text-sm font-bold text-text-main">No Playlists Yet</p>
                    <p className="text-xs text-text-muted mt-1">
                      Build service setlists or choir collections for quick live access.
                    </p>
                  </div>
                ) : (
                  playlists.map((pl) => (
                    <div
                      key={pl.id}
                      className="fc-card rounded-2xl p-3.5 flex items-center gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          onCategoryClick?.({
                            isPlaylist: true,
                            id: pl.id,
                            name: pl.name,
                            songs: pl.songs,
                          })
                        }
                        className="flex-1 flex items-center gap-3 text-left min-w-0"
                      >
                        <div className="w-10 h-10 rounded-xl fc-accent-soft flex items-center justify-center text-accent-violet shrink-0">
                          <ListMusic size={18} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-bold text-text-main truncate">{pl.name}</p>
                          <p className="text-xs text-text-muted">{pl.songs?.length || 0} songs</p>
                        </div>
                      </button>
                      {onDeletePlaylist && (
                        <button
                          type="button"
                          onClick={() => setPlaylistToDelete(pl)}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"
                          aria-label={`Delete ${pl.name}`}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        ) : (
          <AudioPlayerRoot />
        )}
      </div>

      {playlistToDelete && (
        <ConfirmModal
          title="Delete Playlist?"
          message={`Remove "${playlistToDelete.name}" from your playlists?`}
          confirmText="Delete"
          onConfirm={() => {
            onDeletePlaylist?.(playlistToDelete.id);
            setPlaylistToDelete(null);
          }}
          onCancel={() => setPlaylistToDelete(null)}
        />
      )}
    </div>
  );
};

export default SongsTab;
