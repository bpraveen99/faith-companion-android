import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Search, Plus, Trash2, ChevronRight, Music, Share2 } from 'lucide-react';
import { getSongsForBook, deleteCustomBook } from '../services/customBooksStorage';
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import ConfirmModal from '../components/ConfirmModal';

const CustomBookView = ({ book, onBack, onSongSelect, onAddSong }) => {
    const [songs, setSongs] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [activeLang, setActiveLang] = useState('All');
    const [scrolled, setScrolled] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    useEffect(() => {
        const loadSongs = async () => {
            const loaded = await getSongsForBook(book.id);
            setSongs(loaded);
        };
        loadSongs();

        window.addEventListener('app:custom_songs_updated', loadSongs);
        return () => window.removeEventListener('app:custom_songs_updated', loadSongs);
    }, [book.id]);

    const handleScroll = (e) => {
        setScrolled(e.target.scrollTop > 20);
    };

    const handleDeleteBook = () => {
        setShowDeleteConfirm(true);
    };

    const executeDelete = async () => {
        await deleteCustomBook(book.id);
        window.dispatchEvent(new Event('app:custom_books_updated'));
        onBack();
    };

    const handleShareBook = async () => {
        try {
            const exportData = {
                type: 'church_songs_custom_book',
                version: 1,
                book: {
                    name: book.name,
                    icon: book.icon || 'book'
                },
                songs: songs.map(s => ({
                    title: s.title,
                    number: s.number,
                    lyrics: s.lyrics,
                    language: s.language,
                }))
            };

            const fileName = `${book.name.replace(/[^a-z0-9]/gi, '_').toLowerCase()}.csb.json`;
            const fileResult = await Filesystem.writeFile({
                path: fileName,
                data: JSON.stringify(exportData, null, 2),
                directory: Directory.Cache,
                encoding: Encoding.UTF8
            });

            await Share.share({
                title: `Share ${book.name}`,
                text: `Here is my custom song book "${book.name}". Import it into the Faith Companion app!`,
                url: fileResult.uri,
                dialogTitle: 'Share Custom Book'
            });
        } catch (error) {
            console.error('Error sharing book:', error);
            // Ignore abort errors
        }
    };

    // Calculate available languages dynamically
    const availableLangs = useMemo(() => {
        const langs = new Set();
        songs.forEach(s => {
            if (s.language) langs.add(s.language);
        });
        return ['All', ...Array.from(langs).sort()];
    }, [songs]);

    // Reset activeLang to 'All' if current language is completely deleted
    useEffect(() => {
        if (activeLang !== 'All' && !availableLangs.includes(activeLang)) {
            setActiveLang('All');
        }
    }, [availableLangs, activeLang]);

    const filteredSongs = useMemo(() => {
        let result = songs;

        if (activeLang !== 'All') {
            result = result.filter(s => s.language === activeLang);
        }

        if (searchQuery) {
            const query = searchQuery.toLowerCase();
            result = result.filter(s => 
                s.title.toLowerCase().includes(query) ||
                String(s.number).includes(query) ||
                s.lyrics.toLowerCase().includes(query)
            );
        }

        // Sort by number
        return result.sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));
    }, [songs, searchQuery, activeLang]);

    return (
        <div className="fixed inset-0 bg-[#0f1016] z-50 animate-fade-in flex flex-col h-screen">
            {/* Background */}
            <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-accent-violet/10 rounded-full blur-[100px] pointer-events-none" />

            {/* Header */}
            <div className={`
                fixed z-40 transition-all duration-300
                ${scrolled ? 'left-2 right-2 rounded-[2rem] bg-[#0f1016]/80 backdrop-blur-3xl border border-white/10 shadow-2xl' : 'left-0 right-0 bg-transparent'}
            `} style={{ 
                top: scrolled ? 'calc(env(safe-area-inset-top, 0px) + 0.5rem)' : '0px',
                paddingTop: scrolled ? '0.5rem' : 'calc(1.25rem + env(safe-area-inset-top, 0px))',
                paddingBottom: scrolled ? '0.5rem' : '1.25rem'
            }}>
                <div className={`px-5 flex items-center justify-between gap-4 ${scrolled ? 'px-2' : ''}`}>
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                        <button
                            onClick={onBack}
                            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border ${scrolled ? 'bg-white/5 hover:bg-white/10 border-transparent' : 'bg-black/20 hover:bg-black/30 backdrop-blur-md border-white/5'}`}
                        >
                            <ArrowLeft size={20} className="text-white" />
                        </button>
                        <h1 className="text-xl font-bold text-white tracking-wide font-serif truncate capitalize">
                            {book.name}
                        </h1>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={handleShareBook} className="w-10 h-10 rounded-full flex items-center justify-center bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 transition-colors border border-blue-500/20">
                            <Share2 size={18} />
                        </button>
                        <button onClick={handleDeleteBook} className="w-10 h-10 rounded-full flex items-center justify-center bg-red-500/10 hover:bg-red-500/20 text-red-400 transition-colors border border-red-500/20">
                            <Trash2 size={18} />
                        </button>
                    </div>
                </div>
            </div>

            {/* Content Area */}
            <div 
                className="flex-1 overflow-y-auto custom-scrollbar"
                style={{ 
                    paddingTop: 'calc(5rem + env(safe-area-inset-top, 0px))',
                    paddingBottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))'
                }}
                onScroll={handleScroll}
            >
                {/* Search Bar */}
                <div className="px-5 mb-5 mt-2">
                    <div className="relative">
                        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/50" />
                        <input
                            type="text"
                            placeholder="Search songs..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="w-full bg-white/10 border border-white/10 rounded-2xl pl-12 pr-4 py-3.5 text-white placeholder-white/40 focus:outline-none focus:border-accent-violet/50 focus:bg-white/[0.15] transition-all"
                        />
                    </div>
                </div>

                {/* Filters */}
                <div className="px-5 mb-5">
                    <div className="flex gap-2 overflow-x-auto pb-2" style={{ scrollbarWidth: 'none' }}>
                        {availableLangs.map(lang => (
                            <button
                                key={lang}
                                onClick={() => setActiveLang(lang)}
                                className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-all border ${
                                    activeLang === lang 
                                        ? 'bg-accent-violet text-text-on-accent border-accent-violet' 
                                        : 'bg-white/5 text-white/60 hover:bg-white/10 border-white/10'
                                }`}
                            >
                                {lang}
                            </button>
                        ))}
                    </div>
                </div>

                {/* List */}
                <div className="px-5">
                    <div className="bg-[#1a1a2e]/40 backdrop-blur-xl rounded-[2.5rem] border border-white/5 shadow-2xl overflow-hidden ring-1 ring-white/5 mb-24">
                        {filteredSongs.map(song => (
                            <button
                                key={song.id}
                                onClick={() => {
                                    const contextWithCategory = filteredSongs.map(s => ({ ...s, category: book.name }));
                                    onSongSelect({ ...song, category: book.name }, contextWithCategory);
                                }}
                                className="w-full relative group px-6 py-5 flex items-center gap-5 hover:bg-white/[0.07] active:bg-white/[0.1] transition-all duration-200 border-b border-white/5 last:border-0"
                            >
                                <div className="w-10 text-center font-bold text-lg text-accent-violet">
                                    {song.number}
                                </div>
                                <div className="flex-1 min-w-0 text-left">
                                    <h3 className="text-[1.05rem] font-medium text-white/90 group-hover:text-white transition-colors truncate">
                                        {song.title}
                                    </h3>
                                    {song.language && (
                                        <p className="text-[10px] text-white/40 mt-1 uppercase tracking-wider">{song.language}</p>
                                    )}
                                </div>
                                <ChevronRight size={18} className="text-white/10 group-hover:text-white/50 transition-colors" />
                            </button>
                        ))}

                        {filteredSongs.length === 0 && (
                            <div className="text-center py-16 px-6 flex flex-col items-center">
                                <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 border border-white/5">
                                    <Music size={24} className="text-white/30" />
                                </div>
                                <p className="text-lg text-white font-medium">
                                    {songs.length === 0 ? "This book is empty." : "No songs found."}
                                </p>
                                <p className="text-sm text-white/40 mt-2">
                                    {songs.length === 0 ? "Tap the + button to add a song." : "Try a different search term."}
                                </p>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* FAB */}
            <button
                onClick={() => onAddSong(book)}
                className="absolute right-6 z-50 w-14 h-14 bg-accent-violet hover:bg-accent-violet/90 active:scale-95 text-text-on-accent rounded-full flex items-center justify-center shadow-[0_8px_30px_rgb(139,92,246,0.3)] transition-all"
                style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
            >
                <Plus size={28} />
            </button>

            <ConfirmModal 
                isOpen={showDeleteConfirm}
                title="Delete Song Book"
                message={`Are you sure you want to delete "${book.name}" and all its songs? This cannot be undone.`}
                onConfirm={executeDelete}
                onCancel={() => setShowDeleteConfirm(false)}
            />
        </div>
    );
};

export default CustomBookView;
