import React, { useState, useEffect, useRef } from 'react';
import { Sun, Play, Search, History, Star, PlayCircle, BookOpen, Music, X, Home as HomeIcon, ChevronRight, Share2, Heart, User, Settings as SettingsIcon, Bell, Music2, Book, Bookmark, Compass, Globe, Type, ArrowLeft, Calendar, Download, Check, AlertCircle, Guitar, Flame, Users, Tent, Sparkles, Zap, Shield, Mountain, Crown, Plus } from 'lucide-react';
import { Share } from '@capacitor/share';
import { AppUpdate } from '@capawesome/capacitor-app-update';
import { CATEGORIES } from '../data/categories';
import { getAllSongs } from '../utils/songStorage';
import { getCustomBooks, createCustomBook, addCustomSong } from '../services/customBooksStorage';
import { getStreamsSermon } from '../services/firebase';
import dailyBreadData from '../data/dailyBread.json';
import StreakModal from '../components/StreakModal';
import BadgeCelebrationModal from '../components/BadgeCelebrationModal';
import { getStreakData, markDevotionalRead, getCurrentBadge, clearJustEarnedBadge } from '../utils/streakStorage';
import Toast from '../components/Toast';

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

// Helper to gracefully hyphenate long Telugu words without losing text-justify alignment
const injectTeluguSoftHyphens = (text) => {
    if (!text) return text;
    // Inject soft hyphen (\u00AD) after every valid Telugu syllable
    return text.replace(/(?<=[^\u0C4D\s\u00AD])(?=[\u0C15-\u0C39\u0C05-\u0C14])/g, '\u00AD');
};

const FEATURED_SONG = {
    id: 'featured-1',
    title: 'Amazing Grace',
    number: '4',
    category: 'Hymns',
    lyrics: [
        {
            type: 'verse',
            number: 1,
            lines: [
                "Amazing grace! how sweet the sound,",
                "That saved a wretch like me;",
                "I once was lost, but now am found,",
                "Was blind, but now I see."
            ]
        },
        {
            type: 'verse',
            number: 2,
            lines: [
                "'Twas grace that taught my heart to fear,",
                "And grace my fears relieved;",
                "How precious did that grace appear",
                "The hour I first believed!"
            ]
        },
        {
            type: 'verse',
            number: 3,
            lines: [
                "Through many dangers, toils, and snares,",
                "I have already come;",
                "'Tis grace hath brought me safe thus far,",
                "And grace will lead me home."
            ]
        },
        {
            type: 'verse',
            number: 4,
            lines: [
                "When we've been there ten thousand years,",
                "Bright shining as the sun,",
                "We've no less days to sing God's praise",
                "Than when we first begun."
            ]
        }
    ]
};

const stripHtml = (html) => {
    if (!html) return '';
    let text = html.replace(/<\/?(center|p|div|br\s*\/?)>/gi, '\n');
    text = text.replace(/<[^>]*>?/gm, '');
    text = text.replace(/&nbsp;/g, ' ');
    text = text.replace(/\n{3,}/g, '\n\n');
    return text.trim();
};

const SpinnerOverlay = ({ message = "Importing..." }) => (
    <div className="fixed inset-0 bg-black/60 z-[3000] backdrop-blur-sm flex flex-col items-center justify-center gap-4 animate-fade-in">
        <div className="w-12 h-12 border-4 border-accent-blue/30 border-t-accent-blue rounded-full animate-spin shadow-[0_0_15px_rgba(14,165,233,0.5)]" />
        <p className="text-white font-medium tracking-wide animate-pulse">{message}</p>
    </div>
);

const AddBookOptionsModal = ({ onClose, onCreateNew, onImport }) => {
    return (
        <>
            <div className="fixed inset-0 bg-black/60 z-[2000] backdrop-blur-sm animate-fade-in" onClick={onClose} />
            <div className="fixed bottom-0 left-0 right-0 z-[2010] bg-[#151520] border-t border-white/10 rounded-t-[2rem] p-6 shadow-2xl animate-slide-up ring-1 ring-white/5" style={{ paddingBottom: 'calc(1.5rem + env(safe-area-inset-bottom, 0px))' }}>
                <div className="w-12 h-1.5 bg-white/10 rounded-full mx-auto mb-6" />
                <h3 className="text-xl font-bold text-white mb-6 font-serif">Add Song Book</h3>
                <div className="space-y-3">
                    <button
                        onClick={onCreateNew}
                        className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all active:scale-[0.98]"
                    >
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-accent-violet/20 flex items-center justify-center">
                                <Plus size={20} className="text-accent-violet" />
                            </div>
                            <div className="text-left">
                                <span className="font-medium text-white block">Create New Book</span>
                                <span className="text-xs text-white/50 block">Start from scratch and add your own songs</span>
                            </div>
                        </div>
                        <ChevronRight size={18} className="text-white/20" />
                    </button>
                    
                    <label className="w-full flex items-center justify-between p-4 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all active:scale-[0.98] cursor-pointer">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-accent-blue/20 flex items-center justify-center">
                                <Download size={20} className="text-accent-blue" />
                            </div>
                            <div className="text-left">
                                <span className="font-medium text-white block">Import Book</span>
                                <span className="text-xs text-white/50 block">Load a .csb.json file shared by someone</span>
                            </div>
                        </div>
                        <ChevronRight size={18} className="text-white/20" />
                        <input type="file" accept=".json" className="hidden" onChange={onImport} />
                    </label>
                </div>
            </div>
        </>
    );
};

const SermonModal = ({ sermon, onClose, setDailySermon, lowPowerMode = false }) => {
    const [showHistory, setShowHistory] = useState(false);
    const [expandedDate, setExpandedDate] = useState(null);

    // Auto-scroll the expanded tile to the top and lock it during animation
    useEffect(() => {
        if (expandedDate) {
            const el = document.getElementById(`devotional-${expandedDate}`);
            const container = el?.closest('.overflow-y-auto');

            if (el && container) {
                // Instantly snap to the element and lock it at the top for 350ms 
                // while the CSS transitions happen. This prevents the "flying up" 
                // glitch when a tile above it collapses.
                let start = performance.now();
                let rafId;

                const lockScroll = () => {
                    // Set scroll position exactly to the element's top relative to container
                    container.scrollTop = el.offsetTop;

                    if (performance.now() - start < 350) {
                        rafId = requestAnimationFrame(lockScroll);
                    }
                };

                lockScroll();
                return () => cancelAnimationFrame(rafId);
            }
        }
    }, [expandedDate]);

    if (!sermon) return null;

    const displayDate = sermon.date ? new Date(sermon.date) : new Date();
    const dateStr = displayDate.toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' });

    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = 'unset';
            setShowHistory(false);
        };
    }, []);

    const buildShareText = () => {
        const cleanContent = stripHtml(sermon.content);
        return `🍞 *DAILY BREAD* 🍞\n~ ${dateStr} ~\n\n*${sermon.title}*\n\n${cleanContent}\n\n_Shared from Faith Companion_`;
    };

    const handleWhatsAppShare = () => {
        const encoded = encodeURIComponent(buildShareText());
        window.open(`whatsapp://send?text=${encoded}`, '_system');
    };

    const handleSelectPast = (dStr) => {
        const entry = dailyBreadData[dStr]?.['en'];
        if (entry) {
            const parts = dStr.split('-');
            const year = new Date().getFullYear();
            const dateObj = new Date(year, parseInt(parts[0]) - 1, parts[1], 12, 0, 0);
            setDailySermon({
                ...entry,
                date: dateObj
            });
            setShowHistory(false);
        }
    };

    // Get all dates up to today, sorted descending
    const today = new Date();
    today.setHours(23, 59, 59, 999);
    const currentYear = today.getFullYear();

    const availableDates = Object.keys(dailyBreadData)
        .filter(dStr => {
            const parts = dStr.split('-');
            if (parts.length !== 2) return false;
            const dateObj = new Date(currentYear, parseInt(parts[0]) - 1, parts[1]);
            return dateObj <= today;
        })
        .sort((a, b) => {
            const aParts = a.split('-');
            const bParts = b.split('-');
            const dateA = new Date(currentYear, parseInt(aParts[0]) - 1, aParts[1]);
            const dateB = new Date(currentYear, parseInt(bParts[0]) - 1, bParts[1]);
            return dateB - dateA;
        });

    return (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in p-4">
            <div className={`border border-white/10 w-[90%] max-w-lg rounded-2xl overflow-hidden shadow-2xl max-h-[80vh] flex flex-col relative animate-slide-up ${lowPowerMode ? 'bg-bg-dark' : 'bg-[#151322]'}`}>

                {/* Header */}
                <div className={`p-4 border-b border-white/10 flex justify-between items-center shrink-0 ${lowPowerMode ? 'bg-white/5' : 'bg-accent-blue/10'}`}>
                    <h3 className="font-serif font-bold text-lg text-white flex items-center gap-2">
                        <BookOpen size={18} className={lowPowerMode ? 'text-white/60' : 'text-accent-blue'} />
                        {showHistory ? 'Past Devotionals' : 'Daily Bread'}
                    </h3>
                    <div className="flex gap-2 text-white">
                        <button
                            onClick={() => setShowHistory(!showHistory)}
                            className={`p-2 rounded-full transition-colors ${showHistory ? 'bg-accent-blue text-white' : 'hover:bg-white/10 text-white/70 hover:text-white'}`}
                            title="Past Devotionals"
                        >
                            <Calendar size={20} />
                        </button>
                        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition-colors">
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Content */}
                {showHistory ? (
                    <div className="flex-1 p-0 overflow-y-auto relative custom-scrollbar flex flex-col bg-black/20">
                        {availableDates.map(dStr => {
                            const entry = dailyBreadData[dStr]?.['en'];
                            if (!entry) return null;
                            const isExpanded = expandedDate === dStr;

                            const parts = dStr.split('-');
                            const dObj = new Date(currentYear, parseInt(parts[0]) - 1, parts[1]);
                            const fDate = dObj.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

                            return (
                                <div key={dStr} id={`devotional-${dStr}`} className={`border-b border-white/5 transition-colors ${isExpanded ? 'bg-white/5' : 'hover:bg-white/[0.02]'}`}>
                                    <div
                                        onClick={() => setExpandedDate(isExpanded ? null : dStr)}
                                        className="p-4 flex items-center justify-between cursor-pointer select-none"
                                    >
                                        <div className="pr-4">
                                            <h3 className="text-white font-serif font-bold line-clamp-1">{entry.title}</h3>
                                            <p className="text-xs text-accent-blue font-bold uppercase tracking-wider mt-1">{fDate}</p>
                                        </div>
                                        <div className="flex gap-2 items-center shrink-0">
                                            <button
                                                onClick={(e) => { e.stopPropagation(); handleSelectPast(dStr); }}
                                                className="px-3 py-1 bg-accent-blue/20 text-accent-blue rounded text-xs font-bold hover:bg-accent-blue hover:text-white transition-colors"
                                            >
                                                Read
                                            </button>
                                        </div>
                                    </div>
                                    <div className={`transition-all duration-300 ease-in-out overflow-hidden ${isExpanded ? 'max-h-[2000px] opacity-100' : 'max-h-0 opacity-0'}`}>
                                        <div className="p-4 pt-0">
                                            <p className="whitespace-pre-wrap leading-relaxed font-serif text-white/70 text-sm text-justify hyphens-auto" lang="en">
                                                {entry.content}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="flex-1 p-6 overflow-y-auto overflow-x-hidden custom-scrollbar">
                        <h2 className="text-2xl font-bold text-white mb-2">{sermon.title}</h2>
                        <p className={`text-sm font-medium mb-6 uppercase tracking-wider ${lowPowerMode ? 'text-white/50' : 'text-accent-blue'}`}>
                            {dateStr}
                        </p>
                        <div className="prose prose-invert prose-p:text-white/80 prose-headings:text-white">
                            <div className="whitespace-pre-wrap break-words leading-relaxed font-serif text-lg text-white/90 text-justify hyphens-auto" lang="en">
                                {sermon.content.trim().split('\n').map((line, index, arr) => {
                                    const isAuthor = /^[\s]*[—\-]\s*(.+)$/.test(line);
                                    if (isAuthor) {
                                        return (
                                            <div key={index} className="text-right italic font-medium mt-2 text-white/70">
                                                {line}
                                            </div>
                                        );
                                    }

                                    const inlineMatch = line.match(/^(.*[.!”?])\s+([—\-]\s*(?:\S+\s*){1,6})$/);
                                    if (inlineMatch) {
                                        const [, mainText, authorText] = inlineMatch;
                                        return (
                                            <span key={index}>
                                                {mainText}
                                                <div className="text-right italic font-medium mt-1 text-white/70">
                                                    {authorText}
                                                </div>
                                            </span>
                                        );
                                    }

                                    return (
                                        <span key={index}>
                                            {line}
                                            {index < arr.length - 1 ? '\n' : ''}
                                        </span>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                )}

                {/* Footer */}
                <div className="p-4 border-t border-white/10 bg-bg-dark/50 flex gap-3 shrink-0">
                    <button
                        onClick={handleWhatsAppShare}
                        className={`flex-1 py-3 rounded-xl font-medium transition-colors flex items-center justify-center gap-2 border ${lowPowerMode
                            ? 'bg-white/10 hover:bg-white/20 text-white border-white/20'
                            : 'text-accent-blue'
                            }`}
                        style={!lowPowerMode ? {
                            background: 'color-mix(in srgb, var(--accent-secondary) 15%, transparent)',
                            borderColor: 'color-mix(in srgb, var(--accent-secondary) 40%, transparent)',
                        } : {}}
                    >
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                            <path d="M12 0C5.373 0 0 5.373 0 12c0 2.126.556 4.121 1.527 5.849L.057 23.535a.5.5 0 00.609.608l5.748-1.497A11.952 11.952 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.885 0-3.647-.518-5.158-1.416l-.369-.217-3.821.995.985-3.739-.237-.386A9.958 9.958 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
                        </svg>
                        WhatsApp
                    </button>
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

const StreamsModal = ({ sermon, onClose, onLanguageChange, currentLang, lowPowerMode = false }) => {
    // Determine date to display (use sermon date or today)
    const displayDate = sermon
        ? (sermon.date?.seconds ? new Date(sermon.date.seconds * 1000) : new Date(sermon.date))
        : new Date();

    const dateStr = displayDate.toLocaleDateString(undefined, { month: 'long', day: 'numeric' });

    useEffect(() => {
        document.body.style.overflow = 'hidden';
        return () => {
            document.body.style.overflow = 'unset';
        };
    }, []);

    const buildShareText = () => {
        const cleanContent = stripHtml(sermon.content);
        return `🏜️ *STREAMS IN THE DESERT* 🏜️\n~ ${dateStr} ~\n\n*${sermon.title}*\n\n${cleanContent}\n\n_Shared from Faith Companion_`;
    };

    const handleShare = async () => {
        if (!sermon) return;
        try {
            await Share.share({
                title: sermon.title,
                text: buildShareText(),
                dialogTitle: 'Share Streams Devotional',
            });
        } catch (error) {
            if (error?.message !== 'Share canceled') {
                console.error('Error sharing:', error);
            }
        }
    };

    // Direct WhatsApp share via URL scheme — bypasses Android intent truncation
    const handleWhatsAppShare = () => {
        if (!sermon) return;
        const encoded = encodeURIComponent(buildShareText());
        window.open(`whatsapp://send?text=${encoded}`, '_system');
    };

    return (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in p-4">
            <div className={`border border-white/10 w-[90%] max-w-lg rounded-2xl overflow-hidden shadow-2xl max-h-[80vh] flex flex-col relative animate-slide-up ${lowPowerMode ? 'bg-bg-dark' : 'bg-[#1a1200]'
                }`}>


                {/* Header */}
                <div className={`p-4 border-b border-white/10 flex justify-between items-center ${lowPowerMode ? 'bg-white/5' : 'bg-yellow-600/10'
                    }`}>
                    <h3 className="font-serif font-bold text-lg text-white flex items-center gap-2">
                        <Sun size={18} className={lowPowerMode ? 'text-white/60' : 'text-yellow-500'} />
                        {currentLang === 'te' ? 'ఎడారిలో సెలయేర్లు' : 'Streams in the Desert'}
                    </h3>
                    <div className="flex gap-2">
                        <button
                            onClick={onLanguageChange}
                            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 flex items-center gap-2 text-xs font-bold text-white transition-colors"
                        >
                            <Globe size={12} /> {currentLang === 'en' ? 'తెలుగు' : 'English'}
                        </button>
                        <button onClick={onClose} className="p-2 rounded-full hover:bg-white/10 text-white/70 hover:text-white transition-colors">
                            <X size={20} />
                        </button>
                    </div>
                </div>

                {/* Content */}
                {/* Content */}
                <div className="flex-1 p-6 overflow-y-auto overflow-x-hidden custom-scrollbar">
                    <h2 className="text-2xl font-bold text-white mb-2 break-words">
                        {sermon ? sermon.title : (currentLang === 'te' ? 'ఎడారిలో సెలయేర్లు అందుబాటులో లేదు' : 'No Devotional Available')}
                    </h2>
                    <p className={`text-sm font-medium mb-6 uppercase tracking-wider ${lowPowerMode ? 'text-white/50' : 'text-yellow-500'
                        }`}>
                        {dateStr}
                    </p>
                    <div className="prose prose-invert prose-p:text-white/80 prose-headings:text-white">
                        <div className="whitespace-pre-wrap break-words leading-relaxed font-serif text-lg text-white/90 text-justify hyphens-auto" lang={currentLang}>
                            {sermon ? (
                                sermon.content.split(/<center>(.*?)<\/center>/gs).map((part, index) => {
                                    const renderItalic = (text) => text.split(/<i>(.*?)<\/i>/gs).map((sub, i) => {
                                        const processedText = currentLang === 'te' ? injectTeluguSoftHyphens(sub) : sub;
                                        return i % 2 === 1 ? <i key={i} className="text-white font-serif">{processedText}</i> : processedText;
                                    });

                                    if (index % 2 === 1) {
                                        let contentToRender = part.trim();
                                        let extractedAuthor = null;

                                        const standaloneMatch = contentToRender.match(/\n\s*([—\-]\s*[^<\n]+)(<\/i>)?\s*$/);
                                        if (standaloneMatch) {
                                            extractedAuthor = standaloneMatch[1];
                                            contentToRender = contentToRender.substring(0, standaloneMatch.index) + (standaloneMatch[2] || '');
                                        } else {
                                            const inlineMatch = contentToRender.match(/([.!”?])\s+([—\-]\s*[^<\n]+)(<\/i>)?\s*$/);
                                            if (inlineMatch) {
                                                extractedAuthor = inlineMatch[2];
                                                const replaceStart = inlineMatch.index + inlineMatch[1].length;
                                                contentToRender = contentToRender.substring(0, replaceStart) + (inlineMatch[3] || '');
                                            }
                                        }

                                        return (
                                            <div key={index} className="my-2">
                                                <div className="text-center italic text-white/90">
                                                    {renderItalic(contentToRender)}
                                                </div>
                                                {extractedAuthor && (
                                                    <div className={`text-right italic font-medium mt-1 ${lowPowerMode ? 'text-white/50' : 'text-yellow-500/80'
                                                        }`}>
                                                        {renderItalic(extractedAuthor)}
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    }

                                    return (
                                        <span key={index}>
                                            {part.trim().split('\n').map((line, lineIndex, arr) => {
                                                const isAuthor = /^[\s]*[—\-]\s*(.+)$/.test(line);
                                                if (isAuthor) {
                                                    return (
                                                        <div key={lineIndex} className={`text-right italic font-medium mt-2 ${lowPowerMode ? 'text-white/50' : 'text-yellow-500/80'
                                                            }`}>
                                                            {renderItalic(line)}
                                                        </div>
                                                    );
                                                }

                                                const inlineMatch = line.match(/^(.*[.!”?])\s+([—\-]\s*(?:\S+\s*){1,6})$/);
                                                if (inlineMatch) {
                                                    const [, mainText, authorText] = inlineMatch;
                                                    return (
                                                        <span key={lineIndex}>
                                                            {renderItalic(mainText)}
                                                            <div className={`text-right italic font-medium mt-1 ${lowPowerMode ? 'text-white/50' : 'text-yellow-500/80'
                                                                }`}>
                                                                {renderItalic(authorText)}
                                                            </div>
                                                        </span>
                                                    );
                                                }

                                                return (
                                                    <span key={lineIndex}>
                                                        {renderItalic(line)}
                                                        {lineIndex < arr.length - 1 ? '\n' : ''}
                                                    </span>
                                                );
                                            })}
                                        </span>
                                    );
                                })
                            ) : (
                                currentLang === 'te' ? 'నేటి ఎడారిలో సెలయేర్లు ఇంకా అందుబాటులోకి రాలేదు. దయచేసి భాష మార్చండి .' : `Today's devotional is not available in ${currentLang === 'en' ? 'English' : 'Telugu'}. Try switching languages?`
                            )}
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-white/10 bg-bg-dark/50 flex gap-3">
                    {sermon && (
                        <button
                            onClick={handleWhatsAppShare}
                            className={`flex-1 py-3 rounded-xl font-medium transition-colors flex items-center justify-center gap-2 ${lowPowerMode
                                ? 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
                                : 'bg-yellow-500/15 hover:bg-yellow-500/25 border border-yellow-500/40 text-yellow-400'
                                }`}
                        >
                            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                                <path d="M12 0C5.373 0 0 5.373 0 12c0 2.126.556 4.121 1.527 5.849L.057 23.535a.5.5 0 00.609.608l5.748-1.497A11.952 11.952 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.885 0-3.647-.518-5.158-1.416l-.369-.217-3.821.995.985-3.739-.237-.386A9.958 9.958 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
                            </svg>
                            WhatsApp
                        </button>
                    )}
                    <button
                        onClick={onClose}
                        className="flex-1 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium transition-colors"
                    >
                        Close
                    </button>
                </div>
            </div>
        </div>
    );
};

const UpdateModal = ({ info, onClose, onConfirm }) => {
    if (!info) return null;

    if (info.status === 'success') {
        return (
            <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-md animate-fade-in p-4 overflow-hidden">
                <div className="bg-[#151322] border border-white/10 w-[90%] max-w-sm rounded-3xl overflow-hidden shadow-2xl relative">
                    <div className="p-8 text-center animate-slide-up">
                        <div className="w-16 h-16 bg-green-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-green-500/20">
                            <Check size={32} className="text-green-500" />
                        </div>
                        <h3 className="font-serif font-bold text-xl text-white mb-2">Update Complete</h3>
                        <p className="text-white/70 text-sm mb-8 leading-relaxed">
                            <strong className="text-white">{info.name}</strong> has been downloaded and is ready to use!
                        </p>
                        <button
                            onClick={onClose}
                            className="w-full py-3 rounded-xl bg-green-500 hover:bg-green-600 text-white font-bold transition-colors shadow-lg shadow-green-500/20"
                        >
                            Awesome!
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (info.status === 'error') {
        return (
            <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-md animate-fade-in p-4 overflow-hidden">
                <div className="bg-[#151322] border border-white/10 w-[90%] max-w-sm rounded-3xl overflow-hidden shadow-2xl relative">
                    <div className="p-8 text-center animate-slide-up">
                        <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-red-500/20">
                            <AlertCircle size={32} className="text-red-500" />
                        </div>
                        <h3 className="font-serif font-bold text-xl text-white mb-2">Update Failed</h3>
                        <p className="text-white/70 text-sm mb-8 leading-relaxed">
                            We couldn't download the update for <strong className="text-white">{info.name}</strong>. Please check your connection and try again.
                        </p>
                        <button
                            onClick={onClose}
                            className="w-full py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold transition-colors"
                        >
                            Close
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-md animate-fade-in p-4 overflow-hidden">
            <div className="bg-[#151322] border border-white/10 w-[90%] max-w-sm rounded-3xl overflow-hidden shadow-2xl relative">
                <div className="p-8 text-center">
                    <div className="w-16 h-16 bg-accent-blue/10 rounded-full flex items-center justify-center mx-auto mb-4 border border-accent-blue/20">
                        <Download size={32} className={`text-accent-blue ${info.downloading ? 'animate-bounce' : ''}`} />
                    </div>
                    <h3 className="font-serif font-bold text-xl text-white mb-2">
                        {info.downloading ? 'Downloading Update...' : 'Update Available'}
                    </h3>
                    <p className="text-white/70 text-sm mb-8 leading-relaxed">
                        {info.downloading
                            ? `Please wait while we sync the latest corrections for ${info.name}.`
                            : `There is a new or corrected version of `}
                        {!info.downloading && <strong className="text-white">{info.name}</strong>}
                        {!info.downloading && `. Would you like to download it now?`}
                    </p>
                    <div className="flex gap-3">
                        <button
                            onClick={onClose}
                            disabled={info.downloading}
                            className="flex-1 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium transition-colors disabled:opacity-50"
                        >
                            Not Now
                        </button>
                        <button
                            onClick={() => onConfirm(info)}
                            disabled={info.downloading}
                            className="flex-1 py-3 rounded-xl bg-accent-blue hover:bg-accent-blue/90 text-white font-bold transition-colors shadow-lg shadow-accent-blue/20 disabled:hidden flex items-center justify-center"
                        >
                            Download
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

const Home = ({ onSongClick, userName, onProfileClick, onSongSelect, lastReadSong, showContinueReading = true, layout = 'default', forceOpenSermon = false, onSermonOpened, lowPowerMode = false, hasUnreadUpdates = false, onOpenWhatsNew, onAddCustomBook }) => {
    const [dailySermon, setDailySermon] = useState(null);
    const [isSermonOpen, setIsSermonOpen] = useState(false);
    const [bookUpdates, setBookUpdates] = useState({});
    const [updateModalInfo, setUpdateModalInfo] = useState(null);
    const [customBooks, setCustomBooks] = useState([]);
    const [showAddBookOptions, setShowAddBookOptions] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [toast, setToast] = useState(null);

    const handleImportBook = async (event) => {
        const file = event.target.files[0];
        if (!file) return;

        setShowAddBookOptions(false);
        setIsImporting(true);

        try {
            const text = await file.text();
            const data = JSON.parse(text);

            if (data.type !== 'church_songs_custom_book') {
                setToast({ message: 'Invalid file format. Please select a valid custom song book file (.csb.json).', type: 'error' });
                return;
            }

            const newBook = await createCustomBook(data.book.name, data.book.icon);
            
            if (data.songs && Array.isArray(data.songs)) {
                for (const song of data.songs) {
                    await addCustomSong(newBook.id, song);
                }
            }

            setToast({ message: `Successfully imported "${data.book.name}" with ${data.songs?.length || 0} songs.`, type: 'success' });
            window.dispatchEvent(new Event('app:custom_books_updated'));
            
        } catch (error) {
            console.error('Import error:', error);
            setToast({ message: 'Failed to import book. The file might be corrupted.', type: 'error' });
        } finally {
            setIsImporting(false);
            event.target.value = '';
        }
    };

    useEffect(() => {
        const loadBooks = async () => {
            const books = await getCustomBooks();
            setCustomBooks(books);
        };
        loadBooks();

        window.addEventListener('app:custom_books_updated', loadBooks);
        return () => window.removeEventListener('app:custom_books_updated', loadBooks);
    }, []);

    useEffect(() => {
        const updateBadges = () => {
            try {
                const flags = JSON.parse(localStorage.getItem('church_app_update_flags') || '{}');
                setBookUpdates(flags);
            } catch (e) { }
        };

        updateBadges();
        window.addEventListener('app:updates_available', updateBadges);
        return () => window.removeEventListener('app:updates_available', updateBadges);
    }, []);

    // Play Store App Update State
    const [appUpdateInfo, setAppUpdateInfo] = useState(null);
    const [isDownloading, setIsDownloading] = useState(false);
    const [downloadProgress, setDownloadProgress] = useState(0);

    const [streakData, setStreakData] = useState({ currentStreak: 0, freezesAvailable: 0, bestStreak: 0 });
    const [isStreakModalOpen, setIsStreakModalOpen] = useState(false);
    const [celebrationBadge, setCelebrationBadge] = useState(null);
    const [pendingCelebration, setPendingCelebration] = useState(null);

    const activeBadge = getCurrentBadge();

    useEffect(() => {
        const data = getStreakData();
        setStreakData(data);
        // If they force-closed the app before seeing the celebration, show it now
        if (data.justEarnedBadge) {
            setCelebrationBadge(data.justEarnedBadge);
            clearJustEarnedBadge();
        }
    }, []);

    useEffect(() => {
        const checkAppUpdate = async () => {
            try {
                const info = await AppUpdate.getAppUpdateInfo();
                // 2 = UPDATE_AVAILABLE, 3 = UPDATE_IN_PROGRESS
                // 11 = DOWNLOADED (ready to install)
                if (info.updateAvailability === 2 || info.installStatus === 11) {
                    setAppUpdateInfo(info);
                }
            } catch (e) {
                console.log("App update check skipped (likely web environment)");
            }
        };
        checkAppUpdate();

        // Listen to download progress if we want, but for flexible, we just wait for DOWNLOADED status
        let listener = null;
        const setupListener = async () => {
            try {
                listener = await AppUpdate.addListener('onFlexibleUpdateStateChange', (state) => {
                    // installStatus 2 = DOWNLOADING
                    if (state.installStatus === 2) {
                        setIsDownloading(true);
                        if (state.bytesDownloaded !== undefined && state.totalBytesToDownload !== undefined && state.totalBytesToDownload > 0) {
                            const progress = Math.round((state.bytesDownloaded / state.totalBytesToDownload) * 100);
                            setDownloadProgress(progress);
                        }
                    }
                    if (state.installStatus === 11) { // DOWNLOADED
                        setIsDownloading(false);
                        setDownloadProgress(100);
                        setAppUpdateInfo(prev => ({ ...prev, installStatus: 11 }));
                    }
                    // installStatus 5 = FAILED, 6 = CANCELED
                    if (state.installStatus === 5 || state.installStatus === 6) {
                        setIsDownloading(false);
                        setDownloadProgress(0);
                    }
                });
            } catch (e) { }
        };
        setupListener();

        return () => {
            if (listener) listener.remove();
        };
    }, []);

    // Streams in the Desert State
    const [streamsSermon, setStreamsSermon] = useState(null);
    const [isStreamsOpen, setIsStreamsOpen] = useState(false);
    const [streamsLang, setStreamsLang] = useState(() => localStorage.getItem('streams_lang') || 'en'); // 'en' or 'te'

    useEffect(() => {
        localStorage.setItem('streams_lang', streamsLang);
    }, [streamsLang]);

    // Daily Bread Logic
    const loadDailySermon = () => {
        const now = new Date();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const todayStr = `${month}-${day}`;

        const entry = dailyBreadData[todayStr];
        if (entry && entry['en']) {
            setDailySermon({
                ...entry['en'],
                date: now
            });
        } else {
            setDailySermon(null);
        }
    };

    useEffect(() => {
        loadDailySermon();
    }, []);

    // Deep link effect
    useEffect(() => {
        if (forceOpenSermon) {
            // Force fetch latest data to ensure we have the triggered sermon
            loadDailySermon();
            if (dailySermon || true) { // Open regardless, let UI handle loading state if needed
                setIsSermonOpen(true);
                if (onSermonOpened) onSermonOpened();
            }
        }
    }, [forceOpenSermon, onSermonOpened]);

    // Streams in the Desert Logic
    useEffect(() => {
        const loadStreams = async (lang) => {
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            const todayStr = `${year}-${month}-${day}`;

            try {
                const sermon = await getStreamsSermon(todayStr, lang);
                if (sermon) {
                    setStreamsSermon(sermon);
                } else {
                    setStreamsSermon(null);
                }
            } catch (error) {
                console.error("Failed to fetch Streams sermon", error);
            }
        };
        loadStreams(streamsLang);
    }, [streamsLang]);

    const handleStreamsLangToggle = () => {
        setStreamsLang(prev => prev === 'en' ? 'te' : 'en');
    };

    // Intercept Android back button while any modal is open
    useEffect(() => {
        const handleBack = (e) => {
            if (updateModalInfo) {
                // Don't allow closing during an active download
                if (!updateModalInfo.downloading) {
                    setUpdateModalInfo(null);
                    e.preventDefault();
                }
            } else if (isSermonOpen) {
                setIsSermonOpen(false);
                loadDailySermon(); // Reset to today on close
                e.preventDefault();
            } else if (isStreamsOpen) {
                setIsStreamsOpen(false);
                e.preventDefault();
            } else if (showAddBookOptions) {
                setShowAddBookOptions(false);
                e.preventDefault();
            } else if (isStreakModalOpen) {
                setIsStreakModalOpen(false);
                e.preventDefault();
            } else if (celebrationBadge) {
                setCelebrationBadge(null);
                clearJustEarnedBadge();
                e.preventDefault();
            }
        };

        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [isSermonOpen, isStreamsOpen, updateModalInfo, showAddBookOptions, isStreakModalOpen, celebrationBadge]);

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good Morning';
        if (hour < 18) return 'Good Afternoon';
        return 'Good Evening';
    };
    const greeting = getGreeting();
    const displayName = userName ? `, ${userName}` : '';

    // Determine what to show in the "Continue Reading" slot
    const displayedSong = lastReadSong;
    const sectionTitle = "Continue Singing 🎵 🎶";

    // Filter categories to only show those with songs (always show Christmas Carols)
    const allSongs = getAllSongs();
    const categories = CATEGORIES.filter(cat => {
        if (cat.id === 'christmasCarols') return true;
        const catId = cat.id.toLowerCase();
        return allSongs.some(s =>
            s.category?.toLowerCase() === catId ||
            (catId === 'hymns' && s.category?.toLowerCase() === 'hymns') ||
            (catId === 'choruses' && s.category?.toLowerCase() === 'choruses')
        );
    });

    // Read language preference for Continue Singing
    const preferRomanized = (() => {
        if (!displayedSong) return false;
        const categoryKey = displayedSong.category?.toLowerCase().replace(/\s+/g, '_') || 'default';
        const storageKey = `church_songs_lang_pref_${categoryKey}`;
        const saved = localStorage.getItem(storageKey);
        if (saved !== null) {
            return saved === 'true';
        }
        return false;
    })();

    // --- Sections Render Helpers ---
    const isChorus = displayedSong?.documentId === 'EnglishChoruses' || displayedSong?.category?.toLowerCase() === 'choruses';
    const currentDisplayTitle = displayedSong ? (preferRomanized ? (displayedSong.teluguTitle || (!isChorus && displayedSong.romanizedTitle) || displayedSong.title) : displayedSong.title) : '';

    const ContinueReadingSection = displayedSong ? (
        <section className="mb-8">
            <div className="flex justify-between items-end mb-4">
                <h2 className="text-lg font-semibold text-white">{sectionTitle}</h2>
            </div>

            <div className="card-glass p-5 relative overflow-hidden group">
                <div className="absolute top-0 right-0 p-4 opacity-10">
                    <Music size={120} />
                </div>

                <div className="relative z-10">
                    <span className="text-xs font-bold text-accent-glow uppercase tracking-wider mb-1 block">
                        {displayedSong.number ? (() => {
                            const cat = (displayedSong.category || '').toLowerCase();
                            if (cat.includes('hymn')) return `Hymn #${displayedSong.number}`;
                            if (cat.includes('chorus') || cat.includes('child')) return `Chorus #${displayedSong.number}`;
                            if (cat.includes('supple')) return `Supplement #${displayedSong.number}`;
                            if (cat.includes('christmas') || cat.includes('carol')) return `Carol #${displayedSong.number}`;
                            if (cat.includes('gospel')) return `Gospel #${displayedSong.number}`;
                            return `Song #${displayedSong.number}`;
                        })() : 'Worship Song'}
                    </span>
                    <h3
                        className="text-2xl font-serif font-bold text-white mb-2 break-words"
                        style={{ overflowWrap: 'anywhere' }}
                    >
                        {currentDisplayTitle}
                    </h3>
                    <p className="text-muted text-sm line-clamp-2 max-w-[80%]">
                        {(() => {
                            const rawLyrics = preferRomanized
                                ? (displayedSong.teluguLyrics || displayedSong.romanizedLyrics || displayedSong.lyrics)
                                : displayedSong.lyrics;

                            if (Array.isArray(rawLyrics)) {
                                return rawLyrics[0]?.lines?.slice(0, 2).join(' ') || '';
                            }
                            return rawLyrics;
                        })()}
                        ...
                    </p>

                    <button
                        onClick={async () => {
                            if (onSongSelect) {
                                if (displayedSong.isCustom && displayedSong.bookId) {
                                    const { getSongsForBook } = await import('../services/customBooksStorage');
                                    const bookSongs = await getSongsForBook(displayedSong.bookId);
                                    const context = bookSongs
                                        .map(s => ({ ...s, category: displayedSong.category }))
                                        .sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));

                                    onSongSelect(displayedSong, context.length > 0 ? context : [displayedSong]);
                                } else {
                                    // Generate context list for navigation
                                    const all = getAllSongs();
                                    const context = all
                                        .filter(s => s.category?.toLowerCase() === displayedSong.category?.toLowerCase())
                                        .sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));

                                    onSongSelect(displayedSong, context.length > 0 ? context : [displayedSong]);
                                }
                            }
                        }}
                        className="mt-4 flex items-center gap-2 bg-white/10 hover:bg-white/20 transition-colors px-4 py-2 rounded-full backdrop-blur-md"
                    >
                        <Play size={16} fill="currentColor" />
                        <span className="text-sm font-medium">Sing Now</span>
                    </button>
                </div>
            </div>
        </section>
    ) : null;

    const DailyInspirationSection = (
        <section className="mb-8 animate-fade-in-up">
            <div className="flex justify-between items-end mb-4">
                <h2 className="text-lg font-semibold text-white">Daily Inspiration ✝️</h2>
            </div>

            <div className="grid grid-cols-1 gap-4">
                {/* Daily Bread (Original Sermon) */}
                {dailySermon && (
                    <div
                        onClick={() => {
                            setIsSermonOpen(true);
                            const updatedData = markDevotionalRead('dailyBread');
                            setStreakData(updatedData);
                            if (updatedData.justEarnedBadge) setPendingCelebration(updatedData.justEarnedBadge);
                        }}
                        className="card-glass p-5 relative overflow-hidden group cursor-pointer hover:bg-white/10 transition-colors border border-white/5"
                    >
                        <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                            <BookOpen size={80} />
                        </div>
                        <div className="relative z-10 flex flex-col h-full">
                            <span className="text-xs font-bold text-accent-blue uppercase tracking-wider mb-1 block">
                                Word of the Day
                            </span>
                            <h3 className="text-lg font-serif font-bold text-white mb-1 line-clamp-1">{dailySermon.title}</h3>
                            <p className="text-muted text-xs line-clamp-2 mb-3">{dailySermon.content}</p>
                            <div className="mt-auto flex items-center justify-between">
                                <div className="flex items-center text-xs font-bold text-accent-blue">
                                    Read Devotional <ChevronRight size={12} className="ml-1" />
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Streams in the Desert (New) */}
                <div
                    id="streams-tile"
                    onClick={() => {
                        setIsStreamsOpen(true);
                        const updatedData = markDevotionalRead('streams');
                        setStreakData(updatedData);
                        if (updatedData.justEarnedBadge) setPendingCelebration(updatedData.justEarnedBadge);
                    }}
                    className={`card-glass p-5 relative overflow-hidden group cursor-pointer transition-colors ${lowPowerMode
                        ? 'border border-white/10 hover:border-white/20'
                        : 'border border-yellow-500/20 hover:border-yellow-500/40'
                        }`}
                >
                    
                    {/* Golden Glow Effect */}
                    <div className={`absolute inset-0 transition-colors ${lowPowerMode ? 'bg-white/2 group-hover:bg-white/5' : 'bg-yellow-500/5 group-hover:bg-yellow-500/10'
                        }`} />

                    <div className={`absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity ${lowPowerMode ? 'text-white/60' : 'text-yellow-500'
                        }`}>
                        <Sun size={80} />
                    </div>
                    <div className="relative z-10 flex flex-col h-full">
                        <span className={`text-xs font-bold uppercase tracking-wider mb-1 block ${lowPowerMode ? 'text-white/60' : 'text-yellow-500'
                            }`}>
                            {streamsLang === 'te' ? 'ఎడారిలో సెలయేర్లు' : 'Streams in the Desert'}
                        </span>
                        <h3 className="text-lg font-serif font-bold text-white mb-1 line-clamp-1">
                            {streamsSermon ? streamsSermon.title : (streamsLang === 'te' ? 'ఎడారిలో సెలయేర్లు' : 'Streams in the Desert')}
                        </h3>
                        <p className="text-muted text-xs line-clamp-2 mb-3">
                            {streamsSermon ? stripHtml(streamsSermon.content) : (streamsLang === 'te' ? 'నేటి ఎడారిలో సెలయేర్లు ఇంకా అందుబాటులోకి రాలేదు. దయచేసి భాష మార్చండి .' : 'Tap to read today\'s devotional content...')}
                        </p>
                        <div className="mt-auto flex items-center justify-between">
                            <div className={`flex items-center text-xs font-bold ${lowPowerMode ? 'text-white/70' : 'text-yellow-500'
                                }`}>
                                {streamsLang === 'te' ? 'తెరవండి' : 'Open'} <ChevronRight size={12} className="ml-1" />
                            </div>
                            <span className={`text-[10px] px-2 py-0.5 rounded uppercase font-bold ${lowPowerMode
                                ? 'bg-white/10 text-white/70 border border-white/20'
                                : 'bg-yellow-500/20 text-yellow-200 border border-yellow-500/30'
                                }`}>
                                {streamsLang === 'en' ? 'English' : 'Telugu'}
                            </span>
                        </div>
                    </div>
                </div>

            </div>
        </section>
    );

    const SongBooksSection = (
        <section className="mb-4">
            <h2 className="text-lg font-semibold text-white mb-4">Song Books 📖</h2>
            <div className="grid grid-cols-2 gap-4">
                {categories.map((cat) => {
                    // Map the current category to the exact spelling used in Admin/Cloud database
                    const bookIdForCloud = cat.name === 'Aradhana Geethalu' ? 'Telugu' : cat.name.replace(/\s+/g, '');
                    const hasUpdate = bookUpdates[bookIdForCloud] || bookUpdates[cat.id.replace(/\s+/g, '')];

                    return (
                        <button
                            key={cat.id}
                            id={`book-btn-${bookIdForCloud}`}
                            onClick={() => onSongClick(cat)}
                            className="card-glass p-4 h-32 flex flex-col justify-between items-start hover:bg-white/5 transition-all text-left relative group w-full"
                        >
                            {hasUpdate && (
                                <div
                                    onClick={(e) => {
                                        e.stopPropagation(); // Stop the card from opening
                                        setUpdateModalInfo({ id: bookIdForCloud, name: cat.name });
                                    }}
                                    className="absolute top-2 right-2 flex items-center gap-1 bg-accent-blue text-white text-[10px] font-bold px-2 py-1 rounded-full shadow-lg border border-accent-blue/50 animate-pulse cursor-pointer hover:bg-accent-blue/80 transition-colors z-10"
                                >
                                    <Download size={10} /> Update
                                </div>
                            )}
                            <div className={`p-2 rounded-xl bg-gradient-to-br ${cat.color} opacity-80 group-hover:opacity-100 shadow-lg pointer-events-none`}>
                                <cat.icon size={20} className="text-white" />
                            </div>
                            <span className="font-medium text-white pointer-events-none">{cat.name}</span>
                        </button>
                    );
                })}

                {/* Custom Books */}
                {customBooks.map(book => {
                    const IconComponent = getIconComponent(book.icon);
                    return (
                        <button
                            key={book.id}
                            onClick={() => onSongClick({ ...book, isCustomBook: true })}
                            className="card-glass p-4 h-32 flex flex-col justify-between items-start hover:bg-white/5 transition-all text-left relative group w-full border border-accent-violet/20"
                        >
                            <div className="absolute top-2 right-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-accent-violet/20 text-accent-violet border border-accent-violet/30">
                                Custom
                            </div>
                            <div className={`p-2 rounded-xl bg-gradient-to-br from-accent-violet to-purple-600 opacity-80 group-hover:opacity-100 shadow-lg pointer-events-none`}>
                                <IconComponent size={20} className="text-white" />
                            </div>
                            <span className="font-medium text-white pointer-events-none line-clamp-2">{book.name}</span>
                        </button>
                    );
                })}

                {/* Add Custom Book Button */}
                <button
                    onClick={() => setShowAddBookOptions(true)}
                    className="card-glass p-4 h-32 flex flex-col justify-center items-center hover:bg-white/5 transition-all text-center relative group w-full border border-dashed border-white/20"
                >
                    <div className="p-3 rounded-xl bg-white/5 group-hover:bg-accent-violet/20 transition-colors shadow-sm mb-2">
                        <Plus size={24} className="text-white/60 group-hover:text-accent-violet" />
                    </div>
                    <span className="font-medium text-white/60 group-hover:text-white transition-colors text-sm">Add Book</span>
                </button>
            </div>
        </section>
    );

    return (
        <>
            {/* Full Screen Overlays */}
            {isImporting && <SpinnerOverlay message="Importing Book..." />}
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
            {showAddBookOptions && (
                <AddBookOptionsModal 
                    onClose={() => setShowAddBookOptions(false)}
                    onCreateNew={() => {
                        setShowAddBookOptions(false);
                        onAddCustomBook();
                    }}
                    onImport={handleImportBook}
                />
            )}
            {updateModalInfo && <UpdateModal
                info={updateModalInfo}
                onClose={() => setUpdateModalInfo(null)}
                onConfirm={(info) => {
                    const isStreams = info.id === 'streams_in_the_desert';
                    const btn = document.getElementById(isStreams ? 'streams-tile' : `book-btn-${info.id}`);
                    if (btn) btn.style.opacity = '0.5';
                    setUpdateModalInfo({ ...info, downloading: true });
                    import('../services/sync').then(({ syncSpecificBook, syncStreamsUpdate }) => {
                        const syncFn = isStreams ? syncStreamsUpdate() : syncSpecificBook(info.id);
                        syncFn.then(success => {
                            if (btn) btn.style.opacity = '1';
                            if (success) {
                                setUpdateModalInfo({ ...info, downloading: false, status: 'success' });
                            } else {
                                setUpdateModalInfo({ ...info, downloading: false, status: 'error' });
                            }
                        });
                    });
                }}
            />}
            {isSermonOpen && <SermonModal
                sermon={dailySermon}
                onClose={() => {
                    setIsSermonOpen(false);
                    // Reset to today when modal closes so it's fresh for next open
                    loadDailySermon();
                    if (pendingCelebration) {
                        setCelebrationBadge(pendingCelebration);
                        setPendingCelebration(null);
                    }
                }}
                setDailySermon={setDailySermon}
                lowPowerMode={lowPowerMode}
            />}
            {isStreamsOpen && <StreamsModal
                sermon={streamsSermon}
                onClose={() => {
                    setIsStreamsOpen(false);
                    if (pendingCelebration) {
                        setCelebrationBadge(pendingCelebration);
                        setPendingCelebration(null);
                    }
                }}
                onLanguageChange={handleStreamsLangToggle}
                currentLang={streamsLang}
                lowPowerMode={lowPowerMode}
            />}
            {isStreakModalOpen && <StreakModal onClose={() => setIsStreakModalOpen(false)} />}
            {celebrationBadge && <BadgeCelebrationModal badge={celebrationBadge} onClose={() => {
                setCelebrationBadge(null);
                clearJustEarnedBadge();
            }} />}

            {/* Main Content */}
            <div className="pb-24 px-5 animate-fade-in relative z-0" style={{ paddingTop: 'calc(2rem + env(safe-area-inset-top, 0px))' }}>
                {/* App Update Banner */}
                {appUpdateInfo && (
                    <div
                        onClick={async () => {
                            try {
                                if (appUpdateInfo.installStatus === 11) {
                                    await AppUpdate.completeFlexibleUpdate();
                                } else if (!isDownloading) {
                                    setIsDownloading(true);
                                    const result = await AppUpdate.startFlexibleUpdate();
                                    // result.code is 0 (RESULT_CANCELED) if user closes the modal.
                                    // result.code is -1 (RESULT_OK) if user accepts the update.
                                    if (result && result.code !== -1) {
                                        setIsDownloading(false);
                                    }
                                }
                            } catch (e) {
                                console.error("Error starting update", e);
                                setIsDownloading(false);
                            }
                        }}
                        className={`mb-6 rounded-xl overflow-hidden cursor-pointer transition-colors shadow-lg shadow-yellow-500/20 ${isDownloading ? '' : 'animate-pulse'
                            }`}
                    >
                        <div className="bg-yellow-500 hover:bg-yellow-400 transition-colors p-4 flex items-center justify-between">
                            <div className="flex flex-col flex-1">
                                <span className="font-bold text-bg-dark text-sm">
                                    {appUpdateInfo.installStatus === 11
                                        ? 'Update Ready to Install!'
                                        : isDownloading
                                            ? `Downloading Update... ${downloadProgress}%`
                                            : 'A new app version is available!'}
                                </span>
                                <span className="text-bg-dark/80 text-xs mt-0.5 font-medium">
                                    {appUpdateInfo.installStatus === 11
                                        ? 'Tap to restart the app'
                                        : isDownloading
                                            ? 'Please wait while the update downloads'
                                            : 'Tap here to download update'}
                                </span>
                            </div>
                            <div className="w-10 h-10 bg-bg-dark/10 rounded-full flex items-center justify-center shrink-0 ml-3">
                                {appUpdateInfo.installStatus === 11
                                    ? <Check size={20} className="text-bg-dark" />
                                    : isDownloading
                                        ? <span className="text-bg-dark font-bold text-xs">{downloadProgress}%</span>
                                        : <Download size={20} className="text-bg-dark" />
                                }
                            </div>
                        </div>
                        {/* Progress bar */}
                        {isDownloading && (
                            <div className="h-1.5 bg-yellow-700/30 w-full">
                                <div
                                    className="h-full bg-bg-dark/60 transition-all duration-300 ease-out"
                                    style={{ width: `${downloadProgress}%` }}
                                />
                            </div>
                        )}
                    </div>
                )}

                <header className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-white opacity-90">{greeting}{displayName}</h1>
                        <p className="text-muted text-sm">Ready to worship?</p>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Streak Widget */}
                        <div
                            onClick={() => setIsStreakModalOpen(true)}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 cursor-pointer hover:bg-white/10 transition-colors active:scale-95"
                        >
                            <Zap size={16} className={streakData.currentStreak > 0 ? "text-accent-violet fill-accent-violet" : "text-white/40"} />
                            <span className="font-bold text-sm text-white">{streakData.currentStreak}</span>
                        </div>

                        {/* Profile Avatar */}
                        <div
                            onClick={() => {
                                if (hasUnreadUpdates && onOpenWhatsNew) {
                                    onOpenWhatsNew();
                                } else {
                                    onProfileClick();
                                }
                            }}
                            className="relative w-10 h-10 rounded-full cursor-pointer hover:scale-105 transition-transform group"
                        >
                            {activeBadge ? (
                                <>
                                    <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-accent-violet to-accent-blue animate-spin-slow" />
                                    <div className="absolute inset-[2px] rounded-full bg-bg-dark z-10" />
                                    <div className={`absolute inset-[2px] rounded-full ${activeBadge.bg} border ${activeBadge.border} flex items-center justify-center z-10 shadow-lg drop-shadow-[0_0_8px_rgba(255,255,255,0.1)]`}>
                                        {activeBadge.icon === 'Star' && <Star size={16} className={`${activeBadge.color} fill-current`} />}
                                        {activeBadge.icon === 'Shield' && <Shield size={16} className={`${activeBadge.color} fill-current`} />}
                                        {activeBadge.icon === 'Mountain' && <Mountain size={16} className={`${activeBadge.color}`} />}
                                        {activeBadge.icon === 'Crown' && <Crown size={16} className={`${activeBadge.color} fill-current`} />}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-accent-violet to-accent-blue animate-spin-slow" />
                                    <div className="absolute inset-[2px] rounded-full bg-bg-dark flex items-center justify-center z-10">
                                        <span className="font-bold text-sm text-white">
                                            {userName
                                                ? userName.split(' ').map(n => n[0]).join('').substring(0, 2).toUpperCase()
                                                : 'G'}
                                        </span>
                                    </div>
                                </>
                            )}

                            {hasUnreadUpdates && (
                                <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 z-20">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-red-500 border-2 border-bg-dark"></span>
                                </span>
                            )}
                        </div>
                    </div>
                </header>

                {/* Layout Rendering */}
                <div className="space-y-8">
                    {(() => {
                        // Fallback for legacy string or undefined
                        let renderOrder = layout;
                        if (!Array.isArray(layout)) {
                            if (layout === 'songs_top') renderOrder = ['songBooks', 'continueReading', 'dailyInspiration'];
                            else renderOrder = ['continueReading', 'dailyInspiration', 'songBooks'];
                        }

                        return renderOrder.map(sectionId => {
                            switch (sectionId) {
                                case 'continueReading':
                                    return (showContinueReading && displayedSong) ? <React.Fragment key="continueReading">{ContinueReadingSection}</React.Fragment> : null;
                                case 'dailyInspiration':
                                    return <React.Fragment key="dailyInspiration">{DailyInspirationSection}</React.Fragment>;
                                case 'songBooks':
                                    return <React.Fragment key="songBooks">{SongBooksSection}</React.Fragment>;
                                default:
                                    return null;
                            }
                        });
                    })()}
                </div>
            </div>
        </>
    );
};

export default Home;
