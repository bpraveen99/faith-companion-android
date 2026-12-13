import React, { useState, useEffect, useRef } from 'react';
import { Browser } from '@capacitor/browser';
import { Share } from '@capacitor/share';
import { Type, Trash2, HelpCircle, Heart, Shield, BookPlus, User, Palette, Home, Bell, Battery, Folder, ChevronRight, ChevronLeft, Share2, Star, Mountain, Crown, Lock, Download, FileText, Edit3, Sun, Moon } from 'lucide-react';
import { getStreakData, MILESTONES } from '../utils/streakStorage';
import Toast from '../components/Toast';
import BadgeCelebrationModal from '../components/BadgeCelebrationModal';
import AppTutorial from '../components/AppTutorial';
import Feedback from './Feedback';
import { getAllSongs } from '../utils/songStorage';
import StickyNotesModal from '../components/StickyNotesModal';
import SnowfallOverlay from '../components/SnowfallOverlay';

const SettingsCard = ({ icon: Icon, title, description, onClick, iconColor, iconBgClass }) => (
    <button
        onClick={onClick}
        className="fc-card p-4 rounded-[20px] flex flex-col items-start text-left w-full active:scale-[0.98] transition-all relative min-h-[140px]"
    >
        <div className={`w-10 h-10 rounded-full flex items-center justify-center mb-3 ${iconBgClass}`}>
            <Icon size={20} className={iconColor} />
        </div>
        <div className="mt-auto w-full pr-4">
            <h3 className="text-text-main font-semibold text-sm mb-1">{title}</h3>
            <p className="text-[11px] text-text-muted leading-tight">{description}</p>
        </div>
        <div className="absolute right-3 top-1/2 -translate-y-1/2">
            <ChevronRight size={16} className="text-text-muted opacity-60" />
        </div>
    </button>
);

const SubView = ({ title, onBack, children }) => (
    <div className="animate-fade-in">
        <header className="flex items-center gap-3 mb-6">
            <button onClick={onBack} className="p-2 -ml-2 rounded-full hover:bg-black/5 active:scale-95 transition-all text-text-main">
                <ChevronLeft size={24} />
            </button>
            <h1 className="text-xl font-bold text-text-main">{title}</h1>
        </header>
        <div className="space-y-6">
            {children}
        </div>
    </div>
);

const APP_THEMES = [
    { id: 'divine-deep', label: 'Divine Deep', bgColor: '#0f0c1a', c1: '#8b5cf6', glow: '#a78bfa', foot: 'rgba(30,25,50,0.9)', text: '#a78bfa', muted: '#a0a0c0' },
    { id: 'royal-gold', label: 'Royal Gold', bgColor: '#0d0a00', c1: '#f59e0b', glow: '#fcd34d', foot: 'rgba(40,30,5,0.9)', text: '#fcd34d', muted: '#b8a87a' },
    { id: 'sacred-crimson', label: 'Sacred Crimson', bgColor: '#0e0208', c1: '#e11d48', glow: '#fb7185', foot: 'rgba(45,5,15,0.9)', text: '#fb7185', muted: '#c08898' },
    { id: 'holy-azure', label: 'Holy Azure', bgColor: '#020b18', c1: '#0ea5e9', glow: '#7dd3fc', foot: 'rgba(5,25,55,0.9)', text: '#7dd3fc', muted: '#7aa8cc' },
    { id: 'forest-altar', label: 'Forest Altar', bgColor: '#030f08', c1: '#10b981', glow: '#6ee7b7', foot: 'rgba(5,35,20,0.9)', text: '#6ee7b7', muted: '#6daa8f' },
    { id: 'midnight-rose', label: 'Midnight Rose', bgColor: '#0d0010', c1: '#c026d3', glow: '#e879f9', foot: 'rgba(35,0,45,0.9)', text: '#e879f9', muted: '#c08ab8' },
    { id: 'desert-ember', label: 'Desert Ember', bgColor: '#0f0700', c1: '#ea580c', glow: '#fb923c', foot: 'rgba(45,18,0,0.9)', text: '#fb923c', muted: '#c09070' },
    { id: 'celestial-teal', label: 'Celestial Teal', bgColor: '#00100f', c1: '#0d9488', glow: '#5eead4', foot: 'rgba(0,35,32,0.9)', text: '#5eead4', muted: '#6aada8' },
    { id: 'lavender-dusk', label: 'Lavender Dusk', bgColor: '#08060f', c1: '#9333ea', glow: '#d8b4fe', foot: 'rgba(20,10,40,0.9)', text: '#d8b4fe', muted: '#a890c8' },
    { id: 'copper-dusk', label: 'Copper Dusk', bgColor: '#100a00', c1: '#b45309', glow: '#fbbf24', foot: 'rgba(38,20,0,0.9)', text: '#fbbf24', muted: '#b89a60' },
    { id: 'orix-violet', label: 'Orix Violet', bgColor: '#312C51', c1: '#C8922A', glow: '#D4A84B', foot: 'rgba(49,44,81,0.95)', text: '#C8922A', muted: '#b8b0d8' },
    { id: 'starry-night', label: 'Starry Night', bgColor: '#0a0e1a', c1: '#6366f1', glow: '#c7d2fe', foot: 'rgba(15,20,45,0.9)', text: '#c7d2fe', muted: '#8890c0' },
    { id: 'rosewater', label: 'Rosewater', bgColor: '#120008', c1: '#f43f5e', glow: '#fda4af', foot: 'rgba(40,5,25,0.9)', text: '#fda4af', muted: '#c890a8' },
    { id: 'autumn-harvest', label: 'Autumn Harvest', bgColor: '#100800', c1: '#f97316', glow: '#fde68a', foot: 'rgba(40,20,0,0.9)', text: '#fde68a', muted: '#c09060' },
    { id: 'ocean-depths', label: 'Ocean Depths', bgColor: '#010d1a', c1: '#0e7490', glow: '#67e8f9', foot: 'rgba(2,30,55,0.9)', text: '#67e8f9', muted: '#67a8b8' },
    { id: 'bethlehem-night', label: 'Bethlehem Night', bgColor: '#07061a', c1: '#fbbf24', glow: '#fde68a', foot: 'rgba(18,15,52,0.95)', text: '#fde68a', muted: '#b4b8e0', textOnAccent: '#140f00', isChristmas: true },
    { id: 'holly-pine', label: 'Holly & Pine', bgColor: '#04120c', c1: '#e11d48', glow: '#fb7185', foot: 'rgba(8,36,24,0.95)', text: '#fb7185', muted: '#8ebaa3', isChristmas: true },
    { id: 'silent-night', label: 'Silent Night', bgColor: '#040b18', c1: '#7dd3fc', glow: '#bae6fd', foot: 'rgba(12,26,52,0.95)', text: '#bae6fd', muted: '#93b5d4', textOnAccent: '#041426', isChristmas: true },
    { id: 'manger-glow', label: 'Manger Glow', bgColor: '#140608', c1: '#d97706', glow: '#fcd34d', foot: 'rgba(45,12,16,0.95)', text: '#fcd34d', muted: '#cba198', isChristmas: true },
    { id: 'frost-berry', label: 'Frost & Berry', bgColor: '#051114', c1: '#f43f5e', glow: '#fda4af', foot: 'rgba(10,34,40,0.95)', text: '#fda4af', muted: '#8abcc2', isChristmas: true },
];

const SpinnerOverlay = ({ message = "Importing..." }) => (
    <div className="fixed inset-0 bg-black/60 z-[3000] backdrop-blur-sm flex flex-col items-center justify-center gap-4 animate-fade-in">
        <div className="w-12 h-12 border-4 border-accent-blue/30 border-t-accent-blue rounded-full animate-spin shadow-[0_0_15px_rgba(14,165,233,0.5)]" />
        <p className="text-white font-medium tracking-wide animate-pulse">{message}</p>
    </div>
);

const Settings = ({
    userName,
    onNameChange,
    onNavigate,
    onSongSelect,
    onClearFavorites,
    onClearHistory,
    onResetApp,
    fontSize = 22,
    onFontSizeChange,
    showContinueReading,
    onToggleContinueReading,
    homeLayout,
    onLayoutChange,
    dailyReminderEnabled,
    onToggleDailyReminder,
    dailyReminderTime,
    onDailyReminderTimeChange,
    theme = 'divine-deep',
    onThemeChange,
    themeMode = 'light',
    onThemeModeChange,
    keepScreenOn = false,
    onToggleKeepScreenOn,
    lowPowerMode = false,
    onToggleLowPowerMode,
}) => {
    const [activeSection, _setActiveSection] = useState(() => sessionStorage.getItem('settings_active_section') || null);
    const setActiveSection = (section) => {
        if (section) sessionStorage.setItem('settings_active_section', section);
        else sessionStorage.removeItem('settings_active_section');
        _setActiveSection(section);
    };
    const isValidTheme = (t) => APP_THEMES.some(themeObj => themeObj.id === t);
    const safeTheme = isValidTheme(theme) ? theme : 'divine-deep';

    const [previewTheme, setPreviewTheme] = useState(safeTheme);
    const [isEditingName, setIsEditingName] = useState(false);
    const [newName, setNewName] = useState(userName || '');
    const [selectedBadge, setSelectedBadge] = useState(null);
    const [editingNotesForSong, setEditingNotesForSong] = useState(null);
    const [toast, setToast] = useState(null);
    const [buildClicks, setBuildClicks] = useState(0);
    const [developerMode, setDeveloperMode] = useState(() => localStorage.getItem('developerMode') === 'true');
    const [isImporting, setIsImporting] = useState(false);
    const themeContainerRef = useRef(null);
    const fileInputRef = useRef(null);

    useEffect(() => {
        setPreviewTheme(isValidTheme(theme) ? theme : 'divine-deep');
    }, [theme]);

    useEffect(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
    }, [activeSection]);

    useEffect(() => {
        const handleBack = (e) => {
            if (e.defaultPrevented || selectedBadge || editingNotesForSong) return;

            if (activeSection === 'feedback') {
                e.preventDefault();
                setActiveSection('help');
            } else if (activeSection === 'notes') {
                e.preventDefault();
                setActiveSection('data');
            } else if (activeSection !== null) {
                e.preventDefault();
                setActiveSection(null);
            }
        };
        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [activeSection, selectedBadge, editingNotesForSong]);

    const showToast = (message, type = 'info') => {
        setToast({ message, type });
    };

    const handleSaveName = () => {
        if (newName.trim()) {
            onNameChange(newName.trim());
            setIsEditingName(false);
            showToast("Profile name updated successfully.", 'success');
        }
    };

    const handleBuildClick = () => {
        if (developerMode) {
            showToast("Admin Dashboard is already enabled.", 'info');
            return;
        }
        const newClicks = buildClicks + 1;
        setBuildClicks(newClicks);
        if (newClicks >= 5) {
            setDeveloperMode(true);
            localStorage.setItem('developerMode', 'true');
            showToast("Developer Options (Admin) Enabled!", 'success');
        } else if (newClicks >= 2) {
            showToast(`You are ${5 - newClicks} steps away from being an admin.`, 'info');
        }
    };

    const handleClearHistory = () => {
        onClearHistory();
        showToast("Search history cleared successfully.", 'success');
    };

    const handleClearFavorites = () => {
        onClearFavorites();
        showToast("Favorites cleared successfully.", 'success');
    };

    const handleShareApp = async () => {
        try {
            await Share.share({
                title: 'Faith Companion - Church Songs & Lyrics',
                text: 'Grow in faith with me, check out Faith Companion, a beautiful app for songs, daily devotions, and choruses!',
                url: 'https://play.google.com/store/apps/details?id=com.faithcompanion.lyrics',
                dialogTitle: 'Share Faith Companion',
            });
        } catch (err) {
            console.error('Error sharing app:', err);
            // Ignore abort errors
        }
    };

    const handleRateApp = async () => {
        try {
            await Browser.open({ url: 'https://play.google.com/store/apps/details?id=com.faithcompanion.lyrics' });
        } catch (e) {
            console.error('Error opening Play Store', e);
        }
    };

    const handleImportBook = async (event) => {
        const file = event.target.files?.[0];
        if (!file) return;

        // Reset input so the same file can be selected again if needed
        event.target.value = '';

        setIsImporting(true);

        const reader = new FileReader();
        reader.onload = async (e) => {
            try {
                const data = JSON.parse(e.target.result);
                if (data.type !== 'church_songs_custom_book' || !data.book || !data.songs) {
                    showToast("Invalid custom song book file.", "error");
                    return;
                }

                const { createCustomBook, addCustomSong, getCustomBooks } = await import('../services/customBooksStorage');

                // Handle duplicate names gracefully
                const existingBooks = await getCustomBooks();
                let newName = data.book.name;

                if (existingBooks.some(b => b.name === newName)) {
                    newName = `${data.book.name} (Imported)`;
                    let counter = 1;
                    while (existingBooks.some(b => b.name === newName)) {
                        newName = `${data.book.name} (Imported ${counter})`;
                        counter++;
                    }
                }

                const newBook = await createCustomBook(newName, data.book.icon || 'book');

                for (const song of data.songs) {
                    await addCustomSong(newBook.id, {
                        title: song.title,
                        number: song.number,
                        lyrics: song.lyrics,
                        language: song.language || 'English'
                    });
                }

                showToast(`Imported "${newName}" successfully!`, "success");
                window.dispatchEvent(new Event('app:custom_books_updated'));
            } catch (err) {
                console.error("Import error", err);
                showToast("Failed to import song book.", "error");
            } finally {
                setIsImporting(false);
            }
        };
        reader.onerror = () => {
            setIsImporting(false);
            showToast("Failed to read file.", "error");
        };
        reader.readAsText(file);
    };

    const renderDashboard = () => (
        <div className="animate-fade-in">
            <header className="mb-6 flex items-start justify-between">
                <div>
                    <h1 className="text-3xl font-bold text-text-main mb-1">Settings</h1>
                    <p className="text-sm text-text-muted">Customize your experience</p>
                </div>
                <button
                    onClick={handleShareApp}
                    className="p-3 rounded-full fc-card active:scale-95 transition-all text-text-main"
                    title="Share App"
                >
                    <Share2 size={20} />
                </button>
            </header>

            <div className="grid grid-cols-2 gap-3 mb-6">
                <SettingsCard
                    icon={User} title="Profile" description="Manage your name, greetings, and milestones"
                    iconBgClass="bg-purple-500/20" iconColor="text-purple-400"
                    onClick={() => setActiveSection('profile')}
                />
                <SettingsCard
                    icon={Palette} title="Appearance" description="Theme, lyrics font size and display preferences"
                    iconBgClass="bg-fuchsia-500/20" iconColor="text-fuchsia-400"
                    onClick={() => setActiveSection('appearance')}
                />
                <SettingsCard
                    icon={Home} title="Home Screen" description="Customize home screen and layout order"
                    iconBgClass="bg-blue-500/20" iconColor="text-blue-400"
                    onClick={() => setActiveSection('home')}
                />
                <SettingsCard
                    icon={Bell} title="Notifications" description="Reading reminders and screen preferences"
                    iconBgClass="bg-rose-500/20" iconColor="text-rose-400"
                    onClick={() => setActiveSection('notifications')}
                />
                <SettingsCard
                    icon={Battery} title="Device & Power" description="Low power mode and screen settings"
                    iconBgClass="bg-green-500/20" iconColor="text-green-400"
                    onClick={() => setActiveSection('device')}
                />
                <SettingsCard
                    icon={Folder} title="Your Data" description="Clear history, favorites and app data"
                    iconBgClass="bg-orange-500/20" iconColor="text-orange-400"
                    onClick={() => setActiveSection('data')}
                />
                <SettingsCard
                    icon={HelpCircle} title="Help & Tutorial" description="Get help or share your feedback"
                    iconBgClass="bg-purple-500/20" iconColor="text-purple-400"
                    onClick={() => setActiveSection('help')}
                />
                <SettingsCard
                    icon={Trash2} title="Reset App Data" description="Reset all app data and preferences"
                    iconBgClass="bg-red-500/20" iconColor="text-red-400"
                    onClick={onResetApp}
                />
            </div>

            {developerMode && (
                <button
                    onClick={() => onNavigate('admin')}
                    className="w-full card-glass p-4 rounded-[16px] flex items-center justify-between hover:bg-white/5 active:scale-[0.98] transition-all mb-4 border border-white/5"
                    style={{ backgroundColor: 'rgba(26, 27, 46, 0.4)' }}
                >
                    <div className="flex items-center gap-3">
                        <Shield size={20} className="text-white/50" />
                        <span className="text-sm text-white/80">Admin Dashboard</span>
                    </div>
                    <ChevronRight size={16} className="text-white/30" />
                </button>
            )}

            <div className="text-center pb-8 pt-4">
                <button
                    onClick={handleRateApp}
                    className="flex items-center justify-center gap-2 text-yellow-400/80 hover:text-yellow-400 text-sm mx-auto mb-4 bg-yellow-400/10 px-5 py-2 rounded-full transition-colors font-medium active:scale-95"
                >
                    <Star size={16} className="fill-current" /> Rate us on the Play Store
                </button>
                <p onClick={handleBuildClick} className="text-white/20 text-xs font-mono select-none">
                    v1.3.0 (Build 2026.6)
                </p>
            </div>
        </div>
    );

    const renderProfile = () => {
        const streakData = getStreakData();
        return (
            <SubView title="Profile" onBack={() => setActiveSection(null)}>
                <div className="space-y-6 pb-6">
                    <div className="card-glass p-6 flex flex-col gap-4">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-white font-medium">Your Name</h3>
                                <p className="text-xs text-muted">Used for greetings</p>
                            </div>
                            {!isEditingName && (
                                <button onClick={() => setIsEditingName(true)} className="text-accent-violet text-sm font-bold hover:text-white transition-colors">
                                    Edit
                                </button>
                            )}
                        </div>
                        {isEditingName ? (
                            <div className="flex gap-2 animate-fade-in">
                                <input
                                    type="text"
                                    value={newName}
                                    onChange={(e) => setNewName(e.target.value)}
                                    className="flex-1 bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-accent-violet"
                                    autoFocus
                                />
                                <button onClick={handleSaveName} className="bg-accent-violet px-4 py-2 rounded-lg text-text-on-accent text-xs font-bold">
                                    Save
                                </button>
                            </div>
                        ) : (
                            <div className="text-xl font-bold text-white">{userName}</div>
                        )}
                    </div>

                    {/* Milestones Gallery */}
                    <div className="card-glass p-6">
                        <div className="mb-6">
                            <h3 className="text-white font-medium text-lg">Your Milestones</h3>
                            <p className="text-xs text-white/50">Tap a badge to replay its celebration</p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            {Object.entries(MILESTONES).map(([thresholdStr, badge]) => {
                                const threshold = parseInt(thresholdStr);
                                const isUnlocked = streakData.currentStreak >= threshold;

                                return (
                                    <div
                                        key={threshold}
                                        onClick={() => {
                                            if (isUnlocked) {
                                                const earnedVerse = streakData.earnedVerses && streakData.earnedVerses[threshold];
                                                const displayVerse = earnedVerse || badge.verses[Math.floor(Math.random() * badge.verses.length)];
                                                setSelectedBadge({ ...badge, verse: displayVerse });
                                            }
                                        }}
                                        className={`relative flex flex-col items-center text-center p-5 rounded-2xl border ${isUnlocked ? badge.border + ' cursor-pointer hover:bg-white/5 active:scale-95' : 'border-white/5 bg-white/5'} transition-all overflow-hidden group`}
                                    >
                                        {/* Glowing Aura for unlocked */}
                                        {isUnlocked && <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full ${badge.bg} blur-2xl opacity-40 group-hover:opacity-60 transition-opacity`} />}

                                        <div className={`w-14 h-14 rounded-full shrink-0 flex items-center justify-center mb-3 relative z-10 ${isUnlocked ? badge.bg : 'bg-black/20'}`}>
                                            {badge.icon === 'Star' && <Star size={28} className={isUnlocked ? `${badge.color} fill-current drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]` : 'text-white/20'} />}
                                            {badge.icon === 'Shield' && <Shield size={28} className={isUnlocked ? `${badge.color} fill-current drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]` : 'text-white/20'} />}
                                            {badge.icon === 'Mountain' && <Mountain size={28} className={isUnlocked ? `${badge.color} drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]` : 'text-white/20'} />}
                                            {badge.icon === 'Crown' && <Crown size={28} className={isUnlocked ? `${badge.color} fill-current drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]` : 'text-white/20'} />}
                                        </div>

                                        <h4 className={`font-bold text-[13px] tracking-tight whitespace-nowrap overflow-hidden text-ellipsis w-full mb-1.5 relative z-10 ${isUnlocked ? 'text-white' : 'text-white/50'}`}>
                                            {badge.name}
                                        </h4>
                                        <span className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full relative z-10 ${isUnlocked ? badge.bg + ' ' + badge.color : 'bg-white/10 text-white/40'}`}>
                                            {threshold} Days
                                        </span>

                                        {!isUnlocked && (
                                            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity p-2 text-center">
                                                <Lock size={20} className="text-white/50 mb-1" />
                                                <span className="text-[10px] text-white/70 font-medium">Reach {threshold} days</span>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </SubView>
        );
    };

    const renderAppearance = () => {
        const activeT = APP_THEMES.find(t => t.id === previewTheme) || APP_THEMES[0];
        const christmasThemes = APP_THEMES.filter(t => t.isChristmas);
        const classicThemes = APP_THEMES.filter(t => !t.isChristmas);

        const renderThemeSwatch = (t) => (
            <button
                key={t.id}
                onClick={() => setPreviewTheme(t.id)}
                className="flex flex-col items-center gap-2 group outline-none"
            >
                <div
                    className={`w-12 h-12 rounded-full relative transition-all duration-300 flex items-center justify-center
                    ${previewTheme === t.id ? 'scale-110' : 'hover:scale-105 opacity-80'}
                `}
                    style={{
                        backgroundColor: t.c1,
                        boxShadow: previewTheme === t.id ? `0 0 0 2px ${activeT.bgColor}, 0 0 0 4px ${t.c1}` : 'none'
                    }}
                >
                    {previewTheme === t.id && (
                        <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white flex items-center justify-center shadow-sm">
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={t.c1} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                        </div>
                    )}
                </div>
                <span
                    className={`text-[10px] text-center font-medium leading-tight ${previewTheme === t.id ? 'text-text-main font-bold' : 'text-text-muted'}`}
                >
                    {t.label.split(' ').map((word, i) => <React.Fragment key={i}>{word}<br /></React.Fragment>)}
                </span>
            </button>
        );

        return (
            <SubView title="Theme & Appearance" onBack={() => setActiveSection(null)}>
                <div className="space-y-6">
                    {/* Surface Mode Toggle (Daylight Light vs Dark Sanctuary) */}
                    {onThemeModeChange && (
                        <div className="fc-card rounded-[20px] p-4">
                            <p className="text-xs font-bold uppercase tracking-wider text-text-muted mb-3">
                                Display Mode
                            </p>
                            <div className="grid grid-cols-2 gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => {
                                        onThemeModeChange('light');
                                        showToast('Daylight Light mode enabled', 'success');
                                    }}
                                    className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm border transition-all ${
                                        themeMode === 'light'
                                            ? 'fc-accent-bg border-transparent shadow-md'
                                            : 'border-[var(--surface-border)] text-text-main hover:bg-black/5'
                                    }`}
                                >
                                    <Sun size={16} />
                                    Light
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onThemeModeChange('dark');
                                        showToast('Dark Sanctuary mode enabled', 'success');
                                    }}
                                    className={`flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm border transition-all ${
                                        themeMode === 'dark'
                                            ? 'fc-accent-bg border-transparent shadow-md'
                                            : 'border-[var(--surface-border)] text-text-main hover:bg-white/5'
                                    }`}
                                >
                                    <Moon size={16} />
                                    Dark
                                </button>
                            </div>
                            <p className="text-[11px] text-text-muted mt-2.5">
                                {themeMode === 'light'
                                    ? 'Clean warm daylight paper canvas paired with your chosen accent palette.'
                                    : 'Low-glare dark sanctuary canvas tailored for church halls and night reading.'}
                            </p>
                            <p className="text-[11px] font-semibold text-accent-violet mt-1.5">
                                Tip: Swipe down with two fingers anywhere to quickly alternate Light &amp; Dark mode.
                            </p>
                        </div>
                    )}

                    <p className="text-sm text-muted -mb-2">Choose your preferred color accent theme</p>

                    {/* Live Preview Card */}
                    <div
                        className="rounded-[24px] overflow-hidden flex flex-col border border-white/5 shadow-2xl transition-all duration-300 relative pb-10"
                        style={{ backgroundColor: activeT.bgColor }}
                    >
                        {activeT.isChristmas && !lowPowerMode && <SnowfallOverlay contained />}
                        {/* Top Header Icons */}
                        <div className="flex items-center justify-between p-4 text-white/80 relative z-10">
                            <div className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center">
                                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                            </div>
                            <div className="flex gap-2">
                                <div className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="4 7 4 4 20 4 20 7" /><line x1="9" y1="20" x2="15" y2="20" /><line x1="12" y1="4" x2="12" y2="20" /></svg>
                                </div>
                                <div className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                                </div>
                                <div className="w-8 h-8 rounded-full bg-black/20 flex items-center justify-center">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="1" /><circle cx="12" cy="5" r="1" /><circle cx="12" cy="19" r="1" /></svg>
                                </div>
                            </div>
                        </div>

                        {/* Content */}
                        <div className="flex-1 overflow-hidden px-6 pt-2 flex flex-col items-center relative z-10">
                            {/* Badge */}
                            <div className="flex items-center gap-2 mb-6">
                                <span
                                    className="px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider"
                                    style={{ backgroundColor: activeT.c1, color: activeT.textOnAccent || '#ffffff' }}
                                >
                                    {activeT.isChristmas ? 'Christmas Carols' : 'Hymns'}
                                </span>
                                <span className="text-white font-bold text-xs">{activeT.isChristmas ? '#12' : '#4'}</span>
                            </div>

                            {/* Title */}
                            <h3 className="text-white text-2xl font-serif font-bold mb-4">
                                {activeT.isChristmas ? 'Silent Night' : 'Amazing grace!'}
                            </h3>
                            <div className="w-24 h-px bg-white/20 mb-8" />

                            {/* Lyrics */}
                            {activeT.isChristmas ? (
                                <div className="text-center space-y-4 text-white/90 font-bold text-[15px] leading-relaxed">
                                    <p>1. Silent night! Holy night!<br />All is calm, all is bright,</p>
                                    <p>Round yon virgin mother and Child</p>
                                    <p>Holy infant so tender and mild,</p>
                                    <p>Sleep in heavenly peace.</p>
                                </div>
                            ) : (
                                <div className="text-center space-y-4 text-white/90 font-bold text-[15px] leading-relaxed">
                                    <p>1. Amazing grace! how sweet the<br />sound,</p>
                                    <p>That saved a wretch like me!</p>
                                    <p>I once was lost, but now am found,</p>
                                    <p>Was blind, but now I see.</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Christmas Swatch Row */}
                    <div>
                        <h3 className="text-text-main font-semibold mb-4">Christmas Themes</h3>
                        <div className="grid grid-cols-5 gap-y-6 gap-x-2">
                            {christmasThemes.map(renderThemeSwatch)}
                        </div>
                    </div>

                    {/* Classic Swatch Grid */}
                    <div>
                        <h3 className="text-text-main font-semibold mb-4">Classic Themes</h3>
                        <div className="grid grid-cols-5 gap-y-6 gap-x-2">
                            {classicThemes.map(renderThemeSwatch)}
                        </div>
                    </div>

                    {/* Info Box */}
                    <div className="fc-card p-4 rounded-[16px] flex gap-4 items-start">
                        <div className="text-text-muted mt-0.5 flex-shrink-0">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 14c.2-1 .7-1.7 1.5-2.5 1-.9 1.5-2.2 1.5-3.5A6 6 0 0 0 6 8c0 1.3.5 2.6 1.5 3.5.8.8 1.3 1.5 1.5 2.5" /><path d="M9 18h6" /><path d="M10 22h4" /></svg>
                        </div>
                        <p className="text-sm text-text-muted leading-relaxed">
                            Themes change the accent highlights, headers, and full sanctuary palette across the app.
                        </p>
                    </div>

                    {/* Apply Button */}
                    <button
                        onClick={() => {
                            onThemeChange(previewTheme);
                            showToast("Theme applied successfully.", "success");
                        }}
                        className="w-full py-4 rounded-xl text-white font-bold text-lg shadow-lg active:scale-[0.98] transition-all"
                        style={{ backgroundColor: activeT.c1 }}
                    >
                        Apply Theme
                    </button>

                    <div className="w-full h-px bg-white/5 my-4" />

                    <div>
                        <label className="text-sm text-muted mb-4 block">Lyrics Font Size</label>
                        <div className="card-glass p-6">
                            <div className="flex items-center gap-4">
                                <Type size={16} className="text-muted" />
                                <input
                                    type="range"
                                    min="16"
                                    max="42"
                                    value={fontSize}
                                    onChange={(e) => onFontSizeChange(Number(e.target.value))}
                                    className="w-full h-2 bg-white/10 rounded-lg appearance-none cursor-pointer accent-accent-violet"
                                />
                                <Type size={24} className="text-white" />
                            </div>
                            <div className="mt-4 p-4 bg-black/20 rounded-lg text-center" style={{ fontSize: `${fontSize}px` }}>
                                Text Preview
                            </div>
                        </div>
                    </div>
                </div>
            </SubView>
        );
    };

    const renderHomeScreen = () => (
        <SubView title="Home Screen" onBack={() => setActiveSection(null)}>
            <div className="card-glass p-6 space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-white font-medium">Show "Continue Singing"</h3>
                        <p className="text-xs text-muted">Hide to save space on home screen</p>
                    </div>
                    <button
                        onClick={() => onToggleContinueReading(!showContinueReading)}
                        className={`w-12 h-6 rounded-full relative transition-colors ${showContinueReading ? 'bg-accent-violet' : 'bg-white/10'}`}
                    >
                        <div className={`absolute top-1 bottom-1 left-1 w-4 h-4 rounded-full transition-transform ${showContinueReading ? `translate-x-6 ${lowPowerMode ? 'bg-black' : 'bg-white'}` : 'translate-x-0 bg-white'}`} />
                    </button>
                </div>

                <div>
                    <h3 className="text-white font-medium mb-3">Layout Order</h3>
                    <p className="text-xs text-muted mb-3">Reorder sections to your preference</p>

                    <div className="space-y-2">
                        {Array.isArray(homeLayout) && homeLayout.map((item, index) => {
                            const labels = {
                                'continueReading': 'Continue Singing',
                                'dailyInspiration': 'Daily Inspiration & Faith',
                                'songBooks': 'Song Books & Categories'
                            };

                            const moveItem = (idx, direction) => {
                                const newLayout = [...homeLayout];
                                if (direction === 'up' && idx > 0) {
                                    [newLayout[idx], newLayout[idx - 1]] = [newLayout[idx - 1], newLayout[idx]];
                                } else if (direction === 'down' && idx < newLayout.length - 1) {
                                    [newLayout[idx], newLayout[idx + 1]] = [newLayout[idx + 1], newLayout[idx]];
                                }
                                onLayoutChange(newLayout);
                            };

                            return (
                                <div key={item} className="bg-white/5 border border-white/5 rounded-xl p-3 flex items-center justify-between">
                                    <span className="text-sm text-white/80 font-medium">{labels[item] || item}</span>
                                    <div className="flex gap-1">
                                        <button
                                            onClick={() => moveItem(index, 'up')}
                                            disabled={index === 0}
                                            className={`p-2 rounded-lg ${index === 0 ? 'text-white/10' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m18 15-6-6-6 6" /></svg>
                                        </button>
                                        <button
                                            onClick={() => moveItem(index, 'down')}
                                            disabled={index === homeLayout.length - 1}
                                            className={`p-2 rounded-lg ${index === homeLayout.length - 1 ? 'text-white/10' : 'text-white/60 hover:bg-white/10 hover:text-white'}`}
                                        >
                                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            </div>
        </SubView>
    );

    const renderNotifications = () => (
        <SubView title="Notifications" onBack={() => setActiveSection(null)}>
            <div className="card-glass p-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-white font-medium">Daily Reading Reminder</h3>
                        <p className="text-xs text-muted">Daily Bread & Streams in the Desert</p>
                    </div>
                    <button
                        onClick={() => {
                            const newState = !dailyReminderEnabled;
                            onToggleDailyReminder(newState);
                            if (newState) {
                                showToast("Daily reminder enabled.");
                            } else {
                                showToast("Daily reminder disabled.");
                            }
                        }}
                        className={`w-12 h-6 rounded-full relative transition-colors ${dailyReminderEnabled ? 'bg-accent-violet' : 'bg-white/10'}`}
                    >
                        <div className={`absolute top-1 bottom-1 left-1 w-4 h-4 rounded-full transition-transform ${dailyReminderEnabled ? `translate-x-6 ${lowPowerMode ? 'bg-black' : 'bg-white'}` : 'translate-x-0 bg-white'}`} />
                    </button>
                </div>

                {dailyReminderEnabled && (
                    <div className="flex items-center justify-between animate-fade-in border-t border-white/5 pt-4 mt-6">
                        <div>
                            <h3 className="text-white font-medium">Reminder Time</h3>
                            <p className="text-xs text-muted">When should we remind you?</p>
                        </div>
                        <input
                            type="time"
                            value={dailyReminderTime}
                            onChange={(e) => {
                                if (!e.target.value) {
                                    showToast("Time cannot be empty.", "error");
                                    return;
                                }
                                onDailyReminderTimeChange(e.target.value);
                                showToast("Reminder time updated.", "success");
                            }}
                            className="bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-accent-violet"
                        />
                    </div>
                )}
            </div>
        </SubView>
    );

    const renderDevice = () => (
        <SubView title="Device & Power" onBack={() => setActiveSection(null)}>
            <div className="card-glass p-6 space-y-6">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-white font-medium">Keep Screen On</h3>
                        <p className="text-xs text-muted">Prevent screen from sleeping</p>
                    </div>
                    <button
                        onClick={() => {
                            const newState = !keepScreenOn;
                            onToggleKeepScreenOn(newState);
                            if (newState) {
                                showToast("Screen will stay awake.");
                            } else {
                                showToast("Screen timeout restored.");
                            }
                        }}
                        className={`w-12 h-6 rounded-full relative transition-colors ${keepScreenOn ? 'bg-accent-violet' : 'bg-white/10'}`}
                    >
                        <div className={`absolute top-1 bottom-1 left-1 w-4 h-4 rounded-full transition-transform ${keepScreenOn ? `translate-x-6 ${lowPowerMode ? 'bg-black' : 'bg-white'}` : 'translate-x-0 bg-white'}`} />
                    </button>
                </div>

                <div className="w-full h-px bg-white/5" />

                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-white font-medium">Low Power Mode</h3>
                        <p className="text-xs text-muted">Pure black theme to save OLED battery</p>
                    </div>
                    <button
                        onClick={() => {
                            const newState = !lowPowerMode;
                            onToggleLowPowerMode(newState);
                            if (newState) {
                                showToast("Low Power Mode enabled.");
                            } else {
                                showToast("Low Power Mode disabled.");
                            }
                        }}
                        className={`w-12 h-6 rounded-full relative transition-colors ${lowPowerMode ? 'bg-accent-violet' : 'bg-white/10'}`}
                    >
                        <div className={`absolute top-1 bottom-1 left-1 w-4 h-4 rounded-full transition-transform ${lowPowerMode ? `translate-x-6 bg-black` : 'translate-x-0 bg-white'}`} />
                    </button>
                </div>
            </div>
        </SubView>
    );

    const renderData = () => (
        <SubView title="Your Data" onBack={() => setActiveSection(null)}>
            <div className="space-y-3">
                <button
                    onClick={() => onNavigate('add-custom-book')}
                    className="w-full card-glass p-4 flex items-center gap-4 hover:bg-white/5 text-left active:scale-[0.98] transition-all rounded-xl"
                >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-blue-500/20 text-blue-400">
                        <BookPlus size={20} />
                    </div>
                    <div className="flex-1">
                        <h3 className="text-white font-medium">Create Custom Song Book</h3>
                        <p className="text-xs text-muted">Add your own collections</p>
                    </div>
                    <ChevronRight size={16} className="text-white/30" />
                </button>

                <input
                    type="file"
                    accept=".json"
                    ref={fileInputRef}
                    onChange={handleImportBook}
                    className="hidden"
                />

                <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full card-glass p-4 flex items-center gap-4 hover:bg-white/5 text-left active:scale-[0.98] transition-all rounded-xl"
                >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-emerald-500/20 text-emerald-400">
                        <Download size={20} />
                    </div>
                    <div className="flex-1">
                        <h3 className="text-white font-medium">Import Custom Song Book</h3>
                        <p className="text-xs text-muted">Load a shared .json book file</p>
                    </div>
                    <ChevronRight size={16} className="text-white/30" />
                </button>

                <button
                    onClick={handleClearHistory}
                    className="w-full card-glass p-4 flex items-center gap-4 hover:bg-white/5 text-left active:scale-[0.98] transition-all rounded-xl"
                >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-orange-500/20 text-orange-400">
                        <Trash2 size={20} />
                    </div>
                    <div className="flex-1">
                        <h3 className="text-white font-medium">Clear search history</h3>
                        <p className="text-xs text-muted">Remove recent searches</p>
                    </div>
                </button>

                <button
                    onClick={handleClearFavorites}
                    className="w-full card-glass p-4 flex items-center gap-4 hover:bg-white/5 text-left active:scale-[0.98] transition-all rounded-xl"
                >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-red-500/20 text-red-400">
                        <Heart size={20} />
                    </div>
                    <div className="flex-1">
                        <h3 className="text-white font-medium">Clear all favorites</h3>
                        <p className="text-xs text-muted">Remove saved songs</p>
                    </div>
                </button>

                <button
                    onClick={() => setActiveSection('notes')}
                    className="w-full card-glass p-4 flex items-center gap-4 hover:bg-white/5 text-left active:scale-[0.98] transition-all rounded-xl"
                >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-violet-500/20 text-violet-400">
                        <FileText size={20} />
                    </div>
                    <div className="flex-1">
                        <h3 className="text-white font-medium">Your Sticky Notes</h3>
                        <p className="text-xs text-muted">View your saved notes across all songs</p>
                    </div>
                    <ChevronRight size={16} className="text-white/30" />
                </button>
            </div>
        </SubView>
    );

    const renderNotes = () => {
        const allNotesData = JSON.parse(localStorage.getItem('song_sticky_notes') || '{}');
        const allSongs = getAllSongs();

        const songsWithNotes = Object.keys(allNotesData)
            .filter(songId => allNotesData[songId] && allNotesData[songId].length > 0)
            .map(songId => {
                const song = allSongs.find(s => s.id === songId);
                return {
                    songId,
                    songObject: song,
                    songTitle: song ? song.title : 'Unknown Song',
                    songNumber: song ? song.number : '',
                    notes: allNotesData[songId]
                };
            });

        return (
            <SubView title="Your Sticky Notes" onBack={() => setActiveSection('data')}>
                <div className="space-y-4">
                    {songsWithNotes.length === 0 ? (
                        <div className="fc-card rounded-3xl p-8 text-center flex flex-col items-center">
                            <div className="w-16 h-16 bg-[var(--surface-elevated)] rounded-full flex items-center justify-center mb-4 border border-[var(--surface-border)]">
                                <FileText size={24} className="text-text-muted" />
                            </div>
                            <p className="text-text-main font-semibold text-sm">You haven't added any notes yet.</p>
                            <p className="text-text-muted text-xs mt-2">Open a song and tap the notes icon to get started.</p>
                        </div>
                    ) : (
                        songsWithNotes.map(item => (
                            <div
                                key={item.songId}
                                onClick={() => item.songObject && onSongSelect(item.songObject)}
                                className="fc-card p-5 rounded-2xl hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer group"
                            >
                                <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--surface-border)]">
                                    <div className="flex items-center gap-2 overflow-hidden">
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded text-accent-violet fc-accent-soft shrink-0">
                                            {item.songNumber}
                                        </span>
                                        <h3 className="text-text-main font-bold text-sm truncate group-hover:text-accent-violet transition-colors">{item.songTitle}</h3>
                                    </div>
                                    <div className="flex items-center">
                                        <button
                                            onClick={(e) => {
                                                e.stopPropagation();
                                                setEditingNotesForSong(item.songId);
                                            }}
                                            className="p-2 hover:bg-[var(--surface-elevated)] rounded-xl transition-colors text-text-muted hover:text-text-main mr-1"
                                            title="Edit Notes"
                                        >
                                            <Edit3 size={16} />
                                        </button>
                                        <ChevronRight size={16} className="text-text-muted group-hover:text-text-main shrink-0" />
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    {item.notes.map(note => (
                                        <div key={note.id} className="bg-[var(--surface-elevated)] rounded-xl p-3 border border-[var(--surface-border)] relative">
                                            <div className="absolute top-3 right-3 text-[10px] text-text-muted font-medium">
                                                {note.timestamp}
                                            </div>
                                            <div
                                                className="text-text-main text-sm max-w-none pr-16 line-clamp-3 break-words break-all"
                                                dangerouslySetInnerHTML={{ __html: note.content }}
                                            />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))
                    )}
                </div>
            </SubView>
        );
    };

    const renderHelp = () => (
        <SubView title="Help & Tutorial" onBack={() => setActiveSection(null)}>
            <div className="space-y-6">
                <AppTutorial />

                <button
                    onClick={() => {
                        if (!navigator.onLine) {
                            showToast("Internet connection required for feedback.", 'error');
                            return;
                        }
                        setActiveSection('feedback');
                    }}
                    className="w-full card-glass p-4 flex items-center gap-4 hover:bg-white/5 text-left active:scale-[0.98] transition-all rounded-xl"
                >
                    <div className="w-10 h-10 rounded-full flex items-center justify-center bg-purple-500/20 text-purple-400">
                        <HelpCircle size={20} />
                    </div>
                    <div className="flex-1">
                        <h3 className="text-white font-medium">Contact Us / Feedback</h3>
                        <p className="text-xs text-muted">Email us your feature requests or issues</p>
                    </div>
                    <ChevronRight size={16} className="text-white/30" />
                </button>
            </div>
        </SubView>
    );

    return (
        <div className="pb-24 px-5 relative h-full flex flex-col" style={{ paddingTop: 'calc(2rem + env(safe-area-inset-top, 0px))' }}>
            {toast && (
                <Toast
                    message={toast.message}
                    type={toast.type}
                    onClose={() => setToast(null)}
                />
            )}

            <div className="flex-1">
                {activeSection === null && renderDashboard()}
                {activeSection === 'profile' && renderProfile()}
                {activeSection === 'appearance' && renderAppearance()}
                {activeSection === 'home' && renderHomeScreen()}
                {activeSection === 'notifications' && renderNotifications()}
                {activeSection === 'device' && renderDevice()}
                {activeSection === 'data' && renderData()}
                {activeSection === 'notes' && renderNotes()}
                {activeSection === 'help' && renderHelp()}
                {activeSection === 'feedback' && <Feedback onBack={() => setActiveSection('help')} />}
            </div>

            {selectedBadge && <BadgeCelebrationModal badge={selectedBadge} onClose={() => setSelectedBadge(null)} />}
            {editingNotesForSong && <StickyNotesModal songId={editingNotesForSong} onClose={() => setEditingNotesForSong(null)} />}
            {isImporting && <SpinnerOverlay message="Importing Book..." />}
        </div>
    );
};

export default Settings;

