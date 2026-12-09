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
        <div className="fixed inset-0 fc-canvas z-50 animate-fade-in flex flex-col h-screen">
            {/* Dynamic Background Mesh */}
            <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-accent-violet/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute bottom-[-10%] left-[-10%] w-[400px] h-[400px] bg-blue-600/10 rounded-full blur-[100px] pointer-events-none" />

            {/* Top Navigation Protector to hide scrolling text above the dynamic island pill */}
            <div
                className={`fixed top-0 left-0 right-0 z-[39] fc-canvas pointer-events-none transition-opacity duration-500 ${scrolled ? 'opacity-100' : 'opacity-0'}`}
                style={{ height: 'calc(env(safe-area-inset-top, 0px) + 0.6rem)' }}
            />

            {/* Premium Header - Dynamic Island Style */}
            <div className={`
                fixed z-40 transition-[left,right,padding] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]
                ${scrolled ? 'left-2 right-2' : 'left-0 right-0'}
            `} style={{
                    top: scrolled ? 'calc(env(safe-area-inset-top, 0px) + 0.5rem)' : '0px',
                    paddingTop: scrolled ? '0.45rem' : 'calc(1.15rem + env(safe-area-inset-top, 0px))',
                    paddingBottom: scrolled ? '0.45rem' : '1.15rem'
                }}>
                <div className={`absolute inset-0 -z-10 fc-nav shadow-xl rounded-[2rem] pointer-events-none transition-opacity duration-300 ${scrolled ? 'opacity-100' : 'opacity-0'}`} />
                <div className={`px-5 flex items-center justify-between gap-3 transition-[padding] duration-500 ${scrolled ? 'px-2.5' : ''}`}>
                    {showSearch ? (
                        <div className="flex-1 flex items-center gap-3 animate-fade-in-right">
                            <div className="flex-1 relative">
                                <SearchIcon size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                                <input
                                    type="text"
                                    autoFocus
                                    placeholder={`Search in ${category?.name || 'songs'}...`}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full fc-card rounded-xl pl-10 pr-4 py-2.5 text-text-main placeholder:text-text-muted focus:outline-none focus:border-accent-violet/50 transition-all font-sans"
                                />
                            </div>
                            <button
                                onClick={() => { setShowSearch(false); setSearchQuery(''); }}
                                className="p-2.5 rounded-full hover:bg-[var(--surface-elevated)] text-text-muted transition-colors"
                            >
                                <ArrowLeft size={20} />
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="flex items-center gap-3 flex-1 min-w-0">
                                <button
                                    onClick={onBack}
                                    className={`rounded-full flex items-center justify-center transition-[background-color,transform] duration-200 border ${scrolled ? 'w-8 h-8 border-transparent hover:bg-[var(--surface-elevated)]' : 'w-9 h-9 fc-card'} active:scale-95`}
                                >
                                    <ArrowLeft size={scrolled ? 17 : 18} className="text-text-main" />
                                </button>
                                <h1 className={`text-xl font-bold text-text-main tracking-wide font-serif truncate capitalize transition-[opacity,margin] duration-500 ${scrolled ? 'opacity-100 ml-1' : 'opacity-95'}`}>
                                    {category?.name || 'Songs'}
                                </h1>
                            </div>
                            <div className={`flex ${scrolled ? 'gap-1' : 'gap-2'}`}>
                                <button
                                    onClick={() => setShowSearch(true)}
                                    className={`rounded-full flex items-center justify-center transition-[background-color,transform] duration-200 border ${scrolled ? 'w-8 h-8 border-transparent hover:bg-[var(--surface-elevated)]' : 'w-9 h-9 fc-card'} active:scale-95`}
                                >
                                    <SearchIcon size={scrolled ? 16 : 17} className="text-text-main" />
                                </button>
                                <button
                                    onClick={() => setShowSortMenu(true)}
                                    className={`rounded-full flex items-center justify-center transition-[background-color,transform] duration-200 border ${scrolled ? 'w-8 h-8 border-transparent hover:bg-[var(--surface-elevated)]' : 'w-9 h-9 fc-card'} active:scale-95`}
                                >
                                    <SlidersHorizontal size={scrolled ? 16 : 17} className="text-text-main" />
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
                            className={`px-4 py-1.5 rounded-full whitespace-nowrap text-sm font-medium transition-all ${selectedTag === 'All' ? 'fc-accent-bg shadow-sm' : 'fc-card text-text-muted hover:text-text-main'}`}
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
                                className={`px-4 py-1.5 rounded-full whitespace-nowrap text-sm font-medium transition-all ${selectedTag === tag ? 'fc-accent-bg shadow-sm' : 'fc-card text-text-muted hover:text-text-main'}`}
                            >
                                {tag}
                            </button>
                        ))}
                    </div>
                )}

                <div className="mx-4 mb-4 fc-card rounded-[2rem] shadow-sm overflow-hidden">
                    {filteredSongs.map((song, index) => (
                        <button
                            key={song.id}
                            onClick={() => onSongSelect(song, navigationSongs)}
                            className="w-full relative group px-6 py-5 flex items-center gap-5 hover:bg-[var(--surface-elevated)] active:bg-[var(--surface-elevated)] transition-all duration-200 border-b border-[var(--surface-border)] last:border-0"
                        >
                            {/* Modern Number Badge */}
                            <div className="w-10 text-center font-bold text-lg text-accent-violet">
                                {song.number}
                            </div>

                            {/* Text Info */}
                            <div className="flex-1 min-w-0 text-left">
                                <h3 className="text-[1.05rem] font-semibold text-text-main transition-colors truncate">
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
                                    className="p-3 -mr-3 text-text-muted hover:text-rose-500 hover:bg-rose-500/10 rounded-full transition-colors active:scale-95 z-10"
                                >
                                    <Trash2 size={18} />
                                </button>
                            ) : (
                                <ChevronRight size={18} className="text-text-muted/50 group-hover:text-text-main transition-colors" />
                            )}
                        </button>
                    ))}

                    {filteredSongs.length === 0 && (
                        <div className="text-center py-16 px-6 flex flex-col items-center">
                            <div className="w-16 h-16 rounded-full bg-[var(--surface-elevated)] flex items-center justify-center mb-4 border border-[var(--surface-border)]">
                                {category?.isPlaylist ? <Music size={24} className="text-text-muted" /> : <SearchIcon size={24} className="text-text-muted" />}
                            </div>
                            <p className="text-lg text-text-main font-medium">
                                {category?.isPlaylist ? 'Playlist is empty' : songs.length === 0 ? 'No songs yet' : 'No songs found'}
                            </p>
                            <p className="text-sm text-text-muted mt-2 mb-6">
                                {category?.isPlaylist ? 'Add some songs to get started' : songs.length === 0 ? 'Songs added to this book will appear here.' : 'Try a different search term'}
                            </p>

                            {category?.isPlaylist && (
                                <button
                                    onClick={() => setIsAddingSongs(true)}
                                    className="px-6 py-3 fc-accent-bg rounded-xl font-medium shadow-lg active:scale-95 transition-all flex items-center gap-2"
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
                    <div className="fixed bottom-0 left-0 right-0 z-[70] fc-solid border-t border-[var(--surface-border)] rounded-t-[2rem] p-6 shadow-2xl animate-slide-up" style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
                        <div className="w-12 h-1.5 bg-[var(--surface-border)] rounded-full mx-auto mb-8" />

                        <h3 className="text-xl font-bold text-text-main mb-6 font-serif">Sort Songs</h3>

                        <div className="space-y-3">
                            <button
                                onClick={() => handleSort('number')}
                                className="w-full flex items-center justify-between p-4 rounded-2xl fc-card hover:bg-[var(--surface-elevated)] transition-all active:scale-[0.98]"
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${sortBy === 'number' ? 'fc-accent-bg' : 'bg-[var(--surface-elevated)] text-text-muted'}`}>
                                        <span className="text-xs font-bold">123</span>
                                    </div>
                                    <span className={`font-medium ${sortBy === 'number' ? 'text-text-main font-bold' : 'text-text-muted'}`}>Song Number</span>
                                </div>
                                {sortBy === 'number' && (
                                    <ArrowUpDown size={16} className={`text-accent-violet transition-transform ${sortDirection === 'desc' ? 'rotate-180' : ''}`} />
                                )}
                            </button>

                            <button
                                onClick={() => handleSort('title')}
                                className="w-full flex items-center justify-between p-4 rounded-2xl fc-card hover:bg-[var(--surface-elevated)] transition-all active:scale-[0.98]"
                            >
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center ${sortBy === 'title' ? 'fc-accent-bg' : 'bg-[var(--surface-elevated)] text-text-muted'}`}>
                                        <span className="text-xs font-bold">ABC</span>
                                    </div>
                                    <span className={`font-medium ${sortBy === 'title' ? 'text-text-main font-bold' : 'text-text-muted'}`}>Alphabetical</span>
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
                className="fixed bottom-0 left-0 right-0 z-[45] bg-[var(--surface-canvas)]/90 backdrop-blur-md pointer-events-none"
                style={{ height: 'env(safe-area-inset-bottom, 0px)' }}
            />

            {/* Playlist Add Songs FAB */}
            {category?.isPlaylist && filteredSongs.length > 0 && (
                <button
                    onClick={() => setIsAddingSongs(true)}
                    className="fixed bottom-10 right-6 w-14 h-14 fc-accent-bg rounded-full flex items-center justify-center shadow-[0_0_20px_rgba(139,92,246,0.4)] z-40 hover:scale-105 active:scale-95 transition-all"
                >
                    <Plus size={24} />
                </button>
            )}

            {/* Add Songs Modal */}
            {isAddingSongs && (
                <div className="fixed inset-0 z-[100] fc-canvas animate-fade-in">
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
