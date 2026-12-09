import React, { useState, useEffect, useMemo } from 'react';
import { ArrowLeft, Search, Plus, Trash2, ChevronRight, Music, Share2, Edit2 } from 'lucide-react';
import { getSongsForBook, deleteCustomBook } from '../services/customBooksStorage';
import { Share } from '@capacitor/share';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import ConfirmModal from '../components/ConfirmModal';
import AddCustomBook from './AddCustomBook';
import Fuse from 'fuse.js';


const CustomBookView = ({ book, onBack, onSongSelect, onAddSong }) => {
    const [songs, setSongs] = useState([]);
    const [searchQuery, setSearchQuery] = useState('');
    const langStorageKey = `church_songs_lang_${book.id}`;
    const [activeLang, setActiveLang] = useState(() => {
        return sessionStorage.getItem(langStorageKey) || 'All';
    });

    useEffect(() => {
        const saved = sessionStorage.getItem(langStorageKey);
        if (saved) {
            setActiveLang(saved);
        } else {
            setActiveLang('All');
        }
    }, [langStorageKey]);

    useEffect(() => {
        sessionStorage.setItem(langStorageKey, activeLang);
    }, [activeLang, langStorageKey]);

    const [scrolled, setScrolled] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [isEditing, setIsEditing] = useState(false);

    // Keep local copy of book details to reflect edits instantly
    const [bookDetails, setBookDetails] = useState({ name: book.name, icon: book.icon });

    useEffect(() => {
        const loadSongs = async () => {
            const loaded = await getSongsForBook(book.id);
            setSongs(loaded);
        };
        loadSongs();

        window.addEventListener('app:custom_songs_updated', loadSongs);
        return () => window.removeEventListener('app:custom_songs_updated', loadSongs);
    }, [book.id]);

    useEffect(() => {
        const handleBack = (e) => {
            if (isEditing) {
                setIsEditing(false);
                e.preventDefault();
            }
        };

        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [isEditing]);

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

    const fuse = useMemo(() => {
        return new Fuse(songs, {
            keys: [
                { name: 'number', weight: 3 },
                { name: 'title', weight: 2 },
                { name: 'romanizedTitle', weight: 1.5 },
                { name: 'searchRomanizedTitle', weight: 1.5 },
                { name: 'lyrics', weight: 1 },
                { name: 'romanizedLyrics', weight: 1 },
                { name: 'searchRomanizedLyrics', weight: 1 }
            ],
            threshold: 0.35,
            ignoreLocation: true,
            useExtendedSearch: true
        });
    }, [songs]);

    const filteredSongs = useMemo(() => {
        let result = songs;

        if (activeLang !== 'All') {
            result = result.filter(s => s.language === activeLang);
        }

        if (searchQuery) {
            const normalize = (text) => text.toLowerCase().replace(/[.,!?;:'"()]/g, '').replace(/\s+/g, ' ').trim();
            const query = normalize(searchQuery);

            if (query) {
                const exactNumMatch = result.filter(s => String(s.number) === query);
                let fuzzyResults = fuse.search(query).map(res => res.item);
                
                if (activeLang !== 'All') {
                    fuzzyResults = fuzzyResults.filter(s => s.language === activeLang);
                }
                
                result = [...new Set([...exactNumMatch, ...fuzzyResults])];
            }
        } else {
            // Sort by number only when not searching to preserve Fuse.js relevance
            result.sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));
        }

        return result;
    }, [songs, searchQuery, activeLang, fuse]);

    if (isEditing) {
        return (
            <AddCustomBook 
                bookToEdit={{ ...book, ...bookDetails }}
                onBack={() => setIsEditing(false)}
                onSuccess={(newName, newIcon) => {
                    setIsEditing(false);
                    setBookDetails({ name: newName, icon: newIcon });
                }}
            />
        );
    }

    return (
        <div className="fixed inset-0 fc-canvas z-50 animate-fade-in flex flex-col h-screen">
            {/* Background */}
            <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-accent-violet/10 rounded-full blur-[100px] pointer-events-none" />

            {/* Header */}
            <div className={`
                fixed z-40 transition-[left,right,padding] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]
                ${scrolled ? 'left-2 right-2' : 'left-0 right-0'}
            `} style={{ 
                top: scrolled ? 'calc(env(safe-area-inset-top, 0px) + 0.5rem)' : '0px',
                paddingTop: scrolled ? '0.5rem' : 'calc(1.25rem + env(safe-area-inset-top, 0px))',
                paddingBottom: scrolled ? '0.5rem' : '1.25rem'
            }}>
                <div className={`absolute inset-0 -z-10 fc-nav shadow-xl rounded-[2rem] pointer-events-none transition-opacity duration-300 ${scrolled ? 'opacity-100' : 'opacity-0'}`} />
                <div className={`px-5 flex items-center justify-between gap-4 transition-[padding] duration-500 ${scrolled ? 'px-2' : ''}`}>
                    <div className="flex items-center gap-4 flex-1 min-w-0">
                        <button
                            onClick={onBack}
                            className={`w-10 h-10 rounded-full flex items-center justify-center transition-[background-color,transform] duration-200 border ${scrolled ? 'bg-[var(--surface-elevated)] border-transparent' : 'bg-[var(--surface-elevated)] backdrop-blur-md border-[var(--surface-border)]'} active:scale-95`}
                        >
                            <ArrowLeft size={20} className="text-text-main" />
                        </button>
                        <h1 className="text-xl font-bold text-text-main tracking-wide font-serif truncate capitalize">
                            {bookDetails.name}
                        </h1>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={() => setIsEditing(true)} className="w-10 h-10 rounded-full flex items-center justify-center bg-[var(--surface-elevated)] text-text-main transition-colors border border-[var(--surface-border)]">
                            <Edit2 size={18} />
                        </button>
                        <button onClick={handleShareBook} className="w-10 h-10 rounded-full flex items-center justify-center bg-blue-500/12 hover:bg-blue-500/20 text-blue-600 dark:text-blue-400 transition-colors border border-blue-500/25">
                            <Share2 size={18} />
                        </button>
                        <button onClick={handleDeleteBook} className="w-10 h-10 rounded-full flex items-center justify-center bg-red-500/12 hover:bg-red-500/20 text-red-600 dark:text-red-400 transition-colors border border-red-500/25">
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
                        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
                        <input
                            type="text"
                            placeholder="Search songs..."
                            value={searchQuery}
                            onChange={e => setSearchQuery(e.target.value)}
                            className="w-full fc-card rounded-2xl pl-12 pr-4 py-3.5 text-text-main placeholder:text-text-muted/60 focus:outline-none focus:border-accent-violet/50 transition-all"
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
                                        ? 'fc-accent-bg border-transparent' 
                                        : 'bg-[var(--surface-elevated)] text-text-muted border-[var(--surface-border)]'
                                }`}
                            >
                                {lang}
                            </button>
                        ))}
                    </div>
                </div>

                {/* List */}
                <div className="px-5">
                    <div className="fc-card rounded-[2.5rem] shadow-lg overflow-hidden mb-24">
                        {filteredSongs.map(song => (
                            <button
                                key={song.id}
                                onClick={() => {
                                    const contextWithCategory = filteredSongs.map(s => ({ ...s, category: bookDetails.name }));
                                    onSongSelect({ ...song, category: bookDetails.name }, contextWithCategory);
                                }}
                                className="w-full relative group px-6 py-5 flex items-center gap-5 hover:bg-[var(--surface-elevated)] active:bg-[var(--surface-elevated)] transition-all duration-200 border-b border-[var(--surface-border)] last:border-0"
                            >
                                <div className="w-10 text-center font-bold text-lg text-accent-violet">
                                    {song.number}
                                </div>
                                <div className="flex-1 min-w-0 text-left">
                                    <h3 className="text-[1.05rem] font-medium text-text-main transition-colors truncate">
                                        {song.title}
                                    </h3>
                                    {song.language && (
                                        <p className="text-xs text-text-muted mt-1 uppercase tracking-wider">{song.language}</p>
                                    )}
                                </div>
                                <ChevronRight size={18} className="text-text-muted/50 group-hover:text-text-main transition-colors" />
                            </button>
                        ))}

                        {filteredSongs.length === 0 && (
                            <div className="text-center py-16 px-6 flex flex-col items-center">
                                <div className="w-16 h-16 rounded-full bg-[var(--surface-elevated)] flex items-center justify-center mb-4 border border-[var(--surface-border)]">
                                    <Music size={24} className="text-text-muted" />
                                </div>
                                <p className="text-lg text-text-main font-medium">
                                    {songs.length === 0 ? "This book is empty." : "No songs found."}
                                </p>
                                <p className="text-sm text-text-muted mt-2">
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
                className="absolute right-6 z-50 w-14 h-14 fc-accent-bg active:scale-95 rounded-full flex items-center justify-center shadow-[0_8px_30px_rgb(139,92,246,0.3)] transition-all"
                style={{ bottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}
            >
                <Plus size={28} />
            </button>

            <ConfirmModal 
                isOpen={showDeleteConfirm}
                title="Delete Song Book"
                message={`Are you sure you want to delete "${bookDetails.name}" and all its songs? This cannot be undone.`}
                onConfirm={executeDelete}
                onCancel={() => setShowDeleteConfirm(false)}
            />
        </div>
    );
};

export default CustomBookView;
