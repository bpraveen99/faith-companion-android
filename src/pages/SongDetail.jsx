import React, { useState, useEffect, useRef, useDeferredValue } from 'react';
import { ArrowLeft, ArrowUp, Heart, Music2, Type, MoreVertical, X, Share2, Youtube, SkipBack, SkipForward, Play, Pause, Plus, Home, Download, Search, Image, Languages, Globe, Edit, Trash2, FileText, ChevronRight, Presentation, RotateCcw, Flag } from 'lucide-react';
import { CATEGORIES } from '../data/categories';
import { exportAsImage } from '../utils/downloadUtils';
import Toast from '../components/Toast';
import StickyNotesModal from '../components/StickyNotesModal';
import { exportSongToPPTX } from '../utils/pptExport';
import Fuse from 'fuse.js';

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
        if (!window.YT) {
            const tag = document.createElement('script');
            tag.src = 'https://www.youtube.com/iframe_api';
            const firstScriptTag = document.getElementsByTagName('script')[0];
            if (firstScriptTag && firstScriptTag.parentNode) {
                firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
            } else {
                document.head.appendChild(tag);
            }
        }
    }, []);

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

    // Report State
    const [showReportModal, setShowReportModal] = useState(false);
    const [reportUrl, setReportUrl] = useState('');


    // Scroll detection for immersive header
    const [scrolled, setScrolled] = useState(false);
    const [showScrollTop, setShowScrollTop] = useState(false);
    const contentRef = useRef(null);
    const songRef = useRef(null);

    const handleScroll = (e) => {
        setScrolled(e.target.scrollTop > 40);
        setShowScrollTop(e.target.scrollTop > 200);
        if (typeof resetNavHideTimer === 'function') resetNavHideTimer();
    };

    const scrollToTop = () => {
        if (contentRef.current) {
            contentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
        }
    };

    // Pinch to Zoom
    const [pinchDistance, setPinchDistance] = useState(null);

    const handleTouchStart = (e) => {
        if (e.touches.length === 2) {
            if (typeof resetNavHideTimer === 'function') resetNavHideTimer();
            const d = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY
            );
            setPinchDistance(d);
        }
    };

    const handleTouchMove = (e) => {
        if (e.touches.length === 2 && pinchDistance !== null) {
            if (typeof resetNavHideTimer === 'function') resetNavHideTimer();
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

    const [showYouTubePlayer, setShowYouTubePlayer] = useState(false);
    const [isVideoVisible, setIsVideoVisible] = useState(true);
    const [isPlaying, setIsPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);
    const iframeRef = useRef(null);
    const playerRef = useRef(null);

    // Auto fade out state for media player
    const [playerIdle, setPlayerIdle] = useState(false);
    const idleTimerRef = useRef(null);

    const resetPlayerIdle = React.useCallback(() => {
        setPlayerIdle(false);
        if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
        if (showYouTubePlayer && displaySong?.youtube) {
            idleTimerRef.current = setTimeout(() => {
                setPlayerIdle(true);
            }, 4000); // Fade out after 4 seconds of no interaction
        }
    }, [showYouTubePlayer, displaySong]);

    useEffect(() => {
        resetPlayerIdle();
        return () => { if (idleTimerRef.current) clearTimeout(idleTimerRef.current); }
    }, [resetPlayerIdle]);


    // Reset player state when changing songs
    useEffect(() => {
        setProgress(0);
        setDuration(0);
        setIsPlaying(false);
    }, [displaySong?.id]);

    const youtubeEmbedUrl = React.useMemo(() => {
        const url = displaySong.youtube;
        if (!url) return '';
        let finalUrl = url;
        if (url.includes('youtube.com/embed/')) {
            finalUrl = url;
        } else {
            const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
            if (match) {
                finalUrl = `https://www.youtube.com/embed/${match[1]}?autoplay=1&`;
            } else if (url.length === 11 && /^[\w-]{11}$/.test(url)) {
                finalUrl = `https://www.youtube.com/embed/${url}?autoplay=1&`;
            }
        }
        if (!finalUrl.includes('enablejsapi=1')) {
            finalUrl += (finalUrl.endsWith('?') ? '' : '&') + 'enablejsapi=1';
        }
        return finalUrl;
    }, [displaySong.youtube]);

    const youtubeThumbnailUrl = React.useMemo(() => {
        const url = displaySong.youtube;
        if (!url) return '';
        const match = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=))([\w-]{11})/);
        const videoId = match ? match[1] : (url.length === 11 && /^[\w-]{11}$/.test(url) ? url : null);
        return videoId ? `https://img.youtube.com/vi/${videoId}/mqdefault.jpg` : '';
    }, [displaySong.youtube]);

    useEffect(() => {
        let interval;
        if (isPlaying && showYouTubePlayer) {
            interval = setInterval(() => {
                if (playerRef.current && playerRef.current.getCurrentTime && playerRef.current.getDuration) {
                    setProgress(playerRef.current.getCurrentTime());
                    setDuration(playerRef.current.getDuration());
                }
            }, 1000);
        } else if (!isPlaying && progress !== 0) {
            clearInterval(interval);
        }
        return () => clearInterval(interval);
    }, [isPlaying, showYouTubePlayer]);

    const handleSeek = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        if (playerRef.current && duration > 0) {
            const newTime = percent * duration;
            playerRef.current.seekTo(newTime, true);
            setProgress(newTime);
        }
    };

    const formatTime = (seconds) => {
        if (!seconds || isNaN(seconds)) return "0:00";
        const m = Math.floor(seconds / 60);
        const s = Math.floor(seconds % 60);
        return `${m}:${s < 10 ? '0' : ''}${s}`;
    };

    useEffect(() => {
        if (showYouTubePlayer && iframeRef.current) {
            let attempts = 0;
            const initPlayer = () => {
                if (window.YT && window.YT.Player && !playerRef.current) {
                    playerRef.current = new window.YT.Player(iframeRef.current, {
                        events: {
                            onReady: (event) => {
                                event.target.playVideo();
                            },
                            onStateChange: (event) => {
                                if (event.data === window.YT.PlayerState.PLAYING) {
                                    setIsPlaying(true);
                                } else if (event.data === window.YT.PlayerState.PAUSED || event.data === window.YT.PlayerState.ENDED) {
                                    setIsPlaying(false);
                                }
                            }
                        }
                    });
                } else if (!window.YT && attempts < 20) {
                    attempts++;
                    setTimeout(initPlayer, 500);
                }
            };
            initPlayer();
        } else {
            playerRef.current = null;
        }
    }, [showYouTubePlayer, youtubeEmbedUrl]);

    const getAdvancedSearchQuery = () => {
        let searchPhrase = displaySong.title;
        if (displaySong.lyrics && typeof displaySong.lyrics === 'string') {
            // Extract first two meaningful lines
            const lines = displaySong.lyrics
                .split('\n')
                .map(line => line.trim())
                .filter(line => line && !line.startsWith('[') && !line.toLowerCase().startsWith('chorus'));

            if (lines.length >= 2) {
                // Strip leading numbers like "1. ", "2)", etc.
                const cleanLine1 = lines[0].replace(/^\d+\s*[.)]?\s*/, '').trim();
                const cleanLine2 = lines[1].replace(/^\d+\s*[.)]?\s*/, '').trim();
                if (cleanLine1 && cleanLine2) {
                    searchPhrase = `${cleanLine1} ${cleanLine2}`;
                }
            } else if (lines.length === 1) {
                const cleanLine1 = lines[0].replace(/^\d+\s*[.)]?\s*/, '').trim();
                if (cleanLine1) searchPhrase = cleanLine1;
            }
        }
        return encodeURIComponent(`${searchPhrase} Christian song lyrics`);
    };

    const handleYouTubeSearch = () => {
        if (displaySong.youtube) {
            setShowYouTubePlayer(true);
            setIsVideoVisible(true);
            setIsPlaying(true);
            if (contentRef.current) {
                contentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
            }
        } else {
            window.open(`https://www.youtube.com/results?search_query=${getAdvancedSearchQuery()}`, '_blank');
        }
    };

    const togglePlayPause = () => {
        if (playerRef.current && playerRef.current.getPlayerState) {
            const state = playerRef.current.getPlayerState();
            if (state === 1) { // PLAYING
                playerRef.current.pauseVideo();
                setIsPlaying(false);
            } else {
                playerRef.current.playVideo();
                setIsPlaying(true);
            }
        } else if (iframeRef.current) {
            const func = isPlaying ? 'pauseVideo' : 'playVideo';
            iframeRef.current.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: [] }), '*');
            setIsPlaying(!isPlaying);
        }
    };

    const handleReportVideo = (e) => {
        e.stopPropagation();
        setShowReportModal(true);
        setReportUrl('');
    };

    const submitReport = async () => {
        import('../services/GoogleFormService').then(({ submitFeedback }) => {
            submitFeedback({
                email: '',
                issueType: 'Bug Report',
                description: `INCORRECT VIDEO REPORT\nSong: ${displaySong.title} (ID: ${displaySong.id})\nCurrent Video: ${displaySong.youtube}\nSuggested Video: ${reportUrl || 'None provided'}`
            });
        });
        setShowReportModal(false);
        setToast({ message: 'Report submitted. Thank you!', type: 'success' });
    };

    const skipBackward = () => {
        if (playerRef.current && playerRef.current.getCurrentTime) {
            const currentTime = playerRef.current.getCurrentTime();
            playerRef.current.seekTo(Math.max(0, currentTime - 10), true);
        }
    };

    const skipForward = () => {
        if (playerRef.current && playerRef.current.getCurrentTime && playerRef.current.getDuration) {
            const currentTime = playerRef.current.getCurrentTime();
            const duration = playerRef.current.getDuration();
            playerRef.current.seekTo(Math.min(duration, currentTime + 10), true);
        }
    };

    const replayVideo = () => {
        if (playerRef.current && playerRef.current.seekTo) {
            playerRef.current.seekTo(0, true);
            playerRef.current.playVideo();
            setIsPlaying(true);
        }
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

    const handleDownloadPPT = async () => {
        try {
            setToast({ message: "Generating Presentation...", type: 'info' });
            await exportSongToPPTX(displaySong);
            setToast({ message: "Presentation exported successfully!", type: 'success' });
        } catch (e) {
            console.error('Error generating PPT:', e);
            setToast({ message: "Failed to generate PowerPoint.", type: 'error' });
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

    const [isNavHidden, setIsNavHidden] = useState(false);
    const navHideTimerRef = useRef(null);

    const resetNavHideTimer = React.useCallback(() => {
        setIsNavHidden(false);
        if (navHideTimerRef.current) clearTimeout(navHideTimerRef.current);
        navHideTimerRef.current = setTimeout(() => {
            if (!showMenu && !showAppearance && !showShareModal && !showPlaylistModal && !showSearch && !showNotesModal && !showReportModal) {
                setIsNavHidden(true);
            }
        }, 3500);
    }, [showMenu, showAppearance, showShareModal, showPlaylistModal, showSearch, showNotesModal, showReportModal]);

    useEffect(() => {
        resetNavHideTimer();
        return () => { if (navHideTimerRef.current) clearTimeout(navHideTimerRef.current); }
    }, [resetNavHideTimer]);

    const handleScreenTap = (e) => {
        if (e.target.closest('button') || e.target.closest('input')) {
            resetNavHideTimer();
            return;
        }

        if (isNavHidden) {
            resetNavHideTimer();
        } else {
            setIsNavHidden(true);
            if (navHideTimerRef.current) clearTimeout(navHideTimerRef.current);
        }
    };

    // Scroll to top when song changes
    useEffect(() => {
        if (contentRef.current) {
            contentRef.current.scrollTop = 0;
        }
        setScrolled(false);
        setShowYouTubePlayer(false);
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
            } else if (showYouTubePlayer) {
                setShowYouTubePlayer(false);
                e.preventDefault();
            } else if (showReportModal) {
                setShowReportModal(false);
                e.preventDefault();
            }
        };

        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [showShareModal, showPlaylistModal, showSearch, showMenu, showAppearance, showNotesModal, showYouTubePlayer, showReportModal]);

    // Fuse Search instance
    const fuse = React.useMemo(() => {
        return new Fuse(songList, {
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
    }, [songList]);

    const deferredQuery = useDeferredValue(searchQuery);

    const filteredSongs = React.useMemo(() => {
        if (!deferredQuery) return [];
        const normalize = (text) => text.toLowerCase().replace(/[.,!?;:'"()]/g, '').replace(/\s+/g, ' ').trim();
        const cleanedQuery = normalize(deferredQuery);

        if (!cleanedQuery) return [];

        const exactNumMatch = songList.filter(s => String(s.number) === cleanedQuery);
        const fuzzyResults = fuse.search(cleanedQuery).map(result => result.item);

        const results = [...new Set([...exactNumMatch, ...fuzzyResults])];
        return results.slice(0, 50); // Limit results for performance
    }, [deferredQuery, songList, fuse]);

    // Format lyrics logic
    const currentLyrics = showRomanized
        ? (displaySong.teluguLyrics || displaySong.romanizedLyrics || displaySong.lyrics)
        : displaySong.lyrics;

    const isChorus = displaySong.documentId === 'EnglishChoruses' || displaySong.category?.toLowerCase() === 'choruses';
    const currentDisplayTitle = showRomanized ? (displaySong.teluguTitle || (!isChorus && displaySong.romanizedTitle) || displaySong.title) : displaySong.title;

    return (
        <div className="fixed inset-0 bg-bg-dark z-[100] animate-fade-in flex flex-col h-screen overflow-hidden" onClick={handleScreenTap}>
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
            <header className={`fixed z-50 transition-all duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${isNavHidden ? '-translate-y-[150%] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'} ${scrolled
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
                        {currentDisplayTitle}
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
                                                className="flex-1 h-1.5 bg-white/20 rounded-lg appearance-none cursor-pointer accent-accent-violet hover:accent-accent-glow transition-all"
                                            />
                                            <span className="text-lg text-white font-serif">A</span>
                                        </div>
                                    </div>
                                </>
                            )}
                        </div>



                        {/* Dynamic Action Icons */}
                        {(displaySong.romanizedLyrics || displaySong.teluguLyrics) ? (
                            (() => {
                                const isNativeEnglish = !!displaySong.teluguLyrics;
                                const isCurrentlyEnglish = isNativeEnglish ? !showRomanized : showRomanized;

                                return (
                                    <button
                                        onClick={() => setShowRomanized(!showRomanized)}
                                        className={`h-10 px-3 rounded-full flex items-center justify-center gap-1.5 transition-all bg-black/20 hover:bg-black/30 backdrop-blur-md border border-white/5 active:scale-95 ${showRomanized ? 'border-accent-glow bg-accent-glow/10 shadow-[0_0_10px_rgba(2ec4b6,0.2)]' : ''}`}
                                        title={showRomanized ? "Show Main Lyrics" : "Translate Lyrics"}
                                    >
                                        <Globe size={14} className={showRomanized ? "text-accent-glow" : "text-white"} />
                                        <span className={`font-bold text-[13px] ${showRomanized ? "text-accent-glow" : "text-white"}`}>
                                            {isCurrentlyEnglish ? 'తె' : 'En'}
                                        </span>
                                    </button>
                                );
                            })()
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
                className="flex-1 overflow-y-auto overflow-x-hidden"
                ref={contentRef}
                onScroll={handleScroll}
            >
                <div className="pb-40 px-6 max-w-2xl mx-auto w-full" style={{ paddingTop: 'calc(7rem + env(safe-area-inset-top, 0px))' }} ref={songRef}>
                    <div className="mb-10 animate-fade-in text-center flex flex-col items-center w-full min-w-0">
                        {/* Category badge + number — themed, low-power aware */}
                        {(() => {
                            const categoryName = CATEGORIES.find(c => c.id.toLowerCase() === (displaySong.category || '').toLowerCase())?.name || displaySong.category;
                            const isNonLatin = /[^\u0000-\u007F]/.test(categoryName);
                            return (
                                <div className="flex items-center gap-2 mb-6">
                                    <span
                                        className={`text-xs font-bold px-4 py-1.5 rounded-full transition-all ${isNonLatin ? 'tracking-normal' : 'uppercase tracking-[0.2em]'} ${lowPowerMode
                                            ? 'border border-white/40 text-white/80'
                                            : 'bg-accent-violet text-text-on-accent'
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
                        <h2
                            className="text-[28px] font-bold text-white font-serif leading-snug text-center w-full max-w-[90%] min-w-0 mx-auto pb-8 border-b border-white/15 break-words"
                            style={{ overflowWrap: 'anywhere' }}
                        >
                            {currentDisplayTitle}
                        </h2>
                    </div>

                    {/* Inline YouTube Player */}
                    {showYouTubePlayer && displaySong.youtube && (
                        <div className={`relative z-[60] pointer-events-auto w-full max-w-lg mx-auto transition-all duration-500 ease-in-out ${isVideoVisible ? 'mb-10 opacity-100' : 'h-0 opacity-0 mb-0 overflow-hidden'}`}>
                            <div className="bg-black rounded-t-2xl overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.3)] border border-white/10 border-b-0 relative w-full pointer-events-auto" style={{ paddingBottom: '56.25%' }}>
                                <iframe
                                    ref={iframeRef}
                                    src={youtubeEmbedUrl}
                                    title="YouTube video player"
                                    frameBorder="0"
                                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                                    allowFullScreen
                                    className="absolute top-0 left-0 w-full h-full border-0 pointer-events-auto"
                                    style={{ touchAction: 'auto' }}
                                ></iframe>
                            </div>
                            <div className="bg-black/40 backdrop-blur-md rounded-b-2xl border border-white/10 flex items-center justify-between px-5 py-2.5 transition-colors">
                                <button
                                    onClick={() => {
                                        window.open(`https://www.youtube.com/results?search_query=${getAdvancedSearchQuery()}`, '_blank');
                                    }}
                                    className="flex items-center gap-1.5 text-white/60 hover:text-white text-[13px] font-medium transition-colors active:scale-95"
                                >
                                    <Search size={14} />
                                    Other Versions
                                </button>
                                <button
                                    onClick={() => setIsVideoVisible(false)}
                                    className="flex items-center gap-1.5 text-accent-violet hover:text-accent-violet/80 text-sm font-bold tracking-wide transition-colors active:scale-95"
                                >
                                    Hide Video
                                    <ChevronRight size={16} className="-rotate-90" />
                                </button>
                            </div>
                        </div>
                    )}

                    <div
                        className="text-white/80 leading-[1.6] transition-all duration-300 lyrics-container whitespace-pre-wrap font-medium text-center w-full break-words"
                        style={{
                            fontSize: `${fontSize}px`,
                            textShadow: '0 1px 2px rgba(0,0,0,0.1)',
                            overflowWrap: 'anywhere'
                        }}
                        onTouchStart={handleTouchStart}
                        onTouchMove={handleTouchMove}
                        onTouchEnd={handleTouchEnd}
                    >
                        {typeof currentLyrics === 'string'
                            ? currentLyrics.split(/\n\s*\n/).map((stanza, idx) => {
                                let text = stanza.trim();
                                const isChorus = text.startsWith('[Chorus]');
                                if (isChorus) {
                                    text = text.replace(/^\[Chorus\]\n?/i, '').trim();
                                }
                                return (
                                    <div key={idx} className={`mb-8 ${isChorus ? 'italic text-white/95 bg-white/[0.07] rounded-2xl p-4' : ''}`}>
                                        <div>
                                            {text}
                                        </div>
                                    </div>
                                );
                            })
                            : Array.isArray(currentLyrics)
                                ? currentLyrics.map((section, idx) => (
                                    <div key={idx} className={`mb-8 ${section.type === 'chorus' ? 'bg-white/[0.07] rounded-2xl p-4 italic text-white/95' : ''}`}>
                                        {section.type !== 'chorus' && (
                                            <div className="text-[10px] uppercase tracking-[0.2em] font-bold text-accent-violet/60 mb-2">
                                                Verse {section.number}
                                            </div>
                                        )}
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

            {/* Sticky YouTube Mini Player Bar */}
            <div
                className={`fixed left-0 right-0 z-[55] px-4 transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${showYouTubePlayer && displaySong.youtube ? `translate-y-0 ${playerIdle ? 'scale-95' : 'scale-100'}` : 'translate-y-[calc(100%+2rem+env(safe-area-inset-bottom,0px))] pointer-events-none'}`}
                style={{ bottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
                onMouseMove={resetPlayerIdle}
                onTouchStart={resetPlayerIdle}
                onClick={resetPlayerIdle}
            >
                <div className="max-w-md mx-auto relative group" onClick={() => {
                    setIsVideoVisible(true);
                    if (contentRef.current) contentRef.current.scrollTo({ top: 0, behavior: 'smooth' });
                }}>
                    {/* Glowing Accent Background */}
                    {!lowPowerMode && <div className={`absolute -inset-0.5 bg-gradient-to-r from-accent-violet to-accent-glow rounded-[1.25rem] blur transition duration-700 ${playerIdle ? 'opacity-10' : 'opacity-40 group-hover:opacity-60'}`}></div>}

                    {/* Main Player Content */}
                    <div className={`relative rounded-[1.125rem] border flex flex-col cursor-pointer transition-all overflow-hidden ${lowPowerMode ? 'bg-[#1a1b26] border-white/20 shadow-[0_10px_40px_rgba(0,0,0,0.5)]' : 'bg-bg-dark/95 backdrop-blur-xl border-accent-violet/30 shadow-[0_10px_40px_rgba(0,0,0,0.5)] hover:border-accent-violet/50'}`}>
                        {/* Subtle Theme Tint Overlay */}
                        {!lowPowerMode && <div className="absolute inset-0 bg-gradient-to-br from-accent-violet/10 to-accent-glow/5 pointer-events-none"></div>}

                        <div className={`flex flex-col relative z-10 p-2.5 gap-2 transition-opacity duration-700 ${playerIdle ? 'opacity-40' : 'opacity-100'}`}>
                            <div className="flex items-center gap-3">
                                {/* Thumbnail */}
                                {youtubeThumbnailUrl ? (
                                    <div className={`w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 relative ${lowPowerMode ? 'border border-white/10' : 'shadow-md border border-accent-violet/20'}`}>
                                        <img src={youtubeThumbnailUrl} alt="Thumbnail" className="w-full h-full object-cover scale-105" />
                                        {/* Small audio visualizer overlay if playing */}
                                        {isPlaying && (
                                            <div className="absolute inset-0 bg-black/60 flex items-center justify-center gap-[3px]">
                                                <div className="w-[3px] h-3 bg-accent-glow rounded-full animate-[bounce_1s_infinite]"></div>
                                                <div className="w-[3px] h-4 bg-accent-glow rounded-full animate-[bounce_1.2s_infinite]"></div>
                                                <div className="w-[3px] h-2 bg-accent-glow rounded-full animate-[bounce_0.8s_infinite]"></div>
                                            </div>
                                        )}
                                    </div>
                                ) : (
                                    <div className={`w-12 h-12 rounded-lg flex items-center justify-center flex-shrink-0 ${lowPowerMode ? 'border border-white/10 bg-white/5' : 'bg-accent-violet/10 border border-accent-violet/20 shadow-md'}`}>
                                        <Youtube size={20} className={lowPowerMode ? 'text-white/40' : 'text-accent-violet'} />
                                    </div>
                                )}

                                {/* Title and Subtitle */}
                                <div className="flex-1 min-w-0 flex flex-col justify-center">
                                    <p className="text-[14px] font-semibold text-white truncate leading-tight tracking-wide">{displaySong.title}</p>
                                    <p className="text-[11px] text-white/50 truncate leading-tight mt-1 flex items-center gap-1.5 font-medium">
                                        <Youtube size={10} className={lowPowerMode ? 'text-white/40' : 'text-accent-glow'} /> YouTube
                                    </p>
                                </div>

                                {/* Controls */}
                                <div className="flex items-center gap-0.5 shrink-0">
                                    <button onClick={(e) => { e.stopPropagation(); replayVideo(); }} className="p-1.5 text-white/50 hover:text-accent-violet active:scale-95 transition-all hidden sm:block" title="Replay">
                                        <RotateCcw size={16} />
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); skipBackward(); }} className="p-1.5 text-white/60 hover:text-accent-violet active:scale-95 transition-all">
                                        <SkipBack size={18} />
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); togglePlayPause(); }} className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 active:scale-95 mx-0.5 text-text-on-accent ${lowPowerMode ? 'bg-accent-violet border border-white/30' : 'bg-gradient-to-tr from-accent-violet to-accent-glow shadow-lg shadow-accent-violet/20 border border-white/20 transition-all'}`}>
                                        {isPlaying ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" className="ml-0.5" />}
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); skipForward(); }} className="p-1.5 text-white/60 hover:text-accent-violet active:scale-95 transition-all">
                                        <SkipForward size={18} />
                                    </button>
                                    <div className="w-[1px] h-5 bg-white/10 mx-1"></div>
                                    <button onClick={handleReportVideo} className="p-1.5 text-white/40 hover:text-red-400 rounded-full transition-colors" title="Report Incorrect Video">
                                        <Flag size={14} />
                                    </button>
                                    <button onClick={(e) => { e.stopPropagation(); setShowYouTubePlayer(false); setIsPlaying(false); }} className="p-1.5 text-white/40 hover:text-accent-glow hover:bg-accent-glow/10 rounded-full transition-colors">
                                        <X size={18} />
                                    </button>
                                </div>
                            </div>

                            {/* Prominent Progress Bar inside padding */}
                            <div className="w-full px-1 mb-0.5">
                                <div
                                    className="w-full relative h-[4px] bg-white/20 rounded-full cursor-pointer overflow-hidden"
                                    onClick={(e) => { e.stopPropagation(); handleSeek(e); }}
                                >
                                    <div
                                        className={`absolute top-0 left-0 h-full rounded-full ${lowPowerMode ? 'bg-accent-violet' : 'bg-gradient-to-r from-accent-violet to-accent-glow transition-all duration-300'}`}
                                        style={{ width: `${duration > 0 ? (progress / duration) * 100 : 0}%` }}
                                    ></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Bottom Navigation Control (Sticky) */}

            {/* Scroll to Top Button */}
            <div 
                className={`fixed left-1/2 -translate-x-1/2 z-[60] transition-all duration-300 ${showScrollTop && !isNavHidden ? 'translate-y-0 opacity-100' : 'translate-y-10 opacity-0 pointer-events-none'}`}
                style={{ bottom: 'calc(7rem + env(safe-area-inset-bottom, 0px))' }}
            >
                <button
                    onClick={scrollToTop}
                    className="w-10 h-10 rounded-full bg-accent-violet/90 text-white flex items-center justify-center shadow-[0_4px_15px_rgba(0,0,0,0.3)] hover:bg-accent-glow hover:scale-105 active:scale-95 transition-all border border-white/20 backdrop-blur-md"
                >
                    <ArrowUp size={20} strokeWidth={2.5} />
                </button>
            </div>

            <div
                className={`fixed bottom-0 left-0 right-0 z-50 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${isNavHidden ? 'translate-y-[150%]' : (showYouTubePlayer && displaySong.youtube ? 'translate-y-[150%]' : 'translate-y-0')}`}
                style={{ padding: '1rem', paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}
            >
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

                            <button
                                onClick={() => {
                                    handleDownloadPPT();
                                    setShowShareModal(false);
                                }}
                                className="w-full flex items-center p-3 rounded-2xl hover:bg-white/5 transition-colors text-left border border-transparent hover:border-white/5 group relative"
                            >
                                <div className="w-12 h-12 bg-orange-500/10 rounded-xl flex items-center justify-center mr-4 shrink-0 border border-orange-500/20 group-hover:bg-orange-500/20 transition-colors">
                                    <Presentation size={20} className="text-orange-500" />
                                </div>
                                <div className="flex-1">
                                    <div className="font-bold text-white text-[15px] mb-0.5">PowerPoint</div>
                                    <div className="text-[11px] text-white/50">Export lyrics as a .pptx file.</div>
                                </div>
                                <ChevronRight size={18} className="text-white/30 ml-2 group-hover:text-white/50 transition-colors" />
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
            {showReportModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                    <div className={`fixed inset-0 bg-black/60 ${lowPowerMode ? 'backdrop-blur-none' : 'backdrop-blur-sm animate-fade-in'}`} onClick={() => setShowReportModal(false)} />
                    <div className={`bg-[#1a1a2e] rounded-3xl p-6 w-full max-w-sm relative z-[101] border border-white/10 ${lowPowerMode ? 'shadow-none' : 'shadow-2xl animate-scale-in'}`}>
                        <div className="flex justify-between items-start mb-4">
                            <div>
                                <h3 className="text-xl font-bold text-white mb-1">Report Video</h3>
                                <p className="text-xs text-white/50 leading-relaxed">This video seems incorrect? You can report it below.</p>
                            </div>
                            <button onClick={() => setShowReportModal(false)} className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors">
                                <X size={18} className="text-white/70" />
                            </button>
                        </div>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-xs font-semibold text-white/70 mb-2 uppercase tracking-wide">Suggested Correct URL (Optional)</label>
                                <input
                                    type="text"
                                    value={reportUrl}
                                    onChange={(e) => setReportUrl(e.target.value)}
                                    placeholder="https://youtube.com/watch?v=..."
                                    className="w-full bg-black/30 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-accent-violet transition-colors text-sm"
                                    autoFocus
                                />
                            </div>
                            <div className="pt-2">
                                <button
                                    onClick={submitReport}
                                    className="w-full py-3 rounded-xl bg-accent-violet hover:bg-accent-violet/90 text-text-on-accent font-bold transition-all active:scale-95 flex items-center justify-center gap-2"
                                >
                                    <Flag size={18} />
                                    Submit Report
                                </button>
                                <button
                                    onClick={() => setShowReportModal(false)}
                                    className="w-full py-3 rounded-xl bg-transparent hover:bg-white/5 text-white/70 font-semibold transition-all mt-2"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

        </div >
    );

};

export default SongDetail;
