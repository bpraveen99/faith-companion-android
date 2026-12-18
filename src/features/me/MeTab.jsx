import React, { useState, useEffect } from 'react';
import {
  Sun,
  Moon,
  Flame,
  HardDrive,
  Heart,
  Bookmark,
  BookOpen,
  Music,
  Settings as SettingsIcon,
  ChevronRight,
  Trash2,
  X,
  UserCheck,
  LogOut,
  Cloud,
} from 'lucide-react';
import { GoogleAuthProvider, signInWithPopup, signOut } from 'firebase/auth';
import { auth } from '../../config/firebase';
import Settings from '../../pages/Settings';
import { getStreakData, getCurrentBadge } from '../../utils/streakStorage';
import {
  getOfflineAudioIndex,
  getTotalOfflineBytes,
  removeTrackOffline,
} from '../audio/audioService';
import {
  getInstalledTranslations,
  removeTranslationOffline,
  DEFAULT_TRANSLATIONS,
  getBibleCollections,
} from '../bible/bibleStorage';

/**
 * Unified 5th Tab ("Me"): Profile Hero, Google Auth Sync, Light/Dark quick toggle,
 * Saved Library Bento, Unified Offline Storage Manager & embedded full Settings view.
 */
const MeTab = (props) => {
  const {
    userName,
    themeMode = 'light',
    effectiveThemeMode = themeMode === 'system' ? 'light' : themeMode,
    onThemeModeChange,
    favorites = [],
    onNavigate,
    startOnSongbooks = true,
    onToggleStartOnSongbooks,
  } = props;

  const [showFullSettings, setShowFullSettings] = useState(false);
  const [showStorageManager, setShowStorageManager] = useState(false);
  const [googleUser, setGoogleUser] = useState(() => auth.currentUser);
  const [authNotice, setAuthNotice] = useState(null);

  const [streak, setStreak] = useState(() => getStreakData());
  const [badge, setBadge] = useState(() => getCurrentBadge());

  const [offlineAudio, setOfflineAudio] = useState(() => getOfflineAudioIndex());
  const [audioBytes, setAudioBytes] = useState(() => getTotalOfflineBytes());
  const [installedBibles, setInstalledBibles] = useState(() => getInstalledTranslations());
  const [collectionsCount, setCollectionsCount] = useState(() => getBibleCollections().length);

  useEffect(() => {
    const unsub = auth.onAuthStateChanged((u) => setGoogleUser(u));
    return unsub;
  }, []);

  useEffect(() => {
    const refresh = () => {
      setStreak(getStreakData());
      setBadge(getCurrentBadge());
    };
    window.addEventListener('app:streak_updated', refresh);
    return () => window.removeEventListener('app:streak_updated', refresh);
  }, []);

  useEffect(() => {
    if (!showStorageManager && !showFullSettings) return undefined;
    const onBack = (e) => {
      e.preventDefault();
      if (showStorageManager) setShowStorageManager(false);
      else if (showFullSettings) setShowFullSettings(false);
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [showStorageManager, showFullSettings]);

  if (showFullSettings) {
    return (
      <div className="min-h-screen animate-fade-in">
        <div
          className="px-5 pt-4 pb-2 flex items-center justify-between"
          style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
        >
          <button
            type="button"
            onClick={() => setShowFullSettings(false)}
            className="px-3.5 py-1.5 rounded-full fc-card text-xs font-extrabold text-text-main"
          >
            ← Back to Me Hub
          </button>
        </div>
        <Settings {...props} />
      </div>
    );
  }

  const refreshStorage = () => {
    setOfflineAudio(getOfflineAudioIndex());
    setAudioBytes(getTotalOfflineBytes());
    setInstalledBibles(getInstalledTranslations());
    setCollectionsCount(getBibleCollections().length);
  };

  const handleGoogleSignIn = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const res = await signInWithPopup(auth, provider);
      setGoogleUser(res.user);
      setAuthNotice('Signed in with Google');
      setTimeout(() => setAuthNotice(null), 2000);
    } catch (err) {
      setAuthNotice(err?.message || 'Sign-in could not complete on this runtime');
      setTimeout(() => setAuthNotice(null), 2500);
    }
  };

  const handleGoogleSignOut = async () => {
    await signOut(auth).catch(() => {});
    setGoogleUser(null);
  };

  const audioItems = Object.values(offlineAudio);
  const bibleIds = Object.keys(installedBibles);
  const bibleTotalBytes = bibleIds.reduce((sum, id) => {
    const meta = DEFAULT_TRANSLATIONS.find((t) => t.id === id);
    return sum + (meta?.sizeBytes || 4300000);
  }, 0);
  const totalMb = ((audioBytes + bibleTotalBytes) / 1024 / 1024).toFixed(1);

  const initials = (googleUser?.displayName || userName || 'Guest')
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="min-h-screen animate-fade-in">
      {/* Hero Profile Header */}
      <div
        className="fc-hero px-5 pb-6 text-white"
        style={{ paddingTop: 'calc(1.25rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center text-lg font-extrabold text-white shrink-0 overflow-hidden">
              {googleUser?.photoURL ? (
                <img src={googleUser.photoURL} alt={googleUser.displayName} className="w-full h-full object-cover" />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-amber-200">
                {badge ? badge.name : 'Faith Companion'}
              </p>
              <h1 className="text-xl font-extrabold text-white truncate">
                {googleUser?.displayName || userName || 'Guest Believer'}
              </h1>
              <p className="text-xs text-white/75 inline-flex items-center gap-1 mt-0.5">
                <Flame size={12} className="text-amber-300" />
                <span>{streak.currentStreak || 0}-day devotional streak</span>
              </p>
            </div>
          </div>

          {/* 1-Tap Sun / Moon Mode Toggle */}
          <button
            type="button"
            onClick={() => onThemeModeChange?.(effectiveThemeMode === 'light' ? 'dark' : 'light')}
            className="w-10 h-10 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white active:scale-95 shrink-0"
            title={effectiveThemeMode === 'light' ? 'Switch to Dark Mode' : 'Switch to Light Mode'}
          >
            {effectiveThemeMode === 'light' ? <Moon size={18} /> : <Sun size={18} className="text-amber-300" />}
          </button>
        </div>
      </div>

      {/* Main Sheet */}
      <div className="fc-canvas rounded-t-[26px] -mt-3 px-4 pt-5 pb-28 space-y-4">
        {authNotice && (
          <div className="fc-accent-bg rounded-2xl px-4 py-2 text-xs font-bold text-center">
            {authNotice}
          </div>
        )}

        {/* Google Account & Cloud Sync Card */}
        <div className="fc-card rounded-3xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl fc-accent-soft text-accent-violet flex items-center justify-center shrink-0">
              {googleUser ? <UserCheck size={19} /> : <Cloud size={19} />}
            </div>
            <div className="min-w-0">
              <p className="text-base font-extrabold text-text-main truncate">
                {googleUser ? googleUser.email || 'Google Account Connected' : 'Local Guest Mode'}
              </p>
              <p className="text-xs text-text-muted truncate">
                {googleUser
                  ? 'Backup & Prayer Wall posting active'
                  : 'Optional Google Sign-In for cloud sync & Prayer Wall'}
              </p>
            </div>
          </div>

          {googleUser ? (
            <button
              type="button"
              onClick={handleGoogleSignOut}
              className="px-3 py-1.5 rounded-full bg-rose-500/15 text-rose-500 text-xs font-bold inline-flex items-center gap-1 shrink-0"
            >
              <LogOut size={12} /> Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={handleGoogleSignIn}
              className="px-3.5 py-2 rounded-full fc-accent-bg text-xs font-extrabold shrink-0"
            >
              Sign In
            </button>
          )}
        </div>

        {/* Saved Library Bento (2x2) */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => onNavigate?.('songs')}
            className="fc-card rounded-2xl p-3.5 text-left space-y-1.5 active:scale-[0.98]"
          >
            <div className="w-9 h-9 rounded-xl bg-rose-500/15 text-rose-500 flex items-center justify-center">
              <Heart size={17} />
            </div>
            <p className="text-base font-extrabold text-text-main">Song Favourites</p>
            <p className="text-xs text-text-muted">{favorites.length} saved songs</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('bible')}
            className="fc-card rounded-2xl p-3.5 text-left space-y-1.5 active:scale-[0.98]"
          >
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
              <Bookmark size={17} />
            </div>
            <p className="text-base font-extrabold text-text-main">My Collections</p>
            <p className="text-xs text-text-muted">{collectionsCount} Bible lists</p>
          </button>

          <button
            type="button"
            onClick={() => {
              refreshStorage();
              setShowStorageManager(true);
            }}
            className="fc-card rounded-2xl p-3.5 text-left space-y-1.5 active:scale-[0.98]"
          >
            <div className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-600 flex items-center justify-center">
              <HardDrive size={17} />
            </div>
            <p className="text-base font-extrabold text-text-main">Offline Storage</p>
            <p className="text-xs text-text-muted">{totalMb} MB cached</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate?.('discover')}
            className="fc-card rounded-2xl p-3.5 text-left space-y-1.5 active:scale-[0.98]"
          >
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-600 flex items-center justify-center">
              <BookOpen size={17} />
            </div>
            <p className="text-base font-extrabold text-text-main">Reading Plans</p>
            <p className="text-xs text-text-muted">Devotions &amp; books</p>
          </button>
        </div>

        {/* Launch Preference Toggle */}
        <button
          type="button"
          role="switch"
          aria-checked={startOnSongbooks}
          onClick={() => onToggleStartOnSongbooks?.(!startOnSongbooks)}
          className="w-full fc-card rounded-3xl p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl fc-accent-soft text-accent-violet flex items-center justify-center shrink-0">
              <Music size={19} />
            </div>
            <div className="min-w-0">
              <p className="text-base font-extrabold text-text-main">Open Songbooks on Launch</p>
              <p className="text-xs text-text-muted">
                {startOnSongbooks
                  ? 'App opens directly to Songs → Songbooks'
                  : 'App opens to Home devotional dashboard'}
              </p>
            </div>
          </div>
          <span
            className={`w-12 h-7 rounded-full p-1 transition-colors flex items-center shrink-0 ${
              startOnSongbooks ? 'fc-accent-bg justify-end' : 'bg-[var(--surface-elevated)] border border-[var(--surface-border)] justify-start'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-white shadow" />
          </span>
        </button>

        {/* Open Full Settings Row */}
        <button
          type="button"
          onClick={() => setShowFullSettings(true)}
          className="w-full fc-card rounded-3xl p-4 flex items-center justify-between gap-3 text-left active:scale-[0.99]"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl fc-accent-soft text-accent-violet flex items-center justify-center">
              <SettingsIcon size={19} />
            </div>
            <div>
              <p className="text-sm font-extrabold text-text-main">App Preferences &amp; Appearance</p>
              <p className="text-[11px] text-text-muted">
                Light/Dark, Font Size, Reminders, Custom Books, Admin &amp; Reset
              </p>
            </div>
          </div>
          <ChevronRight size={17} className="text-text-muted shrink-0" />
        </button>
      </div>

      {/* Unified Offline Downloads Storage Manager Modal */}
      {showStorageManager && (
        <div className="fixed inset-0 z-[1650] fc-canvas flex flex-col animate-fade-in overflow-hidden">
          <div
            className="fc-hero px-5 pb-5 text-white shrink-0"
            style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold text-white">Offline Storage Manager</h2>
                <p className="text-xs text-white/75">{totalMb} MB cached on this device</p>
              </div>
              <button
                type="button"
                onClick={() => setShowStorageManager(false)}
                className="w-9 h-9 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="fc-canvas rounded-t-[26px] -mt-3 p-4 flex-1 overflow-y-auto space-y-4">
            <section className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
                Offline Bibles ({bibleIds.length})
              </h3>
              {bibleIds.length === 0 ? (
                <p className="text-xs text-text-muted fc-card rounded-2xl p-4">
                  No full Bibles downloaded offline yet. Download KJV, NKJV, or Telugu BSI inside the Bible tab.
                </p>
              ) : (
                bibleIds.map((id) => {
                  const meta = DEFAULT_TRANSLATIONS.find((t) => t.id === id);
                  const entry = installedBibles[id];
                  const mb = ((entry?.sizeBytes || meta?.sizeBytes || 4300000) / 1024 / 1024).toFixed(1);
                  const isBundled = entry?.source === 'bundled';
                  return (
                    <div key={id} className="fc-card rounded-2xl p-3.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-extrabold text-text-main">{meta?.name || id}</p>
                        <p className="text-[11px] text-text-muted">
                          {isBundled
                            ? `v${entry?.version || 1} • Bundled offline (${mb} MB)`
                            : `v${entry?.version || 1} • ${mb} MB offline package`}
                        </p>
                      </div>
                      {!isBundled && (
                        <button
                          type="button"
                          onClick={async () => {
                            await removeTranslationOffline(id);
                            refreshStorage();
                          }}
                          className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </section>

            <section className="space-y-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-text-muted">
                Offline Audio Tracks ({audioItems.length})
              </h3>
              {audioItems.length === 0 ? (
                <p className="text-xs text-text-muted fc-card rounded-2xl p-4">
                  No audio tracks downloaded offline yet. Tap “Save” on any song or album.
                </p>
              ) : (
                audioItems.map((item) => (
                  <div
                    key={item.trackId}
                    className="fc-card rounded-2xl p-3.5 flex items-center justify-between"
                  >
                    <div className="min-w-0 pr-2">
                      <p className="text-xs font-extrabold text-text-main truncate">{item.title}</p>
                      <p className="text-[11px] text-text-muted">
                        {((item.sizeBytes || 0) / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await removeTrackOffline(item.trackId);
                        refreshStorage();
                      }}
                      className="p-2 rounded-xl text-rose-500 hover:bg-rose-500/10 shrink-0"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))
              )}
            </section>
          </div>
        </div>
      )}
    </div>
  );
};

export default MeTab;
