import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BookOpen,
  Sun,
  Globe,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Bookmark,
  Check,
  Share2,
  Image as ImageIcon,
  Search,
  Sparkles,
  X,
  Download,
} from 'lucide-react';
import { Share } from '@capacitor/share';
import { Filesystem, Directory } from '@capacitor/filesystem';
import html2canvas from 'html2canvas';
import {
  toMonthDayKey,
  formatHumanDate,
  formatShortDate,
  stripHtmlToText,
  getDevotionalEntry,
  stepMonthDay,
  getDevotionalReadHistory,
  toggleDevotionalRead,
  getDevotionalBookmarks,
  isDevotionalBookmarked,
  toggleDevotionalBookmark,
  getDevotionalReaderPrefs,
  saveDevotionalReaderPrefs,
  pad2,
} from './devotionalParser';
import { getStreakData } from '../../utils/streakStorage';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WhatsAppGlyph = ({ size = 15 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor" aria-hidden="true">
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
    <path d="M12 0C5.373 0 0 5.373 0 12c0 2.126.556 4.121 1.527 5.849L.057 23.535a.5.5 0 00.609.608l5.748-1.497A11.952 11.952 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.885 0-3.647-.518-5.158-1.416l-.369-.217-3.821.995.985-3.739-.237-.386A9.958 9.958 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
  </svg>
);

/**
 * Full-screen editorial reader for Streams in the Desert (EN/TE) and Daily Bread.
 * Replaces legacy 80%-height modals with natural left-aligned typography, calendar archive & share cards.
 */
const DevotionalReader = ({
  isOpen,
  initialScreen = 'streams',
  initialLang = 'en',
  initialDate = null,
  onLangChange,
  onClose,
  onReadVerseInBible,
}) => {
  const today = new Date();
  const todayKey = toMonthDayKey(today);

  const [screen, setScreen] = useState(initialScreen); // 'hub' | 'streams' | 'bread' | 'calendar'
  const [streamsLang, setStreamsLang] = useState(initialLang || 'en');
  const [activeDate, setActiveDate] = useState(todayKey);
  const [calendarSource, setCalendarSource] = useState(initialScreen === 'bread' ? 'bread' : 'streams');
  const [calendarTab, setCalendarTab] = useState('archive'); // 'archive' | 'saved'
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [calSearch, setCalSearch] = useState('');

  const [showDisplaySheet, setShowDisplaySheet] = useState(false);
  const [showShareCardModal, setShowShareCardModal] = useState(false);
  const [isExportingCard, setIsExportingCard] = useState(false);

  const [prefs, setPrefs] = useState(() => getDevotionalReaderPrefs());
  const [readHistory, setReadHistory] = useState(() => getDevotionalReadHistory());
  const [bookmarks, setBookmarks] = useState(() => getDevotionalBookmarks());
  const [streakCount, setStreakCount] = useState(() => getStreakData().currentStreak || 0);
  const [toastMsg, setToastMsg] = useState(null);

  const shareCardRef = useRef(null);
  const scrollContainerRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setScreen(initialScreen || 'streams');
      if (initialLang) setStreamsLang(initialLang);
      setActiveDate(initialDate || todayKey);
      setCalendarSource(initialScreen === 'bread' ? 'bread' : 'streams');
      setShowDisplaySheet(false);
      setShowShareCardModal(false);
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, initialScreen, initialLang, initialDate]);

  useEffect(() => {
    saveDevotionalReaderPrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [activeDate, screen, streamsLang]);

  useEffect(() => {
    if (!isOpen) return;
    const onBack = (e) => {
      e.preventDefault();
      if (showShareCardModal) {
        setShowShareCardModal(false);
        return;
      }
      if (showDisplaySheet) {
        setShowDisplaySheet(false);
        return;
      }
      if (screen === 'calendar') {
        if (initialScreen === 'calendar') {
          onClose?.();
        } else {
          setScreen(calendarSource || 'hub');
        }
        return;
      }
      onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, initialScreen, showShareCardModal, showDisplaySheet, screen, calendarSource, onClose]);

  if (!isOpen) return null;

  const showNotice = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 2400);
  };

  const activeKind = screen === 'bread' ? 'bread' : 'streams';
  const entry = getDevotionalEntry(activeKind, activeDate, activeKind === 'streams' ? streamsLang : 'en');
  const isTe = activeKind === 'streams' && streamsLang === 'te';
  const isToday = activeDate === todayKey;
  const isRead = (readHistory[activeKind] || []).includes(activeDate);
  const isSaved = isDevotionalBookmarked(activeKind, activeDate);

  const handleToggleLanguage = () => {
    const next = streamsLang === 'en' ? 'te' : 'en';
    setStreamsLang(next);
    onLangChange?.(next);
  };

  const handleToggleRead = (kind, mmDd) => {
    const result = toggleDevotionalRead(kind, mmDd);
    setReadHistory(result.history);
    if (result.isNowRead) {
      setStreakCount(getStreakData().currentStreak || 0);
      showNotice(isTe ? 'నేటి వాక్య ధ్యానం నమోదైంది!' : 'Marked read & streak logged!');
    } else {
      showNotice('Removed from completed');
    }
  };

  const handleToggleBookmark = (kind, mmDd, title) => {
    const res = toggleDevotionalBookmark(kind, mmDd, title);
    setBookmarks(res.bookmarks);
    showNotice(res.isSaved ? 'Saved to Bookmarks' : 'Removed from Bookmarks');
  };

  const buildShareText = () => {
    if (!entry) return '';
    const dateLabel = formatHumanDate(activeDate);
    const header =
      activeKind === 'streams'
        ? isTe
          ? '🏜️ *ఎడారిలో సెలయేర్లు* 🏜️'
          : '🏜️ *STREAMS IN THE DESERT* 🏜️'
        : '🍞 *DAILY BREAD* 🍞';
    return `${header}\n~ ${dateLabel} ~\n\n*${entry.title}*\n\n${stripHtmlToText(entry.rawContent)}\n\n_Shared from Faith Companion_`;
  };

  const handleWhatsAppShare = () => {
    const text = buildShareText();
    if (!text) return;
    window.open(`whatsapp://send?text=${encodeURIComponent(text)}`, '_system');
  };

  const handleNativeShare = async () => {
    if (!entry) return;
    try {
      await Share.share({
        title: entry.title,
        text: buildShareText(),
        dialogTitle: 'Share Devotional',
      });
    } catch (err) {
      if (err?.message !== 'Share canceled') {
        console.error('Devotional share failed:', err);
      }
    }
  };

  const handleDownloadShareCard = async () => {
    if (!shareCardRef.current || isExportingCard) return;
    setIsExportingCard(true);
    try {
      const canvas = await html2canvas(shareCardRef.current, {
        scale: 2,
        backgroundColor: null,
        useCORS: true,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const fileName = `faith-companion-${activeKind}-${activeDate}.png`;

      try {
        const base64Data = dataUrl.split(',')[1];
        const saved = await Filesystem.writeFile({
          path: fileName,
          data: base64Data,
          directory: Directory.Cache,
        });
        await Share.share({
          title: entry?.title || 'Devotional Card',
          url: saved.uri,
          dialogTitle: 'Share Devotional Card',
        });
      } catch {
        const a = document.createElement('a');
        a.href = dataUrl;
        a.download = fileName;
        a.click();
      }
    } catch (err) {
      console.error('Card export error:', err);
      showNotice('Could not generate card');
    } finally {
      setIsExportingCard(false);
    }
  };

  /* -------------------- 1. DEVOTIONALS HUB -------------------- */
  if (screen === 'hub') {
    const todayStreams = getDevotionalEntry('streams', todayKey, streamsLang);
    const todayBread = getDevotionalEntry('bread', todayKey, 'en');
    const streamsDoneToday = readHistory.streams.includes(todayKey);
    const breadDoneToday = readHistory.bread.includes(todayKey);

    return createPortal(
      <div className="fixed inset-0 z-[1500] fc-canvas flex flex-col animate-fade-in overflow-hidden">
        <div
          className="fc-hero px-5 pb-10 text-white shrink-0"
          style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
        >
          <div className="flex items-center justify-between gap-2 mb-3">
            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white active:scale-95"
              aria-label="Back"
            >
              <ArrowLeft size={18} />
            </button>
            <span className="text-xs font-bold uppercase tracking-[0.14em] text-white/70">
              {formatHumanDate(todayKey)}
            </span>
            <button
              type="button"
              onClick={() => {
                setCalendarSource('streams');
                setScreen('calendar');
              }}
              className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white active:scale-95"
              aria-label="Calendar Archive"
            >
              <Calendar size={17} />
            </button>
          </div>

          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-serif font-extrabold text-white">Daily Devotionals</h1>
              <p className="text-xs text-white/75 mt-0.5">
                Serene morning readings for spirit &amp; heart
              </p>
            </div>
            <div className="px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 text-xs font-bold">
              {streakCount}d Streak
            </div>
          </div>
        </div>

        <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 px-4 pt-5 pb-8 flex-1 overflow-y-auto space-y-4">
          {/* Streams Card */}
          <div
            onClick={() => {
              setActiveDate(todayKey);
              setScreen('streams');
            }}
            className="fc-streams rounded-3xl p-4 space-y-3 cursor-pointer shadow-sm active:scale-[0.99] transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5" style={{ background: 'var(--gold-soft)', color: 'var(--gold-text)' }}>
                <Sun size={13} />
                {streamsLang === 'te' ? 'ఎడారిలో సెలయేర్లు' : 'Streams in the Desert'}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleLanguage();
                  }}
                  className="px-2.5 py-1 rounded-full fc-card text-[11px] font-bold text-text-main inline-flex items-center gap-1"
                >
                  <Globe size={11} />
                  {streamsLang === 'en' ? 'తెలుగు' : 'EN'}
                </button>
                {streamsDoneToday && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold" style={{ background: 'var(--mint-soft)', color: 'var(--mint-text)' }}>
                    ✓ Read
                  </span>
                )}
              </div>
            </div>

            <div>
              <h2 className="text-lg font-extrabold text-text-main font-serif leading-snug">
                {todayStreams?.title || 'Today’s Reflection'}
              </h2>
              {todayStreams?.verseFocus && (
                <p className="text-xs text-text-muted mt-1 line-clamp-2 italic">
                  {todayStreams.verseFocus}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="font-semibold" style={{ color: 'var(--gold-text)' }}>
                {todayStreams?.verseRef || 'EN • TE'}
              </span>
              <span className="font-bold text-text-main">Open Reader →</span>
            </div>
          </div>

          {/* Daily Bread Card */}
          <div
            onClick={() => {
              setActiveDate(todayKey);
              setScreen('bread');
            }}
            className="fc-card rounded-3xl p-4 space-y-3 cursor-pointer shadow-sm active:scale-[0.99] transition-all"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="px-2.5 py-1 rounded-full fc-accent-soft text-accent-violet text-xs font-bold inline-flex items-center gap-1.5">
                <BookOpen size={13} />
                Daily Bread
              </span>
              <span
                className="text-xs font-bold"
                style={
                  breadDoneToday
                    ? { background: 'var(--mint-soft)', color: 'var(--mint-text)', padding: '2px 8px', borderRadius: '999px' }
                    : undefined
                }
              >
                {breadDoneToday ? '✓ Read Today' : '3 min read'}
              </span>
            </div>

            <div>
              <h2 className="text-lg font-extrabold text-text-main font-serif leading-snug">
                {todayBread?.title || 'Daily Bread'}
              </h2>
              {todayBread?.verseFocus && (
                <p className="text-xs text-text-muted mt-1 line-clamp-2 italic">
                  {todayBread.verseFocus}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-1 text-xs">
              <span className="text-text-muted">{todayBread?.verseRef || 'Scripture Focus'}</span>
              <span className="text-accent-violet font-bold">Open Reader →</span>
            </div>
          </div>

          {/* Past Dates + Saved Quick Tiles */}
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                setCalendarSource('streams');
                setCalendarTab('archive');
                setScreen('calendar');
              }}
              className="fc-card rounded-2xl p-3.5 flex items-center gap-3 text-left active:scale-[0.98]"
            >
              <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'var(--gold-soft)', color: 'var(--gold-text)' }}>
                <Calendar size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-text-main">Past Dates</p>
                <p className="text-[11px] text-text-muted">Browse archive</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => {
                setCalendarSource('bread');
                setCalendarTab('saved');
                setScreen('calendar');
              }}
              className="fc-card rounded-2xl p-3.5 flex items-center gap-3 text-left active:scale-[0.98]"
            >
              <div className="w-10 h-10 rounded-xl fc-accent-soft text-accent-violet flex items-center justify-center shrink-0">
                <Bookmark size={18} />
              </div>
              <div>
                <p className="text-xs font-bold text-text-main">Saved ({bookmarks.length})</p>
                <p className="text-[11px] text-text-muted">Bookmarked</p>
              </div>
            </button>
          </div>
        </div>
      </div>,
      document.body
    );
  }

  /* -------------------- 2. CALENDAR & ARCHIVE -------------------- */
  if (screen === 'calendar') {
    const year = today.getFullYear();
    const firstDayOfWeek = new Date(year, viewMonth, 1).getDay();
    const daysInMonth = new Date(year, viewMonth + 1, 0).getDate();
    const lang = calendarSource === 'streams' ? streamsLang : 'en';
    const readSet = new Set(readHistory[calendarSource] || []);

    const archiveList = [];
    for (let d = daysInMonth; d >= 1; d--) {
      const candidate = new Date(year, viewMonth, d);
      if (candidate > today) continue;
      const key = `${pad2(viewMonth + 1)}-${pad2(d)}`;
      const item = getDevotionalEntry(calendarSource, key, lang);
      if (!item) continue;
      if (calSearch.trim()) {
        const q = calSearch.toLowerCase();
        if (!item.title.toLowerCase().includes(q) && !item.verseFocus.toLowerCase().includes(q)) {
          continue;
        }
      }
      archiveList.push({
        key,
        day: d,
        label: key === todayKey ? `${formatShortDate(key, year)} · Today` : formatShortDate(key, year),
        title: item.title,
        verse: item.verseFocus,
        isRead: readSet.has(key),
      });
    }

    return createPortal(
      <div className="fixed inset-0 z-[1500] fc-canvas flex flex-col animate-fade-in overflow-hidden">
        <div
          className="fc-hero px-5 pb-10 text-white shrink-0"
          style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => (initialScreen === 'calendar' ? onClose?.() : setScreen(calendarSource))}
                className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white shrink-0"
              >
                <ArrowLeft size={17} />
              </button>
              <div className="min-w-0">
                <h1 className="text-base font-extrabold text-white truncate">Past Devotionals</h1>
                <p className="text-[11px] text-white/70 truncate">Calendar archive &amp; saved readings</p>
              </div>
            </div>

            <div className="bg-black/25 border border-white/15 rounded-full p-0.5 flex text-[11px] shrink-0">
              <button
                type="button"
                onClick={() => {
                  setCalendarSource('streams');
                  setCalendarTab('archive');
                }}
                className={`px-2.5 py-1 rounded-full font-bold transition ${
                  calendarSource === 'streams' && calendarTab === 'archive'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-white/75'
                }`}
              >
                Streams
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalendarSource('bread');
                  setCalendarTab('archive');
                }}
                className={`px-2.5 py-1 rounded-full font-bold transition ${
                  calendarSource === 'bread' && calendarTab === 'archive'
                    ? 'bg-white text-slate-900'
                    : 'text-white/75'
                }`}
              >
                Bread
              </button>
              <button
                type="button"
                onClick={() => setCalendarTab('saved')}
                className={`px-2.5 py-1 rounded-full font-bold transition ${
                  calendarTab === 'saved' ? 'bg-emerald-400 text-slate-950' : 'text-white/75'
                }`}
              >
                Saved
              </button>
            </div>
          </div>
        </div>

        <div className="fc-canvas rounded-t-[26px] -mt-7 relative z-10 px-4 pt-4 pb-8 flex-1 overflow-y-auto space-y-4">
          {calendarTab === 'saved' ? (
            <div className="space-y-2.5">
              {bookmarks.length === 0 ? (
                <div className="fc-card rounded-3xl p-8 text-center">
                  <Bookmark size={34} className="mx-auto text-text-muted/50 mb-2" />
                  <p className="text-sm font-bold text-text-main">No Bookmarked Devotionals</p>
                  <p className="text-xs text-text-muted mt-1">Tap “Save” inside any devotional to revisit it anytime.</p>
                </div>
              ) : (
                bookmarks.map((bm) => (
                  <button
                    key={bm.key}
                    type="button"
                    onClick={() => {
                      setActiveDate(bm.mmDd);
                      setScreen(bm.kind);
                    }}
                    className="w-full fc-card rounded-2xl p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full fc-accent-soft text-accent-violet">
                          {bm.kind === 'streams' ? 'Streams' : 'Daily Bread'}
                        </span>
                        <span className="text-[11px] font-semibold text-text-muted">
                          {formatShortDate(bm.mmDd)}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-text-main truncate">{bm.title}</p>
                    </div>
                    <ChevronRight size={16} className="text-text-muted shrink-0" />
                  </button>
                ))
              )}
            </div>
          ) : (
            <>
              {/* Month Grid */}
              <div className="fc-card rounded-3xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    onClick={() => setViewMonth((m) => (m === 0 ? 11 : m - 1))}
                    className="w-8 h-8 rounded-full bg-black/5 flex items-center justify-center text-text-main"
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <div className="text-center">
                    <p className="text-xs font-extrabold text-text-main">
                      {MONTH_NAMES[viewMonth]} {year}
                    </p>
                    <p className="text-[10px] text-text-muted">
                      {readSet.size} total read
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={viewMonth === today.getMonth()}
                    onClick={() => setViewMonth((m) => Math.min(today.getMonth(), m + 1))}
                    className={`w-8 h-8 rounded-full bg-black/5 flex items-center justify-center text-text-main ${
                      viewMonth === today.getMonth() ? 'opacity-30' : ''
                    }`}
                  >
                    <ChevronRight size={16} />
                  </button>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-bold text-text-muted">
                  <span>S</span><span>M</span><span>T</span><span>W</span><span>T</span><span>F</span><span>S</span>
                </div>

                <div className="grid grid-cols-7 gap-1 text-center text-xs">
                  {Array.from({ length: firstDayOfWeek }).map((_, i) => (
                    <span key={`empty-${i}`} />
                  ))}
                  {Array.from({ length: daysInMonth }).map((_, idx) => {
                    const dayNum = idx + 1;
                    const candidate = new Date(year, viewMonth, dayNum);
                    const isFuture = candidate > today;
                    const key = `${pad2(viewMonth + 1)}-${pad2(dayNum)}`;
                    const isSelected = activeDate === key;
                    const dayRead = readSet.has(key);
                    const isTodayCell = key === todayKey;

                    return (
                      <button
                        key={key}
                        type="button"
                        disabled={isFuture}
                        onClick={() => {
                          setActiveDate(key);
                          setScreen(calendarSource);
                        }}
                        className={`h-9 rounded-xl flex flex-col items-center justify-center font-bold transition ${
                          isFuture
                            ? 'opacity-25 text-text-muted cursor-not-allowed'
                            : isSelected
                              ? 'fc-accent-bg shadow-sm'
                              : isTodayCell
                                ? 'bg-amber-500/15 text-amber-600 ring-1 ring-amber-500/40'
                                : 'hover:bg-black/5 text-text-main'
                        }`}
                      >
                        <span className="leading-none">{dayNum}</span>
                        {!isFuture && dayRead && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-0.5" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Search Filter */}
              <div className="fc-card rounded-2xl px-3.5 py-2.5 flex items-center gap-2.5">
                <Search size={15} className="text-text-muted shrink-0" />
                <input
                  type="text"
                  value={calSearch}
                  onChange={(e) => setCalSearch(e.target.value)}
                  placeholder="Search month archive by title or verse..."
                  className="flex-1 bg-transparent text-xs text-text-main placeholder:text-text-muted focus:outline-none"
                />
                {calSearch && (
                  <button type="button" onClick={() => setCalSearch('')} className="text-text-muted">
                    <X size={14} />
                  </button>
                )}
              </div>

              {/* Archive List */}
              <div className="space-y-2">
                {archiveList.map((row) => (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => {
                      setActiveDate(row.key);
                      setScreen(calendarSource);
                    }}
                    className="w-full fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[11px] font-extrabold text-accent-violet">{row.label}</span>
                        {row.isRead && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full" style={{ background: 'var(--mint-soft)', color: 'var(--mint-text)' }}>
                            Read
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-text-main truncate">{row.title}</p>
                      {row.verse && (
                        <p className="text-[11px] text-text-muted truncate mt-0.5">{row.verse}</p>
                      )}
                    </div>
                    <ChevronRight size={16} className="text-text-muted shrink-0" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      </div>,
      document.body
    );
  }

  /* -------------------- 3. FULL-SCREEN EDITORIAL READER (STREAMS / BREAD) -------------------- */
  const headerTitle =
    activeKind === 'streams'
      ? isTe
        ? 'ఎడారిలో సెలయేర్లు'
        : 'Streams in the Desert'
      : 'Daily Bread';

  return createPortal(
    <div className="fixed inset-0 z-[1500] fc-canvas flex flex-col animate-fade-in overflow-hidden">
      {/* Editorial Hero Header */}
      <div
        className="fc-hero px-4 pb-10 text-white shrink-0 relative overflow-hidden"
        style={{ paddingTop: 'calc(0.9rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center justify-between gap-2 relative z-10">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white active:scale-95 shrink-0"
            aria-label="Close Reader"
          >
            <ArrowLeft size={18} />
          </button>

          <button
            type="button"
            onClick={() => setScreen('hub')}
            className="flex items-center gap-1.5 min-w-0 px-2.5 py-1 rounded-full hover:bg-white/10 transition"
          >
            {activeKind === 'streams' ? (
              <Sun size={15} className="text-amber-300 shrink-0" />
            ) : (
              <BookOpen size={15} className="text-sky-300 shrink-0" />
            )}
            <span className="text-sm font-extrabold text-white truncate">{headerTitle}</span>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeKind === 'streams' && (
              <button
                type="button"
                onClick={handleToggleLanguage}
                className="px-2.5 py-1.5 rounded-full bg-white/15 border border-white/20 text-xs font-bold text-white inline-flex items-center gap-1 active:scale-95"
              >
                <Globe size={12} />
                <span>{streamsLang === 'en' ? 'తెలుగు' : 'EN'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowDisplaySheet((v) => !v)}
              className={`px-2.5 py-1.5 rounded-full text-xs font-extrabold border transition ${
                showDisplaySheet
                  ? 'bg-white text-slate-900 border-white'
                  : 'bg-white/15 border-white/20 text-white'
              }`}
            >
              Aa
            </button>
          </div>
        </div>
      </div>

      {/* Main Sheet */}
      <div className="fc-canvas rounded-t-[26px] -mt-7 pt-4 flex-1 flex flex-col overflow-hidden relative z-10">
        {/* Toast Notice */}
        {toastMsg && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-30 px-4 py-1.5 rounded-full fc-accent-bg text-xs font-bold shadow-lg animate-fade-in">
            {toastMsg}
          </div>
        )}

        {/* Inline Aa Display Sheet */}
        {showDisplaySheet && (
          <div className="mx-4 mb-3 p-3.5 rounded-2xl fc-solid shadow-xl space-y-3 shrink-0 animate-fade-in">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-text-main">Font Family</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, useSerif: true }))}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    prefs.useSerif ? 'fc-accent-bg' : 'fc-card text-text-muted'
                  }`}
                >
                  Serif
                </button>
                <button
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, useSerif: false }))}
                  className={`px-3 py-1 rounded-full text-xs font-bold ${
                    !prefs.useSerif ? 'fc-accent-bg' : 'fc-card text-text-muted'
                  }`}
                >
                  Sans
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-text-main">Text Size ({prefs.fontSize}px)</span>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, fontSize: Math.max(14, p.fontSize - 1) }))}
                  className="px-3 py-1 rounded-full fc-card font-extrabold text-text-main"
                >
                  A-
                </button>
                <button
                  type="button"
                  onClick={() => setPrefs((p) => ({ ...p, fontSize: Math.min(24, p.fontSize + 1) }))}
                  className="px-3 py-1 rounded-full fc-card font-extrabold text-text-main"
                >
                  A+
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Date Stepper & Save Bar */}
        <div className="px-4 pb-2.5 flex items-center justify-between gap-2 shrink-0">
          <div className="fc-card rounded-full px-1.5 py-1 flex items-center gap-1 text-xs">
            <button
              type="button"
              onClick={() => setActiveDate((d) => stepMonthDay(d, -1))}
              className="w-7 h-7 rounded-full flex items-center justify-center text-text-muted hover:text-text-main"
              aria-label="Previous Day"
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              onClick={() => {
                setCalendarSource(activeKind);
                setCalendarTab('archive');
                setScreen('calendar');
              }}
              className="px-2 py-0.5 font-bold text-text-main inline-flex items-center gap-1.5"
            >
              <Calendar size={12} className="text-accent-violet" />
              <span>{isToday ? `${formatShortDate(activeDate)} · Today` : formatHumanDate(activeDate)}</span>
            </button>
            <button
              type="button"
              disabled={isToday}
              onClick={() => setActiveDate((d) => stepMonthDay(d, 1))}
              className={`w-7 h-7 rounded-full flex items-center justify-center text-text-muted ${
                isToday ? 'opacity-30 cursor-not-allowed' : 'hover:text-text-main'
              }`}
              aria-label="Next Day"
            >
              <ChevronRight size={15} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => entry && handleToggleBookmark(activeKind, activeDate, entry.title)}
            className="px-3 py-1.5 rounded-full fc-card text-xs font-bold inline-flex items-center gap-1.5 active:scale-95"
            style={isSaved ? { color: 'var(--gold-text)' } : undefined}
          >
            <Bookmark size={13} className={isSaved ? 'fill-current' : ''} />
            <span>{isSaved ? 'Saved' : 'Save'}</span>
          </button>
        </div>

        {/* Scrollable Devotional Body */}
        <div
          ref={scrollContainerRef}
          className="px-5 pt-1 pb-6 space-y-4 overflow-y-auto flex-1 custom-scrollbar"
          lang={isTe ? 'te' : 'en'}
        >
          {!entry ? (
            <div className="fc-card rounded-3xl p-8 text-center my-8">
              <Sparkles size={32} className="mx-auto text-text-muted/50 mb-3" />
              <p className="text-sm font-bold text-text-main">
                {isTe ? 'ఈ రోజు ధ్యానం అందుబాటులో లేదు' : 'Devotional Entry Unavailable'}
              </p>
              <p className="text-xs text-text-muted mt-1">
                Try another date from the Calendar or switch back to Today.
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <h2
                  className={`text-2xl font-extrabold leading-snug text-text-main ${
                    prefs.useSerif ? 'font-serif' : 'font-sans'
                  }`}
                >
                  {entry.title}
                </h2>
                <div
                  className="w-12 h-1 rounded-full"
                  style={{
                    backgroundColor: activeKind === 'streams' ? 'var(--gold-text)' : 'var(--accent-violet)',
                  }}
                />
              </div>

              {/* Scripture Focus Callout Card */}
              {entry.verseFocus && (
                <div
                  className="fc-card rounded-2xl p-4 border-l-4 space-y-1.5"
                  style={{
                    borderLeftColor: activeKind === 'streams' ? 'var(--gold-text)' : 'var(--accent-violet)',
                    background: 'var(--accent-soft)',
                  }}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span
                      className="font-extrabold uppercase tracking-wider"
                      style={{ color: activeKind === 'streams' ? 'var(--gold-text)' : 'var(--accent-violet)' }}
                    >
                      {isTe ? 'వాక్య భాగము' : 'Scripture Focus'}
                    </span>
                    {entry.verseRef && onReadVerseInBible && (
                      <button
                        type="button"
                        onClick={() => onReadVerseInBible(entry.verseRef)}
                        className="font-bold text-accent-violet"
                      >
                        Read in Bible →
                      </button>
                    )}
                  </div>
                  <p
                    className={`text-sm text-text-main text-left ${prefs.useSerif ? 'font-serif' : ''}`}
                    style={{ lineHeight: isTe ? 1.8 : 1.65 }}
                  >
                    {entry.verseFocus}
                  </p>
                </div>
              )}

              {/* Body Blocks — Natural Left-Aligned Prose + Poem Cards + Author Quotes */}
              <div
                className={`space-y-4 text-left text-text-main ${prefs.useSerif ? 'font-serif' : 'font-sans'}`}
                style={{
                  fontSize: `${prefs.fontSize}px`,
                  lineHeight: isTe ? 1.85 : 1.72,
                }}
              >
                {entry.blocks.map((block, idx) => {
                  if (block.type === 'poem') {
                    return (
                      <div key={idx} className="fc-card rounded-2xl px-4 py-3.5 text-center space-y-1.5 italic">
                        <p className="whitespace-pre-line text-[0.94em] leading-relaxed text-text-main">
                          {block.text}
                        </p>
                        {block.author && (
                          <div className="text-xs font-bold not-italic text-right text-accent-violet">
                            {block.author}
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (block.type === 'quote') {
                    return (
                      <div key={idx} className="fc-card rounded-2xl p-4 space-y-1.5">
                        <p className="text-left leading-relaxed text-text-main">{block.text}</p>
                        {block.author && (
                          <div className="text-xs italic font-bold text-right text-accent-violet">
                            {block.author}
                          </div>
                        )}
                      </div>
                    );
                  }

                  return (
                    <div key={idx} className="space-y-1">
                      <p className="text-left text-text-main">{block.text}</p>
                      {block.author && (
                        <div className="text-xs italic font-bold text-right text-accent-violet">
                          {block.author}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Streak Mark Read Box */}
              <div className="fc-card rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-text-main">
                    {isRead
                      ? isTe
                        ? 'నేటి వాక్యం చదివారు'
                        : 'Completed for this date'
                      : isTe
                        ? 'ధ్యానం పూర్తయిందా?'
                        : 'Finish today’s reading'}
                  </p>
                  <p className="text-[11px] text-text-muted">
                    {isRead
                      ? `${streakCount}-day devotional streak kept`
                      : 'Tap to log your daily devotional streak'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleRead(activeKind, activeDate)}
                  className="px-3.5 py-2 rounded-full text-xs font-bold inline-flex items-center gap-1.5 shrink-0 transition active:scale-95"
                  style={
                    isRead
                      ? { background: 'var(--mint-soft)', color: 'var(--mint-text)' }
                      : undefined
                  }
                >
                  {!isRead && <span className="fc-accent-bg px-3.5 py-2 -mx-3.5 -my-2 rounded-full inline-flex items-center gap-1.5"><Check size={13} /> Mark Read</span>}
                  {isRead && (
                    <>
                      <Check size={13} />
                      <span>Read</span>
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Bottom Compact Action Bar */}
        <div
          className="px-4 py-2.5 fc-nav flex items-center gap-2 shrink-0"
          style={{ paddingBottom: 'calc(0.65rem + env(safe-area-inset-bottom, 0px))' }}
        >
          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="flex-1 py-2.5 rounded-full text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-95"
            style={{ background: 'var(--mint-soft)', color: 'var(--mint-text)' }}
          >
            <WhatsAppGlyph size={14} />
            <span>WhatsApp</span>
          </button>

          <button
            type="button"
            onClick={() => setShowShareCardModal(true)}
            className="flex-1 py-2.5 rounded-full fc-card text-text-main text-xs font-bold inline-flex items-center justify-center gap-1.5 active:scale-95"
          >
            <ImageIcon size={14} />
            <span>Share Card</span>
          </button>

          <button
            type="button"
            onClick={handleNativeShare}
            className="w-10 h-10 rounded-full fc-card text-text-main flex items-center justify-center shrink-0 active:scale-95"
            aria-label="Share Text"
          >
            <Share2 size={15} />
          </button>
        </div>
      </div>

      {/* Share Card Preview Modal */}
      {showShareCardModal && entry && (
        <div className="fixed inset-0 z-[1600] bg-black/75 backdrop-blur-sm flex items-center justify-center p-5 animate-fade-in">
          <div className="w-full max-w-sm space-y-3">
            <div
              ref={shareCardRef}
              className="fc-hero-dark rounded-3xl p-6 text-white shadow-2xl space-y-4 border border-white/15"
            >
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-[0.14em] text-white/75">
                <span>{headerTitle}</span>
                <span>{formatShortDate(activeDate)}</span>
              </div>
              <h3 className="text-xl font-serif font-extrabold leading-snug text-white">
                {entry.title}
              </h3>
              <p className="text-sm font-serif leading-relaxed text-white/90 border-l-2 border-amber-300/70 pl-3 italic">
                {entry.verseFocus || entry.blocks[0]?.text || ''}
              </p>
              <div className="pt-2 border-t border-white/15 flex items-center justify-between text-[10px] text-white/65 font-semibold">
                <span>Faith Companion App</span>
                <span>Daily Word</span>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleDownloadShareCard}
                disabled={isExportingCard}
                className="flex-1 py-3 rounded-2xl fc-accent-bg font-bold text-xs flex items-center justify-center gap-2 shadow-lg"
              >
                <Download size={15} />
                {isExportingCard ? 'Creating Image...' : 'Share / Save Card'}
              </button>
              <button
                type="button"
                onClick={() => setShowShareCardModal(false)}
                className="px-5 py-3 rounded-2xl bg-white/15 text-white font-bold text-xs"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
};

export default DevotionalReader;
