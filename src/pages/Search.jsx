import React, { useState, useDeferredValue } from 'react';
import { ArrowLeft, Search as SearchIcon, X, Clock, ChevronRight, Music, BookOpen, Guitar, Flame, Users, Sun, Sparkles, Tent, Heart, Zap } from 'lucide-react';
import { getAllSongs } from '../utils/songStorage';
import { getAllCustomSongs } from '../services/customBooksStorage';
import { CATEGORIES } from '../data/categories';
import { addToSearchHistory, getSearchHistory, removeFromSearchHistory, clearSearchHistory } from '../utils/history';
import Fuse from 'fuse.js';

const getIconComponent = (iconId) => {
    switch (iconId) {
        case 'guitar': return Guitar;
        case 'flame': return Flame;
        case 'users': return Users;
        case 'sun': return Sun;
        case 'sparkles': return Sparkles;
        case 'tent': return Tent;
        case 'heart': return Heart;
        case 'book':
        default: return BookOpen;
    }
};

const CATEGORY_CHIP_STYLES = {
    hymns: {
        chip: 'bg-blue-500/10 border-blue-500/20 text-blue-300 hover:bg-blue-500/20 shadow-[0_0_15px_rgba(59,130,246,0.1)]',
        badge: 'bg-blue-500/20 text-blue-300 border border-blue-500/30',
        activePill: 'bg-blue-500/20 border-blue-400/40 text-blue-200',
    },
    choruses: {
        chip: 'bg-purple-500/10 border-purple-500/20 text-purple-300 hover:bg-purple-500/20 shadow-[0_0_15px_rgba(168,85,247,0.1)]',
        badge: 'bg-purple-500/20 text-purple-300 border border-purple-500/30',
        activePill: 'bg-purple-500/20 border-purple-400/40 text-purple-200',
    },
    supplement: {
        chip: 'bg-orange-500/10 border-orange-500/20 text-orange-300 hover:bg-orange-500/20 shadow-[0_0_15px_rgba(249,115,22,0.1)]',
        badge: 'bg-orange-500/20 text-orange-300 border border-orange-500/30',
        activePill: 'bg-orange-500/20 border-orange-400/40 text-orange-200',
    },
    'Aradhana Geethalu': {
        chip: 'bg-teal-500/10 border-teal-500/20 text-teal-300 hover:bg-teal-500/20 shadow-[0_0_15px_rgba(20,184,166,0.1)]',
        badge: 'bg-teal-500/20 text-teal-300 border border-teal-500/30',
        activePill: 'bg-teal-500/20 border-teal-400/40 text-teal-200',
    },
    christmasCarols: {
        chip: 'bg-rose-500/10 border-rose-500/20 text-rose-300 hover:bg-rose-500/20 shadow-[0_0_15px_rgba(244,63,94,0.1)]',
        badge: 'bg-rose-500/20 text-rose-300 border border-rose-500/30',
        activePill: 'bg-rose-500/20 border-rose-400/40 text-rose-200',
    },
    custom: {
        chip: 'bg-fuchsia-500/10 border-fuchsia-500/20 text-fuchsia-300 hover:bg-fuchsia-500/20 shadow-[0_0_15px_rgba(217,70,239,0.1)]',
        badge: 'bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30',
        activePill: 'bg-fuchsia-500/20 border-fuchsia-400/40 text-fuchsia-200',
    },
};

const Search = ({ onBack, onSongSelect }) => {
    const [query, setQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState(null);
    const deferredQuery = useDeferredValue(query);
    const [searchHistory, setSearchHistory] = useState(getSearchHistory());
    const [allSongs, setAllSongs] = useState(() => getAllSongs());

    const [isPowerSearchEnabled, setIsPowerSearchEnabled] = useState(() => {
        return localStorage.getItem('deepSearchEnabled') === 'true';
    });

    React.useEffect(() => {
        localStorage.setItem('deepSearchEnabled', isPowerSearchEnabled);
    }, [isPowerSearchEnabled]);
    const [showPowerModal, setShowPowerModal] = useState(false);

    React.useEffect(() => {
        const loadCustomSongs = async () => {
            try {
                const customSongsList = await getAllCustomSongs();
                setAllSongs(prev => {
                    const existingIds = new Set(prev.map(s => s.id));
                    const newSongs = customSongsList.filter(s => !existingIds.has(s.id));
                    return [...prev, ...newSongs];
                });
            } catch (e) {
                console.error("Failed to load custom songs for search", e);
            }
        };
        loadCustomSongs();

        const handleUpdate = () => setSearchHistory(getSearchHistory());
        window.addEventListener('searchHistoryUpdated', handleUpdate);
        return () => window.removeEventListener('searchHistoryUpdated', handleUpdate);
    }, []);

    const updateHistory = (item) => {
        const newHistory = addToSearchHistory(item);
        setSearchHistory(newHistory);
    };

    const handleRemove = (e, item) => {
        e.stopPropagation();
        removeFromSearchHistory(item);
    };

    const handleClearAll = () => {
        clearSearchHistory();
    };

    const matchesSelectedCategory = React.useCallback((song, cat) => {
        if (!cat) return true;
        if (cat.isCustom) {
            return Boolean(song.isCustom && song.category === cat.name);
        }
        return song.category?.toLowerCase() === cat.id.toLowerCase();
    }, []);

    const scopedSongs = React.useMemo(() => {
        if (!selectedCategory) return allSongs;
        return allSongs.filter(s => matchesSelectedCategory(s, selectedCategory));
    }, [allSongs, selectedCategory, matchesSelectedCategory]);

    const fuse = React.useMemo(() => {
        const keys = isPowerSearchEnabled ? [
            { name: 'number', weight: 3 },
            { name: 'title', weight: 2 },
            { name: 'romanizedTitle', weight: 1.5 },
            { name: 'searchRomanizedTitle', weight: 1.5 },
            { name: 'lyrics', weight: 1 },
            { name: 'teluguLyrics', weight: 1 },
            { name: 'romanizedLyrics', weight: 1 },
            { name: 'searchRomanizedLyrics', weight: 1 },
            { name: 'category', weight: 0.5 }
        ] : [
            { name: 'number', weight: 3 },
            { name: 'title', weight: 2 },
            { name: 'romanizedTitle', weight: 1.5 },
            { name: 'searchRomanizedTitle', weight: 1.5 },
            { name: 'category', weight: 0.5 }
        ];

        return new Fuse(scopedSongs, {
            keys: keys,
            threshold: 0.55,
            ignoreLocation: true,
            useExtendedSearch: true
        });
    }, [scopedSongs, isPowerSearchEnabled]);

    const filteredResults = React.useMemo(() => {
        if (!deferredQuery && !selectedCategory) return [];

        const dedupeSongs = (list) => {
            const seen = new Set();
            const finalResults = [];
            for (const song of list) {
                const key = song.number ? `${song.category}-${song.number}` : `${song.category}-${song.title}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    finalResults.push(song);
                }
            }
            return finalResults.slice(0, 100);
        };

        const normalize = (text) => text.toLowerCase().replace(/[.,!?;:'"()]/g, '').replace(/\s+/g, ' ').trim();
        let cleanedQuery = normalize(deferredQuery);

        let targetCategory = null;

        if (!selectedCategory && cleanedQuery) {
            if (cleanedQuery.includes('hymn')) {
                targetCategory = 'hymns';
                cleanedQuery = cleanedQuery.replace(/hymns?/g, '').trim();
            } else if (cleanedQuery.includes('aradhana') || cleanedQuery.includes('ఆరాధన')) {
                targetCategory = 'Aradhana Geethalu';
                cleanedQuery = cleanedQuery.replace(/aradhana\s*g?e?e?th?alu/g, '').replace(/ఆరాధన\s*గీతాలు?/g, '').trim();
            } else if (cleanedQuery.includes('chorus') || cleanedQuery.includes('pata')) {
                targetCategory = 'choruses';
                cleanedQuery = cleanedQuery.replace(/chorus(es)?|pata(lu)?/g, '').trim();
            } else if (cleanedQuery.includes('supplement')) {
                targetCategory = 'supplement';
                cleanedQuery = cleanedQuery.replace(/supplements?/g, '').trim();
            } else if (cleanedQuery.includes('christmas') || cleanedQuery.includes('carol')) {
                targetCategory = 'christmasCarols';
                cleanedQuery = cleanedQuery.replace(/christmas|carols?/g, '').trim();
            }
        }

        cleanedQuery = cleanedQuery.replace(/\s+/g, ' ').trim();

        if (!cleanedQuery) {
            if (selectedCategory) {
                const sorted = [...scopedSongs].sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));
                return dedupeSongs(sorted);
            }
            if (targetCategory) {
                const matched = scopedSongs.filter(s => s.category?.toLowerCase() === targetCategory.toLowerCase());
                return dedupeSongs(matched);
            }
            return [];
        }

        const exactNumMatch = scopedSongs.filter(s => String(s.number) === cleanedQuery);

        const fuzzyResults = fuse.search(cleanedQuery).map(result => result.item);

        let exactLyricsMatches = [];
        if (!isPowerSearchEnabled && cleanedQuery.length > 2) {
            exactLyricsMatches = scopedSongs.filter(s =>
                (s.lyrics && s.lyrics.toLowerCase().includes(cleanedQuery)) ||
                (s.teluguLyrics && s.teluguLyrics.includes(cleanedQuery)) ||
                (s.romanizedLyrics && s.romanizedLyrics.toLowerCase().includes(cleanedQuery)) ||
                (s.searchRomanizedLyrics && s.searchRomanizedLyrics.toLowerCase().includes(cleanedQuery))
            );
        }

        let results = [...new Set([...exactNumMatch, ...fuzzyResults, ...exactLyricsMatches])];

        if (targetCategory) {
            results = results.filter(s => s.category?.toLowerCase() === targetCategory.toLowerCase());
        }

        return dedupeSongs(results);
    }, [deferredQuery, selectedCategory, scopedSongs, fuse, isPowerSearchEnabled]);

    // Separate history groups
    const historyTerms = searchHistory.filter(item => typeof item === 'string');
    const historySongs = searchHistory.filter(item => typeof item === 'object');

    const getCategoryStyleKey = (catName, isCustomBook = false) => {
        if (isCustomBook) return 'custom';
        if (!catName) return null;
        if (allSongs.some(s => s.isCustom && s.category === catName)) return 'custom';

        const normalized = catName.toLowerCase();
        if (normalized === 'hymns') return 'hymns';
        if (normalized === 'choruses') return 'choruses';
        if (normalized === 'supplement') return 'supplement';
        if (normalized === 'christmascarols' || normalized === 'christmas carols' || normalized.includes('carol')) return 'christmasCarols';
        if (normalized.includes('aradhana') || normalized.includes('ఆరాధన')) return 'Aradhana Geethalu';
        return null;
    };

    // Helper to render the colored chips
    const renderCategoryChip = (cat) => {
        const baseStyle = "px-3 py-2 rounded-lg flex items-center gap-2 transition-all duration-300 transform hover:scale-105 active:scale-95 border";
        const styleKey = cat.isCustom ? 'custom' : cat.id;
        const colorStyle = CATEGORY_CHIP_STYLES[styleKey]?.chip || '';

        return (
            <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat)}
                className={`${baseStyle} ${colorStyle} w-full`}
            >
                <div className={`p-1.5 rounded-md ${colorStyle.replace('bg-', 'bg-opacity-20 bg-')}`}>
                    <cat.icon size={16} />
                </div>
                <span className="font-medium text-sm truncate">{cat.name}</span>
            </button>
        );
    };

    const getCategoryStyle = (catName) => {
        const styleKey = getCategoryStyleKey(catName);
        return (styleKey && CATEGORY_CHIP_STYLES[styleKey]?.badge) || 'bg-white/10 text-white/60';
    };

    const getCategoryLabel = (catName) => {
        return CATEGORIES.find(c => c.id.toLowerCase() === (catName || '').toLowerCase())?.name || catName || 'Song';
    };

    const handleSongSelect = (song) => {
        // Generate context list for navigation
        const context = allSongs
            .filter(s => s.category?.toLowerCase() === song.category?.toLowerCase())
            .sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));

        // Update history and navigate
        updateHistory(song);
        onSongSelect(song, context.length > 0 ? context : [song]);
    };

    return (
        <div className="min-h-screen bg-bg-dark animate-fade-in flex flex-col relative overflow-hidden">
            {/* Ambient Background Glow */}
            <div className="absolute top-[-10%] right-[-10%] w-[80vw] h-[80vw] bg-accent-violet/10 rounded-full blur-[100px] pointer-events-none" />
            <div className="absolute bottom-[-10%] left-[-10%] w-[60vw] h-[60vw] bg-accent-blue/10 rounded-full blur-[80px] pointer-events-none" />

            {/* Search Header */}
            <div className="bg-bg-dark/80 backdrop-blur-md pb-4 px-4 flex flex-col gap-3 sticky top-0 z-20 border-b border-white/5" style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}>
                <div className="flex items-center gap-3">
                    <button onClick={onBack} className="p-2 -ml-2 rounded-full hover:bg-white/10">
                        <ArrowLeft size={24} className="text-white" />
                    </button>
                    <h1 className="text-2xl font-bold text-white">Search</h1>
                </div>

                <div className="relative">
                    {/* <SearchIcon size={20} className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" /> */}
                    <input
                        type="text"
                        placeholder={selectedCategory ? `Search in ${selectedCategory.name}...` : "Search for songs, lyrics, artists..."}
                        autoFocus
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && query.trim()) {
                                const match = scopedSongs.find(s => s.title.toLowerCase() === query.trim().toLowerCase());
                                if (match) handleSongSelect(match);
                                else updateHistory(query.trim());
                            }
                        }}
                        className="w-full bg-white/10 backdrop-blur-md border border-white/10 shadow-[0_0_15px_rgba(0,0,0,0.2)] text-lg text-white placeholder-white/40 pl-5 pr-20 py-4 rounded-2xl focus:outline-none focus:ring-1 focus:ring-accent-violet/50 focus:shadow-[0_0_25px_rgba(139,92,246,0.15)] transition-all duration-300"
                    />

                    <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center gap-1">
                        <button
                            onClick={() => {
                                if (!isPowerSearchEnabled) {
                                    if (localStorage.getItem('church_songs_hide_power_modal') === 'true') {
                                        setIsPowerSearchEnabled(true);
                                    } else {
                                        setShowPowerModal(true);
                                    }
                                } else {
                                    setIsPowerSearchEnabled(false);
                                }
                            }}
                            className={`p-2 rounded-full transition-all duration-300 ${isPowerSearchEnabled ? 'bg-accent-violet/20 text-accent-violet' : 'text-white/40 hover:text-white/60'}`}
                            title="Toggle Power Search"
                        >
                            <Zap size={18} className={isPowerSearchEnabled ? 'fill-accent-violet' : ''} />
                        </button>
                        {query && (
                            <button onClick={() => setQuery('')} className="p-2" aria-label="Clear search text">
                                <X size={18} className="text-white/60" />
                            </button>
                        )}
                    </div>
                </div>

                {selectedCategory && (
                    <div className="flex items-center gap-2 animate-fade-in">
                        <span className="text-xs text-white/40 font-medium">Filter:</span>
                        <button
                            onClick={() => setSelectedCategory(null)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-all active:scale-95 ${
                                CATEGORY_CHIP_STYLES[selectedCategory.isCustom ? 'custom' : selectedCategory.id]?.activePill || 'bg-white/10 border-white/20 text-white'
                            }`}
                            aria-label={`Remove ${selectedCategory.name} filter`}
                        >
                            <selectedCategory.icon size={13} />
                            <span>{selectedCategory.name}</span>
                            <X size={13} className="ml-0.5 opacity-80" />
                        </button>
                    </div>
                )}
            </div>

            {/* Main Content */}
            <div className="flex-1 overflow-y-auto px-4 pb-20 relative z-10">

                <div className="mt-4">
                    {(deferredQuery || selectedCategory) ? (
                        /* Search Results */
                        filteredResults.length > 0 ? (
                            <div className="space-y-2 animate-fade-in-up">
                                {filteredResults.map((song) => (
                                    <button
                                        key={song.id}
                                        onClick={() => handleSongSelect(song)}
                                        className="w-full bg-white/5 hover:bg-white/10 p-3 rounded-xl flex items-center gap-4 text-left transition-colors border border-white/5 hover:border-white/10"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-accent-violet/20 flex items-center justify-center text-sm font-bold text-accent-violet">
                                            {song.number}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="text-white font-medium truncate">{song.title}</h4>
                                            <p className="text-xs truncate mt-1">
                                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-medium tracking-wide ${getCategoryStyle(song.category)}`}>
                                                    {getCategoryLabel(song.category)}
                                                </span>
                                            </p>
                                        </div>
                                    </button>
                                ))}
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center mt-12 animate-fade-in p-8 text-center">
                                <div className="relative mb-6">
                                    <div className="absolute inset-0 bg-red-500/20 blur-xl rounded-full" />
                                    <div className="relative bg-white/5 p-6 rounded-full border border-white/10 shadow-2xl">
                                        <SearchIcon size={48} className="text-white/40" />
                                        <X size={24} className="absolute bottom-2 right-2 text-red-400 bg-bg-dark rounded-full p-0.5 border border-bg-dark" />
                                    </div>
                                </div>
                                <h3 className="text-white font-bold text-xl mb-2">No matches found</h3>
                                <p className="text-white/50 max-w-xs mx-auto mb-6">
                                    {deferredQuery ? (
                                        <>
                                            We couldn't find any songs matching <span className="text-white font-medium">"{deferredQuery}"</span>
                                            {selectedCategory ? <> in <span className="text-white font-medium">{selectedCategory.name}</span></> : null}
                                        </>
                                    ) : (
                                        <>No songs found in <span className="text-white font-medium">{selectedCategory?.name}</span></>
                                    )}
                                </p>
                                <div className="bg-white/5 rounded-xl p-4 text-sm text-left max-w-xs w-full border border-white/5">
                                    <p className="text-white/40 font-medium mb-2 uppercase tracking-wide text-xs">Search Tips:</p>
                                    <ul className="space-y-2 text-white/70">
                                        <li className="flex items-center gap-2">
                                            <div className="w-1 h-1 rounded-full bg-white/40" />
                                            Check for typos or spelling errors
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <div className="w-1 h-1 rounded-full bg-white/40" />
                                            Try using fewer keywords
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <div className="w-1 h-1 rounded-full bg-white/40" />
                                            Search by song number directly
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        )
                    ) : (
                        /* Search History & Browse Categories */
                        <div className="space-y-8 animate-fade-in">

                            {/* 1. Browse Categories Section */}
                            <div>
                                <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                                    <Music size={16} className="text-accent-blue" />
                                    Browse Categories
                                </h3>
                                <div className="grid grid-cols-2 gap-3">
                                    {CATEGORIES.filter(cat => {
                                        if (cat.id === 'christmasCarols') return true;
                                        const catId = cat.id.toLowerCase();
                                        return allSongs.some(s =>
                                            s.category?.toLowerCase() === catId ||
                                            (catId === 'hymns' && s.category?.toLowerCase() === 'hymns') ||
                                            (catId === 'choruses' && s.category?.toLowerCase() === 'choruses')
                                        );
                                    }).map(cat => renderCategoryChip(cat))}

                                    {(() => {
                                        const customBooksSet = new Map();
                                        allSongs.forEach(s => {
                                            if (s.isCustom && s.category) {
                                                customBooksSet.set(s.category, s.bookIcon || 'book');
                                            }
                                        });

                                        return Array.from(customBooksSet.entries()).map(([name, iconId]) => {
                                            return renderCategoryChip({
                                                id: `custom_${name}`,
                                                name: name,
                                                icon: getIconComponent(iconId),
                                                isCustom: true
                                            });
                                        });
                                    })()}
                                </div>
                            </div>

                            {/* 2. Recent Searches or Empty State */}
                            {searchHistory.length === 0 ? (
                                <div className="flex flex-col items-center justify-center py-8 animate-pulse-slow">
                                    <div className="relative mb-6">
                                        {/* Outer Glow */}
                                        <div className="absolute inset-0 bg-accent-violet/20 blur-[40px] rounded-full scale-150"></div>

                                        {/* Custom Clock SVG Illustration */}
                                        <svg width="120" height="120" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg" className="relative drop-shadow-[0_0_15px_rgba(139,92,246,0.3)]">
                                            {/* Clock Body Gradient */}
                                            <defs>
                                                <linearGradient id="clockGradient" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
                                                    <stop offset="0%" stopColor="rgba(139, 92, 246, 0.4)" />
                                                    <stop offset="100%" stopColor="rgba(59, 130, 246, 0.1)" />
                                                </linearGradient>
                                                <linearGradient id="handGradient" x1="50" y1="50" x2="50" y2="20" gradientUnits="userSpaceOnUse">
                                                    <stop offset="0%" stopColor="#fff" stopOpacity="0.9" />
                                                    <stop offset="100%" stopColor="#fff" stopOpacity="0.4" />
                                                </linearGradient>
                                            </defs>

                                            {/* Main Circle Ring */}
                                            <circle cx="50" cy="50" r="40" stroke="url(#clockGradient)" strokeWidth="4" strokeLinecap="round" opacity="0.8" />

                                            {/* Inner Fill */}
                                            <circle cx="50" cy="50" r="35" fill="url(#clockGradient)" fillOpacity="0.2" />

                                            {/* Clock Ear L */}
                                            <path d="M22 28C18 24 20 18 25 18C30 18 32 24 28 28" stroke="url(#clockGradient)" strokeWidth="4" strokeLinecap="round" opacity="0.6" />
                                            {/* Clock Ear R */}
                                            <path d="M78 28C82 24 80 18 75 18C70 18 68 24 72 28" stroke="url(#clockGradient)" strokeWidth="4" strokeLinecap="round" opacity="0.6" />

                                            {/* Hands */}
                                            <path d="M50 50L50 25" stroke="url(#handGradient)" strokeWidth="4" strokeLinecap="round" className="animate-spin-slow-reverse origin-center" />
                                            <path d="M50 50L70 50" stroke="url(#handGradient)" strokeWidth="4" strokeLinecap="round" opacity="0.7" />

                                            {/* Center Dot */}
                                            <circle cx="50" cy="50" r="4" fill="#fff" fillOpacity="0.8" />

                                            {/* Decorative ticks */}
                                            <circle cx="50" cy="18" r="1.5" fill="#fff" fillOpacity="0.3" />
                                            <circle cx="82" cy="50" r="1.5" fill="#fff" fillOpacity="0.3" />
                                            <circle cx="50" cy="82" r="1.5" fill="#fff" fillOpacity="0.3" />
                                            <circle cx="18" cy="50" r="1.5" fill="#fff" fillOpacity="0.3" />
                                        </svg>
                                    </div>
                                    <h3 className="text-white/80 font-bold text-lg mb-1 tracking-wide">No Recent Searches</h3>
                                    <p className="text-white/40 text-sm font-medium">Your search history will appear here</p>
                                </div>
                            ) : (
                                <div className="space-y-4">
                                    <div className="flex items-center justify-between">
                                        <h3 className="text-accent-pink font-semibold">Recent Searches</h3>
                                        <button onClick={handleClearAll} className="text-xs text-white/40 hover:text-white transition-colors">Clear All</button>
                                    </div>

                                    <div className="space-y-2">
                                        {/* History terms/songs logic... omitted for brevity, keeping existing structure via map */}
                                        {historyTerms.map((term, index) => (
                                            <div key={`term-${index}`} className="group relative">
                                                <button
                                                    onClick={() => {
                                                        const match = allSongs.find(s => s.title.toLowerCase() === term.toLowerCase());
                                                        if (match) { handleSongSelect(match); }
                                                        else setQuery(term);
                                                    }}
                                                    className="w-full bg-white/5 hover:bg-white/10 p-3 rounded-xl flex items-center gap-4 text-left transition-colors pr-12 border border-white/5"
                                                >
                                                    <div className="w-10 h-10 rounded-lg bg-white/5 flex items-center justify-center">
                                                        <Clock size={20} className="text-white/40" />
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <span className="text-lg text-white/80">{term}</span>
                                                    </div>
                                                </button>
                                                <button onClick={(e) => handleRemove(e, term)} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-white/20 hover:text-white hover:bg-white/10 rounded-full"><X size={18} /></button>
                                            </div>
                                        ))}
                                        {historySongs.map((song, index) => (
                                            <div key={`song-${index}`} className="group relative">
                                                <button
                                                    onClick={() => handleSongSelect(song)}
                                                    className="w-full bg-white/5 hover:bg-white/10 p-3 rounded-xl flex items-center gap-4 text-left transition-colors pr-12 border border-white/5"
                                                >
                                                    <div className="w-10 h-10 rounded-lg bg-accent-violet/20 flex items-center justify-center text-sm font-bold text-accent-violet shadow-[0_0_15px_rgba(139,92,246,0.3)]">
                                                        {song.number}
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <h4 className="text-white font-medium truncate text-lg">{song.title}</h4>
                                                        <p className="text-sm truncate mt-1">
                                                            <span className={`px-2 py-0.5 rounded-md text-[10px] font-medium tracking-wide ${getCategoryStyle(song.category)}`}>
                                                                {getCategoryLabel(song.category)}
                                                            </span>
                                                        </p>
                                                    </div>
                                                </button>
                                                <button onClick={(e) => handleRemove(e, song)} className="absolute right-3 top-1/2 -translate-y-1/2 p-2 text-white/20 hover:text-white hover:bg-white/10 rounded-full"><X size={18} /></button>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                        </div>
                    )}
                </div>
            </div>

            {/* Custom Deep Search Modal */}
            {showPowerModal && (
                <div className="fixed top-0 left-0 w-[100vw] h-[100dvh] z-[9999] flex items-center justify-center p-4" style={{ position: 'fixed' }}>
                    <div className="absolute inset-0 bg-black/70 backdrop-blur-md" onClick={() => setShowPowerModal(false)}></div>
                    <div className="bg-[#151520] border border-white/10 p-6 rounded-3xl shadow-2xl relative z-10 max-w-xs w-full animate-fade-in-up ring-1 ring-white/5">
                        <div className="w-14 h-14 bg-white/5 rounded-full flex items-center justify-center mb-5 mx-auto border border-white/10">
                            <Zap size={28} className="text-accent-violet" />
                        </div>
                        <h3 className="text-white text-[1.35rem] font-bold text-center mb-2">Deep Search</h3>
                        <p className="text-white/60 text-center text-[13px] mb-6 leading-relaxed px-2">
                            Deep search helps find songs even if words are misspelled. However, it uses more battery power and you may feel a slight lag when typing.
                        </p>
                        
                        <div className="flex justify-center mb-6">
                            <label className="flex items-center gap-2.5 cursor-pointer group select-none">
                                <div className="relative flex items-center justify-center">
                                    <input 
                                        type="checkbox" 
                                        defaultChecked={localStorage.getItem('church_songs_hide_power_modal') === 'true'}
                                        className="peer sr-only"
                                        onChange={(e) => {
                                            if (e.target.checked) {
                                                localStorage.setItem('church_songs_hide_power_modal', 'true');
                                            } else {
                                                localStorage.removeItem('church_songs_hide_power_modal');
                                            }
                                        }}
                                    />
                                    <div className="w-4 h-4 rounded-[4px] border border-white/20 bg-white/5 peer-checked:bg-accent-violet peer-checked:border-accent-violet transition-all"></div>
                                    <svg className="absolute w-3 h-3 text-text-on-accent scale-0 peer-checked:scale-100 transition-transform duration-200 pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="3">
                                        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                    </svg>
                                </div>
                                <span className="text-white/60 text-[13px] group-hover:text-white/90 transition-colors">Don't show this again</span>
                            </label>
                        </div>

                        <div className="flex flex-col gap-3">
                            <button
                                onClick={() => {
                                    setIsPowerSearchEnabled(true);
                                    setShowPowerModal(false);
                                }}
                                className="w-full py-3.5 px-4 rounded-xl font-bold text-text-on-accent bg-accent-violet hover:bg-accent-violet/90 transition-all active:scale-95"
                            >
                                Enable Deep Search
                            </button>
                            <button
                                onClick={() => setShowPowerModal(false)}
                                className="w-full py-3 px-4 rounded-xl font-semibold text-white/50 hover:text-white hover:bg-white/5 transition-colors active:scale-95"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default Search;
