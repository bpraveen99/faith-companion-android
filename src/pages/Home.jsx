import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Sun, Play, Search, History, Star, PlayCircle, BookOpen, Music, X, Home as HomeIcon, ChevronRight, ChevronDown, Share2, Heart, User, Settings as SettingsIcon, Bell, Music2, Book, Bookmark, Compass, Globe, Type, ArrowLeft, ArrowRight, Calendar, Download, Check, AlertCircle, Guitar, Flame, Users, Tent, Sparkles, Zap, Shield, Mountain, Crown, Plus, SlidersHorizontal, Headphones, Image as ImageIcon, RefreshCw } from 'lucide-react';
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
import {
    toMonthDayKey,
    getDevotionalEntry,
    getDevotionalReadHistory,
    getDevotionalOpenedMap,
    markDevotionalOpened,
    getAvailableDevotionalLanguages,
    estimateReadingMinutes,
} from '../features/devotionals/devotionalParser';
import { BOOKS_BY_OSIS, DEFAULT_TRANSLATIONS, fetchBibleManifest, getBiblePrefs, saveBiblePrefs, getInstalledTranslations, getCachedCatalogSnapshot, resolveVerseRefForTranslation, parseBibleReference, getVerseBookmarks, toggleVerseBookmarks } from '../features/bible/bibleStorage';
import VersionPickerModal from '../features/bible/VersionPickerModal';
import CustomizeHomeModal from '../features/home/CustomizeHomeModal';
import VerseImageStudioModal from '../features/bible/VerseImageStudioModal';
import { getDailyScenicBackdrop, SCENIC_BACKDROPS } from '../features/bible/verseBackdrops';
import { buildVerseCardFileName, renderVotdCardDataUrl, sharePngDataUrl } from '../features/bible/verseCardShare';
import { loadHomeWidgets, saveHomeWidgets, getCachedOurMannaVerse, fetchDailyVerseFromOurManna, shouldRevalidateOurMannaVerse, getLocalDateKey, getLatestArchivedVerseBefore } from '../features/home/homeWidgetsConfig';
import { getHomeTimeCopy, computeLivingSkyState } from '../features/home/livingSky';
import { classifyWalkStatus, getWalkProgress } from '../features/home/todaysWalkStorage';
import TodaysWalkModal from '../features/home/TodaysWalkModal';
import VerseArchiveModal from '../features/home/VerseArchiveModal';
import { loadPlansState } from '../features/plans/plansStorage';
import { getCachedPlansCatalogSnapshot, resolvePlanLocale } from '../features/plans/plansCatalogService';
import { getBookProgressMap, normalizeBookProgress, computeBookProgressPct } from '../features/literature/literatureStudyStorage';
import { getCachedBooksCatalogSnapshot } from '../features/literature/booksCatalogService';
import BookCover from '../features/literature/BookCover';
import starterManifest from '../features/literature/starterManifest.json';
import { PlanCoverImage } from '../features/plans/planUiUtils';
import { getStreakData, getCurrentBadge, clearJustEarnedBadge } from '../utils/streakStorage';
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

const Home = ({ onSongClick, userName, onProfileClick, onSongSelect, lastReadSong, showContinueReading = true, layout = 'default', forceOpenSermon = false, onSermonOpened, lowPowerMode = false, effectiveThemeMode = 'dark', hasUnreadUpdates = false, onOpenWhatsNew, onAddCustomBook, onNavigateTab }) => {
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
    const [studioVerseOverride, setStudioVerseOverride] = useState(null);
    const [isTodaysWalkOpen, setIsTodaysWalkOpen] = useState(false);
    const [isVerseArchiveOpen, setIsVerseArchiveOpen] = useState(false);
    const [archivedWalkEntry, setArchivedWalkEntry] = useState(null);
    const [archivedWalkDisplay, setArchivedWalkDisplay] = useState(null);
    const [walkProgressTick, setWalkProgressTick] = useState(0);
    const [clockNow, setClockNow] = useState(() => new Date());

    useEffect(() => {
        const refreshClock = () => setClockNow(new Date());
        const intervalId = window.setInterval(refreshClock, 60_000);
        const onVisible = () => {
            if (!document.hidden) refreshClock();
        };
        document.addEventListener('visibilitychange', onVisible);
        return () => {
            window.clearInterval(intervalId);
            document.removeEventListener('visibilitychange', onVisible);
        };
    }, []);

    const [customBackdropId, setCustomBackdropId] = useState(() => {
        try {
            const raw = localStorage.getItem('fc_votd_daily_backdrop_override');
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (parsed?.dateKey === getLocalDateKey() && parsed?.id) return parsed.id;
        } catch {
            // ignore malformed storage
        }
        return null;
    });
    const [backdropHint, setBackdropHint] = useState('');
    const backdropHintTimerRef = useRef(null);
    const dailyVotdBackdrop = useMemo(() => {
        if (customBackdropId) {
            const found = SCENIC_BACKDROPS.find((b) => b.id === customBackdropId);
            if (found) return found;
        }
        return getDailyScenicBackdrop(clockNow);
    }, [customBackdropId, clockNow]);

    useEffect(() => () => {
        if (backdropHintTimerRef.current) clearTimeout(backdropHintTimerRef.current);
    }, []);

    const handleCycleVotdBackdrop = (e) => {
        e.stopPropagation();
        const currentIdx = SCENIC_BACKDROPS.findIndex((b) => b.id === dailyVotdBackdrop.id);
        const nextIdx = (currentIdx + 1) % SCENIC_BACKDROPS.length;
        const next = SCENIC_BACKDROPS[nextIdx];
        setCustomBackdropId(next.id);
        try {
            localStorage.setItem(
                'fc_votd_daily_backdrop_override',
                JSON.stringify({ dateKey: getLocalDateKey(clockNow), id: next.id })
            );
        } catch {
            // ignore storage errors
        }
        setBackdropHint(`${next.label} · ${nextIdx + 1}/${SCENIC_BACKDROPS.length}`);
        if (backdropHintTimerRef.current) clearTimeout(backdropHintTimerRef.current);
        backdropHintTimerRef.current = setTimeout(() => setBackdropHint(''), 1800);
    };
    const [bibleBookmarks, setBibleBookmarks] = useState(() => getVerseBookmarks());
    const [savedVotdRefs, setSavedVotdRefs] = useState(() => {
        try { return JSON.parse(localStorage.getItem('fc_saved_votd_refs') || '[]'); } catch { return []; }
    });
    const [votd, setVotd] = useState(() => getCachedOurMannaVerse());
    const [isLoadingVotd, setIsLoadingVotd] = useState(
        () => !getCachedOurMannaVerse() && (typeof navigator === 'undefined' || navigator.onLine !== false)
    );
    const [votdDisplay, setVotdDisplay] = useState(null);
    const [showVotdBibleMenu, setShowVotdBibleMenu] = useState(false);
    const [isSharingVotd, setIsSharingVotd] = useState(false);
    const [isBiblePickerOpen, setIsBiblePickerOpen] = useState(false);
    const [bibleCatalog, setBibleCatalog] = useState(
        () => getCachedCatalogSnapshot()?.translations || DEFAULT_TRANSLATIONS
    );
    const [showAllJourney, setShowAllJourney] = useState(false);
    const [installedBiblesVersion, setInstalledBiblesVersion] = useState(0);
    const votdMenuRef = useRef(null);

    useEffect(() => {
        let cancelled = false;
        fetchBibleManifest()
            .then((list) => {
                if (!cancelled && Array.isArray(list) && list.length > 0) {
                    setBibleCatalog(list);
                }
            })
            .catch(() => {});
        return () => {
            cancelled = true;
        };
    }, []);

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
    const [devotionalReadTick, setDevotionalReadTick] = useState(0);
    const [isDevotionalCalOpen, setIsDevotionalCalOpen] = useState(false);
    const [devotionalImgError, setDevotionalImgError] = useState({ streams: false, bread: false });
    const [isLoadingStreams, setIsLoadingStreams] = useState(true);

    useEffect(() => {
        const refreshDevotionalState = () => setDevotionalReadTick((t) => t + 1);
        window.addEventListener('app:devotional_read_updated', refreshDevotionalState);
        window.addEventListener('app:streak_updated', refreshDevotionalState);
        return () => {
            window.removeEventListener('app:devotional_read_updated', refreshDevotionalState);
            window.removeEventListener('app:streak_updated', refreshDevotionalState);
        };
    }, []);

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
        let active = true;
        const loadStreams = async (lang) => {
            const now = new Date();
            const year = now.getFullYear();
            const month = String(now.getMonth() + 1).padStart(2, '0');
            const day = String(now.getDate()).padStart(2, '0');
            const todayStr = `${year}-${month}-${day}`;
            const mmDd = `${month}-${day}`;

            // Immediately hydrate local fallback while network checks Firestore
            const localFallback = getDevotionalEntry('streams', mmDd, lang);
            if (active && localFallback) {
                setStreamsSermon((prev) => prev || { title: localFallback.title, content: localFallback.rawContent, lang: localFallback.lang });
            }
            if (active) setIsLoadingStreams(!localFallback);

            try {
                const sermon = await getStreamsSermon(todayStr, lang);
                if (active) {
                    if (sermon) {
                        setStreamsSermon(sermon);
                    } else if (!localFallback) {
                        setStreamsSermon(null);
                    }
                }
            } catch (error) {
                console.error("Failed to fetch Streams sermon", error);
            } finally {
                if (active) setIsLoadingStreams(false);
            }
        };
        loadStreams(streamsLang);
        return () => {
            active = false;
        };
    }, [streamsLang]);

    const handleStreamsLangToggle = () => {
        setStreamsLang(prev => prev === 'en' ? 'te' : 'en');
    };

    // Intercept Android back button while any modal is open
    useEffect(() => {
        const handleBack = (e) => {
            if (isTodaysWalkOpen || isVerseArchiveOpen || isSermonOpen || isStreamsOpen || isDevotionalCalOpen) return;
            if (updateModalInfo) {
                // Don't allow closing during an active download
                if (!updateModalInfo.downloading) {
                    setUpdateModalInfo(null);
                    e.preventDefault();
                }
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
    }, [isTodaysWalkOpen, isVerseArchiveOpen, isSermonOpen, isStreamsOpen, isDevotionalCalOpen, updateModalInfo, showAddBookOptions, isStreakModalOpen, celebrationBadge]);

    const isLightMode = !lowPowerMode && effectiveThemeMode === 'light';
    const { greeting, subtitle } = getHomeTimeCopy(clockNow);
    const displayName = userName ? `, ${userName}` : '';

    const celestialSky = useMemo(
        () => computeLivingSkyState(clockNow, { isLightMode, lowPowerMode }),
        [clockNow, isLightMode, lowPowerMode]
    );

    useEffect(() => {
        if (typeof document === 'undefined') return undefined;
        document.documentElement.style.setProperty('--fc-home-sky-top', celestialSky.topSky);
        return () => {
            document.documentElement.style.removeProperty('--fc-home-sky-top');
        };
    }, [celestialSky.topSky]);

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

    const todayLocalKey = getLocalDateKey();
    const staleFallbackVotd = !votd && !isLoadingVotd ? getLatestArchivedVerseBefore(todayLocalKey) : null;
    const displayedVotd = votd || staleFallbackVotd;
    const isShowingStaleVotd = Boolean(!votd && staleFallbackVotd);

    const isVotdSaved = displayedVotd?.canonicalId
        ? Boolean(bibleBookmarks[displayedVotd.canonicalId] || savedVotdRefs.includes(displayedVotd.canonicalId))
        : false;
    const todayDateLabel = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const fullHeaderDateLabel = (() => {
        if (isShowingStaleVotd && displayedVotd?.dateKey) {
            const [y, m, d] = displayedVotd.dateKey.split('-').map(Number);
            const dt = y && m && d ? new Date(y, m - 1, d, 12, 0, 0, 0) : new Date();
            const fmt = dt.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long' });
            return `${fmt} · Last available verse · Offline`;
        }
        return new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
    })();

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
            if (!displayedVotd?.ref && !displayedVotd?.canonicalId) {
                if (active) setVotdDisplay(null);
                return;
            }
            const prefs = getBiblePrefs();
            const primaryId = prefs.translationId || 'nkjv';
            const primaryRes = await resolveVerseRefForTranslation(primaryId, displayedVotd.ref || displayedVotd.canonicalId);
            if (active) setVotdDisplay(primaryRes);
        };

        syncVotdTranslation();
        const onUpdate = () => {
            setInstalledBiblesVersion((v) => v + 1);
            setBibleBookmarks(getVerseBookmarks());
            syncVotdTranslation();
        };
        const onBmUpdate = () => setBibleBookmarks(getVerseBookmarks());
        window.addEventListener('app:bible_prefs_updated', onUpdate);
        window.addEventListener('app:bible_registry_updated', onUpdate);
        window.addEventListener('app:bible_bookmarks_updated', onBmUpdate);
        return () => {
            active = false;
            window.removeEventListener('app:bible_prefs_updated', onUpdate);
            window.removeEventListener('app:bible_registry_updated', onUpdate);
            window.removeEventListener('app:bible_bookmarks_updated', onBmUpdate);
        };
    }, [displayedVotd?.canonicalId, displayedVotd?.ref]);

    useEffect(() => {
        let active = true;
        if (!archivedWalkEntry?.ref && !archivedWalkEntry?.canonicalId) {
            setArchivedWalkDisplay(null);
            return undefined;
        }
        const prefs = getBiblePrefs();
        const primaryId = prefs.translationId || 'nkjv';
        resolveVerseRefForTranslation(primaryId, archivedWalkEntry.ref || archivedWalkEntry.canonicalId).then((res) => {
            if (active) setArchivedWalkDisplay(res);
        });
        return () => {
            active = false;
        };
    }, [archivedWalkEntry, installedBiblesVersion]);

    const votdPrimaryText = votdDisplay?.text || displayedVotd?.text || '';
    const votdPrimaryRef = votdDisplay?.displayRef || displayedVotd?.ref || '';
    const votdPrimaryShort = votdDisplay?.shortName || displayedVotd?.sourceTranslation || '';
    const canResolveVotdChapter = Boolean(
        displayedVotd?.ref && parseBibleReference(displayedVotd.ref)
    );

    const walkProgressToday = (() => {
        void walkProgressTick;
        return getWalkProgress(todayLocalKey);
    })();
    const walkStatusToday = classifyWalkStatus(walkProgressToday);

    const currentBiblePrefs = getBiblePrefs();
    const installedBiblesList = (() => {
        void installedBiblesVersion;
        const installedMap = getInstalledTranslations();
        const merged = [...bibleCatalog];
        for (const def of DEFAULT_TRANSLATIONS) {
            if (!merged.some((t) => t.id === def.id)) merged.push(def);
        }
        for (const id of Object.keys(installedMap)) {
            if (!merged.some((t) => t.id === id)) {
                merged.push({
                    id,
                    shortName: id.toUpperCase(),
                    name: id,
                });
            }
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
        if (!displayedVotd?.canonicalId) return;
        const alreadySaved = Boolean(bibleBookmarks[displayedVotd.canonicalId]);
        if (!alreadySaved && savedVotdRefs.includes(displayedVotd.canonicalId)) {
            setSavedVotdRefs((prev) => prev.filter((id) => id !== displayedVotd.canonicalId));
        }
        const nextMap = toggleVerseBookmarks([
            {
                canonicalId: displayedVotd.canonicalId,
                ref: votdPrimaryRef || displayedVotd.ref,
                text: votdPrimaryText,
                versionShort: votdPrimaryShort || 'NKJV',
            },
        ]);
        setBibleBookmarks(nextMap);
        window.dispatchEvent(new Event('app:bible_bookmarks_updated'));
        const nowSaved = Boolean(nextMap[displayedVotd.canonicalId]);
        setToast({
            message: nowSaved ? 'Saved to Bible Bookmarks' : 'Removed from Saved Verses',
            type: 'success',
        });
    };

    const handleShareVotd = async () => {
        if (!displayedVotd || isSharingVotd) return;
        const caption = `“${votdPrimaryText}” — ${votdPrimaryRef}${votdPrimaryShort ? ` (${votdPrimaryShort})` : ''}\n\nShared via Faith Companion`;
        setIsSharingVotd(true);
        try {
            const dataUrl = await renderVotdCardDataUrl({
                backdrop: dailyVotdBackdrop,
                verseText: votdPrimaryText,
                verseRef: votdPrimaryRef,
                translationShort: votdPrimaryShort,
                language: votdDisplay?.language || 'en',
            });
            const fileName = buildVerseCardFileName(votdPrimaryRef);
            const result = await sharePngDataUrl({
                dataUrl,
                fileName,
                title: votdPrimaryRef || 'Verse of the Day',
                text: caption,
            });
            if (result === 'downloaded') {
                setToast({ message: 'Verse card image downloaded', type: 'success' });
            }
        } catch {
            try {
                await Share.share({ title: votdPrimaryRef, text: caption });
            } catch {
                try {
                    await navigator.clipboard.writeText(caption);
                    setToast({ message: 'Verse copied to clipboard', type: 'success' });
                } catch { }
            }
        } finally {
            setIsSharingVotd(false);
        }
    };

    const getAdaptiveVerseTypography = (text = '', lang = 'en') => {
        const len = String(text || '').trim().length;
        if (lang === 'te') {
            if (len <= 115) return 'text-[19.5px] sm:text-[21px] leading-[1.72]';
            if (len <= 220) return 'text-[17.5px] sm:text-[19px] leading-[1.72]';
            return 'text-[16px] sm:text-[17.5px] leading-[1.7]';
        }
        if (len <= 105) return 'text-[22px] sm:text-[24px] leading-[1.36]';
        if (len <= 210) return 'text-[19.5px] sm:text-[21.5px] leading-[1.44]';
        return 'text-[17px] sm:text-[18.5px] leading-[1.5]';
    };

    const renderHomeWidget = (widgetId) => {
        switch (widgetId) {
            case 'votd': {
                const verseLen = String(votdPrimaryText || '').trim().length;
                const centerShortVerse = verseLen > 0 && verseLen <= 75;
                const walkCtaLabel =
                    walkStatusToday === 'completed'
                        ? "Today's walk completed"
                        : walkStatusToday === 'finished'
                            ? "Revisit Today's Walk"
                            : walkStatusToday === 'in_progress'
                                ? "Continue Today's Walk"
                                : 'Meditate on His Word';

                return (
                    <section key="votd" className="space-y-3" aria-label="Today's Word">
                        {/* Editorial Section Header + Date + Archive Button */}
                        <div className="flex items-center justify-between gap-3 px-0.5">
                            <div className="min-w-0">
                                <h2 className="text-[24px] font-bold tracking-tight text-text-main leading-tight">
                                    Today&apos;s Word
                                </h2>
                                <p className="text-[12.5px] text-text-muted mt-0.5 truncate">
                                    {fullHeaderDateLabel}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsVerseArchiveOpen(true)}
                                aria-label="Open Verse archive"
                                title="Verse archive"
                                className="w-12 h-12 rounded-full fc-card border border-[var(--surface-border)] flex items-center justify-center shrink-0 text-text-main active:scale-95 transition focus:outline-none"
                            >
                                <Calendar size={19} aria-hidden="true" />
                            </button>
                        </div>

                        {/* Rotating Scenic Hero Card with Dynamic Contrast Adjustment */}
                        <div
                            onClick={() => {
                                if (showVotdBibleMenu) {
                                    setShowVotdBibleMenu(false);
                                    return;
                                }
                                if (!isLoadingVotd && displayedVotd) {
                                    setArchivedWalkEntry(isShowingStaleVotd ? displayedVotd : null);
                                    setIsTodaysWalkOpen(true);
                                }
                            }}
                            className="relative rounded-[24px] overflow-hidden shadow-lg cursor-pointer text-white border border-white/15 transition"
                            style={{ background: dailyVotdBackdrop.fallbackGradient }}
                        >
                            <img
                                key={dailyVotdBackdrop.id}
                                src={dailyVotdBackdrop.imageUrl}
                                alt={dailyVotdBackdrop.label}
                                className="absolute inset-0 w-full h-full object-cover pointer-events-none animate-fade-in"
                                style={{ objectPosition: dailyVotdBackdrop.focalPosition || 'center' }}
                            />
                            {dailyVotdBackdrop.tintColor && (
                                <div
                                    aria-hidden="true"
                                    className="absolute inset-0 pointer-events-none"
                                    style={{ backgroundColor: dailyVotdBackdrop.tintColor }}
                                />
                            )}
                            <div
                                aria-hidden="true"
                                className="absolute inset-0 pointer-events-none"
                                style={{ background: dailyVotdBackdrop.scrimGradient }}
                            />

                            <div className="relative z-10 p-5 sm:p-6 flex flex-col justify-between gap-4">
                                {/* Top Meta Row: Restrained Label + Translation Picker */}
                                <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <span
                                            className="text-[11px] font-bold uppercase tracking-[0.14em] shrink-0"
                                            style={{ color: 'rgba(255, 249, 238, 0.88)' }}
                                        >
                                            Verse of the Day
                                        </span>
                                        {backdropHint && (
                                            <span className="px-2 py-0.5 rounded-full bg-black/45 backdrop-blur-md border border-white/20 text-[10px] font-semibold text-white/95 truncate animate-fade-in">
                                                {backdropHint}
                                            </span>
                                        )}
                                    </div>

                                    {votdPrimaryShort && (
                                        <div ref={votdMenuRef} className="relative shrink-0">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    if (installedBiblesList.length > 1) {
                                                        setShowVotdBibleMenu((v) => !v);
                                                    } else {
                                                        setIsBiblePickerOpen(true);
                                                    }
                                                }}
                                                aria-label="Switch Bible translation"
                                                aria-expanded={installedBiblesList.length > 1 ? showVotdBibleMenu : false}
                                                className="min-h-[34px] px-3 py-1 rounded-full bg-black/35 backdrop-blur-md border border-white/25 text-xs font-bold text-white inline-flex items-center gap-1 active:scale-95 transition max-w-[190px] relative before:content-[''] before:absolute before:-inset-1.5"
                                            >
                                                <span className="truncate">{votdPrimaryShort}</span>
                                                <ChevronDown
                                                    size={12}
                                                    aria-hidden="true"
                                                    className={`shrink-0 transition-transform ${showVotdBibleMenu && installedBiblesList.length > 1 ? 'rotate-180' : ''}`}
                                                />
                                            </button>

                                            {showVotdBibleMenu && installedBiblesList.length > 1 && (
                                                <div
                                                    onClick={(e) => e.stopPropagation()}
                                                    className="absolute right-0 top-full mt-1.5 z-30 min-w-[195px] max-h-[210px] overflow-y-auto rounded-2xl bg-slate-950/95 backdrop-blur-md border border-white/20 shadow-2xl p-1.5 space-y-0.5"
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
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setShowVotdBibleMenu(false);
                                                            setIsBiblePickerOpen(true);
                                                        }}
                                                        className="w-full px-2.5 py-2 mt-1 border-t border-white/10 text-left text-[11px] font-bold text-amber-200 hover:bg-white/10 rounded-b-xl transition"
                                                    >
                                                        + Download / Manage Bibles
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>

                                {/* Verse Content */}
                                {isLoadingVotd ? (
                                    <div className="space-y-3 py-3" aria-busy="true" aria-label="Loading Today's Word">
                                        <div className="h-4 w-[90%] rounded-full bg-white/25 animate-pulse" />
                                        <div className="h-4 w-[76%] rounded-full bg-white/20 animate-pulse" />
                                        <div className="h-4 w-[52%] rounded-full bg-white/15 animate-pulse" />
                                        <p className="text-xs font-semibold pt-1" style={{ color: dailyVotdBackdrop.goldAccent || '#E2BF80' }}>
                                            Loading today&apos;s verse...
                                        </p>
                                    </div>
                                ) : !displayedVotd ? (
                                    <div className="py-3 space-y-3">
                                        <p
                                            className="text-sm font-semibold leading-relaxed text-white/95"
                                            style={{ textShadow: '0 2px 8px rgba(0,0,0,0.72)' }}
                                        >
                                            Connect to the internet to load today&apos;s Verse of the Day.
                                        </p>
                                        <div className="flex items-center gap-2.5 flex-wrap">
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    refreshDailyVerse();
                                                }}
                                                className="min-h-[44px] px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 active:scale-95 transition"
                                                style={{
                                                    backgroundColor: dailyVotdBackdrop.ctaBg || '#F8EFDB',
                                                    color: dailyVotdBackdrop.ctaInk || '#273D32',
                                                }}
                                            >
                                                <RefreshCw size={13} aria-hidden="true" />
                                                <span>Retry</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onNavigateTab?.('bible');
                                                }}
                                                className="min-h-[44px] px-4 py-2 rounded-full bg-white/15 border border-white/25 text-white text-xs font-bold active:scale-95 transition"
                                            >
                                                Open Bible →
                                            </button>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <div className={`space-y-3 ${centerShortVerse ? 'text-center' : 'text-left'}`}>
                                            <span
                                                aria-hidden="true"
                                                className={`block font-serif text-4xl leading-none select-none ${centerShortVerse ? 'mx-auto' : ''}`}
                                                style={{ color: dailyVotdBackdrop.goldAccent || '#E2BF80' }}
                                            >
                                                “
                                            </span>
                                            <p
                                                className={`${
                                                    votdDisplay?.language === 'te' ? 'font-sans' : 'font-serif'
                                                } ${getAdaptiveVerseTypography(votdPrimaryText, votdDisplay?.language)}`}
                                                style={{
                                                    color: dailyVotdBackdrop.heroInk || '#FFFFFF',
                                                    textShadow: '0 2px 12px rgba(0, 0, 0, 0.45)',
                                                }}
                                            >
                                                {votdPrimaryText}
                                            </p>

                                            <div className={`space-y-2 pt-1 ${centerShortVerse ? 'flex flex-col items-center' : ''}`}>
                                                <span
                                                    className="block w-8 h-[2px] rounded-full"
                                                    style={{ backgroundColor: dailyVotdBackdrop.goldAccent || '#E2BF80' }}
                                                />
                                                <p
                                                    className={`text-xs font-bold ${
                                                        votdDisplay?.language === 'te' ? '' : 'uppercase tracking-[0.14em]'
                                                    }`}
                                                    style={{
                                                        color: dailyVotdBackdrop.heroInk || '#FFF7E9',
                                                        textShadow: '0 1px 6px rgba(0, 0, 0, 0.55)',
                                                    }}
                                                >
                                                    {votdPrimaryRef}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Cream Pill Primary CTA */}
                                        <button
                                            type="button"
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setArchivedWalkEntry(isShowingStaleVotd ? displayedVotd : null);
                                                setIsTodaysWalkOpen(true);
                                            }}
                                            className="w-full min-h-[48px] px-4 py-3 rounded-2xl text-[14.5px] font-bold flex items-center justify-between gap-2 shadow-sm transition active:scale-[0.99] focus:outline-none"
                                            style={{
                                                backgroundColor: dailyVotdBackdrop.ctaBg || '#F8EFDB',
                                                color: dailyVotdBackdrop.ctaInk || '#273D32',
                                            }}
                                        >
                                            <span>{walkCtaLabel}</span>
                                            {walkStatusToday === 'completed' ? (
                                                <Check size={17} strokeWidth={2.5} aria-hidden="true" />
                                            ) : (
                                                <ArrowRight size={17} aria-hidden="true" />
                                            )}
                                        </button>

                                        {/* Quiet Glass Action Strip Inside Scenic Card */}
                                        <div
                                            onClick={(e) => e.stopPropagation()}
                                            className="grid grid-cols-5 items-center gap-1 pt-3 mt-0.5 border-t border-white/15"
                                        >
                                            <button
                                                type="button"
                                                disabled={!canResolveVotdChapter}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onNavigateTab?.('bible', { ref: displayedVotd.ref || displayedVotd.canonicalId });
                                                }}
                                                aria-label="Open Chapter in Bible"
                                                className="min-h-[44px] py-1 rounded-xl flex flex-col items-center justify-center gap-1 text-white/90 hover:text-white hover:bg-white/10 disabled:opacity-40 active:scale-95 transition focus:outline-none"
                                            >
                                                <BookOpen size={17} aria-hidden="true" />
                                                <span className="text-[11.5px] font-semibold leading-tight">Chapter</span>
                                            </button>

                                            <button
                                                type="button"
                                                disabled={!canResolveVotdChapter}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    toggleSaveVotd();
                                                }}
                                                aria-label={isVotdSaved ? 'Remove saved verse' : 'Save verse'}
                                                aria-pressed={isVotdSaved}
                                                className="min-h-[44px] py-1 rounded-xl flex flex-col items-center justify-center gap-1 hover:bg-white/10 disabled:opacity-40 active:scale-95 transition focus:outline-none"
                                                style={{
                                                    color: isVotdSaved
                                                        ? dailyVotdBackdrop.goldAccent || '#E2BF80'
                                                        : 'rgba(255, 255, 255, 0.90)',
                                                }}
                                            >
                                                <Bookmark size={17} fill={isVotdSaved ? 'currentColor' : 'none'} aria-hidden="true" />
                                                <span className="text-[11.5px] font-semibold leading-tight">
                                                    {isVotdSaved ? 'Saved' : 'Save'}
                                                </span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={handleCycleVotdBackdrop}
                                                aria-label="Switch verse background"
                                                title={`Switch background (${dailyVotdBackdrop.label})`}
                                                className="min-h-[44px] py-1 rounded-2xl flex items-center justify-center hover:bg-white/10 active:scale-90 transition focus:outline-none"
                                            >
                                                <span className="w-10 h-10 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm flex items-center justify-center text-white shadow-sm">
                                                    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                                                        <rect
                                                            x="3.5"
                                                            y="5.5"
                                                            width="11"
                                                            height="14.5"
                                                            rx="2.4"
                                                            transform="rotate(-11 3.5 5.5)"
                                                            stroke="currentColor"
                                                            strokeWidth="1.75"
                                                            opacity="0.72"
                                                        />
                                                        <rect
                                                            x="9"
                                                            y="4"
                                                            width="11.5"
                                                            height="15.5"
                                                            rx="2.4"
                                                            fill="currentColor"
                                                            fillOpacity="0.18"
                                                            stroke="currentColor"
                                                            strokeWidth="1.85"
                                                        />
                                                        <path
                                                            d="M12 10.5H17.5M12 13.5H16"
                                                            stroke="currentColor"
                                                            strokeWidth="1.6"
                                                            strokeLinecap="round"
                                                            opacity="0.92"
                                                        />
                                                    </svg>
                                                </span>
                                            </button>

                                            <button
                                                type="button"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setStudioVerseOverride(null);
                                                    setIsVerseStudioOpen(true);
                                                }}
                                                aria-label="Create verse image"
                                                className="min-h-[44px] py-1 rounded-xl flex flex-col items-center justify-center gap-1 text-white/90 hover:text-white hover:bg-white/10 active:scale-95 transition focus:outline-none"
                                            >
                                                <Sparkles size={17} aria-hidden="true" />
                                                <span className="text-[11.5px] font-semibold leading-tight">Create</span>
                                            </button>

                                            <button
                                                type="button"
                                                disabled={isSharingVotd}
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    handleShareVotd();
                                                }}
                                                aria-label="Share verse card"
                                                className="min-h-[44px] py-1 rounded-xl flex flex-col items-center justify-center gap-1 text-white/90 hover:text-white hover:bg-white/10 disabled:opacity-50 active:scale-95 transition focus:outline-none"
                                            >
                                                <Share2 size={17} aria-hidden="true" />
                                                <span className="text-[11.5px] font-semibold leading-tight">
                                                    {isSharingVotd ? 'Sharing...' : 'Share'}
                                                </span>
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        </div>
                    </section>
                );
            }

            case 'devotionals': {
                void devotionalReadTick;
                const todayMmDd = toMonthDayKey(new Date());
                const readHistory = getDevotionalReadHistory();
                const openedMap = getDevotionalOpenedMap();

                const streamsDoneToday = readHistory.streams.includes(todayMmDd);
                const breadDoneToday = readHistory.bread.includes(todayMmDd);
                const streamsOpenedToday = openedMap.streams.includes(todayMmDd);
                const breadOpenedToday = openedMap.bread.includes(todayMmDd);

                const streamsLocalLangs = getAvailableDevotionalLanguages('streams', todayMmDd);
                const streamsLangSet = new Set(streamsLocalLangs);
                if (streamsSermon?.content) {
                    streamsLangSet.add(streamsSermon.lang || streamsLang);
                }
                const streamsAvailableLangs = Array.from(streamsLangSet);
                const streamsCanSwitch = streamsAvailableLangs.includes('en') && streamsAvailableLangs.includes('te');
                const activeStreamsLang = streamsAvailableLangs.includes(streamsLang)
                    ? streamsLang
                    : streamsAvailableLangs[0] || streamsLang;
                const streamsDuration = streamsSermon?.content
                    ? estimateReadingMinutes(streamsSermon.content, activeStreamsLang)
                    : null;

                const breadAvailableLangs = getAvailableDevotionalLanguages('bread', todayMmDd);
                const breadDuration = dailySermon?.content
                    ? estimateReadingMinutes(dailySermon.content, 'en')
                    : null;

                return (
                    <section key="devotionals" className="space-y-3">
                        {/* Section Header matching Today's Word style */}
                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h2 className="text-xl font-extrabold text-text-main tracking-tight leading-tight">
                                    Today’s Devotionals
                                </h2>
                                <p className="text-xs font-medium text-text-muted mt-0.5">
                                    Daily spiritual reading
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsDevotionalCalOpen(true)}
                                aria-label="Open Past Devotionals archive"
                                className="min-h-[40px] px-3 py-1.5 rounded-full fc-card border border-[var(--surface-border)] inline-flex items-center gap-1.5 text-xs font-bold shrink-0 active:scale-95 transition focus:outline-none"
                                style={{ color: 'var(--accent-violet)' }}
                            >
                                <Calendar size={14} aria-hidden="true" />
                                <span>{todayDateLabel}</span>
                            </button>
                        </div>

                        {/* Two-column editorial devotional cards */}
                        <div className="grid grid-cols-1 min-[340px]:grid-cols-2 gap-3">
                            {/* Streams in the Desert */}
                            <div
                                id="streams-tile"
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                    markDevotionalOpened('streams', todayMmDd);
                                    setIsStreamsOpen(true);
                                }}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault();
                                        markDevotionalOpened('streams', todayMmDd);
                                        setIsStreamsOpen(true);
                                    }
                                }}
                                aria-label={`Streams in the Desert, ${streamsSermon?.title || 'Today’s Reading'}, ${streamsDoneToday ? 'Completed' : streamsOpenedToday ? 'Continue' : 'Read today'}`}
                                className="fc-streams rounded-[20px] overflow-hidden flex flex-col cursor-pointer shadow-sm transition active:scale-[0.985] focus:outline-none"
                            >
                                {/* Evergreen Desert Cover */}
                                <div
                                    className="relative aspect-[16/9] w-full overflow-hidden shrink-0"
                                    style={{ background: 'linear-gradient(145deg, #b45309 0%, #d97706 50%, #78350f 100%)' }}
                                >
                                    {!devotionalImgError.streams ? (
                                        <img
                                            src="/assets/devotionals/streams_desert.jpg"
                                            alt=""
                                            aria-hidden="true"
                                            onError={() => setDevotionalImgError((p) => ({ ...p, streams: true }))}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-amber-100/90">
                                            <Sun size={26} aria-hidden="true" />
                                        </div>
                                    )}
                                    <div
                                        aria-hidden="true"
                                        className="absolute inset-0 pointer-events-none"
                                        style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 58%, rgba(28,16,5,0.20) 100%)' }}
                                    />
                                </div>

                                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                                    <div className="min-w-0">
                                        <div
                                            className="text-xs font-bold leading-tight"
                                            style={{ color: 'var(--gold-ink)' }}
                                        >
                                            {activeStreamsLang === 'te' ? 'ఎడారిలో సెలయేర్లు' : 'Streams in the Desert'}
                                        </div>
                                        {isLoadingStreams ? (
                                            <div className="space-y-1.5 mt-1.5" aria-busy="true">
                                                <div className="h-4 w-[88%] rounded bg-black/10 dark:bg-white/10 animate-pulse" />
                                                <div className="h-4 w-[60%] rounded bg-black/10 dark:bg-white/10 animate-pulse" />
                                            </div>
                                        ) : (
                                            <h3 className="text-[15.5px] font-extrabold text-text-main leading-snug mt-1">
                                                {streamsSermon
                                                    ? streamsSermon.title
                                                    : activeStreamsLang === 'te'
                                                        ? 'నేటి సందేశం'
                                                        : 'Today’s Reading'}
                                            </h3>
                                        )}
                                    </div>

                                    <div className="space-y-2.5">
                                        {(streamsAvailableLangs.length > 0 || streamsDuration) && (
                                            <div className="flex items-center flex-wrap gap-1.5 text-xs text-text-muted">
                                                {streamsCanSwitch ? (
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            handleStreamsLangToggle();
                                                        }}
                                                        aria-label={`Switch Streams language, currently ${activeStreamsLang === 'te' ? 'Telugu' : 'English'}`}
                                                        className="px-2 py-0.5 rounded-full fc-solid border text-[11.5px] font-bold inline-flex items-center gap-1 active:scale-95 transition focus:outline-none relative before:content-[''] before:absolute before:-inset-1.5"
                                                        style={{ color: 'var(--gold-ink)', borderColor: 'var(--streams-border)' }}
                                                    >
                                                        <Globe size={11} aria-hidden="true" />
                                                        <span>{activeStreamsLang === 'te' ? 'తెలుగు' : 'English'}</span>
                                                    </button>
                                                ) : streamsAvailableLangs.length > 0 ? (
                                                    <span
                                                        className="px-2 py-0.5 rounded-full fc-solid border text-[11.5px] font-semibold"
                                                        style={{ borderColor: 'var(--streams-border)', color: 'var(--gold-ink)' }}
                                                    >
                                                        {streamsAvailableLangs[0] === 'te' ? 'తెలుగు' : 'English'}
                                                    </span>
                                                ) : null}
                                                {streamsDuration && (
                                                    <span className="text-[11.5px] font-medium">
                                                        {streamsAvailableLangs.length > 0 ? `· ${streamsDuration} min` : `${streamsDuration} min`}
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        <div
                                            className="pt-2 border-t flex items-center justify-between gap-1 text-[13px] font-bold"
                                            style={{
                                                borderColor: 'var(--streams-border)',
                                                color: streamsDoneToday ? 'var(--mint-ink)' : 'var(--gold-ink)',
                                            }}
                                        >
                                            {streamsDoneToday ? (
                                                <>
                                                    <span className="inline-flex items-center gap-1">
                                                        <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                                                        <span>Completed</span>
                                                    </span>
                                                </>
                                            ) : (
                                                <>
                                                    <span>{streamsOpenedToday ? 'Continue' : 'Read today'}</span>
                                                    <ArrowRight size={14} aria-hidden="true" />
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Daily Bread */}
                            <div
                                role="button"
                                tabIndex={0}
                                onClick={() => {
                                    if (!dailySermon) return;
                                    markDevotionalOpened('bread', todayMmDd);
                                    setIsSermonOpen(true);
                                }}
                                onKeyDown={(e) => {
                                    if ((e.key === 'Enter' || e.key === ' ') && dailySermon) {
                                        e.preventDefault();
                                        markDevotionalOpened('bread', todayMmDd);
                                        setIsSermonOpen(true);
                                    }
                                }}
                                aria-label={`Daily Bread, ${dailySermon?.title || 'Unavailable'}, ${!dailySermon ? 'Not available for this date' : breadDoneToday ? 'Completed' : breadOpenedToday ? 'Continue' : 'Read today'}`}
                                className={`fc-card border border-[var(--surface-border)] rounded-[20px] overflow-hidden flex flex-col shadow-sm transition focus:outline-none ${
                                    dailySermon ? 'cursor-pointer active:scale-[0.985]' : 'opacity-75'
                                }`}
                            >
                                {/* Evergreen Open Bible Cover */}
                                <div
                                    className="relative aspect-[16/9] w-full overflow-hidden shrink-0"
                                    style={{ background: 'linear-gradient(145deg, #4c1d95 0%, #6d28d9 52%, #2e1065 100%)' }}
                                >
                                    {!devotionalImgError.bread ? (
                                        <img
                                            src="/assets/devotionals/daily_bread.jpg"
                                            alt=""
                                            aria-hidden="true"
                                            onError={() => setDevotionalImgError((p) => ({ ...p, bread: true }))}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center text-violet-100/90">
                                            <BookOpen size={26} aria-hidden="true" />
                                        </div>
                                    )}
                                    <div
                                        aria-hidden="true"
                                        className="absolute inset-0 pointer-events-none"
                                        style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0) 58%, rgba(20,14,34,0.20) 100%)' }}
                                    />
                                </div>

                                <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                                    <div className="min-w-0">
                                        <div
                                            className="text-xs font-bold leading-tight"
                                            style={{ color: 'var(--accent-violet)' }}
                                        >
                                            Daily Bread
                                        </div>
                                        <h3 className="text-[15.5px] font-extrabold text-text-main leading-snug mt-1">
                                            {dailySermon ? dailySermon.title : 'Not available today'}
                                        </h3>
                                    </div>

                                    <div className="space-y-2.5">
                                        {dailySermon && (breadAvailableLangs.length > 0 || breadDuration) && (
                                            <div className="flex items-center flex-wrap gap-1.5 text-xs text-text-muted">
                                                {breadAvailableLangs.length > 0 && (
                                                    <span className="px-2 py-0.5 rounded-full fc-solid border border-[var(--surface-border)] text-[11.5px] font-semibold text-text-main">
                                                        English
                                                    </span>
                                                )}
                                                {breadDuration && (
                                                    <span className="text-[11.5px] font-medium">
                                                        {breadAvailableLangs.length > 0 ? `· ${breadDuration} min` : `${breadDuration} min`}
                                                    </span>
                                                )}
                                            </div>
                                        )}

                                        <div
                                            className="pt-2 border-t border-[var(--surface-border)] flex items-center justify-between gap-1 text-[13px] font-bold"
                                            style={{
                                                color: !dailySermon
                                                    ? 'var(--text-muted)'
                                                    : breadDoneToday
                                                        ? 'var(--mint-ink)'
                                                        : 'var(--accent-violet)',
                                            }}
                                        >
                                            {!dailySermon ? (
                                                <span>Unavailable</span>
                                            ) : breadDoneToday ? (
                                                <span className="inline-flex items-center gap-1">
                                                    <Check size={14} strokeWidth={2.5} aria-hidden="true" />
                                                    <span>Completed</span>
                                                </span>
                                            ) : (
                                                <>
                                                    <span>{breadOpenedToday ? 'Continue' : 'Read today'}</span>
                                                    <ArrowRight size={14} aria-hidden="true" />
                                                </>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                );
            }

            case 'resume': {
                const hasVisitedBible = Boolean(localStorage.getItem('fc_bible_prefs_v1'));
                const biblePrefs = hasVisitedBible ? getBiblePrefs() : null;
                const lastPos = biblePrefs?.lastPosition;
                const bibleBookName = lastPos?.osis ? (BOOKS_BY_OSIS[lastPos.osis]?.name || lastPos.osis) : null;
                const activeTranslationId = biblePrefs?.translationId || 'nkjv';
                const activeTranslationObj = [...bibleCatalog, ...DEFAULT_TRANSLATIONS].find(
                    (t) => t.id === activeTranslationId
                );
                const bibleShort = activeTranslationObj?.shortName || activeTranslationId.toUpperCase();

                let lastBookResume = null;
                try {
                    const prog = getBookProgressMap();
                    const candidates = Object.entries(prog)
                        .map(([id, raw]) => ({ id, prog: normalizeBookProgress(raw) }))
                        .filter((item) => item.prog && !item.prog.finishedAt)
                        .sort((a, b) => (b.prog.lastReadAt || 0) - (a.prog.lastReadAt || 0));
                    const picked = candidates[0];
                    if (picked) {
                        const catalogBooks = getCachedBooksCatalogSnapshot().books || [];
                        const matchedBook =
                            catalogBooks.find((b) => b.id === picked.id) ||
                            (picked.id === starterManifest.id ? { ...starterManifest, _fromLocal: true } : null);
                        const ch = Number(picked.prog.chapterNo) || 1;
                        const totalChapters = Number(
                            matchedBook?.totalChapters || matchedBook?.chapters?.length || 0
                        );
                        const rawPct = totalChapters > 0 ? computeBookProgressPct(picked.prog, totalChapters) : null;
                        const safePct = rawPct !== null ? Math.min(99, Math.max(0, rawPct)) : null;

                        lastBookResume = {
                            id: picked.id,
                            bookObj: matchedBook || { id: picked.id, title: picked.id.replace(/[-_]+/g, ' ') },
                            title: matchedBook?.title || picked.id.replace(/[-_]+/g, ' '),
                            ch,
                            pct: totalChapters > 1 ? safePct : null,
                        };
                    }
                } catch { }

                let activePlanResume = null;
                try {
                    const plansData = loadPlansState();
                    const plansCatalog = getCachedPlansCatalogSnapshot();
                    const plansListAll = plansCatalog?.plansList || [];
                    const activeEntries = Object.entries(plansData.activePlans || {})
                        .map(([pid, entry]) => {
                            const meta = plansListAll.find((p) => p.id === pid);
                            return { pid, entry, meta };
                        })
                        .filter(({ entry, meta }) => {
                            if (!entry?.started || !meta) return false;
                            return (entry.completedDays || []).length < Number(meta.daysTotal || 1);
                        })
                        .sort(
                            (a, b) =>
                                (b.entry.lastOpenedAt || b.entry.startedAt || 0) -
                                (a.entry.lastOpenedAt || a.entry.startedAt || 0)
                        );
                    const pickedPlan = activeEntries[0];
                    if (pickedPlan) {
                        const { entry, meta } = pickedPlan;
                        const resolvedPlan = {
                            ...meta,
                            ...resolvePlanLocale(meta, entry.preferredLanguage),
                        };
                        const daysTotal = Math.max(1, Number(resolvedPlan.daysTotal || 1));
                        const daysDone = (entry.completedDays || []).length;
                        const pctDone = Math.min(99, Math.max(0, Math.round((daysDone / daysTotal) * 100)));
                        activePlanResume = {
                            id: resolvedPlan.id,
                            title: resolvedPlan.title,
                            currentDay: Number(entry.currentDay) || 1,
                            daysDone,
                            daysTotal,
                            pctDone,
                            coverUrl: resolvedPlan.coverUrl,
                            localCoverFallback: resolvedPlan.localCoverFallback,
                        };
                    }
                } catch { }

                const journeyItems = [];

                if (bibleBookName && lastPos?.chapter) {
                    journeyItems.push({
                        id: 'bible',
                        category: 'Holy Bible',
                        categoryColor: 'var(--gold-ink)',
                        title: `${bibleBookName} ${lastPos.chapter}`,
                        meta: `${bibleShort} · Continue reading`,
                        progressPct: null,
                        progressColor: 'var(--gold-ink)',
                        thumbnail: (
                            <span
                                className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                                style={{ background: 'var(--gold-soft)', color: 'var(--gold-ink)' }}
                                aria-hidden="true"
                            >
                                <BookOpen size={20} />
                            </span>
                        ),
                        onClick: () => onNavigateTab?.('bible'),
                    });
                }

                if (lastBookResume) {
                    journeyItems.push({
                        id: `lit-${lastBookResume.id}`,
                        category: 'Literature',
                        categoryColor: 'var(--accent-violet)',
                        title: lastBookResume.title,
                        meta:
                            lastBookResume.pct !== null
                                ? `Chapter ${lastBookResume.ch} · ${lastBookResume.pct}% read`
                                : `Chapter ${lastBookResume.ch}`,
                        progressPct: lastBookResume.pct,
                        progressColor: 'var(--accent-violet)',
                        thumbnail: (
                            <div className="w-11 h-14 rounded-lg overflow-hidden shrink-0 shadow-sm border border-[var(--surface-border)]">
                                <BookCover
                                    book={lastBookResume.bookObj}
                                    useThumb
                                    className="w-full h-full object-cover"
                                    iconSize={16}
                                />
                            </div>
                        ),
                        onClick: () =>
                            onNavigateTab?.('discover', {
                                section: 'literature',
                                bookId: lastBookResume.id,
                                chapterNo: lastBookResume.ch,
                            }),
                    });
                }

                if (activePlanResume) {
                    journeyItems.push({
                        id: `plan-${activePlanResume.id}`,
                        category: 'Reading Plan',
                        categoryColor: 'var(--mint-ink)',
                        title: activePlanResume.title,
                        meta: `Day ${activePlanResume.currentDay} · ${activePlanResume.daysDone} of ${activePlanResume.daysTotal} days completed`,
                        progressPct: activePlanResume.pctDone,
                        progressColor: 'var(--mint-ink)',
                        thumbnail:
                            activePlanResume.coverUrl || activePlanResume.localCoverFallback ? (
                                <PlanCoverImage
                                    coverUrl={activePlanResume.coverUrl}
                                    localCoverFallback={activePlanResume.localCoverFallback}
                                    className="w-12 h-12 rounded-xl object-cover shrink-0 shadow-sm border border-[var(--surface-border)]"
                                />
                            ) : (
                                <span
                                    className="w-12 h-12 rounded-xl flex items-center justify-center shrink-0"
                                    style={{ background: 'var(--mint-soft)', color: 'var(--mint-ink)' }}
                                    aria-hidden="true"
                                >
                                    <Calendar size={20} />
                                </span>
                            ),
                        onClick: () =>
                            onNavigateTab?.('discover', {
                                section: 'plans',
                                planId: activePlanResume.id,
                            }),
                    });
                }

                if (showContinueReading && displayedSong) {
                    journeyItems.push({
                        id: `song-${displayedSong.id || displayedSong.number || 'last'}`,
                        category: 'Songbook',
                        categoryColor: 'var(--accent-violet)',
                        title: currentDisplayTitle,
                        meta: `${displayedSong.category || 'Song'}${displayedSong.number ? ` · #${displayedSong.number}` : ''}`,
                        progressPct: null,
                        progressColor: 'var(--accent-violet)',
                        thumbnail: (
                            <span
                                className="w-12 h-12 rounded-xl fc-accent-soft flex items-center justify-center shrink-0"
                                aria-hidden="true"
                            >
                                <Music size={19} />
                            </span>
                        ),
                        onClick: openDisplayedSong,
                    });
                }

                if (journeyItems.length === 0) return null;

                const hasHiddenItems = journeyItems.length > 3;
                const visibleItems = showAllJourney ? journeyItems : journeyItems.slice(0, 3);

                return (
                    <section key="resume" className="space-y-3">
                        <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h2 className="text-xl font-extrabold text-text-main tracking-tight leading-tight">
                                    Continue Your Journey
                                </h2>
                                <p className="text-xs font-medium text-text-muted mt-0.5">
                                    Pick up where you left off
                                </p>
                            </div>
                            {hasHiddenItems && (
                                <button
                                    type="button"
                                    onClick={() => setShowAllJourney((v) => !v)}
                                    className="min-h-[36px] px-3 py-1 rounded-full fc-card border border-[var(--surface-border)] text-xs font-bold shrink-0 active:scale-95 transition focus:outline-none"
                                    style={{ color: 'var(--accent-violet)' }}
                                >
                                    {showAllJourney ? 'Show less' : 'View all'}
                                </button>
                            )}
                        </div>

                        <div className="fc-card border border-[var(--surface-border)] rounded-[20px] overflow-hidden divide-y divide-[var(--surface-border)] shadow-sm">
                            {visibleItems.map((item) => (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={item.onClick}
                                    aria-label={`${item.category}: ${item.title}, ${item.meta}`}
                                    className="w-full px-3.5 py-3.5 flex items-center justify-between gap-3 text-left transition hover:bg-[var(--surface-elevated)] active:bg-[var(--surface-elevated)] focus:outline-none"
                                >
                                    <div className="flex items-center gap-3.5 min-w-0 flex-1">
                                        {item.thumbnail}
                                        <div className="min-w-0 flex-1">
                                            <p
                                                className="text-[11px] font-bold uppercase tracking-wider leading-tight"
                                                style={{ color: item.categoryColor }}
                                            >
                                                {item.category}
                                            </p>
                                            <h3 className="text-[15.5px] font-extrabold text-text-main leading-snug mt-0.5">
                                                {item.title}
                                            </h3>
                                            <p className="text-[12.5px] text-text-muted mt-0.5 leading-snug">
                                                {item.meta}
                                            </p>
                                            {item.progressPct !== null && (
                                                <div
                                                    className="mt-2 h-1 w-full max-w-[200px] rounded-full bg-black/10 dark:bg-white/10 overflow-hidden"
                                                    aria-hidden="true"
                                                >
                                                    <div
                                                        className="h-full rounded-full transition-all"
                                                        style={{
                                                            width: `${item.progressPct}%`,
                                                            backgroundColor: item.progressColor,
                                                        }}
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <ChevronRight size={17} className="text-text-muted shrink-0" aria-hidden="true" />
                                </button>
                            ))}
                        </div>
                    </section>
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
                isOpen={isSermonOpen || isStreamsOpen || isDevotionalCalOpen}
                initialScreen={isDevotionalCalOpen ? 'calendar' : isStreamsOpen ? 'streams' : 'bread'}
                initialLang={streamsLang}
                onLangChange={(lang) => setStreamsLang(lang)}
                onClose={() => {
                    setIsSermonOpen(false);
                    setIsStreamsOpen(false);
                    setIsDevotionalCalOpen(false);
                    setDevotionalReadTick((t) => t + 1);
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
                    setIsDevotionalCalOpen(false);
                    onNavigateTab?.('bible', { ref: refStr });
                }}
            />
            {(() => {
                const walkTarget = archivedWalkEntry || displayedVotd;
                const walkDisplay = archivedWalkEntry ? archivedWalkDisplay : votdDisplay;
                const walkRefText = walkDisplay?.displayRef || walkTarget?.ref || '';
                const walkBodyText = walkDisplay?.text || walkTarget?.text || '';
                const walkShort = walkDisplay?.shortName || walkTarget?.sourceTranslation || '';
                const walkLang = walkDisplay?.language || 'en';
                const parsedWalkRef = walkTarget?.ref ? parseBibleReference(walkTarget.ref) : null;
                const walkDateObj = walkTarget?.dateKey
                    ? (() => {
                          const [y, m, d] = walkTarget.dateKey.split('-').map(Number);
                          return y && m && d ? new Date(y, m - 1, d, 12, 0, 0, 0) : new Date();
                      })()
                    : new Date();
                const walkBackdrop = archivedWalkEntry ? getDailyScenicBackdrop(walkDateObj) : dailyVotdBackdrop;
                const walkDateFmt = walkDateObj.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
                const ctxBookName = parsedWalkRef?.osis
                    ? `${BOOKS_BY_OSIS[parsedWalkRef.osis]?.name || parsedWalkRef.osis} ${parsedWalkRef.chapter}`
                    : walkRefText;

                return (
                    <TodaysWalkModal
                        isOpen={isTodaysWalkOpen && Boolean(walkTarget)}
                        onClose={() => {
                            setIsTodaysWalkOpen(false);
                            setWalkProgressTick((t) => t + 1);
                        }}
                        dateKey={walkTarget?.dateKey || todayLocalKey}
                        dateLabel={walkDateFmt}
                        verseEntry={walkTarget}
                        verseText={walkBodyText}
                        verseRef={walkRefText}
                        translationShort={walkShort}
                        translationLanguage={walkLang}
                        installedTranslations={installedBiblesList}
                        activeTranslationId={currentBiblePrefs.translationId}
                        onSwitchTranslation={handleSwitchActiveBible}
                        onManageTranslations={() => setIsBiblePickerOpen(true)}
                        suspendBackHandler={isBiblePickerOpen}
                        backdrop={walkBackdrop}
                        canOpenContext={Boolean(parsedWalkRef)}
                        contextBookLabel={ctxBookName}
                        onOpenChapterContext={() => {
                            setIsTodaysWalkOpen(false);
                            if (walkTarget?.ref || walkTarget?.canonicalId) {
                                onNavigateTab?.('bible', { ref: walkTarget.ref || walkTarget.canonicalId });
                            }
                        }}
                        onOpenVerseStudio={() => {
                            setStudioVerseOverride({
                                text: walkBodyText,
                                ref: walkShort ? `${walkRefText} (${walkShort})` : walkRefText,
                                backdropId: walkBackdrop.id,
                            });
                            setIsVerseStudioOpen(true);
                        }}
                        onProgressUpdated={() => setWalkProgressTick((t) => t + 1)}
                    />
                );
            })()}
            <VerseArchiveModal
                isOpen={isVerseArchiveOpen}
                onClose={() => setIsVerseArchiveOpen(false)}
                activeTranslationId={currentBiblePrefs.translationId}
                initialDateKey={displayedVotd?.dateKey || todayLocalKey}
                onOpenArchivedDate={(entry) => {
                    setIsVerseArchiveOpen(false);
                    setArchivedWalkEntry(entry.dateKey === todayLocalKey ? null : entry);
                    setIsTodaysWalkOpen(true);
                }}
            />
            <VersionPickerModal
                isOpen={isBiblePickerOpen}
                onClose={() => setIsBiblePickerOpen(false)}
                translations={bibleCatalog}
                activeTranslationId={currentBiblePrefs.translationId}
                secondaryTranslationId={currentBiblePrefs.secondaryTranslationId}
                selectionTarget="primary"
                onSelectTranslation={(id) => {
                    handleSwitchActiveBible(id);
                }}
                onCatalogRefreshed={(nextList) => {
                    if (Array.isArray(nextList) && nextList.length > 0) setBibleCatalog(nextList);
                }}
            />
            <VerseImageStudioModal
                isOpen={isVerseStudioOpen && Boolean(studioVerseOverride || displayedVotd)}
                onClose={() => {
                    setIsVerseStudioOpen(false);
                    setStudioVerseOverride(null);
                }}
                verseText={studioVerseOverride?.text || votdPrimaryText}
                verseRef={
                    studioVerseOverride?.ref ||
                    (votdPrimaryShort ? `${votdPrimaryRef} (${votdPrimaryShort})` : votdPrimaryRef)
                }
                subtitle="Verse of the Day"
                initialBackdropId={studioVerseOverride?.backdropId || dailyVotdBackdrop.id}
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
                {/* Atmospheric Living Celestial Sky Hero */}
                <div
                    className="fc-hero relative overflow-hidden pb-10 px-5 transition-[background] duration-700"
                    style={{
                        paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))',
                        background: celestialSky.skyBackground,
                    }}
                >
                    {/* Full-bleed Painterly Living Sky (Sun/Moon radiant bloom, twinkling stars & 3 mountain ridges) */}
                    <svg
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 w-full pointer-events-none"
                        style={{
                            top: 'env(safe-area-inset-top, 0px)',
                            height: 'calc(100% - env(safe-area-inset-top, 0px))',
                        }}
                        viewBox="0 0 400 180"
                        preserveAspectRatio="xMidYMid slice"
                        fill="none"
                    >
                        <defs>
                            <clipPath id="fcHomeSkyClip">
                                <rect x="0" y="0" width="400" height="124" />
                            </clipPath>
                            <radialGradient id="fcSunBloom" cx="50%" cy="50%" r="50%">
                                <stop offset="0%" stopColor={celestialSky.celestialCore} stopOpacity={isLightMode ? '0.92' : '0.96'} />
                                <stop offset="28%" stopColor={celestialSky.celestialAura} stopOpacity={isLightMode ? '0.38' : '0.62'} />
                                <stop offset="62%" stopColor={celestialSky.celestialAura} stopOpacity={isLightMode ? '0.10' : '0.18'} />
                                <stop offset="100%" stopColor={celestialSky.celestialAura} stopOpacity="0" />
                            </radialGradient>
                            <radialGradient id="fcMoonBloom" cx="50%" cy="50%" r="50%">
                                <stop offset="0%" stopColor={celestialSky.celestialAura} stopOpacity={isLightMode ? '0.26' : '0.52'} />
                                <stop offset="45%" stopColor={celestialSky.celestialAura} stopOpacity={isLightMode ? '0.08' : '0.18'} />
                                <stop offset="100%" stopColor={celestialSky.celestialAura} stopOpacity="0" />
                            </radialGradient>
                        </defs>

                        {/* Delicate stars across upper night/twilight sky */}
                        <g
                            opacity={celestialSky.starsOpacity}
                            color={isLightMode ? '#FFFFFF' : '#FEF9C3'}
                        >
                            <circle className="fc-star-twinkle" cx="192" cy="22" r="1.4" fill="currentColor" opacity="0.85" />
                            <circle className="fc-star-twinkle-slow" cx="226" cy="16" r="1.2" fill="currentColor" opacity="0.7" />
                            <path className="fc-star-twinkle-slow" d="M254 18 L255.6 22 L259.6 23.6 L255.6 25.2 L254 29.2 L252.4 25.2 L248.4 23.6 L252.4 22 Z" fill="currentColor" opacity="0.9" />
                            <circle className="fc-star-twinkle" cx="212" cy="54" r="1.2" fill="currentColor" opacity="0.65" />
                            <circle className="fc-star-twinkle-slow" cx="268" cy="48" r="1.5" fill="currentColor" opacity="0.8" />
                            <path className="fc-star-twinkle" d="M356 64 L357.2 67 L360.2 68.2 L357.2 69.4 L356 72.4 L354.8 69.4 L351.8 68.2 L354.8 67 Z" fill="currentColor" opacity="0.75" />
                            <circle className="fc-star-twinkle" cx="316" cy="84" r="1.3" fill="currentColor" opacity="0.7" />
                            <circle className="fc-star-twinkle-slow" cx="242" cy="88" r="1.1" fill="currentColor" opacity="0.6" />
                        </g>

                        {/* Moving Sun & Crescent Moon tucked naturally behind the far ridge */}
                        <g clipPath="url(#fcHomeSkyClip)">
                            <g transform={celestialSky.sunTransform} opacity={celestialSky.sunOpacity}>
                                <circle cx="0" cy="0" r={isLightMode ? 30 : 46} fill="url(#fcSunBloom)" />
                                <g
                                    stroke={celestialSky.celestialCore}
                                    strokeWidth="1.6"
                                    strokeLinecap="round"
                                    opacity={(isLightMode ? 0.55 : 0.42) * celestialSky.sunElevation}
                                >
                                    <line x1="0" y1="-24" x2="0" y2="-16" />
                                    <line x1="0" y1="16" x2="0" y2="24" />
                                    <line x1="-24" y1="0" x2="-16" y2="0" />
                                    <line x1="16" y1="0" x2="24" y2="0" />
                                    <line x1="-17" y1="-17" x2="-11.5" y2="-11.5" />
                                    <line x1="11.5" y1="-11.5" x2="17" y2="-17" />
                                    <line x1="-17" y1="17" x2="-11.5" y2="11.5" />
                                    <line x1="11.5" y1="11.5" x2="17" y2="17" />
                                </g>
                                <circle cx="0" cy="0" r="11" fill={celestialSky.celestialCore} />
                            </g>

                            <g transform={celestialSky.moonTransform} opacity={celestialSky.moonOpacity}>
                                <circle cx="0" cy="0" r={isLightMode ? 22 : 34} fill="url(#fcMoonBloom)" />
                                <path
                                    d="M5 -13 A13.5 13.5 0 1 0 14 9 A10.5 10.5 0 1 1 5 -13 Z"
                                    fill={celestialSky.celestialCore}
                                />
                            </g>
                        </g>

                        {/* 3 Layered Mountain Ridges */}
                        <path
                            d="M0 124 Q55 104 115 118 T235 122 Q305 128 350 112 L400 120 L400 180 H0 Z"
                            fill={celestialSky.ridgeFar}
                        />
                        <path
                            d="M0 138 Q78 122 156 134 T292 132 Q348 120 400 128 L400 180 H0 Z"
                            fill={celestialSky.ridgeMid}
                        />
                        <path
                            d="M0 152 Q105 132 210 146 T400 136 L400 180 H0 Z"
                            fill={celestialSky.ridgeNear}
                        />
                    </svg>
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

                    <div className="relative z-10 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                            <h1 className="text-lg font-extrabold leading-snug text-white break-words">
                                {greeting}{displayName}
                            </h1>
                            <p className="text-xs fc-hero-subtitle mt-0.5">{subtitle}</p>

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
                                className="w-9 h-9 rounded-full fc-hero-control text-white flex items-center justify-center focus:outline-none active:scale-95"
                            >
                                <Search size={15} />
                            </button>

                            <button
                                type="button"
                                onClick={() => setIsCustomizeOpen(true)}
                                aria-label="Customize Home"
                                className="w-9 h-9 rounded-full fc-hero-control text-white flex items-center justify-center focus:outline-none active:scale-95"
                            >
                                <SlidersHorizontal size={15} />
                            </button>
                        </div>
                    </div>

                    {/* 4 Frosted Quick-Launch Tiles */}
                    <div className="relative z-10 pt-4 grid grid-cols-4 gap-2 text-xs">
                        <button
                            type="button"
                            onClick={() => onNavigateTab?.('bible')}
                            className="fc-hero-control text-white rounded-2xl py-2.5 flex flex-col items-center gap-1 font-semibold transition active:scale-95 focus:outline-none"
                        >
                            <Book size={15} className="text-violet-300" />
                            <span>Bible</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigateTab?.('songs', { mode: 'songbooks' })}
                            className="fc-hero-control text-white rounded-2xl py-2.5 flex flex-col items-center gap-1 font-semibold transition active:scale-95 focus:outline-none"
                        >
                            <Music size={15} className="text-sky-300" />
                            <span>Songs</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigateTab?.('songs', { mode: 'audio' })}
                            className="fc-hero-control text-white rounded-2xl py-2.5 flex flex-col items-center gap-1 font-semibold transition active:scale-95 focus:outline-none"
                        >
                            <Headphones size={15} className="text-amber-300" />
                            <span>Audio</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => onNavigateTab?.('discover', { section: 'prayer' })}
                            className="fc-hero-control text-white rounded-2xl py-2.5 flex flex-col items-center gap-1 font-semibold transition active:scale-95 focus:outline-none"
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
