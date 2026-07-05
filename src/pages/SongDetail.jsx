import React, { useState, useEffect, useRef } from 'react';
import { ArrowLeft, Heart, Music2, Type, MoreVertical, X, Share2, Youtube, SkipBack, SkipForward, Play, Plus, Home, Download, Search, Image, Languages, Globe, Edit, Trash2, FileText, ChevronRight } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import { exportAsImage } from '../utils/downloadUtils';
import Toast from '../components/Toast';
import StickyNotesModal from '../components/StickyNotesModal';

const SongDetail = ({ song, onBack, isFavorite, onToggleFavorite, playlists = [], onCreatePlaylist, onAddToSpecificPlaylist, songList = [], onNavigate, onHome, fontSize = 20, onFontSizeChange, lowPowerMode = false, onEditCustomSong, onDeleteCustomSong }) => {
    const [showMenu, setShowMenu] = useState(false);
    const [showAppearance, setShowAppearance] = useState(false); // Font/Theme toggle
    const [showShareModal, setShowShareModal] = useState(false);
    const categoryKey = song?.category?.toLowerCase().replace(/\s+/g, '_') || 'default';
    const storageKey = `church_songs_lang_pref_${categoryKey}`;

    const [showRomanized, setShowRomanized] = useState(() => {
        const saved = localStorage.getItem(storageKey);
        if (saved !== null) {
            return saved === 'true';
        }
        // Default to false (Primary language) for all categories
        return false;
    });

    useEffect(() => {
        localStorage.setItem(storageKey, showRomanized);
    }, [showRomanized, storageKey]);

    // const [showAudio, setShowAudio] = useState(false); // Removed for now
    // const [isPlaying, setIsPlaying] = useState(false); // Removed for now
    const [toast, setToast] = useState(null);

    // Playlist Modal State
    const [showPlaylistModal, setShowPlaylistModal] = useState(false);
    const [newPlaylistName, setNewPlaylistName] = useState("");
    const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);

    // Notes State
    const [showNotesModal, setShowNotesModal] = useState(false);
    const [hasNotes, setHasNotes] = useState(false);


    // Scroll detection for immersive header
    const [scrolled, setScrolled] = useState(false);
    const contentRef = useRef(null);
    const songRef = useRef(null);

    const handleScroll = (e) => {
        setScrolled(e.target.scrollTop > 40);
    };

    // Pinch to Zoom
    const [pinchDistance, setPinchDistance] = useState(null);

    const handleTouchStart = (e) => {
        if (e.touches.length === 2) {
            const d = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            setPinchDistance(d);
        }
    };

    const handleTouchMove = (e) => {
        if (e.touches.length === 2 && pinchDistance !== null) {
            e.preventDefault(); // Prevent native browser zoom
            const d = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );

            const delta = d - pinchDistance;

            // Sensitivity threshold
            if (Math.abs(delta) > 10) {
                if (delta > 0) {
                    onFontSizeChange(prev => Math.min(prev + 1, 42));
                } else {
                    onFontSizeChange(prev => Math.max(prev - 1, 16));
                }
                setPinchDistance(d); // Update reference distance
            }
        }
    };

    const handleTouchEnd = () => {
        setPinchDistance(null);
    };

    // Navigation logic
    const defaultSong = { number: "0", title: "Song", lyrics: "Loading..." };
    const displaySong = (song && song.lyrics) ? song : defaultSong;

    // Check if song has notes
    useEffect(() => {
        const allData = JSON.parse(localStorage.getItem('song_sticky_notes') || '{}');
        const songNotes = allData[displaySong.id] || [];
        setHasNotes(songNotes.length > 0);
    }, [displaySong.id, showNotesModal]);
    const currentIndex = songList.findIndex(s => s.id === displaySong.id);
    const hasNext = currentIndex !== -1 && currentIndex < songList.length - 1;
    const hasPrev = currentIndex !== -1 && currentIndex > 0;

    const handleNext = () => { if (hasNext) onNavigate(songList[currentIndex + 1], songList); };
    const handlePrev = () => { if (hasPrev) onNavigate(songList[currentIndex - 1], songList); };

    const handleYouTubeSearch = () => {
        const query = encodeURIComponent(`${displaySong.title} Christian song lyrics`);
        window.open(`https://www.youtube.com/results?search_query=${query}`, '_blank');
    };

    const handleDownloadImage = async (share = false) => {
        setShowMenu(false);
        if (songRef.current) {
            const result = await exportAsImage(songRef.current, displaySong.title, share);
            if (result) {
                setToast({
                    message: result.message,
                    type: result.success ? 'success' : 'error'
                });
            }
        }
    };

    const handleShareText = async () => {
        setShowMenu(false);
        try {
            const { Share } = await import('@capacitor/share');

            let lyricsText = '';
            if (typeof currentLyrics === 'string') {
                lyricsText = currentLyrics;
            } else if (Array.isArray(currentLyrics)) {
                lyricsText = currentLyrics.map(section => {
                    const header = section.type === 'verse' ? `Verse ${section.number}` : 'Chorus';
                    const lines = Array.isArray(section.lines) ? section.lines.join('\n') : section.lines;
                    return `[${header}]\n${lines}`;
                }).join('\n\n');
            } else if (currentLyrics) {
                lyricsText = Object.entries(currentLyrics)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([verse, text]) => `[${verse}]\n${text}`)
                    .join('\n\n');
            }

            const shareText = `${displaySong.title}\n\n${lyricsText}\n\nShared via Faith Companion`;

            await Share.share({
                title: displaySong.title,
                text: shareText,
                dialogTitle: 'Share Song Lyrics',
            });
        } catch (error) {
            console.error('Error sharing text:', error);
            setToast({ message: "Failed to share lyrics", type: 'error' });
        }
    };

    const handleCreateAndAdd = () => {
        if (!newPlaylistName.trim()) return;
        const newId = onCreatePlaylist(newPlaylistName);
        onAddToSpecificPlaylist(newId, displaySong);
        setNewPlaylistName("");
        setIsCreatingPlaylist(false);
        setShowPlaylistModal(false);
        setShowMenu(false);
    };

    const [showSearch, setShowSearch] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');

    // Scroll to top when song changes
    useEffect(() => {
        if (contentRef.current) {
            contentRef.current.scrollTop = 0;
        }
        setScrolled(false);
    }, [displaySong.id]);

    // Intercept Android back button for inner modals (close layer by layer)
    useEffect(() => {
        const handleBack = (e) => {
            if (showShareModal) {
                setShowShareModal(false);
                e.preventDefault();
            } else if (showPlaylistModal) {
                setShowPlaylistModal(false);
                e.preventDefault();
            } else if (showSearch) {
                setShowSearch(false);
                e.preventDefault();
            } else if (showMenu) {
                setShowMenu(false);
                e.preventDefault();
            } else if (showAppearance) {
                setShowAppearance(false);
                e.preventDefault();
            } else if (showNotesModal) {
                setShowNotesModal(false);
                e.preventDefault();
            }
        };

        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [showShareModal, showPlaylistModal, showSearch, showMenu, showAppearance, showNotesModal]);

    // Search Logic
    const filteredSongs = React.useMemo(() => {
        if (!searchQuery) return [];
        // Remove punctuation and extra spaces for matching
        const normalize = (text) => text.toLowerCase().replace(/[.,!?;:'"()]/g, '').replace(/\s+/g, ' ').trim();
        const query = normalize(searchQuery);
        return songList.filter(s =>
            normalize(s.title).includes(query) ||
            String(s.number).includes(query) ||
            (s.lyrics && typeof s.lyrics === 'string' && normalize(s.lyrics).includes(query)) ||
            (s.romanizedTitle && typeof s.romanizedTitle === 'string' && normalize(s.romanizedTitle).includes(query)) ||
            (s.romanizedLyrics && typeof s.romanizedLyrics === 'string' && normalize(s.romanizedLyrics).includes(query)) ||
            (s.teluguLyrics && typeof s.teluguLyrics === 'string' && normalize(s.teluguLyrics).includes(query))
        ).slice(0, 50); // Limit results for performance
    }, [songList, searchQuery]);

    // Format lyrics logic
    const currentLyrics = showRomanized
        ? (displaySong.romanizedLyrics || displaySong.teluguLyrics || displaySong.lyrics)
        : displaySong.lyrics;


    return (
        <div className="fixed inset-0 bg-bg-dark z-[100] animate-fade-in flex flex-col h-screen">
            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}
            {/* ... (Header and Background remain same) ... */}

            {/* Dynamic Background Mesh */}
            <div className="absolute top-[-20%] right-[-10%] w-[600px] h-[600px] bg-accent-violet/15 rounded-full blur-[120px] pointer-events-none" />
            <div className="absolute bottom-[-10%] left-[-20%] w-[500px] h-[500px] bg-accent-blue/10 rounded-full blur-[100px] pointer-events-none" />

            {/* Top Navigation Protector to hide scrolling text above the dynamic island pill */}
            <div
                className={`fixed top-0 left-0 right-0 z-[49] bg-bg-dark pointer-events-none transition-opacity duration-500 ${scrolled ? 'opacity-100' : 'opacity-0'}`}
                style={{ height: 'calc(env(safe-area-inset-top, 0px) + 0.6rem)' }}
            />

            {/* Immersive Glass Header - Dynamic Island Style */}
            <header className={`fixed z-50 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${scrolled
                ? 'left-2 right-2'
                : 'left-0 right-0'
                }`} style={{
                    top: scrolled ? 'calc(env(safe-area-inset-top, 0px) + 0.5rem)' : '0px',
                    paddingTop: scrolled ? '0.625rem' : 'calc(1rem + env(safe-area-inset-top, 0px))',
                    paddingBottom: scrolled ? '0.625rem' : '1rem'
                }}>
                {/* Separated background to prevent backdrop-filter from creating a containing block for fixed overlays */}
                <div className={`absolute inset-0 transition-all duration-500 -z-10 ${scrolled ? 'bg-[#0f1016]/80 backdrop-blur-3xl shadow-2xl rounded-[2rem]' : 'bg-transparent'}`} />

                <div className={`px-4 flex items-center justify-between transition-all duration-500 ${scrolled ? 'px-2' : 'px-5'}`}>
                    {/* Left: Back */}
                    <button
                        onClick={onBack}
                        className="w-10 h-10 rounded-full flex items-center justify-center transition-all bg-black/20 hover:bg-black/30 backdrop-blur-md border border-white/5 active:scale-95"
                    >
                        <ArrowLeft size={20} className="text-white" />
                    </button>

                    {/* Center: Title Fade In */}
                    <h1 className={`text-sm font-bold text-white/90 transition-all duration-500 font-serif ${scrolled ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2'} truncate flex-1 text-center mx-4`}>
                        {showRomanized ? (displaySong.romanizedTitle || displaySong.title) : displaySong.title}
                    </h1>

                    {/* Right: Actions */}
                    <div className="flex items-center gap-3">
                        {/* Appearance Toggle */}
                        <div className="static">
                            <button
                                onClick={() => setShowAppearance(!showAppearance)}
                                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all bg-black/20 hover:bg-black/30 backdrop-blur-md border border-white/5 active:scale-95 ${showAppearance ? 'ring-2 ring-accent-violet' : ''}`}
                            >
                                <Type size={18} className="text-white" />
                            </button>

                            {/* Glass Popover for Appearance - Fixed & Centered */}
                            {showAppearance && (
                                <>
                                    <div className="fixed inset-0 z-40" onClick={() => setShowAppearance(false)} />
                                    <div className="fixed top-20 left-1/2 -translate-x-1/2 w-[90%] max-w-sm p-4 rounded-2xl bg-[#1a1a1a]/95 backdrop-blur-xl border border-white/10 shadow-2xl animate-fade-in-up z-50">
                                        <div className="flex justify-between items-center mb-4">
                                            <span className="text-xs font-bold text-muted uppercase tracking-wider">Text Size</span>
                                            <span className="text-xs font-mono text-white bg-white/10 px-2 py-0.5 rounded">{fontSize}px</span>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <span className="text-sm text-muted">A</span>
                                            <input
                                                type="range"
                                                min="16"
                                                max="42"
                                                value={fontSize}
                                                onChange={(e) => onFontSizeChange(parseInt(e.target.value))}
                                                className="flex-1 h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-accent-violet hover:accent-accent-pink transition-all"
                                            />
                                            <span className="text-lg text-white font-serif">A</span>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>



                        {/* Dynamic Action Icons */}
                        {(displaySong.romanizedLyrics || displaySong.teluguLyrics) ? (
                            <button
                                onClick={() => setShowRomanized(!showRomanized)}
                                className={`h-10 px-3 rounded-full flex items-center justify-center gap-1.5 transition-all bg-black/20 hover:bg-black/30 backdrop-blur-md border border-white/5 active:scale-95 ${showRomanized ? 'border-accent-pink bg-accent-pink/10 shadow-[0_0_10px_rgba(2ec4b6,0.2)]' : ''}`}
                                title={showRomanized ? "Show Main Lyrics" : "Translate Lyrics"}
                            >
                                {showRomanized ? (
                                    <>
                                        <Globe size={14} className="text-accent-pink" />
                                        <span className="font-bold text-[13px] text-accent-pink">En</span>
                                    </>
                                ) : (
                                    <>
                                        <Globe size={14} className="text-white" />
                                        <span className="font-bold text-[13px] text-white">తె</span>
                                    </>
                                )}
                            </button>
                        ) : (
                            <button
                                onClick={() => setShowShareModal(true)}
                                className="w-10 h-10 rounded-full flex items-center justify-center transition-all bg-black/20 hover:bg-black/30 backdrop-blur-md border border-white/5 active:scale-95"
                                title="Share Song"
                            >
                                <Share2 size={18} className="text-white" />
                            </button>
                        )}

                        {/* More Options Menu */}
                        <div className="relative">
                            <button
                                onClick={() => setShowMenu(!showMenu)}
                                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all bg-black/20 hover:bg-black/30 backdrop-blur-md border border-white/5 active:scale-95 ${showMenu ? 'bg-white/10' : ''}`}
                            >
                                <MoreVertical size={18} className="text-white" />
                            </button>

                            {showMenu && (
                                <>
                                    <div className="fixed inset-0 z-40" onClick={() => setShowMenu(false)} />
                                    <div className="absolute top-12 right-0 w-48 py-2 rounded-xl bg-[#1a1a1a]/95 backdrop-blur-xl border border-white/10 shadow-2xl animate-fade-in-up z-50 origin-top-right">
                                        <button
                                            onClick={() => {
                                                setShowNotesModal(true);
                                                setShowMenu(false);
                                            }}
                                            className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors text-left"
                                        >
                                            <FileText size={16} className="text-accent-violet" />
                                            <span className="text-sm font-medium text-white">Notes</span>
                                        </button>
                                        <button
                                            onClick={() => {
                                                setShowPlaylistModal(true);
                                                setShowMenu(false);
                                            }}
                                            className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors text-left border-t border-white/5"
                                        >
                                            <Music2 size={16} className="text-accent-violet" />
                                            <span className="text-sm font-medium text-white">Add to Playlist</span>
                                        </button>
                                        {(displaySong.romanizedLyrics || displaySong.teluguLyrics) && (
                                            <button
                                                onClick={() => {
                                                    setShowShareModal(true);
                                                    setShowMenu(false);
                                                }}
                                                className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors text-left border-t border-white/5"
                                            >
                                                <Share2 size={16} className="text-accent-violet" />
                                                <span className="text-sm font-medium text-white">Share Song</span>
                                            </button>
                                        )}
                                        {displaySong.isCustom && (
                                            <>
                                                <button
                                                    onClick={() => {
                                                        setShowMenu(false);
                                                        onEditCustomSong?.(displaySong);
                                                    }}
                                                    className="w-full px-4 py-3 flex items-center gap-3 hover:bg-white/5 transition-colors text-left border-t border-white/5"
                                                >
                                                    <Edit size={16} className="text-accent-violet" />
                                                    <span className="text-sm font-medium text-white">Edit Song</span>
                                                </button>
                                                <button
                                                    onClick={() => {
                                                        setShowMenu(false);
                                                        onDeleteCustomSong?.(displaySong);
                                                    }}
                                                    className="w-full px-4 py-3 flex items-center gap-3 hover:bg-red-500/10 transition-colors text-left border-t border-white/5"
                                                >
                                                    <Trash2 size={16} className="text-red-500" />
                                                    <span className="text-sm font-medium text-red-500">Delete Song</span>
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            </header>

            {/* Content Scroll Area */}
            <div
                className="flex-1 overflow-y-auto"
                ref={contentRef}
                onScroll={handleScroll}
                onTouchStart={handleTouchStart}
                onTouchMove={handleTouchMove}
                onTouchEnd={handleTouchEnd}
            >
                <div className="pb-40 px-6 max-w-2xl mx-auto" style={{ paddingTop: 'calc(7rem + env(safe-area-inset-top, 0px))' }} ref={songRef}>
                    <div className="mb-10 animate-fade-in text-center flex flex-col items-center">
                        {/* Category badge + number — themed, low-power aware */}
                        {(() => {
                            const categoryName = CATEGORIES.find(c => c.id.toLowerCase() === (displaySong.category || '').toLowerCase())?.name || displaySong.category;
                            const isNonLatin = /[^\u0000-\u007F]/.test(categoryName);
                            return (
                                <div className="flex items-center gap-2 mb-6">
                                    <span
                                        className={`text-xs font-bold px-4 py-1.5 rounded-full transition-all ${isNonLatin ? 'tracking-normal' : 'uppercase tracking-[0.2em]'} ${lowPowerMode
                                            ? 'border border-white/40 text-white/80'
                                            : 'bg-accent-violet text-white'
                                            }`}
                                        style={!lowPowerMode ? { boxShadow: '0 2px 8px color-mix(in srgb, var(--accent-primary) 30%, transparent)' } : {}}
                                    >
                                        {categoryName}
                                    </span>
                                    <span className={`text-xs font-bold ${lowPowerMode ? 'text-white/60' : 'text-accent-violet/50'}`}>#{displaySong.number}</span>
                                </div>
                            );
                        })()}

                        {/* Song title — large and prominent */}
                        <h2 className="text-[28px] font-bold text-white font-serif leading-snug text-center max-w-[90%] mx-auto pb-8 border-b border-white/15">
                            {showRomanized ? (displaySong.romanizedTitle || displaySong.title) : displaySong.title}
                        </h2>
                    </div>

                    <div
                        className="text-white/80 leading-[1.6] transition-all duration-300 lyrics-container whitespace-pre-wrap font-medium text-center"
                        style={{
                            fontSize: `${fontSize}px`,
                            textShadow: '0 1px 2px rgba(0,0,0,0.1)'
                        }}
                    >
                        {typeof currentLyrics === 'string'
                            ? currentLyrics.split(/\n\s*\n/).map((stanza, idx) => {
                                let text = stanza.trim();
                                const isChorus = text.startsWith('[Chorus]');
                                if (isChorus) {
                                    text = text.replace(/^\[Chorus\]\n?/i, '').trim();
                                }
                                return (
                                    <div key={idx} className={`mb-8 ${isChorus ? 'italic text-white/95 bg-white/5 rounded-2xl p-4' : ''}`}>
                                        <div>
                                            {text}
                                        </div>
                                    </div>
                                );
                            })
                            : Array.isArray(currentLyrics)
                                ? currentLyrics.map((section, idx) => (
                                    <div key={idx} className={`mb-8 ${section.type === 'chorus' ? 'bg-white/5 rounded-2xl p-4 italic text-white/95' : ''}`}>
                                        <div className={`text-[10px] uppercase tracking-[0.2em] font-bold mb-2 ${section.type === 'chorus' ? 'text-white/40' : 'text-accent-violet/60'}`}>
                                            {section.type === 'verse' ? `Verse ${section.number}` : 'Chorus'}
                                        </div>
                                        <div className="px-2">
                                            {Array.isArray(section.lines)
                                                ? section.lines.map((line, i) => <p key={i} className="mb-1">{line}</p>)
                                                : section.lines}
                                        </div>
                                    </div>
                                ))
                                : currentLyrics && Object.entries(currentLyrics)
                                    .sort(([a], [b]) => a.localeCompare(b))
                                    .map(([verse, text]) => (
                                        <div key={verse} className="mb-8">
                                            <div className="text-[10px] uppercase tracking-[0.2em] font-bold text-accent-violet/60 mb-2">{verse}</div>
                                            <div className="px-4">{text}</div>
                                        </div>
                                    ))
                        }
                    </div>

                    <div className="mt-20 pt-8 border-t border-white/15 text-center">
                        <p className="text-white/20 text-[10px] uppercase tracking-widest font-bold">God Bless You</p>
                    </div>
                </div>
            </div>

            {/* Navigation Bar Protector (for Pixel transparent 3-button nav) */}
            <div
                className="fixed bottom-0 left-0 right-0 z-[49] bg-bg-dark/90 backdrop-blur-md pointer-events-none"
                style={{ height: 'env(safe-area-inset-bottom, 0px)' }}
            />

            {/* Bottom Navigation Control (Sticky) */}
            <div className="fixed bottom-0 left-0 right-0 z-50" style={{ padding: '1rem', paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}>
                <div className="card-glass flex items-center justify-between h-16 px-4 bg-[#1a1b26]/90 backdrop-blur-2xl border border-white/10 shadow-2xl gap-2">
                    <button
                        onClick={handlePrev}
                        disabled={!hasPrev}
                        className={`w-10 h-full flex flex-col items-center justify-center transition-all ${hasPrev ? 'text-white active:scale-95' : 'text-white/20 cursor-not-allowed'}`}
                    >
                        <SkipBack size={20} />
                    </button>

                    {/* Home & Search Center Group */}
                    <div className="flex-1 flex justify-center gap-3">
                        <button
                            onClick={() => { setShowSearch(true); setSearchQuery(''); }}
                            className="w-10 h-10 rounded-full bg-white/5 border border-white/10 flex items-center justify-center active:scale-95 transition-all group hover:bg-white/10"
                            title="Search"
                        >
                            <Search size={18} className="text-white/60 group-hover:text-white" />
                        </button>

                        <div className="flex items-center gap-1 bg-white/5 rounded-2xl border border-white/5 px-2 py-1.5 h-10">
                            <button
                                onClick={handleYouTubeSearch}
                                className="w-10 h-full flex items-center justify-center group"
                                title="Watch on YouTube"
                            >
                                <Youtube size={18} className="text-white/80 group-hover:text-red-500 transition-colors" />
                            </button>
                            <div className="w-[1px] h-5 bg-white/10 mx-1" />
                            <button
                                onClick={onToggleFavorite}
                                className="w-10 h-full flex items-center justify-center group"
                                title={isFavorite ? "Remove from Favorites" : "Add to Favorites"}
                            >
                                <Heart size={18} className={`transition-transform ${isFavorite ? "text-red-500 fill-red-500 scale-110" : "text-white/80 group-hover:text-red-400"}`} />
                            </button>
                        </div>

                        <button
                            onClick={onHome}
                            className="w-10 h-10 rounded-full bg-gradient-to-b from-accent-violet/20 to-accent-violet/10 border border-white/10 flex items-center justify-center shadow-[0_0_15px_rgba(139,92,246,0.15)] active:scale-95 transition-all group hover:border-accent-violet/30"
                            title="Go Home"
                        >
                            <Home size={18} className="text-white/90 group-hover:text-white" />
                        </button>
                    </div>

                    <button
                        onClick={handleNext}
                        disabled={!hasNext}
                        className={`w-10 h-full flex flex-col items-center justify-center transition-all ${hasNext ? 'text-white active:scale-95' : 'text-white/20 cursor-not-allowed'}`}
                    >
                        <SkipForward size={20} />
                    </button>
                </div>
            </div>

            {/* Share Bottom Sheet */}
            {showShareModal && (
                <>
                    <div
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100] animate-fade-in"
                        onClick={() => setShowShareModal(false)}
                    />
                    <div className="fixed bottom-0 left-0 right-0 bg-[#1a1a1a] rounded-t-[32px] z-[101] animate-slide-up pb-8 px-6 pt-4 border-t border-white/10 shadow-2xl" style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom, 0px))' }}>
                        <div className="w-12 h-1.5 bg-white/20 rounded-full mx-auto mb-6" />
                        <h3 className="text-xl font-bold text-white mb-6">Share song</h3>

                        <div className="space-y-3">
                            <button
                                onClick={() => {
                                    handleShareText();
                                    setShowShareModal(false);
                                }}
                                className="w-full flex items-center p-3 rounded-2xl hover:bg-white/5 transition-colors text-left border border-transparent hover:border-white/5 group"
                            >
                                <div className="w-12 h-12 bg-accent-violet/10 rounded-xl flex items-center justify-center mr-4 shrink-0 border border-accent-violet/20 group-hover:bg-accent-violet/20 transition-colors">
                                    <Type size={20} className="text-accent-violet" />
                                </div>
                                <div className="flex-1">
                                    <div className="font-bold text-white text-[15px] mb-0.5">Text only</div>
                                    <div className="text-[11px] text-white/50">Share lyrics as text.</div>
                                </div>
                                <ChevronRight size={18} className="text-white/30 ml-2 group-hover:text-white/50 transition-colors" />
                            </button>

                            <button
                                onClick={() => {
                                    handleDownloadImage(true); // share = true
                                    setShowShareModal(false);
                                }}
                                className="w-full flex items-center p-3 rounded-2xl hover:bg-white/5 transition-colors text-left border border-transparent hover:border-white/5 group relative"
                            >
                                <div className="w-12 h-12 bg-accent-blue/10 rounded-xl flex items-center justify-center mr-4 shrink-0 border border-accent-blue/20 group-hover:bg-accent-blue/20 transition-colors">
                                    <Image size={20} className="text-accent-blue" />
                                </div>
                                <div className="flex-1">
                                    <div className="font-bold text-white text-[15px] mb-0.5">Image</div>
                                    <div className="text-[11px] text-white/50">Share lyrics as an image.</div>
                                </div>
                                <div
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleDownloadImage(false); // share = false (just download)
                                        setShowShareModal(false);
                                    }}
                                    className="p-2 -mr-1 rounded-full hover:bg-white/10 transition-colors cursor-pointer"
                                >
                                    <Download size={16} className="text-accent-blue mx-1" />
                                </div>
                                <ChevronRight size={18} className="text-white/30 ml-1 group-hover:text-white/50 transition-colors" />
                            </button>


                        </div>
                    </div>
                </>
            )}

            {/* Quick Search Modal */}
            {showSearch && (
                <div className="fixed inset-0 z-[60] flex items-start justify-center pt-20 px-4">
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setShowSearch(false)} />
                    <div className="relative w-full max-w-md bg-[#1e1e2e] border border-white/10 rounded-2xl shadow-2xl overflow-hidden animate-fade-in-up flex flex-col max-h-[60vh]">
                        <div className="p-4 border-b border-white/5 flex gap-3 items-center">
                            <Search size={20} className="text-white/40" />
                            <input
                                type="text"
                                autoFocus
                                placeholder="Jump to song..."
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                className="flex-1 bg-transparent text-white placeholder-white/30 focus:outline-none text-lg font-medium"
                            />
                            <button onClick={() => setShowSearch(false)} className="p-1 rounded-full bg-white/5 hover:bg-white/10 text-white/60"><X size={18} /></button>
                        </div>
                        <div className="flex-1 overflow-y-auto custom-scrollbar p-2">
                            {filteredSongs.length > 0 ? (
                                filteredSongs.map(s => (
                                    <button
                                        key={s.id}
                                        onClick={() => {
                                            onNavigate(s, songList); // Navigate within existing context
                                            setShowSearch(false);
                                        }}
                                        className="w-full flex items-center gap-4 p-3 hover:bg-white/5 rounded-xl transition-colors text-left group"
                                    >
                                        <span className="w-8 text-center text-accent-violet font-bold text-sm bg-accent-violet/10 py-1 rounded-md">{s.number}</span>
                                        <span className="flex-1 text-white/90 truncate font-medium group-hover:text-white">{s.title}</span>
                                    </button>
                                ))
                            ) : searchQuery ? (
                                <div className="text-center py-8 text-white/30">No matches found</div>
                            ) : (
                                <div className="text-center py-8 text-white/30 text-sm">Type a number or title</div>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {/* Notes Sidebar Indicator */}
            {hasNotes && !showNotesModal && (
                <div
                    onClick={() => setShowNotesModal(true)}
                    className="fixed right-0 top-1/2 -translate-y-1/2 z-[40] bg-accent-violet/10 backdrop-blur-md border border-r-0 border-accent-violet/20 p-3 rounded-l-2xl shadow-lg cursor-pointer hover:bg-accent-violet/20 transition-all group animate-fade-in flex items-center justify-center"
                >
                    <FileText size={20} className="text-accent-violet group-hover:scale-110 transition-transform" />
                </div>
            )}

            {/* Playlist Modal (Existing) */}
            {showPlaylistModal && (
                <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity" onClick={() => setShowPlaylistModal(false)} />
                    <div className="relative w-full max-w-sm mx-auto bg-gradient-to-b from-[#1a1a2e]/80 to-[#0f1016]/90 backdrop-blur-xl border-t sm:border border-white/20 sm:rounded-3xl p-6 shadow-[0_8px_32px_0_rgba(0,0,0,0.36)] animate-fade-in-up ring-1 ring-white/10">
                        <div className="flex justify-between items-center mb-6">
                            <h3 className="text-lg font-bold text-white font-serif tracking-wide">Add to Playlist</h3>
                            <button onClick={() => setShowPlaylistModal(false)} className="bg-white/5 hover:bg-white/10 p-2 rounded-full transition-colors backdrop-blur-md border border-white/5"><X size={18} className="text-white/80" /></button>
                        </div>

                        <div className="space-y-3 max-h-[40vh] overflow-y-auto mb-6 custom-scrollbar pr-2">
                            {playlists.length === 0 ? (
                                <div className="text-center py-8 px-4 rounded-2xl bg-white/5 border border-white/5 border-dashed">
                                    <Music2 size={32} className="mx-auto text-white/20 mb-3" />
                                    <p className="text-white/50 text-sm">No playlists yet</p>
                                </div>
                            ) : (
                                playlists.map(pl => (
                                    <button
                                        key={pl.id}
                                        onClick={() => {
                                            onAddToSpecificPlaylist(pl.id, displaySong);
                                            setShowPlaylistModal(false);
                                            setShowMenu(false);
                                        }}
                                        className="w-full p-3 rounded-2xl bg-gradient-to-r from-white/5 to-white/[0.02] hover:from-white/10 hover:to-white/5 border border-white/5 flex items-center gap-4 transition-all group active:scale-[0.98]"
                                    >
                                        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500/20 to-purple-500/20 flex items-center justify-center group-hover:from-indigo-500/30 group-hover:to-purple-500/30 border border-white/5 shadow-inner">
                                            <Music2 size={20} className="text-indigo-300 drop-shadow-sm" />
                                        </div>
                                        <div className="text-left">
                                            <p className="text-white font-semibold text-sm tracking-wide group-hover:text-indigo-200 transition-colors">{pl.name}</p>
                                            <p className="text-[11px] text-white/40 font-medium">{pl.songs.length} songs</p>
                                        </div>
                                    </button>
                                ))
                            )}
                        </div>

                        {/* Create New Inline Form */}
                        <div className="pt-5 border-t border-white/10">
                            {isCreatingPlaylist ? (
                                <div className="flex gap-2 animate-fade-in">
                                    <input
                                        type="text"
                                        placeholder="Playlist name..."
                                        value={newPlaylistName}
                                        onChange={(e) => setNewPlaylistName(e.target.value)}
                                        className="flex-1 bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-sm text-white placeholder-white/30 focus:outline-none focus:border-accent-violet/50 focus:bg-black/40 transition-all"
                                        autoFocus
                                    />
                                    <button
                                        onClick={handleCreateAndAdd}
                                        className="bg-accent-violet hover:bg-accent-violet/80 text-text-on-accent px-5 rounded-xl text-sm font-bold shadow-lg shadow-accent-violet/20 transition-all active:scale-95"
                                    >
                                        Add
                                    </button>
                                </div>
                            ) : (
                                <button
                                    onClick={() => setIsCreatingPlaylist(true)}
                                    className="w-full py-3.5 border border-dashed border-white/10 rounded-xl text-white/60 hover:text-white hover:border-white/20 hover:bg-white/5 transition-all flex items-center justify-center gap-2 group active:scale-[0.99]"
                                >
                                    <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center group-hover:bg-accent-violet/20 transition-colors">
                                        <Plus size={14} className="group-hover:text-accent-violet" />
                                    </div>
                                    <span className="text-sm font-medium">Create New Playlist</span>
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* Notes Modal */}
            {showNotesModal && (
                <StickyNotesModal
                    songId={displaySong.id}
                    onClose={() => setShowNotesModal(false)}
                />
            )}
        </div >
    );

};

export default SongDetail;
