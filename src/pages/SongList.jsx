import React, { useState, useMemo, useEffect, useRef, useDeferredValue } from 'react';
import { ArrowLeft, Search as SearchIcon, SlidersHorizontal, ArrowUpDown, ChevronRight, Plus, Trash2, Music } from 'lucide-react';

import { getAllSongs } from '../utils/songStorage';
import SearchPage from './Search';
import Fuse from 'fuse.js';

const SongList = ({ category, onBack, onSongSelect, onAddSongToPlaylist, onRemoveSongFromPlaylist }) => {
    const [showSearch, setShowSearch] = useState(false);
    const [isAddingSongs, setIsAddingSongs] = useState(false);
    const [toastMessage, setToastMessage] = useState(null);

    const categoryId = category?.id || 'default';
    const storageKey = `church_songs_sort_${categoryId}`;

    const [sortBy, setSortBy] = useState(() => {
        const saved = localStorage.getItem(storageKey);
        return saved ? JSON.parse(saved).sortBy : 'number';
    });
    const [sortDirection, setSortDirection] = useState(() => {
        const saved = localStorage.getItem(storageKey);
        return saved ? JSON.parse(saved).sortDirection : 'asc';
    });

    useEffect(() => {
        localStorage.setItem(storageKey, JSON.stringify({ sortBy, sortDirection }));
    }, [sortBy, sortDirection, storageKey]);

    const [showSortMenu, setShowSortMenu] = useState(false);

    useEffect(() => {
        const handleBackRequested = (e) => {
            if (isAddingSongs) {
                e.preventDefault();
                setIsAddingSongs(false);
            } else if (showSortMenu) {
                e.preventDefault();
                setShowSortMenu(false);
            } else if (showSearch) {
                e.preventDefault();
                setShowSearch(false);
                setSearchQuery('');
            }
        };

        window.addEventListener('app:back_requested', handleBackRequested);
        return () => window.removeEventListener('app:back_requested', handleBackRequested);
    }, [showSortMenu, showSearch, isAddingSongs]);
    const [searchQuery, setSearchQuery] = useState('');
    const tagStorageKey = `church_songs_tag_${categoryId}`;

    const [selectedTag, setSelectedTag] = useState(() => {
        return sessionStorage.getItem(tagStorageKey) || 'All';
    });

    useEffect(() => {
        const saved = sessionStorage.getItem(tagStorageKey);
        if (saved) {
            setSelectedTag(saved);
        } else {
            setSelectedTag('All');
        }
    }, [tagStorageKey]);

    useEffect(() => {
        sessionStorage.setItem(tagStorageKey, selectedTag);
    }, [selectedTag, tagStorageKey]);

    // Scroll state for header effect and restoring position
    const [scrolled, setScrolled] = useState(false);
    const scrollContainerRef = useRef(null);
    const tagsContainerRef = useRef(null);

    useEffect(() => {
        const savedPos = sessionStorage.getItem(`scroll_${categoryId}`);
        if (savedPos && scrollContainerRef.current) {
            const pos = parseInt(savedPos, 10);

            // Give DOM time to layout
            setTimeout(() => {
                if (scrollContainerRef.current) {
                    scrollContainerRef.current.scrollTop = pos;
                    if (pos > 20) {
                        setScrolled(true);
                    }
                }
            }, 10);
        }
    }, [categoryId]);

    const handleScroll = (e) => {
        setScrolled(e.target.scrollTop > 20);
        sessionStorage.setItem(`scroll_${categoryId}`, e.target.scrollTop);
    };

    const handleSort = (type) => {
        if (sortBy === type) {
            // Toggle direction if same type
            setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
        } else {
            // New type, set to default asc
            setSortBy(type);
            setSortDirection('asc');
        }
        setShowSortMenu(false);
    };

    const songs = useMemo(() => {
        if (category?.isPlaylist) {
            return category.songs || [];
        }

        // Get all songs (XML + Local)
        const allSongs = getAllSongs();

        // Filter by current category (case insensitive matching)
        // Normalize categories: 'hymns' vs 'Hymns'
        const categoryId = category?.id?.toLowerCase();

        if (!categoryId) return allSongs;

        // Dedup by Category + Number (Stronger filter than ID)
        const seen = new Set();
        return allSongs.filter(s => {
            const match = s.category?.toLowerCase() === categoryId ||
                (categoryId === 'hymns' && s.category?.toLowerCase() === 'hymns') ||
                (categoryId === 'choruses' && s.category?.toLowerCase() === 'choruses');

            if (match) {
                // Create a unique key based on Number (if available) or Title
                const key = s.number ? `${s.category}-${s.number}` : `${s.category}-${s.title}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    return true;
                }
            }
            return false;
        });
    }, [category]);

    const availableTags = useMemo(() => {
        const tags = new Set();
        songs.forEach(song => {
            if (song.tags && Array.isArray(song.tags)) {
                song.tags.forEach(tag => tags.add(tag));
            }
        });
        return Array.from(tags).sort();
    }, [songs]);

    useEffect(() => {
        if (tagsContainerRef.current) {
            setTimeout(() => {
                const activeTag = tagsContainerRef.current?.querySelector('[data-active="true"]');
                if (activeTag && tagsContainerRef.current) {
                    const container = tagsContainerRef.current;
                    const tagLeft = activeTag.offsetLeft;
                    const tagWidth = activeTag.offsetWidth;
                    const containerWidth = container.offsetWidth;

                    // Safely scroll only horizontally without affecting parent's vertical scroll
                    container.scrollTo({
                        left: tagLeft - (containerWidth / 2) + (tagWidth / 2),
                        behavior: 'smooth'
                    });
                }
            }, 50);
        }
    }, [selectedTag, availableTags]);

    const fuse = useMemo(() => {
        return new Fuse(songs, {
            keys: [
                { name: 'number', weight: 3 },
                { name: 'title', weight: 2 },
                { name: 'romanizedTitle', weight: 1.5 },
                { name: 'searchRomanizedTitle', weight: 1.5 },
                { name: 'lyrics', weight: 1 },
                { name: 'teluguLyrics', weight: 1 },
                { name: 'romanizedLyrics', weight: 1 },
                { name: 'searchRomanizedLyrics', weight: 1 },
                { name: 'category', weight: 0.5 }
            ],
            threshold: 0.55,
            ignoreLocation: true,
            useExtendedSearch: true
        });
    }, [songs]);

    const deferredQuery = useDeferredValue(searchQuery);

    const filteredSongs = useMemo(() => {
        let result = [...songs];

        if (selectedTag !== 'All') {
            result = result.filter(song => song.tags && song.tags.includes(selectedTag));
        }

        if (deferredQuery) {
            const normalize = (text) =>
                text.toLowerCase().replace(/[.,!?;:'"()]/g, '').replace(/\s+/g, ' ').trim();
            const query = normalize(deferredQuery);

            if (query) {
                const exactNumMatch = result.filter(s => String(s.number) === query);
                let fuzzyResults = fuse.search(query).map(res => res.item);

                if (selectedTag !== 'All') {
                    fuzzyResults = fuzzyResults.filter(song => song.tags && song.tags.includes(selectedTag));
                }

                result = [...new Set([...exactNumMatch, ...fuzzyResults])];
            }
        } else {
            const modifier = sortDirection === 'asc' ? 1 : -1;

            if (sortBy === 'title') {
                result.sort((a, b) => modifier * a.title.localeCompare(b.title));
            } else {
                result.sort((a, b) => modifier * ((parseInt(a.number) || 0) - (parseInt(b.number) || 0)));
            }
        }

        return result;
    }, [songs, deferredQuery, sortBy, sortDirection, selectedTag, fuse]);

    const navigationSongs = useMemo(() => {
        // Always sort by NUMBER for navigation context, regardless of view sort
        return [...songs].sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));
    }, [songs]);

    return (
        <div className="fixed inset-0 bg-[#0f1016] z-50 animate-fade-in flex flex-col h-screen">
            {/* Dynamic Background Mesh */}
            <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-accent-violet/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-blue-600/10 rounded-full blur-[100px] pointer-events-none" />

            {/* Top Navigation Protector to hide scrolling text above the dynamic island pill */}
            <div
                className={`fixed top-0 left-0 right-0 z-[39] bg-[#0f1016] pointer-events-none transition-opacity duration-500 ${scrolled ? 'opacity-100' : 'opacity-0'}`}
                style={{ height: 'calc(env(safe-area-inset-top, 0px) + 0.6rem)' }}
            />

            {/* Premium Header - Dynamic Island Style */}
            <div className={`
                fixed z-40 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]
                ${scrolled
                    ? 'left-2 right-2 rounded-[2rem] bg-[#0f1016]/80 backdrop-blur-3xl border border-white/10 shadow-2xl'
                    : 'left-0 right-0 bg-transparent border border-transparent rounded-[2rem]'}
            `} style={{
                    top: scrolled ? 'calc(env(safe-area-inset-top, 0px) + 0.5rem)' : '0px',
                    paddingTop: scrolled ? '0.5rem' : 'calc(1.25rem + env(safe-area-inset-top, 0px))',
                    paddingBottom: scrolled ? '0.5rem' : '1.25rem'
                }}>
                <div className={`px-5 flex items-center justify-between gap-4 transition-all duration-500 ${scrolled ? 'px-2' : ''}`}>
                    {showSearch ? (
                        <div className="flex-1 flex items-center gap-3 animate-fade-in-right">
                            <div className="flex-1 relative">
                                <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50" />
                                <input
                                    type="text"
                                    autoFocus
                                    placeholder={`Search in ${category?.name || 'songs'}...`}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full bg-white/10 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white placeholder-white/40 focus:outline-none focus:bg-white/15 focus:border-accent-violet/50 transition-all font-sans"
                                />
                            </div>
                            <button
                                onClick={() => { setShowSearch(false); setSearchQuery(''); }}
                                className="p-2.5 rounded-full hover:bg-white/10 text-white/70 transition-colors"
                            >
                                <ArrowLeft size={20} />
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center gap-4 flex-1 min-w-0">
                                <button
                                    onClick={onBack}
                                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border ${scrolled ? 'bg-white/5 hover:bg-white/10 border-transparent' : 'bg-black/20 hover:bg-black/30 backdrop-blur-md border-white/5'} active:scale-95`}
                                >
                                    <ArrowLeft size={20} className="text-white" />
                                </button>
                                <h1 className={`text-xl font-bold text-white tracking-wide font-serif truncate capitalize transition-all duration-500 ${scrolled ? 'opacity-100 ml-2' : 'opacity-90'}`}>
                                    {category?.name || 'Songs'}
                                </h1>
                            </div>
                            <div className="flex gap-2">
                                <button
                                    onClick={() => setShowSearch(true)}
                                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border ${scrolled ? 'bg-white/5 hover:bg-white/10 border-transparent' : 'bg-black/20 hover:bg-black/30 backdrop-blur-md border-white/5'} active:scale-95`}
                                >
                                    <SearchIcon size={18} className="text-white" />
                                </button>
                                <button
                                    onClick={() => setShowSortMenu(true)}
                                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-all border ${scrolled ? 'bg-white/5 hover:bg-white/10 border-transparent' : 'bg-black/20 hover:bg-black/30 backdrop-blur-md border-white/5'} active:scale-95`}
                                >
                                    <SlidersHorizontal size={18} className="text-white" />
                                </button>
                            </div>
                        </>
                    )}
                </div>
            </div>

            {/* Song List Content - Grouped Glass Style */}
            <div
                ref={scrollContainerRef}
                className="flex-1 overflow-y-auto custom-scrollbar"
                style={{
                    paddingTop: 'calc(6rem + env(safe-area-inset-top, 0px))',
                    paddingBottom: 'calc(6rem + env(safe-area-inset-bottom, 0px))'
                }}
                onScroll={handleScroll}
            >
                {/* Tags Filter */}
                {availableTags.length > 0 && !showSearch && (
                    <div ref={tagsContainerRef} className="mx-4 mb-4 flex overflow-x-auto no-scrollbar gap-2 pb-2">
                        <button
                            data-active={selectedTag === 'All'}
                            onClick={() => {
                                setSelectedTag('All');
                                if (scrollContainerRef.current) {
                                    scrollContainerRef.current.scrollTop = 0;
                                }
                            }}
                            className={`px-4 py-1.5 rounded-full whitespace-nowrap text-sm font-medium transition-all ${selectedTag === 'All' ? 'bg-accent-violet text-text-on-accent shadow-[0_0_15px_rgba(139,92,246,0.3)]' : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white/90 border border-white/5'}`}
                        >
                            All
                        </button>
                        {availableTags.map(tag => (
                            <button
                                key={tag}
                                data-active={selectedTag === tag}
                                onClick={() => {
                                    setSelectedTag(tag);
                                    if (scrollContainerRef.current) {
                                        scrollContainerRef.current.scrollTop = 0;
                                    }
                                }}
                                className={`px-4 py-1.5 rounded-full whitespace-nowrap text-sm font-medium transition-all ${selectedTag === tag ? 'bg-accent-violet text-text-on-accent shadow-[0_0_15px_rgba(139,92,246,0.3)]' : 'bg-white/5 text-white/60 hover:bg-white/10 hover:text-white/90 border border-white/5'}`}
                            >
                                {tag}
                            </button>
                        ))}
                    </div>
                )}

                <div className="mx-4 mb-4 bg-[#1a1a2e]/40 backdrop-blur-xl rounded-[2.5rem] border border-white/5 shadow-2xl overflow-hidden ring-1 ring-white/5">
                    {filteredSongs.map((song, index) => (
                        <button
                            key={song.id}
                            onClick={() => onSongSelect(song, navigationSongs)}
                            className="w-full relative group px-6 py-5 flex items-center gap-5 hover:bg-white/[0.07] active:bg-white/[0.1] transition-all duration-200 border-b border-white/5 last:border-0"
                        >
                            {/* Modern Number Badge */}
                            <div className="w-10 text-center font-bold text-lg text-accent-violet">
                                {song.number}
                            </div>

                            {/* Text Info */}
                            <div className="flex-1 min-w-0 text-left">
                                <h3 className="text-[1.05rem] font-medium text-white/90 group-hover:text-white transition-colors truncate">
                                    {song.title}
                                </h3>
                            </div>

                            {/* Action Icon */}
                            {category?.isPlaylist ? (
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        if (onRemoveSongFromPlaylist && category?.id) {
                                            onRemoveSongFromPlaylist(category.id, song.id);
                                        }
                                    }}
                                    className="p-3 -mr-3 text-white/30 hover:text-red-400 hover:bg-red-500/10 rounded-full transition-colors active:scale-95 z-10"
                                >
                                    <Trash2 size={18} />
                                </button>
                            ) : (
                                <ChevronRight size={18} className="text-white/10 group-hover:text-white/50 transition-colors" />
                            )}
                        </button>
                    ))}

                    {filteredSongs.length === 0 && (
                        <div className="text-center py-16 px-6 flex flex-col items-center">
                            <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center mb-4 border border-white/5">
                                {category?.isPlaylist ? <Music size={24} className="text-white/30" /> : <SearchIcon size={24} className="text-white/30" />}
                            </div>
                            <p className="text-lg text-white font-medium">
                                {category?.isPlaylist ? 'Playlist is empty' : songs.length === 0 ? 'No songs yet' : 'No songs found'}
                            </p>
                            <p className="text-sm text-white/40 mt-2 mb-6">
                                {category?.isPlaylist ? 'Add some songs to get started' : songs.length === 0 ? 'Songs added to this book will appear here.' : 'Try a different search term'}
                            </p>

                            {category?.isPlaylist && (
                                <button
                                    onClick={() => setIsAddingSongs(true)}
                                    className="px-6 py-3 bg-accent-violet text-text-on-accent rounded-xl font-medium shadow-lg hover:bg-accent-violet/90 active:scale-95 transition-all flex items-center gap-2"
                                >
                                    <Plus size={18} />
                                    Add Songs
                                </button>
                            )}
                        </div>
                    )}
                </div>
            </div>

            {/* Sort Bottom Sheet - Improved */}
            {showSortMenu && (
                <>
                    <div
                        className="fixed inset-0 bg-black/60 z-[60] backdrop-blur-sm animate-fade-in"
                        onClick={() => setShowSortMenu(false)}
                    />
                    <div className="fixed bottom-0 left-0 right-0 z-[70] bg-[#151520] border-t border-white/10 rounded-t-[2rem] p-6 shadow-2xl animate-slide-up ring-1 ring-white/5" style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
                        <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mb-8" />

                        <h3 className="text-xl font-bold text-white mb-6 font-serif">Sort Songs</h3>

                        <div className="space-y-3">
                            <button
                                onClick={() => handleSort('number')}
                                className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all active:scale-[0.98]"
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${sortBy === 'number' ? 'bg-accent-violet text-text-on-accent' : 'bg-white/5 text-white/40'}`}>
                                        <span className="text-xs font-bold">123</span>
                                    </div>
                                    <span className={`font-medium ${sortBy === 'number' ? 'text-white' : 'text-white/60'}`}>Song Number</span>
                                </div>
                                {sortBy === 'number' && (
                                    <ArrowUpDown size={16} className={`text-accent-violet transition-transform ${sortDirection === 'desc' ? 'rotate-180' : ''}`} />
                                )}
                            </button>

                            <button
                                onClick={() => handleSort('title')}
                                className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all active:scale-[0.98]"
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${sortBy === 'title' ? 'bg-accent-violet text-text-on-accent' : 'bg-white/5 text-white/40'}`}>
                                        <span className="text-xs font-bold">ABC</span>
                                    </div>
                                    <span className={`font-medium ${sortBy === 'title' ? 'text-white' : 'text-white/60'}`}>Alphabetical</span>
                                </div>
                                {sortBy === 'title' && (
                                    <ArrowUpDown size={16} className={`text-accent-violet transition-transform ${sortDirection === 'desc' ? 'rotate-180' : ''}`} />
                                )}
                            </button>
                        </div>
                    </div>
                </>
            )}

            {/* Navigation Bar Protector (for Pixel transparent 3-button nav) */}
            <div
                className="fixed bottom-0 left-0 right-0 z-[45] bg-bg-dark/90 backdrop-blur-md pointer-events-none"
                style={{ height: 'env(safe-area-inset-bottom, 0px)' }}
            />

            {/* Playlist Add Songs FAB */}
            {category?.isPlaylist && filteredSongs.length > 0 && (
                <button
                    onClick={() => setIsAddingSongs(true)}
                    className="fixed bottom-10 right-6 w-14 h-14 bg-accent-violet text-text-on-accent rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.4)] z-40 hover:scale-105 active:scale-95 transition-all"
                >
                    <Plus size={24} />
                </button>
            )}

            {/* Add Songs Modal */}
            {isAddingSongs && (
                <div className="fixed inset-0 z-[100] bg-bg-dark animate-fade-in">
                    <SearchPage
                        onBack={() => setIsAddingSongs(false)}
                        onSongSelect={(song) => {
                            if (onAddSongToPlaylist && category?.id) {
                                const isDuplicate = category.songs?.some(s => s.id === song.id);
                                if (isDuplicate) {
                                    setToastMessage(`"${song.title}" is already in playlist`);
                                } else {
                                    onAddSongToPlaylist(category.id, song);
                                    setToastMessage(`Added "${song.title}"`);
                                }
                                setTimeout(() => setToastMessage(null), 2000);
                            }
                        }}
                    />
                </div>
            )}

            {/* Toast for Adding Songs */}
            {toastMessage && (
                <div className="fixed bottom-24 left-1/2 -translate-x-1/2 bg-accent-violet text-text-on-accent px-5 py-2.5 rounded-full shadow-lg z-[110] animate-fade-in-up text-sm font-medium whitespace-nowrap">
                    {toastMessage}
                </div>
            )}
        </div>
    );
};

export default SongList;
