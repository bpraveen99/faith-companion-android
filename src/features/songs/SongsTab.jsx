import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Music2,
  Search as SearchIcon,
  Heart,
  ListMusic,
  Plus,
  ChevronRight,
  BookPlus,
  Headphones,
} from 'lucide-react';
import { CATEGORIES } from '../../data/categories';
import { getCustomBooks } from '../../services/customBooksStorage';
import AudioPlayerRoot from '../audio/AudioPlayerRoot';
import ConfirmModal from '../../components/ConfirmModal';

/**
 * Unified Songs & Audio hub tab (`songs`).
 * Switches cleanly between Songbooks (core books, custom books, favorites, playlists) and Audio Player preview.
 */
const SongsTab = ({
  initialMode = 'songbooks',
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
  const [songSubTab, setSongSubTab] = useState('books'); // 'books' | 'favorites' | 'playlists'
  const [customBooks, setCustomBooks] = useState([]);
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [playlistToDelete, setPlaylistToDelete] = useState(null);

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
    loadBooks();
    window.addEventListener('app:custom_books_updated', loadBooks);
    return () => window.removeEventListener('app:custom_books_updated', loadBooks);
  }, []);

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
      {/* Header Zone */}
      <div
        className="fc-hero px-5 pb-6 text-white"
        style={{ paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center justify-between gap-3 mb-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-white/60">
              Worship Library
            </p>
            <h1 className="text-2xl font-serif font-extrabold tracking-tight text-white">
              {mode === 'audio' ? 'Worship Audio' : 'Songs & Choir'}
            </h1>
          </div>

          <button
            type="button"
            onClick={onOpenSearch}
            className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 flex items-center justify-center text-white active:scale-95 transition-all"
            aria-label="Search Songs"
          >
            <SearchIcon size={18} />
          </button>
        </div>

        {/* Songbooks | Audio Segmented Switch */}
        <div className="p-1 rounded-2xl bg-black/25 border border-white/10 flex gap-1">
          <button
            type="button"
            onClick={() => setMode('songbooks')}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              mode === 'songbooks'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-white/75 hover:text-white'
            }`}
          >
            <BookOpen size={15} />
            Songbooks
          </button>
          <button
            type="button"
            onClick={() => setMode('audio')}
            className={`flex-1 py-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              mode === 'audio'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-white/75 hover:text-white'
            }`}
          >
            <Headphones size={15} />
            Audio Player
          </button>
        </div>
      </div>

      {/* Main Sheet */}
      <div className="fc-canvas rounded-t-[26px] -mt-3 px-5 pt-5 pb-28 min-h-[70vh]">
        {mode === 'songbooks' ? (
          <>
            {/* Sub-pills */}
            <div className="flex items-center gap-2 mb-5 overflow-x-auto no-scrollbar">
              {[
                { id: 'books', label: 'All Books', icon: BookOpen },
                { id: 'favorites', label: `Favourites (${favorites.length})`, icon: Heart },
                { id: 'playlists', label: `Playlists (${playlists.length})`, icon: ListMusic },
              ].map((pill) => {
                const Icon = pill.icon;
                const active = songSubTab === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setSongSubTab(pill.id)}
                    className={`px-3.5 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                      active
                        ? 'fc-accent-bg shadow-sm'
                        : 'fc-card text-text-muted'
                    }`}
                  >
                    <Icon size={13} />
                    {pill.label}
                  </button>
                );
              })}
            </div>

            {songSubTab === 'books' && (
              <div className="space-y-5">
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-text-muted">
                      Core Songbooks
                    </h2>
                    <span className="text-[11px] font-semibold text-text-muted">
                      {CATEGORIES.length} collections
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2.5">
                    {CATEGORIES.map((cat) => (
                      <button
                        key={cat.id || cat.name}
                        type="button"
                        onClick={() => onCategoryClick?.(cat)}
                        className="fc-card rounded-[18px] p-4 flex items-center gap-3.5 text-left active:scale-[0.985] transition-all"
                      >
                        <div className="w-11 h-11 rounded-xl fc-accent-soft flex items-center justify-center flex-shrink-0">
                          <Music2 size={20} className="text-accent-violet" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-bold text-text-main truncate">
                            {cat.title || cat.name}
                          </h3>
                          {cat.subtitle && (
                            <p className="text-xs text-text-muted truncate mt-0.5">{cat.subtitle}</p>
                          )}
                        </div>
                        <ChevronRight size={17} className="text-text-muted flex-shrink-0" />
                      </button>
                    ))}
                  </div>
                </section>

                {/* Custom Books */}
                <section>
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-sm font-extrabold uppercase tracking-wider text-text-muted">
                      My Custom Songbooks
                    </h2>
                    <button
                      type="button"
                      onClick={onAddCustomBook}
                      className="text-xs font-bold text-accent-violet flex items-center gap-1"
                    >
                      <Plus size={14} /> New Book
                    </button>
                  </div>

                  {customBooks.length === 0 ? (
                    <button
                      type="button"
                      onClick={onAddCustomBook}
                      className="w-full fc-card rounded-[18px] p-4 flex items-center gap-3 text-left border-dashed"
                    >
                      <div className="w-10 h-10 rounded-xl fc-accent-soft flex items-center justify-center text-accent-violet">
                        <BookPlus size={18} />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-bold text-text-main">Create Your Own Songbook</p>
                        <p className="text-xs text-text-muted">Add choir specials or personal songs offline</p>
                      </div>
                      <ChevronRight size={16} className="text-text-muted" />
                    </button>
                  ) : (
                    <div className="space-y-2.5">
                      {customBooks.map((book) => (
                        <button
                          key={book.id}
                          type="button"
                          onClick={() =>
                            onCategoryClick?.({
                              id: book.id,
                              name: book.name,
                              title: book.name,
                              isCustom: true,
                              bookData: book,
                            })
                          }
                          className="w-full fc-card rounded-[18px] p-4 flex items-center gap-3 text-left active:scale-[0.985] transition-all"
                        >
                          <div className="w-10 h-10 rounded-xl fc-accent-soft flex items-center justify-center text-accent-violet">
                            <BookOpen size={18} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-text-main truncate">{book.name}</p>
                            <p className="text-xs text-text-muted">Custom Songbook</p>
                          </div>
                          <ChevronRight size={16} className="text-text-muted" />
                        </button>
                      ))}
                    </div>
                  )}
                </section>
              </div>
            )}

            {songSubTab === 'favorites' && (
              <div>
                {favorites.length === 0 ? (
                  <div className="fc-card rounded-[20px] p-8 text-center">
                    <Heart size={36} className="mx-auto text-accent-violet/50 mb-3" />
                    <p className="text-sm font-bold text-text-main">No Favourite Songs Yet</p>
                    <p className="text-xs text-text-muted mt-1">
                      Tap the heart icon inside any song to pin it here for quick Sunday access.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {favorites.map((song) => (
                      <button
                        key={song.id}
                        type="button"
                        onClick={() => onSongClick?.(song, favorites)}
                        className="w-full fc-card rounded-[18px] p-4 flex items-center gap-3.5 text-left active:scale-[0.985] transition-all"
                      >
                        <div className="w-10 h-10 rounded-full fc-accent-soft flex items-center justify-center text-accent-violet font-bold text-xs flex-shrink-0">
                          {song.number || '#'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-bold text-text-main truncate">{song.title}</h3>
                          <p className="text-xs text-text-muted truncate">{song.category || 'Songbook'}</p>
                        </div>
                        <Heart size={16} className="text-accent-violet fill-accent-violet flex-shrink-0" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {songSubTab === 'playlists' && (
              <div className="space-y-3">
                {isCreatingPlaylist ? (
                  <form onSubmit={handlePlaylistSubmit} className="fc-card rounded-[18px] p-4 space-y-3">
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
                    className="w-full py-3.5 rounded-[18px] fc-accent-bg font-bold text-xs flex items-center justify-center gap-2 shadow-sm active:scale-[0.99] transition-all"
                  >
                    <Plus size={16} />
                    Create New Song Playlist
                  </button>
                )}

                {playlists.length === 0 ? (
                  <div className="fc-card rounded-[20px] p-8 text-center">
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
                      className="fc-card rounded-[18px] p-4 flex items-center gap-3"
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
                        <div className="w-10 h-10 rounded-xl fc-accent-soft flex items-center justify-center text-accent-violet flex-shrink-0">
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
          </>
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
