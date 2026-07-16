import React, { useState, useEffect } from 'react';
import { Heart, Music2, Folder, Plus, ChevronRight, Trash2 } from 'lucide-react';
import ConfirmModal from '../components/ConfirmModal';
import SearchPage from './Search';

const Library = ({ favorites, playlists, onPlaylistClick, onSongClick, onCreatePlaylist, onDeletePlaylist, onToggleFavorite }) => {
    const [activeTab, setActiveTab] = useState(() => sessionStorage.getItem('library_active_tab') || 'favorites');
    const [isAddingFavorites, setIsAddingFavorites] = useState(false);
    const [toastMessage, setToastMessage] = useState(null);

    useEffect(() => {
        const handleBackRequested = (e) => {
            if (isAddingFavorites) {
                e.preventDefault();
                setIsAddingFavorites(false);
            }
        };
        window.addEventListener('app:back_requested', handleBackRequested);
        return () => window.removeEventListener('app:back_requested', handleBackRequested);
    }, [isAddingFavorites]);

    useEffect(() => {
        sessionStorage.setItem('library_active_tab', activeTab);
    }, [activeTab]);
    const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
    const [newPlaylistName, setNewPlaylistName] = useState("");
    const [playlistToDelete, setPlaylistToDelete] = useState(null);

    const handleCreateSubmit = (e) => {
        e.preventDefault();
        if (newPlaylistName.trim() && onCreatePlaylist) {
            onCreatePlaylist(newPlaylistName.trim());
            setNewPlaylistName("");
            setIsCreatingPlaylist(false);
        }
    };

    return (
        <div className="pb-24 px-5 animate-fade-in min-h-screen bg-bg-dark" style={{ paddingTop: 'calc(2rem + env(safe-area-inset-top, 0px))' }}>
            <header className="mb-6">
                <h1 className="text-2xl font-bold text-white opacity-90">Library</h1>
            </header>

            {/* Tabs */}
            <div className="flex p-1 bg-white/10 rounded-xl mb-8">
                <button
                    onClick={() => setActiveTab('favorites')}
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'favorites' ? 'bg-accent-violet text-text-on-accent shadow-lg' : 'text-muted hover:text-white'
                        }`}
                >
                    Favourites
                </button>
                <button
                    onClick={() => setActiveTab('playlists')}
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'playlists' ? 'bg-accent-violet text-text-on-accent shadow-lg' : 'text-muted hover:text-white'
                        }`}
                >
                    Playlists
                </button>
            </div>

            {/* Content */}
            <div className="space-y-4">
                {activeTab === 'favorites' ? (
                    <div>
                        {favorites.length === 0 ? (
                            <div className="text-center py-12">
                                <Heart size={48} className="mx-auto text-white/10 mb-4" />
                                <p className="text-white font-medium">No favourites yet</p>
                                <p className="text-sm text-muted mt-1 mb-6">Mark songs with the heart icon to save them here.</p>
                                <button
                                    onClick={() => setIsAddingFavorites(true)}
                                    className="px-6 py-3 bg-accent-violet text-text-on-accent rounded-xl font-medium shadow-lg hover:bg-accent-violet/90 active:scale-95 transition-all flex items-center gap-2 mx-auto"
                                >
                                    <Plus size={18} />
                                    Add Favourites
                                </button>
                            </div>
                        ) : (
                            favorites.map(song => (
                                <button
                                    key={song.id}
                                    onClick={() => onSongClick(song, favorites)}
                                    className="w-full bg-white/5 p-4 rounded-2xl flex items-center gap-4 hover:bg-white/10 transition-colors mb-3 text-left"
                                >
                                    <div className="w-10 h-10 rounded-full bg-accent-violet/20 flex items-center justify-center text-accent-violet font-bold text-sm">
                                        {song.number}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-white font-medium truncate">{song.title}</h3>
                                        <p className="text-xs text-muted">Song Book</p>
                                    </div>
                                    <Heart size={18} className="text-accent-violet fill-accent-violet" />
                                </button>
                            ))
                        )}
                    </div>
                ) : (
                    <div>
                        {/* Create New Playlist */}
                        {isCreatingPlaylist ? (
                            <form onSubmit={handleCreateSubmit} className="w-full bg-white/5 p-4 rounded-2xl flex flex-col gap-3 mb-4 animate-fade-in border border-accent-violet/50 shadow-[0_0_15px_rgba(139,92,246,0.1)]">
                                <input
                                    type="text"
                                    value={newPlaylistName}
                                    onChange={(e) => setNewPlaylistName(e.target.value)}
                                    placeholder="Playlist Name..."
                                    className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-accent-violet transition-colors"
                                    autoFocus
                                />
                                <div className="flex gap-2 justify-end">
                                    <button
                                        type="button"
                                        onClick={() => { setIsCreatingPlaylist(false); setNewPlaylistName(""); }}
                                        className="px-4 py-2 text-sm font-medium text-white/60 hover:text-white transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={!newPlaylistName.trim()}
                                        className="px-6 py-2 bg-accent-violet text-text-on-accent text-sm font-bold rounded-xl hover:bg-accent-violet/80 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                    >
                                        Create
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <button 
                                onClick={() => setIsCreatingPlaylist(true)}
                                className="w-full border-2 border-dashed border-white/10 p-4 rounded-2xl flex items-center gap-4 hover:bg-white/5 transition-colors mb-4 group"
                            >
                                <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-accent-violet group-hover:text-text-on-accent transition-colors text-muted">
                                    <Plus size={20} />
                                </div>
                                <span className="text-white font-medium">Create New Playlist</span>
                            </button>
                        )}

                        {/* Existing Playlists */}
                        {playlists.map(playlist => (
                            <div
                                key={playlist.id}
                                className="w-full bg-white/5 rounded-2xl flex items-center hover:bg-white/10 transition-colors mb-3"
                            >
                                <button
                                    onClick={() => onPlaylistClick({...playlist, isPlaylist: true})}
                                    className="flex-1 flex items-center gap-4 text-left min-w-0 p-4"
                                >
                                    <div className="w-12 h-12 flex-shrink-0 rounded-xl bg-gradient-to-br from-blue-500 to-cyan-400 flex items-center justify-center text-white">
                                        <Folder size={20} />
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <h3 className="text-white font-medium truncate">{playlist.name}</h3>
                                        <p className="text-xs text-muted">{playlist.songs.length} songs</p>
                                    </div>
                                </button>
                                <div className="pr-4 flex-shrink-0">
                                    <button
                                        onClick={() => setPlaylistToDelete(playlist)}
                                        className="p-3 text-white/30 hover:text-red-400 hover:bg-red-500/10 rounded-full transition-colors"
                                    >
                                        <Trash2 size={20} />
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            <ConfirmModal
                isOpen={!!playlistToDelete}
                title="Delete Playlist"
                message={`Are you sure you want to delete "${playlistToDelete?.name}"?`}
                onConfirm={() => {
                    if (onDeletePlaylist && playlistToDelete) {
                        onDeletePlaylist(playlistToDelete.id);
                    }
                    setPlaylistToDelete(null);
                }}
                onCancel={() => setPlaylistToDelete(null)}
            />

            {/* Favourites Add Songs FAB */}
            {activeTab === 'favorites' && favorites.length > 0 && (
                <button
                    onClick={() => setIsAddingFavorites(true)}
                    className="fixed bottom-24 right-6 w-14 h-14 bg-accent-violet text-text-on-accent rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.4)] z-40 hover:scale-105 active:scale-95 transition-all"
                >
                    <Plus size={24} />
                </button>
            )}

            {/* Add Favourites Modal */}
            {isAddingFavorites && (
                <div className="fixed inset-0 z-[100] bg-bg-dark animate-fade-in">
                    <SearchPage
                        onBack={() => setIsAddingFavorites(false)}
                        onSongSelect={(song) => {
                            if (onToggleFavorite) {
                                const isDuplicate = favorites.some(s => s.id === song.id);
                                if (isDuplicate) {
                                    setToastMessage(`"${song.title}" is already in favourites`);
                                } else {
                                    onToggleFavorite(song);
                                    setToastMessage(`Added "${song.title}" to favourites`);
                                }
                                setTimeout(() => setToastMessage(null), 2000);
                            }
                        }}
                    />
                </div>
            )}

            {/* Toast for Adding Favourites */}
            {toastMessage && (
                <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-accent-violet text-text-on-accent px-5 py-2.5 rounded-full shadow-lg z-[110] animate-fade-in-up text-sm font-medium whitespace-nowrap">
                    {toastMessage}
                </div>
            )}
        </div>
    );
};

export default Library;
