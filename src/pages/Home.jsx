import React, { useState, useEffect, useRef } from 'react';
import { Sun, Play, Search, History, Star, PlayCircle, BookOpen, Music, X, Home as HomeIcon, ChevronRight, ChevronDown, Share2, Heart, User, Settings as SettingsIcon, Bell, Music2, Book, Bookmark, Compass, Globe, Type, ArrowLeft, Calendar, Download, Check, AlertCircle, Guitar, Flame, Users, Tent, Sparkles, Zap, Shield, Mountain, Crown, Plus, SlidersHorizontal, Headphones, Image as ImageIcon, RefreshCw } from 'lucide-react';
import { Share } from '@capacitor/share';
import { AppUpdate } from '@capawesome/capacitor-app-update';
import { CATEGORIES } from '../data/categories';
import { getAllSongs } from '../utils/songStorage';
import { getCustomBooks, createCustomBook, addCustomSong } from '../services/customBooksStorage';
import { getStreamsSermon } from '../services/firebase';
import dailyBreadData from '../data/dailyBread.json';
import StreakModal from '../components/StreakModal';
import BadgeCelebrationModal from '../components/BadgeCelebrationModal';
import DevotionalReader from '../features/devotionals/DevotionalReader';
import { BOOKS_BY_OSIS, DEFAULT_TRANSLATIONS, getBiblePrefs, saveBiblePrefs, getInstalledTranslations, getCachedCatalogSnapshot, resolveVerseRefForTranslation } from '../features/bible/bibleStorage';
import CustomizeHomeModal from '../features/home/CustomizeHomeModal';
import VerseImageStudioModal from '../features/bible/VerseImageStudioModal';
import { getDailyScenicBackdrop } from '../features/bible/verseBackdrops';
import { loadHomeWidgets, saveHomeWidgets, getCachedOurMannaVerse, fetchDailyVerseFromOurManna, shouldRevalidateOurMannaVerse } from '../features/home/homeWidgetsConfig';
import { loadPlansState } from '../features/plans/plansStorage';
import { getCachedPlansCatalogSnapshot, resolvePlanLocale } from '../features/plans/plansCatalogService';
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

const Home = ({ onSongClick, userName, onProfileClick, onSongSelect, lastReadSong, showContinueReading = true, layout = 'default', forceOpenSermon = false, onSermonOpened, lowPowerMode = false, hasUnreadUpdates = false, onOpenWhatsNew, onAddCustomBook, onNavigateTab }) => {
    const [dailySermon, setDailySermon] = useState(null);
    const [isSermonOpen, setIsSermonOpen] = useState(false);
    const [bookUpdates, setBookUpdates] = useState({});
    const [updateModalInfo, setUpdateModalInfo] = useState(null);
    const [customBooks, setCustomBooks] = useState([]);
    const [showAddBookOptions, setShowAddBookOptions] = useState(false);
    const [isImporting, setIsImporting] = useState(false);
    const [toast, setToast] = useState(null);
    const [widgets, setWidgets] = useState(() => loadHomeWidgets());
    const [isCustomizeOpen, setIsCustomizeOpen] = useState(false);
    const [isVerseStudioOpen, setIsVerseStudioOpen] = useState(false);
    const dailyVotdBackdrop = getDailyScenicBackdrop();
    const [savedVotdRefs, setSavedVotdRefs] = useState(() => {
        try { return JSON.parse(localStorage.getItem('fc_saved_votd_refs') || '[]'); } catch { return []; }
    });
    const [votd, setVotd] = useState(() => getCachedOurMannaVerse());
    const [isLoadingVotd, setIsLoadingVotd] = useState(
        () => !getCachedOurMannaVerse() && (typeof navigator === 'undefined' || navigator.onLine !== false)
    );
    const [votdDisplay, setVotdDisplay] = useState(null);
    const [showVotdBibleMenu, setShowVotdBibleMenu] = useState(false);
    const [installedBiblesVersion, setInstalledBiblesVersion] = useState(0);
    const votdMenuRef = useRef(null);

    useEffect(() => {
        if (!showVotdBibleMenu) return undefined;
        const onDocClick = (e) => {
            if (votdMenuRef.current && !votdMenuRef.current.contains(e.target)) {
                setShowVotdBibleMenu(false);
            }
        };
        document.addEventListener('pointerdown', onDocClick);
        return () => document.removeEventListener('pointerdown', onDocClick);
    }, [showVotdBibleMenu]);
    const todayKey = new Date().toISOString().slice(0, 10);
    const [dailyBreadReadToday, setDailyBreadReadToday] = useState(() => localStorage.getItem('fc_daily_bread_read_date') === todayKey);

    useEffect(() => {
        saveHomeWidgets(widgets);
    }, [widgets]);

    useEffect(() => {
        try { localStorage.setItem('fc_saved_votd_refs', JSON.stringify(savedVotdRefs)); } catch { }
    }, [savedVotdRefs]);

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

    const isVotdSaved = votd?.canonicalId ? savedVotdRefs.includes(votd.canonicalId) : false;
    const todayDateLabel = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

    const isVotdReady = Boolean(votd);

    const refreshDailyVerse = async () => {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            setIsLoadingVotd(false);
            return null;
        }
        setIsLoadingVotd(true);
        try {
            const fetched = await fetchDailyVerseFromOurManna(new Date(), { forceRefresh: true });
            if (fetched) {
                setVotd(fetched);
            }
            return fetched;
        } finally {
            setIsLoadingVotd(false);
        }
    };

    useEffect(() => {
        let active = true;
        let settleTimer = null;

        // Quiet background rollover check when cached verse may still be yesterday's (zero spinner, zero battery polling)
        const tryRevalidateIfNeeded = () => {
            if (!active) return;
            const latestCached = getCachedOurMannaVerse();
            if (!latestCached || !shouldRevalidateOurMannaVerse(latestCached)) return;
            if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

            fetchDailyVerseFromOurManna().then((fetched) => {
                if (!active || !fetched) return;
                setVotd((prev) =>
                    prev?.ref === fetched.ref && prev?.canonicalId === fetched.canonicalId
                        ? prev
                        : fetched
                );
            });
        };

        if (isVotdReady) {
            setIsLoadingVotd(false);
            tryRevalidateIfNeeded();
            const onResume = () => {
                if (document.visibilityState === 'visible') tryRevalidateIfNeeded();
            };
            window.addEventListener('online', tryRevalidateIfNeeded);
            window.addEventListener('focus', tryRevalidateIfNeeded);
            document.addEventListener('visibilitychange', onResume);
            return () => {
                active = false;
                window.removeEventListener('online', tryRevalidateIfNeeded);
                window.removeEventListener('focus', tryRevalidateIfNeeded);
                document.removeEventListener('visibilitychange', onResume);
            };
        }

        const tryLoad = () => {
            if (!active || getCachedOurMannaVerse()) return;
            if (typeof navigator !== 'undefined' && navigator.onLine === false) {
                setIsLoadingVotd(false);
                return;
            }
            setIsLoadingVotd(true);
            fetchDailyVerseFromOurManna()
                .then((fetched) => {
                    if (!active || !fetched) return;
                    setVotd(fetched);
                })
                .finally(() => {
                    if (active) setIsLoadingVotd(false);
                });
        };

        // Initial check + short Android DNS-settle delay after connectivity changes
        tryLoad();
        const onConnectivitySignal = () => {
            clearTimeout(settleTimer);
            settleTimer = setTimeout(tryLoad, 650);
        };
        const onVisibility = () => {
            if (document.visibilityState === 'visible') onConnectivitySignal();
        };

        window.addEventListener('online', onConnectivitySignal);
        window.addEventListener('focus', onConnectivitySignal);
        document.addEventListener('visibilitychange', onVisibility);
        // Android WebView doesn't always emit 'online' from Quick Settings toggles;
        // poll navigator.onLine every 4s only until today's verse loads.
        const pollTimer = setInterval(tryLoad, 4000);

        return () => {
            active = false;
            clearTimeout(settleTimer);
            clearInterval(pollTimer);
            window.removeEventListener('online', onConnectivitySignal);
            window.removeEventListener('focus', onConnectivitySignal);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, [isVotdReady]);

    useEffect(() => {
        let active = true;
        const syncVotdTranslation = async () => {
            if (!votd?.ref && !votd?.canonicalId) {
                if (active) setVotdDisplay(null);
                return;
            }
            const prefs = getBiblePrefs();
            const primaryId = prefs.translationId || 'nkjv';
            const primaryRes = await resolveVerseRefForTranslation(primaryId, votd.ref || votd.canonicalId);
            if (active) setVotdDisplay(primaryRes);
        };

        syncVotdTranslation();
        const onUpdate = () => {
            setInstalledBiblesVersion((v) => v + 1);
            syncVotdTranslation();
        };
        window.addEventListener('app:bible_prefs_updated', onUpdate);
        window.addEventListener('app:bible_registry_updated', onUpdate);
        return () => {
            active = false;
            window.removeEventListener('app:bible_prefs_updated', onUpdate);
            window.removeEventListener('app:bible_registry_updated', onUpdate);
        };
    }, [votd?.canonicalId, votd?.ref]);

    const votdPrimaryText = votdDisplay?.text || votd?.text || '';
    const votdPrimaryRef = votdDisplay?.displayRef || votd?.ref || '';
    const votdPrimaryShort = votdDisplay?.shortName || '';

    const currentBiblePrefs = getBiblePrefs();
    const installedBiblesList = (() => {
        void installedBiblesVersion;
        const installedMap = getInstalledTranslations();
        const catalogList = getCachedCatalogSnapshot()?.translations || [];
        const merged = [...catalogList];
        for (const def of DEFAULT_TRANSLATIONS) {
            if (!merged.some((t) => t.id === def.id)) merged.push(def);
        }
        return merged.filter((t) => Boolean(installedMap[t.id]));
    })();

    const handleSwitchActiveBible = (nextId) => {
        const prev = getBiblePrefs();
        if (!nextId || nextId === prev.translationId) {
            setShowVotdBibleMenu(false);
            return;
        }
        const nextSecondary =
            nextId === prev.secondaryTranslationId ? prev.translationId : prev.secondaryTranslationId;
        saveBiblePrefs({
            ...prev,
            translationId: nextId,
            secondaryTranslationId: nextSecondary,
            userSelectedTranslation: true,
        });
        setShowVotdBibleMenu(false);
    };

    const openDisplayedSong = async () => {
        if (!displayedSong || !onSongSelect) return;
        if (displayedSong.isCustom && displayedSong.bookId) {
            const { getSongsForBook } = await import('../services/customBooksStorage');
            const bookSongs = await getSongsForBook(displayedSong.bookId);
            const context = bookSongs
                .map(s => ({ ...s, category: displayedSong.category }))
                .sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));
            onSongSelect(displayedSong, context.length > 0 ? context : [displayedSong]);
        } else {
            const all = getAllSongs();
            const context = all
                .filter(s => s.category?.toLowerCase() === displayedSong.category?.toLowerCase())
                .sort((a, b) => (parseInt(a.number) || 0) - (parseInt(b.number) || 0));
            onSongSelect(displayedSong, context.length > 0 ? context : [displayedSong]);
        }
    };

    const toggleSaveVotd = () => {
        if (!votd?.canonicalId) return;
        setSavedVotdRefs((prev) => {
            const exists = prev.includes(votd.canonicalId);
            setToast({ message: exists ? 'Removed from Saved Verses' : 'Saved Verse of the Day', type: 'success' });
            return exists ? prev.filter((id) => id !== votd.canonicalId) : [...prev, votd.canonicalId];
        });
    };

    const handleShareVotd = async () => {
        if (!votd) return;
        const text = `"${votdPrimaryText}" — ${votdPrimaryRef}${votdPrimaryShort ? ` (${votdPrimaryShort})` : ''}\n\nShared via Faith Companion`;
        try {
            await Share.share({ title: votdPrimaryRef, text });
        } catch {
            try {
                await navigator.clipboard.writeText(text);
                setToast({ message: 'Verse copied to clipboard', type: 'success' });
            } catch { }
        }
    };

    const renderHomeWidget = (widgetId) => {
        switch (widgetId) {
            case 'votd':
                return (
                    <div
                        key="votd"
                        onClick={() => {
                            if (showVotdBibleMenu) {
                                setShowVotdBibleMenu(false);
                                return;
                            }
                            if (!isLoadingVotd && votd) setIsVerseStudioOpen(true);
                        }}
                        className="relative rounded-3xl overflow-hidden shadow-lg cursor-pointer text-white border border-white/15 active:scale-[0.99] transition"
                        style={{ background: dailyVotdBackdrop.fallbackGradient }}
                    >
                        <img
                            src={dailyVotdBackdrop.imageUrl}
                            alt={dailyVotdBackdrop.label}
                            className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                        />
                        <div
                            className="absolute inset-0 pointer-events-none"
                            style={{
                                background:
                                    'linear-gradient(180deg, rgba(10,12,24,0.16) 0%, rgba(10,12,24,0.28) 50%, rgba(10,12,24,0.68) 100%)',
                            }}
                        />

                        <div className="relative z-10 p-4 min-h-[216px] flex flex-col justify-between gap-3">
                            <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="px-2.5 py-0.5 rounded-full bg-black/30 backdrop-blur-md border border-white/25 font-bold uppercase tracking-wide text-amber-200 whitespace-nowrap shrink-0">
                                    Verse of the Day
                                </span>
                                {votdPrimaryShort && (
                                    <div ref={votdMenuRef} className="relative">
                                        {installedBiblesList.length > 1 ? (
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setShowVotdBibleMenu((v) => !v);
                                                }}
                                                aria-label="Switch Bible translation"
                                                aria-expanded={showVotdBibleMenu}
                                                className="px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-md border border-white/25 text-[11px] font-bold text-white inline-flex items-center gap-1 active:scale-95 transition max-w-[190px]"
                                            >
                                                <span className="truncate">{votdPrimaryShort}</span>
                                                <ChevronDown size={12} className={`shrink-0 transition-transform ${showVotdBibleMenu ? 'rotate-180' : ''}`} />
                                            </button>
                                        ) : (
                                            <span className="px-2.5 py-0.5 rounded-full bg-black/30 backdrop-blur-md border border-white/20 text-[11px] font-bold text-white/95 truncate block">
                                                {votdPrimaryShort}
                                            </span>
                                        )}

                                        {showVotdBibleMenu && installedBiblesList.length > 1 && (
                                            <div
                                                onClick={(e) => e.stopPropagation()}
                                                className="absolute right-0 top-full mt-1.5 z-30 min-w-[185px] max-h-[165px] overflow-y-auto rounded-2xl bg-slate-950/95 backdrop-blur-md border border-white/20 shadow-2xl p-1.5 space-y-0.5"
                                            >
                                                {installedBiblesList.map((tr) => {
                                                    const isCurrent = tr.id === currentBiblePrefs.translationId;
                                                    return (
                                                        <button
                                                            key={tr.id}
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                handleSwitchActiveBible(tr.id);
                                                            }}
                                                            className={`w-full px-2.5 py-2 rounded-xl text-left flex items-center justify-between gap-2 transition ${
                                                                isCurrent
                                                                    ? 'bg-amber-400/20 text-amber-200'
                                                                    : 'text-white/90 hover:bg-white/10'
                                                            }`}
                                                        >
                                                            <div className="min-w-0">
                                                                <p className="text-xs font-extrabold truncate">{tr.shortName}</p>
                                                                <p className="text-[10px] text-white/60 truncate">{tr.name}</p>
                                                            </div>
                                                            {isCurrent && <Check size={13} className="text-amber-300 shrink-0" />}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>

                            <div className="space-y-2.5 py-1">
                                {isLoadingVotd ? (
                                    <div className="space-y-2.5 py-1" aria-busy="true" aria-label="Loading Verse of the Day">
                                        <div className="h-4 w-[92%] rounded-full bg-white/25 animate-pulse" />
                                        <div className="h-4 w-[78%] rounded-full bg-white/20 animate-pulse" />
                                        <div className="h-4 w-[52%] rounded-full bg-white/15 animate-pulse" />
                                        <p className="text-xs font-semibold text-amber-200/90 pt-1">
                                            Loading today&apos;s verse...
                                        </p>
                                    </div>
                                ) : !votd ? (
                                    <div className="py-2 space-y-2.5">
                                        <p
                                            className="text-sm font-semibold leading-relaxed text-white/95"
                                            style={{ textShadow: '0 2px 8px rgba(0,0,0,0.72)' }}
                                        >
                                            Connect to the internet to load today&apos;s Verse of the Day.
                                        </p>
                                        <div className="flex items-center gap-2">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    refreshDailyVerse();
                                                }}
                                                className="px-3.5 py-1.5 rounded-full bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 active:scale-95"
                                            >
                                                <RefreshCw size={12} /> Retry
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onNavigateTab?.('bible');
                                                }}
                                                className="px-3.5 py-1.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold active:scale-95"
                                            >
                                                Read Bible →
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <div className="space-y-1.5">
                                        <p
                                            className={`text-base font-serif font-bold text-white ${
                                                votdDisplay?.language === 'te' ? 'leading-[1.75]' : 'leading-relaxed'
                                            }`}
                                            style={{ textShadow: '0 2px 10px rgba(0,0,0,0.68)' }}
                                        >
                                            “{votdPrimaryText}”
                                        </p>
                                        <p
                                            className="text-xs font-extrabold tracking-wide text-amber-200"
                                            style={{ textShadow: '0 1px 6px rgba(0,0,0,0.75)' }}
                                        >
                                            — {votdPrimaryRef}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {votd && (
                                <div className={`flex items-center justify-between gap-2 pt-1 text-xs transition-opacity ${isLoadingVotd ? 'opacity-45 pointer-events-none' : ''}`}>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            onNavigateTab?.('bible', { ref: votd.ref || votd.canonicalId });
                                        }}
                                        className="font-bold text-amber-300 focus:outline-none"
                                    >
                                        Read Chapter →
                                    </button>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setIsVerseStudioOpen(true);
                                            }}
                                            aria-label="Create & Share Verse Image"
                                            title="Create & Share Verse Image"
                                            className="w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white flex items-center justify-center focus:outline-none active:scale-95"
                                        >
                                            <ImageIcon size={15} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                toggleSaveVotd();
                                            }}
                                            aria-label={isVotdSaved ? 'Remove from Saved Verses' : 'Save Verse of the Day'}
                                            title={isVotdSaved ? 'Saved' : 'Save'}
                                            className="w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 flex items-center justify-center focus:outline-none active:scale-95"
                                            style={{ color: isVotdSaved ? '#fde68a' : '#ffffff' }}
                                        >
                                            <Bookmark size={15} fill={isVotdSaved ? 'currentColor' : 'none'} />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                handleShareVotd();
                                            }}
                                            aria-label="Share verse"
                                            title="Share"
                                            className="w-9 h-9 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-white flex items-center justify-center focus:outline-none active:scale-95"
                                        >
                                            <Share2 size={15} />
                                        </button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                );

            case 'devotionals':
                return (
                    <div key="devotionals" className="space-y-2">
                        <div className="flex items-center justify-between px-0.5">
                            <span className="text-xs font-bold uppercase tracking-wide text-text-muted">
                                Today’s Devotionals
                            </span>
                            <span className="text-xs font-bold" style={{ color: 'var(--accent-primary)' }}>
                                {todayDateLabel}
                            </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5">
                            {/* Streams in the Desert */}
                            <div
                                id="streams-tile"
                                onClick={() => {
                                    setIsStreamsOpen(true);
                                    const updatedData = markDevotionalRead('streams');
                                    setStreakData(updatedData);
                                    if (updatedData.justEarnedBadge) setPendingCelebration(updatedData.justEarnedBadge);
                                }}
                                className="fc-streams rounded-2xl p-3 space-y-2 cursor-pointer shadow-sm transition active:scale-[0.98]"
                            >
                                <div className="flex items-center justify-between gap-1">
                                    <span
                                        className="w-6 h-6 rounded-lg flex items-center justify-center"
                                        style={{ background: 'var(--gold-soft)', color: 'var(--gold-ink)' }}
                                    >
                                        <Sun size={13} />
                                    </span>
                                    <button
                                        type="button"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            handleStreamsLangToggle();
                                        }}
                                        className="px-2.5 py-1 rounded-full fc-solid text-xs font-extrabold inline-flex items-center gap-1 shadow-sm active:scale-95 transition focus:outline-none"
                                        style={{ color: 'var(--gold-ink)', borderColor: 'var(--streams-border)' }}
                                        title="Switch Streams language"
                                    >
                                        <Globe size={12} />
                                        <span>{streamsLang === 'te' ? 'EN' : 'తెలుగు'}</span>
                                    </button>
                                </div>
                                <div>
                                    <div className="text-xs font-bold leading-tight" style={{ color: 'var(--gold-ink)' }}>
                                        {streamsLang === 'te' ? 'ఎడారిలో సెలయేర్లు' : 'Streams in the Desert'}
                                    </div>
                                    <div className="text-sm font-extrabold text-text-main leading-snug mt-0.5">
                                        {streamsSermon ? streamsSermon.title : (streamsLang === 'te' ? 'నేటి సందేశం' : 'Streams in the Desert')}
                                    </div>
                                </div>
                            </div>

                            {/* Daily Bread */}
                            <div
                                onClick={() => {
                                    if (!dailySermon) return;
                                    setIsSermonOpen(true);
                                    localStorage.setItem('fc_daily_bread_read_date', todayKey);
                                    setDailyBreadReadToday(true);
                                    const updatedData = markDevotionalRead('dailyBread');
                                    setStreakData(updatedData);
                                    if (updatedData.justEarnedBadge) setPendingCelebration(updatedData.justEarnedBadge);
                                }}
                                className="fc-card rounded-2xl p-3 space-y-2 cursor-pointer shadow-sm transition active:scale-[0.98]"
                            >
                                <div className="flex items-center justify-between gap-1">
                                    <span className="w-6 h-6 rounded-lg fc-accent-soft flex items-center justify-center">
                                        <BookOpen size={13} />
                                    </span>
                                    {dailyBreadReadToday && (
                                        <span
                                            className="px-2.5 py-0.5 rounded-full text-xs font-bold"
                                            style={{ background: 'var(--mint-soft)', color: 'var(--mint-ink)' }}
                                        >
                                            ✓ Read
                                        </span>
                                    )}
                                </div>
                                <div>
                                    <div className="text-xs font-bold truncate" style={{ color: 'var(--accent-primary)' }}>
                                        Daily Bread
                                    </div>
                                    <div className="text-sm font-extrabold text-text-main leading-snug mt-0.5">
                                        {dailySermon ? dailySermon.title : 'Today’s Devotional'}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                );

            case 'resume': {
                const hasVisitedBible = Boolean(localStorage.getItem('fc_bible_prefs_v1'));
                const biblePrefs = hasVisitedBible ? getBiblePrefs() : null;
                const lastPos = biblePrefs?.lastPosition;
                const bibleBookName = lastPos?.osis ? (BOOKS_BY_OSIS[lastPos.osis]?.name || lastPos.osis) : null;

                let lastBookResume = null;
                try {
                    const prog = JSON.parse(localStorage.getItem('fc_book_progress_v1') || '{}');
                    const firstEntry = Object.entries(prog)[0];
                    if (firstEntry) {
                        lastBookResume = { id: firstEntry[0], ch: firstEntry[1] };
                    }
                } catch { }

                const hasAnyResume = Boolean(
                    (showContinueReading && displayedSong) ||
                    (bibleBookName && lastPos?.chapter) ||
                    lastBookResume
                );

                if (!hasAnyResume) return null;

                return (
                    <div key="resume" className="space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wide text-text-muted px-0.5">
                            Continue your journey
                        </div>
                        <div className="fc-card rounded-2xl overflow-hidden divide-y divide-[var(--surface-border)]">
                            {showContinueReading && displayedSong && (
                                <button
                                    type="button"
                                    onClick={openDisplayedSong}
                                    className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left transition hover:bg-[var(--surface-elevated)] active:bg-[var(--surface-elevated)] focus:outline-none"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="w-9 h-9 rounded-xl fc-accent-soft flex items-center justify-center shrink-0">
                                            <Music size={16} />
                                        </span>
                                        <div className="min-w-0">
                                            <div className="text-sm font-extrabold text-text-main truncate">
                                                {currentDisplayTitle}
                                            </div>
                                            <div className="text-xs text-text-muted truncate">
                                                {displayedSong.category || 'Song'} {displayedSong.number ? `· #${displayedSong.number}` : ''}
                                            </div>
                                        </div>
                                    </div>
                                    <ChevronRight size={16} className="text-text-muted shrink-0" />
                                </button>
                            )}
                            {bibleBookName && lastPos?.chapter && (
                                <button
                                    type="button"
                                    onClick={() => onNavigateTab?.('bible')}
                                    className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left transition hover:bg-[var(--surface-elevated)] active:bg-[var(--surface-elevated)] focus:outline-none"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span
                                            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                            style={{ background: 'var(--gold-soft)', color: 'var(--gold-ink)' }}
                                        >
                                            <BookOpen size={16} />
                                        </span>
                                        <div className="min-w-0">
                                            <div className="text-sm font-extrabold text-text-main truncate">
                                                {bibleBookName} {lastPos.chapter}
                                            </div>
                                            <div className="text-xs text-text-muted truncate">Continue reading · Holy Bible</div>
                                        </div>
                                    </div>
                                    <ChevronRight size={16} className="text-text-muted shrink-0" />
                                </button>
                            )}
                            {lastBookResume && (
                                <button
                                    type="button"
                                    onClick={() => onNavigateTab?.('discover')}
                                    className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-left transition hover:bg-[var(--surface-elevated)] active:bg-[var(--surface-elevated)] focus:outline-none"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="w-9 h-9 rounded-xl fc-accent-soft flex items-center justify-center shrink-0">
                                            <Book size={16} />
                                        </span>
                                        <div className="min-w-0">
                                            <div className="text-sm font-extrabold text-text-main truncate">
                                                Gifts of The Holy Spirit
                                            </div>
                                            <div className="text-xs text-text-muted truncate">
                                                Chapter {lastBookResume.ch}
                                            </div>
                                        </div>
                                    </div>
                                    <ChevronRight size={16} className="text-text-muted shrink-0" />
                                </button>
                            )}
                        </div>
                    </div>
                );
            }

            case 'plan': {
                const plansData = loadPlansState();
                const plansCatalog = getCachedPlansCatalogSnapshot();
                const plansListAll = plansCatalog?.plansList || [];
                const activeEntries = Object.entries(plansData.activePlans || {}).filter(([pid, e]) => {
                    if (!e?.started) return false;
                    const meta = plansListAll.find((p) => p.id === pid);
                    return meta && (e.completedDays || []).length < Number(meta.daysTotal || 1);
                });
                const firstActive = activeEntries[0];
                const activeRaw = firstActive
                    ? plansListAll.find((p) => p.id === firstActive[0])
                    : null;
                const featuredRaw = plansListAll.find((p) =>
                    (plansCatalog?.featuredPlanIds || []).includes(p.id)
                ) || plansListAll[0];

                const resolvedPlan = activeRaw
                    ? { ...activeRaw, ...resolvePlanLocale(activeRaw, firstActive[1]?.preferredLanguage) }
                    : featuredRaw
                        ? { ...featuredRaw, ...resolvePlanLocale(featuredRaw) }
                        : null;

                const isUserActive = Boolean(activeRaw && firstActive);
                const daysDone = isUserActive ? (firstActive[1].completedDays || []).length : 0;
                const pctDone = isUserActive && resolvedPlan
                    ? Math.min(100, Math.round((daysDone / Math.max(1, resolvedPlan.daysTotal)) * 100))
                    : 0;

                return (
                    <button
                        key="plan"
                        type="button"
                        onClick={() => onNavigateTab?.('discover', { section: 'plans', planId: resolvedPlan?.id || null })}
                        className="w-full text-left fc-card rounded-2xl p-3.5 space-y-2 transition active:scale-[0.99] focus:outline-none"
                    >
                        <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1.5 font-bold" style={{ color: 'var(--mint-ink)' }}>
                                <Calendar size={13} />
                                <span>
                                    {isUserActive
                                        ? `Reading Plan · Day ${firstActive[1].currentDay || 1} of ${resolvedPlan.daysTotal}`
                                        : 'Reading Plan · Featured'}
                                </span>
                            </span>
                            <span className="font-bold" style={{ color: 'var(--accent-primary)' }}>
                                {isUserActive ? 'Continue →' : 'Explore →'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0 flex-1">
                                <div className="text-sm font-extrabold text-text-main truncate">
                                    {resolvedPlan ? resolvedPlan.title : '30 Days of Prayer · Guided Plan'}
                                </div>
                                <div className="text-xs text-text-muted truncate">
                                    {isUserActive
                                        ? `${pctDone}% completed · Tap to read today`
                                        : (resolvedPlan?.tagline || 'Daily Scripture readings & reflections')}
                                </div>
                            </div>
                        </div>
                    </button>
                );
            }

            case 'prayer':
                return (
                    <button
                        key="prayer"
                        type="button"
                        onClick={() => onNavigateTab?.('discover', { section: 'prayer' })}
                        className="w-full text-left fc-card rounded-2xl p-3.5 flex items-center justify-between gap-2.5 transition active:scale-[0.99] focus:outline-none"
                    >
                        <div className="flex items-center gap-2.5 min-w-0">
                            <span
                                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                style={{ background: 'var(--rose-soft)', color: 'var(--rose-ink)' }}
                            >
                                <Heart size={16} />
                            </span>
                            <div className="min-w-0">
                                <div className="text-sm font-extrabold text-text-main truncate">
                                    Prayer Wall Community
                                </div>
                                <div className="text-xs text-text-muted truncate">
                                    Tap to pray for others or share a request
                                </div>
                            </div>
                        </div>
                        <span className="px-3 py-1 rounded-full fc-accent-soft text-xs font-bold shrink-0">
                            Pray
                        </span>
                    </button>
                );

            default:
                return null;
        }
    };

    return (
        <>
            {/* Overlays & Modals */}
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
            {isCustomizeOpen && (
                <CustomizeHomeModal
                    widgets={widgets}
                    onChange={setWidgets}
                    onClose={() => setIsCustomizeOpen(false)}
                    onSavedToast={(msg) => setToast({ message: msg, type: 'success' })}
                />
            )}
            {updateModalInfo && (
                <UpdateModal
                    info={updateModalInfo}
                    onClose={() => setUpdateModalInfo(null)}
                    onConfirm={(info) => {
                        const isStreams = info.id === 'streams_in_the_desert';
                        const btn = document.getElementById(isStreams ? 'streams-tile' : `book-btn-${info.id}`);
                        if (btn) btn.style.opacity = '0.5';
                        setUpdateModalInfo({ ...info, downloading: true });
                        import('../services/sync').then(({ syncSpecificBook, syncStreamsUpdate }) => {
                            const syncFn = isStreams ? syncStreamsUpdate() : syncSpecificBook(info.id);
                            syncFn.then((success) => {
                                if (btn) btn.style.opacity = '1';
                                if (success) {
                                    setUpdateModalInfo({ ...info, downloading: false, status: 'success' });
                                } else {
                                    setUpdateModalInfo({ ...info, downloading: false, status: 'error' });
                                }
                            });
                        });
                    }}
                />
            )}
            <DevotionalReader
                isOpen={isSermonOpen || isStreamsOpen}
                initialScreen={isStreamsOpen ? 'streams' : 'bread'}
                initialLang={streamsLang}
                onLangChange={(lang) => setStreamsLang(lang)}
                onClose={() => {
                    setIsSermonOpen(false);
                    setIsStreamsOpen(false);
                    loadDailySermon();
                    setStreakData(getStreakData());
                    if (pendingCelebration) {
                        setCelebrationBadge(pendingCelebration);
                        setPendingCelebration(null);
                    }
                }}
                onReadVerseInBible={(refStr) => {
                    setIsSermonOpen(false);
                    setIsStreamsOpen(false);
                    onNavigateTab?.('bible', { ref: refStr });
                }}
            />
            <VerseImageStudioModal
                isOpen={isVerseStudioOpen && Boolean(votd)}
                onClose={() => setIsVerseStudioOpen(false)}
                verseText={votdPrimaryText}
                verseRef={votdPrimaryShort ? `${votdPrimaryRef} (${votdPrimaryShort})` : votdPrimaryRef}
                subtitle="Verse of the Day"
                initialBackdropId={dailyVotdBackdrop.id}
            />
            {isStreakModalOpen && <StreakModal onClose={() => setIsStreakModalOpen(false)} />}
            {celebrationBadge && (
                <BadgeCelebrationModal
                    badge={celebrationBadge}
                    onClose={() => {
                        setCelebrationBadge(null);
                        clearJustEarnedBadge();
                    }}
                />
            )}

            {/* Style 1: Calm Daily Hub */}
            <div className="min-h-screen flex flex-col animate-fade-in">
                {/* Atmospheric Twilight Morning Hero */}
                <div
                    className="fc-hero pb-10 px-5"
                    style={{ paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))' }}
                >
                    {appUpdateInfo && (
                        <div
                            onClick={async () => {
                                try {
                                    if (appUpdateInfo.installStatus === 11) {
                                        await AppUpdate.completeFlexibleUpdate();
                                    } else if (!isDownloading) {
                                        setIsDownloading(true);
                                        const result = await AppUpdate.startFlexibleUpdate();
                                        if (result && result.code !== -1) setIsDownloading(false);
                                    }
                                } catch (e) {
                                    console.error('Error starting update', e);
                                    setIsDownloading(false);
                                }
                            }}
                            className="mb-4 rounded-2xl overflow-hidden cursor-pointer bg-amber-400 text-slate-950 p-3 flex items-center justify-between shadow-lg"
                        >
                            <div className="min-w-0 flex-1">
                                <div className="font-bold text-xs">
                                    {appUpdateInfo.installStatus === 11
                                        ? 'Update Ready to Install!'
                                        : isDownloading
                                            ? `Downloading Update... ${downloadProgress}%`
                                            : 'App update available!'}
                                </div>
                                <div className="text-[11px] opacity-80 truncate">
                                    {appUpdateInfo.installStatus === 11 ? 'Tap to restart app' : 'Tap to download'}
                                </div>
                            </div>
                            <Download size={16} className="shrink-0 ml-2" />
                        </div>
                    )}

                    <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                            <h1 className="text-lg font-extrabold leading-snug text-white break-words">
                                {greeting}{displayName}
                            </h1>
                            <p className="text-xs text-white/80 mt-0.5">Walk in peace today</p>

                            <div className="mt-2 flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setIsStreakModalOpen(true)}
                                    className="px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/25 text-amber-200 text-xs font-bold inline-flex items-center gap-1.5 focus:outline-none active:scale-95"
                                >
                                    <Flame size={13} />
                                    <span>{streakData.currentStreak} day streak</span>
                                </button>
                                {hasUnreadUpdates && onOpenWhatsNew && (
                                    <button
                                        type="button"
                                        onClick={onOpenWhatsNew}
                                        className="px-2.5 py-1 rounded-full bg-rose-500/25 border border-rose-300/35 text-rose-100 text-xs font-bold inline-flex items-center gap-1 focus:outline-none active:scale-95"
                                    >
                                        <Sparkles size={12} />
                                        <span>What’s New</span>
                                    </button>
                                )}
                            </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
                            <button
                                type="button"
                                onClick={() => onNavigateTab?.('search')}
                                aria-label="Search"
                                className="w-9 h-9 rounded-full bg-white/15 border border-white/20 text-white flex items-center justify-center focus:outline-none active:scale-95"
                            >
                                <Search size={15} />
                            </button>

                            <button
                                type="button"
                                onClick={() => setIsCustomizeOpen(true)}
                                aria-label="Customize Home"
                                className="w-9 h-9 rounded-full bg-white/15 border border-white/20 text-white flex items-center justify-center focus:outline-none active:scale-95"
                            >
                                <SlidersHorizontal size={15} />
                            </button>
                        </div>
                    </div>

                    {/* 4 Frosted Quick-Launch Tiles */}
                    <div className="pt-4 grid grid-cols-4 gap-2 text-xs">
                        <button
                            type="button"
                            onClick={() => onNavigateTab?.('bible')}
                            className="bg-white/12 hover:bg-white/18 border border-white/20 text-white rounded-2xl py-2.5 flex flex-col items-center gap-1 font-semibold transition active:scale-95 focus:outline-none"
                        >
                            <Book size={15} className="text-violet-300" />
                            <span>Bible</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigateTab?.('songs', { mode: 'songbooks' })}
                            className="bg-white/12 hover:bg-white/18 border border-white/20 text-white rounded-2xl py-2.5 flex flex-col items-center gap-1 font-semibold transition active:scale-95 focus:outline-none"
                        >
                            <Music size={15} className="text-sky-300" />
                            <span>Songs</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigateTab?.('songs', { mode: 'audio' })}
                            className="bg-white/12 hover:bg-white/18 border border-white/20 text-white rounded-2xl py-2.5 flex flex-col items-center gap-1 font-semibold transition active:scale-95 focus:outline-none"
                        >
                            <Headphones size={15} className="text-amber-300" />
                            <span>Audio</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigateTab?.('discover', { section: 'prayer' })}
                            className="bg-white/12 hover:bg-white/18 border border-white/20 text-white rounded-2xl py-2.5 flex flex-col items-center gap-1 font-semibold transition active:scale-95 focus:outline-none"
                        >
                            <Heart size={15} className="text-rose-300" />
                            <span>Prayer</span>
                        </button>
                    </div>
                </div>

                {/* Overlapping Surface Sheet */}
                <div className="fc-canvas rounded-t-[26px] -mt-7 pt-4 px-4 pb-8 flex-1 space-y-4 relative z-10">
                    {widgets.filter((w) => w.enabled).map((w) => renderHomeWidget(w.id))}

                    <div className="pt-1 pb-2 flex justify-center">
                        <button
                            type="button"
                            onClick={() => setIsCustomizeOpen(true)}
                            className="px-4 py-2 rounded-full fc-card text-xs font-semibold text-text-muted inline-flex items-center gap-1.5 focus:outline-none active:scale-95"
                        >
                            <SlidersHorizontal size={13} />
                            <span>Customize Home Widgets</span>
                        </button>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Home;
