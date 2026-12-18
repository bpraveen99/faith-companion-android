import React, { useState, useEffect } from 'react';
import BottomNav from './components/BottomNav';
import Home from './pages/Home';
import SongsTab from './features/songs/SongsTab';
import DiscoverTab from './features/discover/DiscoverTab';
import BibleTab from './features/bible/BibleTab';
import MeTab from './features/me/MeTab';
import PrayerWallModal from './features/prayer/PrayerWallModal';
import { AudioPlayerProvider, useAudioPlayer } from './features/audio/store/AudioPlayerContext';
import NowPlayingModal from './features/audio/components/NowPlayingModal';
import SongDetail from './pages/SongDetail';
import SongList from './pages/SongList';
import Search from './pages/Search';
import Settings from './pages/Settings';
import Onboarding from './pages/Onboarding';
import Library from './pages/Library';
import AddSong from './pages/AddSong';
import Admin from './pages/Admin';
import Feedback from './pages/Feedback';
import AddCustomBook from './pages/AddCustomBook';
import CustomBookView from './pages/CustomBookView';
import AddEditCustomSong from './pages/AddEditCustomSong';
import ConfirmModal from './components/ConfirmModal';
import WhatsNewModal from './components/WhatsNewModal';
import { addToSearchHistory, clearSearchHistory } from './utils/history';
import { initializeNotifications, scheduleDailyReminder, cancelAllReminders } from './services/notifications';
import { checkForBookUpdates } from './services/sync';
import { setSystemBarsImmersive, syncSystemBarsAppearance } from './utils/systemBars';
import { KeepAwake } from '@capacitor-community/keep-awake';

// Constants
const APP_VERSION = '1.3.0';
const WHATS_NEW_VERSION = '1.3.0'; // Update this ONLY when there are new features to show in the popup

function AppShell() {
  const { currentTrack, setIsFullPlayerOpen } = useAudioPlayer();
  const [userName, setUserName] = useState(localStorage.getItem('userName') || null);
  const [startOnSongbooks, setStartOnSongbooks] = useState(() => {
    const saved = localStorage.getItem('fc_start_on_songbooks_v1');
    return saved === null ? true : saved === 'true';
  });
  const [activeTab, setActiveTab] = useState(() => {
    const saved = localStorage.getItem('fc_start_on_songbooks_v1');
    return (saved === null ? true : saved === 'true') ? 'songs' : 'home';
  });
  const [songsInitialMode, setSongsInitialMode] = useState('songbooks');
  const [pendingBibleRef, setPendingBibleRef] = useState(null);
  const [kidSafeLocked, setKidSafeLocked] = useState(false);
  const [isPrayerWallOpen, setIsPrayerWallOpen] = useState(false);
  const [scrolledPastTop, setScrolledPastTop] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 8;
      setScrolledPastTop((prev) => (prev !== next ? next : prev));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [activeTab]);
  const [isReaderImmersive, setIsReaderImmersive] = useState(false);
  const [bibleDockState, setBibleDockState] = useState(null);
  const previousMainTabRef = React.useRef(startOnSongbooks ? 'songs' : 'home');

  useEffect(() => {
    const onReaderImmersive = (e) => {
      setIsReaderImmersive(Boolean(e?.detail?.immersive));
    };
    const onBibleDockState = (e) => {
      setBibleDockState(e?.detail || null);
    };
    const onNavigateTab = (e) => {
      if (e?.detail?.tab) handleNavigateTab(e.detail.tab, e.detail.opts || {});
    };
    window.addEventListener('app:reader_immersive', onReaderImmersive);
    window.addEventListener('app:bible_dock_state', onBibleDockState);
    window.addEventListener('app:navigate_tab', onNavigateTab);
    return () => {
      window.removeEventListener('app:reader_immersive', onReaderImmersive);
      window.removeEventListener('app:bible_dock_state', onBibleDockState);
      window.removeEventListener('app:navigate_tab', onNavigateTab);
    };
  }, []);

  useEffect(() => {
    if (activeTab !== 'bible') {
      if (isReaderImmersive) setIsReaderImmersive(false);
      if (bibleDockState) setBibleDockState(null);
    }
  }, [activeTab, isReaderImmersive, bibleDockState]);

  useEffect(() => {
    const activeImmersive = activeTab === 'bible' && isReaderImmersive;
    setSystemBarsImmersive(activeImmersive);
    return () => {
      if (activeImmersive) setSystemBarsImmersive(false);
    };
  }, [activeTab, isReaderImmersive]);

  useEffect(() => {
    localStorage.setItem('fc_start_on_songbooks_v1', String(startOnSongbooks));
  }, [startOnSongbooks]);

  useEffect(() => {
    if (['home', 'discover', 'songs', 'bible', 'me'].includes(activeTab)) {
      previousMainTabRef.current = activeTab;
    }
  }, [activeTab]);

  // Reset scroll position to top whenever the active tab changes
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, [activeTab]);

  const [selectedSong, setSelectedSong] = useState(null);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [activeCustomSongForm, setActiveCustomSongForm] = useState(null);

  const saveScrollPosition = () => {
    if (!selectedSong && !selectedCategory && !activeCustomSongForm) {
      sessionStorage.setItem(`scroll_tab_${activeTab}`, window.scrollY);
    }
  };

  const wasOverlayOpen = React.useRef(false);
  useEffect(() => {
    const isOverlayOpen = !!(selectedSong || selectedCategory || activeCustomSongForm);
    if (!isOverlayOpen && wasOverlayOpen.current) {
      const savedScroll = sessionStorage.getItem(`scroll_tab_${activeTab}`);
      if (savedScroll) {
        requestAnimationFrame(() => {
          window.scrollTo({ top: parseInt(savedScroll, 10), behavior: 'instant' });
        });
      }
    }
    wasOverlayOpen.current = isOverlayOpen;
  }, [selectedSong, selectedCategory, activeCustomSongForm, activeTab]);
  const [songToDelete, setSongToDelete] = useState(null);
  const [lastReadSong, setLastReadSong] = useState(() => JSON.parse(localStorage.getItem('lastReadSong')) || null);

  // Persistence state
  const [favorites, setFavorites] = useState(() => JSON.parse(localStorage.getItem('favorites')) || []);
  const [playlists, setPlaylists] = useState(() => JSON.parse(localStorage.getItem('playlists')) || []);
  const [fontSize, setFontSize] = useState(() => JSON.parse(localStorage.getItem('fontSize')) || 22);
  const theme = 'divine-deep';
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('appThemeMode') || 'light');
  const [systemPrefersDark, setSystemPrefersDark] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false
  );
  const effectiveThemeMode = themeMode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : themeMode;
  const [triggerSermonOpen, setTriggerSermonOpen] = useState(false);
  const [pendingDiscoverTarget, setPendingDiscoverTarget] = useState(null);
  const [lowPowerMode, setLowPowerMode] = useState(() => JSON.parse(localStorage.getItem('lowPowerMode')) ?? false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e) => setSystemPrefersDark(Boolean(e.matches));
    setSystemPrefersDark(Boolean(mq.matches));
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // UI State
  const [showWhatsNew, setShowWhatsNew] = useState(false);
  const [hasUnreadUpdates, setHasUnreadUpdates] = useState(false);

  // Apply theme & light/dark surface mode on mount and whenever they change
  useEffect(() => {
    const effectiveMode = lowPowerMode ? 'dark' : effectiveThemeMode;
    document.documentElement.setAttribute('data-theme', lowPowerMode ? 'pure-amoled' : theme);
    document.documentElement.setAttribute('data-mode', effectiveMode);
    syncSystemBarsAppearance(effectiveMode === 'light');
    localStorage.setItem('appTheme', theme);
    localStorage.setItem('appThemeMode', themeMode);
  }, [theme, themeMode, effectiveThemeMode, lowPowerMode]);

  useEffect(() => {
    // Check if we need to show the What's New modal
    const lastSeenVersion = localStorage.getItem('last_seen_whats_new');
    const isFreshInstall = !localStorage.getItem('userName');

    if (isFreshInstall) {
      // If it's a fresh install, they will see new features in Onboarding.
      // Silently mark the current WHATS_NEW_VERSION as seen to suppress the modal.
      localStorage.setItem('last_seen_whats_new', WHATS_NEW_VERSION);
    } else if (lastSeenVersion !== WHATS_NEW_VERSION) {
      setHasUnreadUpdates(true);
    }
  }, []);

  const handleDismissWhatsNew = () => {
    localStorage.setItem('last_seen_whats_new', WHATS_NEW_VERSION);
    setHasUnreadUpdates(false);
    setShowWhatsNew(false);
  };

  useEffect(() => {
    const handleLastReadCleared = () => {
      setLastReadSong(null);
    };
    window.addEventListener('app:last_read_cleared', handleLastReadCleared);
    return () => window.removeEventListener('app:last_read_cleared', handleLastReadCleared);
  }, []);

  useEffect(() => {
    localStorage.setItem('lowPowerMode', JSON.stringify(lowPowerMode));
  }, [lowPowerMode]);

  // Global 2-finger swipe down gesture to quickly alternate between Light and Dark mode anywhere
  useEffect(() => {
    let gesture = null;
    let pendingSingle = null;
    let lastToggleAt = 0;

    const getDist = (a, b) => Math.hypot(b.clientX - a.clientX, b.clientY - a.clientY);

    const getScrollParent = (node) => {
      let el = node instanceof Element ? node : null;
      while (el && el !== document.body && el !== document.documentElement) {
        const style = window.getComputedStyle(el);
        if (
          (style.overflowY === 'auto' || style.overflowY === 'scroll') &&
          el.scrollHeight > el.clientHeight + 2
        ) {
          return el;
        }
        el = el.parentElement;
      }
      return document.scrollingElement || document.documentElement;
    };

    const restoreLockedScroll = () => {
      if (!gesture?.scrollEl) return;
      if (Math.abs(gesture.scrollEl.scrollTop - gesture.lockedScrollTop) > 1) {
        gesture.scrollEl.scrollTop = gesture.lockedScrollTop;
      }
    };

    const onTouchStart = (e) => {
      if (e.touches.length === 1) {
        const scrollEl = getScrollParent(e.target);
        pendingSingle = {
          scrollEl,
          scrollTop: scrollEl ? scrollEl.scrollTop : 0,
          time: Date.now(),
        };
      } else if (e.touches.length === 2) {
        if (e.cancelable) e.preventDefault();

        const currEl = getScrollParent(e.target);
        const currTop = currEl ? currEl.scrollTop : 0;
        const usePending =
          pendingSingle &&
          Date.now() - pendingSingle.time < 180 &&
          pendingSingle.scrollEl === currEl &&
          Math.abs(currTop - pendingSingle.scrollTop) < 35;
        const scrollEl = currEl;
        const lockedScrollTop = usePending ? pendingSingle.scrollTop : currTop;

        const t0 = e.touches[0];
        const t1 = e.touches[1];
        gesture = {
          starts: {
            [t0.identifier]: { x: t0.clientX, y: t0.clientY },
            [t1.identifier]: { x: t1.clientX, y: t1.clientY },
          },
          startDist: getDist(t0, t1),
          startTime: Date.now(),
          scrollEl,
          lockedScrollTop,
          triggered: false,
          cancelled: false,
        };
        restoreLockedScroll();
      } else if (e.touches.length > 2 && gesture) {
        gesture.cancelled = true;
      }
    };

    const onTouchMove = (e) => {
      if (!gesture) return;

      // Freeze underlying scroll while 2-finger gesture is in progress (including trailing 1-finger lift)
      if (!gesture.cancelled) {
        if (e.cancelable) e.preventDefault();
        restoreLockedScroll();
      }

      if (gesture.cancelled || gesture.triggered) return;
      if (e.touches.length > 2) {
        gesture.cancelled = true;
        return;
      }
      if (e.touches.length !== 2) return;

      const t0 = e.touches[0];
      const t1 = e.touches[1];
      const s0 = gesture.starts[t0.identifier];
      const s1 = gesture.starts[t1.identifier];
      if (!s0 || !s1) return;

      // Cancel if user is pinching / spreading rather than swiping in parallel
      const currDist = getDist(t0, t1);
      if (Math.abs(currDist - gesture.startDist) > 52) {
        gesture.cancelled = true;
        return;
      }

      const dy0 = t0.clientY - s0.y;
      const dy1 = t1.clientY - s1.y;
      const dx0 = t0.clientX - s0.x;
      const dx1 = t1.clientX - s1.x;
      const avgDy = (dy0 + dy1) / 2;
      const avgDx = Math.abs((dx0 + dx1) / 2);

      if (
        dy0 > 56 &&
        dy1 > 56 &&
        avgDy > avgDx * 1.35 &&
        Date.now() - gesture.startTime < 900 &&
        Date.now() - lastToggleAt > 600
      ) {
        gesture.triggered = true;
        lastToggleAt = Date.now();
        restoreLockedScroll();
        window.dispatchEvent(new CustomEvent('app:toggle_theme_mode'));
      }
    };

    const onTouchEnd = (e) => {
      if (gesture && !gesture.cancelled) {
        restoreLockedScroll();
      }
      if (e.touches.length === 0) {
        gesture = null;
        pendingSingle = null;
      }
    };

    const onScrollDuringGesture = () => {
      if (gesture && !gesture.cancelled) {
        restoreLockedScroll();
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: false });
    window.addEventListener('touchmove', onTouchMove, { passive: false });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('touchcancel', onTouchEnd, { passive: true });
    window.addEventListener('scroll', onScrollDuringGesture, { passive: true, capture: true });
    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('scroll', onScrollDuringGesture, { capture: true });
    };
  }, []);

  useEffect(() => {
    const onToggleTheme = () => {
      const effectiveIsDark = lowPowerMode || effectiveThemeMode === 'dark';
      const nextMode = effectiveIsDark ? 'light' : 'dark';
      if (effectiveIsDark && lowPowerMode) {
        setLowPowerMode(false);
      }
      setThemeMode(nextMode);

      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(10);
        } catch {
          // Optional haptics
        }
      }
    };

    window.addEventListener('app:toggle_theme_mode', onToggleTheme);
    return () => {
      window.removeEventListener('app:toggle_theme_mode', onToggleTheme);
    };
  }, [themeMode, effectiveThemeMode, lowPowerMode]);

  // Initialize Notifications
  useEffect(() => {
    const handleSermonNotification = () => {
      console.log('App: handleSermonNotification triggered');
      setTriggerSermonOpen(true);
      setActiveTab('home');
      setSelectedSong(null);
      setSelectedCategory(null);
      localStorage.removeItem('pending_sermon_open');
    };


    // 1. Check for persistent "pending" flag (Cold Start)
    if (localStorage.getItem('pending_sermon_open') === 'true') {
      // Small timeout to ensure components are ready
      setTimeout(handleSermonNotification, 1000);
    }

    // 2. Listen for real-time events (Background/Foreground)
    window.addEventListener('app:open_sermon', handleSermonNotification);

    // 3. Initialize the service
    initializeNotifications();

    return () => window.removeEventListener('app:open_sermon', handleSermonNotification);
  }, []);



  // Check for Book updates silently on app load
  useEffect(() => {
    checkForBookUpdates();
  }, []);

  useEffect(() => {
    localStorage.setItem('favorites', JSON.stringify(favorites));
  }, [favorites]);

  useEffect(() => {
    localStorage.setItem('fontSize', JSON.stringify(fontSize));
  }, [fontSize]);

  // Customization State
  const [showContinueReading, setShowContinueReading] = useState(() => JSON.parse(localStorage.getItem('showContinueReading')) ?? true);
  const [dailyReminderEnabled, setDailyReminderEnabled] = useState(() => JSON.parse(localStorage.getItem('dailyReminderEnabled')) ?? false);
  const [dailyReminderTime, setDailyReminderTime] = useState(() => localStorage.getItem('dailyReminderTime') || "06:00");
  const [keepScreenOn, setKeepScreenOn] = useState(() => JSON.parse(localStorage.getItem('keepScreenOn')) ?? true);

  useEffect(() => {
    localStorage.setItem('keepScreenOn', JSON.stringify(keepScreenOn));
    const toggleAwake = async () => {
      try {
        if (keepScreenOn) {
          await KeepAwake.keepAwake();
        } else {
          await KeepAwake.allowSleep();
        }
      } catch (e) {
        console.log('KeepAwake error/unavailable', e);
      }
    };
    toggleAwake();
  }, [keepScreenOn]);

  useEffect(() => {
    localStorage.setItem('dailyReminderEnabled', JSON.stringify(dailyReminderEnabled));
    
    const updateReminders = () => {
      if (dailyReminderEnabled) {
        scheduleDailyReminder(dailyReminderTime);
      } else {
        cancelAllReminders();
      }
    };

    updateReminders();

    window.addEventListener('app:streak_updated', updateReminders);
    return () => window.removeEventListener('app:streak_updated', updateReminders);
  }, [dailyReminderEnabled, dailyReminderTime]);

  useEffect(() => {
    localStorage.setItem('dailyReminderTime', dailyReminderTime);
  }, [dailyReminderTime]);

  const [homeLayout, setHomeLayout] = useState(() => {
    try {
      const saved = localStorage.getItem('homeLayout');
      // If it's the old string format, migrate it or just reset to default
      if (saved && (saved === 'default' || saved === 'songs_top')) {
        // Migration logic if we want to be nice, or just reset
        return ['continueReading', 'songBooks', 'dailyInspiration'];
      }
      return JSON.parse(saved) || ['continueReading', 'songBooks', 'dailyInspiration'];
    } catch (e) {
      return ['continueReading', 'songBooks', 'dailyInspiration'];
    }
  });

  useEffect(() => {
    localStorage.setItem('showContinueReading', JSON.stringify(showContinueReading));
  }, [showContinueReading]);

  useEffect(() => {
    localStorage.setItem('homeLayout', JSON.stringify(homeLayout));
  }, [homeLayout]);

  // ... (existing effects)

  // Android Back Button Handling
  // Use a ref to hold current state for the back listener to read without re-binding constantly
  const navStateRef = React.useRef({
    selectedSong,
    selectedCategory,
    activeTab,
    activeCustomSongForm,
    songToDelete,
  });

  useEffect(() => {
    navStateRef.current = { selectedSong, selectedCategory, activeTab, activeCustomSongForm, songToDelete };
  }, [selectedSong, selectedCategory, activeTab, activeCustomSongForm, songToDelete]);

  useEffect(() => {
    let backListener;
    const setupListener = async () => {
      const { App: CapacitorApp } = await import('@capacitor/app');
      backListener = await CapacitorApp.addListener('backButton', () => {
        // Allow modals in child components to intercept the back press first
        const backEvent = new CustomEvent('app:back_requested', { cancelable: true });
        window.dispatchEvent(backEvent);
        if (backEvent.defaultPrevented) return; // A modal handled it — stop here

        const { selectedSong, selectedCategory, activeTab, activeCustomSongForm, songToDelete } = navStateRef.current;

        if (songToDelete) {
          setSongToDelete(null);
        } else if (activeCustomSongForm) {
          setActiveCustomSongForm(null);
        } else if (selectedSong) {
          setSelectedSong(null);
        } else if (selectedCategory) {
          setSelectedCategory(null);
        } else if (activeTab === 'add-custom-book' || activeTab === 'search') {
          setActiveTab(previousMainTabRef.current);
        } else if (activeTab === 'feedback' || activeTab === 'admin' || activeTab === 'add-song') {
          setActiveTab('me');
        } else if (activeTab !== 'home') {
          setActiveTab('home');
        } else {
          // Default behavior: Exit app
          CapacitorApp.exitApp();
        }
      });
    };
    setupListener();

    return () => {
      if (backListener) backListener.remove();
    };
  }, []);

  // One-time cleanup for legacy default playlists
  useEffect(() => {
    setPlaylists(prev => {
      const legacyIds = [1, 2];
      const hasLegacy = prev.some(p => legacyIds.includes(p.id));
      if (hasLegacy) {
        return prev.filter(p => !legacyIds.includes(p.id));
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    localStorage.setItem('playlists', JSON.stringify(playlists));
  }, [playlists]);

  // Keep selectedCategory synced with playlists updates
  useEffect(() => {
    if (selectedCategory && selectedCategory.isPlaylist) {
      const updatedPlaylist = playlists.find(p => p.id === selectedCategory.id);
      if (updatedPlaylist && updatedPlaylist.songs !== selectedCategory.songs) {
        setSelectedCategory({ ...updatedPlaylist, isPlaylist: true });
      }
    }
  }, [playlists, selectedCategory]);

  const handleOnboardingComplete = (name) => {
    localStorage.setItem('userName', name);
    setUserName(name);
  };

  const handleToggleFavorite = (song) => {
    setFavorites(prev => {
      const exists = prev.find(s => s.id === song.id);
      if (exists) {
        return prev.filter(s => s.id !== song.id);
      }
      return [...prev, song];
    });
  };

  const handleCreatePlaylist = (name) => {
    const newPlaylist = { id: Date.now(), name, songs: [], isPlaylist: true };
    setPlaylists(prev => [...prev, newPlaylist]);
    return newPlaylist.id;
  };

  const handleDeletePlaylist = (playlistId) => {
    setPlaylists(prev => prev.filter(pl => pl.id !== playlistId));
  };

  const handleAddToSpecificPlaylist = (playlistId, song) => {
    setPlaylists(prev => prev.map(pl => {
      if (pl.id === playlistId) {
        // Prevent duplicates
        if (pl.songs.some(s => s.id === song.id)) return pl;
        return { ...pl, songs: [...pl.songs, song] };
      }
      return pl;
    }));
  };

  const handleRemoveFromSpecificPlaylist = (playlistId, songId) => {
    setPlaylists(prev => prev.map(pl => {
      if (pl.id === playlistId) {
        return { ...pl, songs: pl.songs.filter(s => s.id !== songId) };
      }
      return pl;
    }));
  };

  // Handle Category Click -> Show Song List
  const handleCategoryClick = (category) => {
    saveScrollPosition();
    // Reset vertical scroll position when opening a book fresh from Home
    if (category?.id) {
        sessionStorage.removeItem(`scroll_${category.id}`);
    }
    setSelectedCategory(category);
  };

  const [songContext, setSongContext] = useState([]);

  // Handle Song Click -> Show Song Detail
  const handleSongSelect = (song, contextList = []) => {
    saveScrollPosition();
    setSelectedSong(song);
    setSongContext(contextList);
    setLastReadSong(song);
    localStorage.setItem('lastReadSong', JSON.stringify(song));

    // Also add to global "Search/Recents" history
    addToSearchHistory(song);
  };

  // If no user name, show Onboarding
  if (!userName) {
    return <Onboarding onComplete={handleOnboardingComplete} />;
  }

  // Handle full reset to home
  const handleGoHome = () => {
    setActiveCustomSongForm(null);
    setSongToDelete(null);
    setSelectedSong(null);
    setSelectedCategory(null);
    setActiveTab('home');
  };

  const executeDeleteSong = async () => {
    if (!songToDelete) return;
    const { deleteCustomSong } = await import('./services/customBooksStorage');
    await deleteCustomSong(songToDelete.bookId, songToDelete.id);
    window.dispatchEvent(new Event('app:custom_songs_updated'));
    setSelectedSong(null);
    setSongToDelete(null);
  };

  // Full Screen Views (Overlays)
  if (activeCustomSongForm) {
    return (
      <>
        <AddEditCustomSong
          book={activeCustomSongForm.book}
          songToEdit={activeCustomSongForm.songToEdit}
          onBack={() => setActiveCustomSongForm(null)}
          onSuccess={() => setActiveCustomSongForm(null)}
        />
      </>
    );
  }

  if (selectedSong) {
    const isFav = favorites.some(s => s.id === selectedSong.id);
    return (
      <>
        <SongDetail
          song={selectedSong}
          isFavorite={isFav}
          onToggleFavorite={() => handleToggleFavorite(selectedSong)}
          playlists={playlists}
          onCreatePlaylist={handleCreatePlaylist}
          onAddToSpecificPlaylist={handleAddToSpecificPlaylist}
          onBack={() => setSelectedSong(null)}
          onHome={handleGoHome}
          songList={songContext}
          onNavigate={handleSongSelect}
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          lowPowerMode={lowPowerMode}
          onEditCustomSong={(song) => {
            setActiveCustomSongForm({ book: { id: song.bookId, name: 'Custom Book' }, songToEdit: song });
            setSelectedSong(null);
          }}
          onDeleteCustomSong={(song) => {
            setSongToDelete(song);
          }}
        />
        <ConfirmModal
          isOpen={!!songToDelete}
          title="Delete Song"
          message={`Are you sure you want to delete "${songToDelete?.title}"?`}
          onConfirm={executeDeleteSong}
          onCancel={() => setSongToDelete(null)}
        />
      </>
    );
  }

  if (selectedCategory) {
    if (selectedCategory.isCustomBook || selectedCategory.isCustom) {
      return (
        <>
          <CustomBookView
            book={selectedCategory}
            onBack={() => setSelectedCategory(null)}
            onSongSelect={handleSongSelect}
            onAddSong={(book) => setActiveCustomSongForm({ book, songToEdit: null })}
          />
        </>
      );
    }

    return (
      <>
        <SongList
          category={selectedCategory}
          onBack={() => setSelectedCategory(null)}
          onSongSelect={handleSongSelect}
          onAddSongToPlaylist={handleAddToSpecificPlaylist}
          onRemoveSongFromPlaylist={handleRemoveFromSpecificPlaylist}
        />
      </>
    );
  }

  const handleClearFavorites = () => {
    setFavorites([]);
  };

  const handleClearHistory = () => {
    clearSearchHistory();
  };

  const handleResetApp = () => {
    if (window.confirm('WARNING: This will reset all app data including playlists and favorites. Continue?')) {
      const streakData = localStorage.getItem('church_songs_daily_streak');
      const stickyNotes = localStorage.getItem('song_sticky_notes');
      
      localStorage.clear();
      
      if (streakData) {
        localStorage.setItem('church_songs_daily_streak', streakData);
      }
      if (stickyNotes) {
        localStorage.setItem('song_sticky_notes', stickyNotes);
      }
      
      window.location.reload();
    }
  };

  const handleNavigateTab = (tab, opts = {}) => {
    if (opts?.openSearch || tab === 'search') {
      setActiveTab('search');
      return;
    }
    if (opts?.mode || opts?.subMode) {
      setSongsInitialMode(opts.mode || opts.subMode);
    } else if (tab === 'songs') {
      setSongsInitialMode('songbooks');
    }
    if (tab === 'profile') {
      setActiveTab('me');
      return;
    }
    if (tab === 'library') {
      setActiveTab('songs');
      return;
    }
    if (tab === 'discover' && opts?.section === 'prayer') {
      setIsPrayerWallOpen(true);
      setActiveTab('discover');
      return;
    }
    if (tab === 'discover' && opts?.section === 'plans') {
      setPendingDiscoverTarget({
        section: 'plans',
        planId: opts?.planId || null,
        nonce: Date.now(),
      });
      setActiveTab('discover');
      return;
    }
    if (tab === 'discover' && opts?.section === 'literature') {
      setPendingDiscoverTarget({
        section: 'literature',
        bookId: opts?.bookId || null,
        chapterNo: opts?.chapterNo || null,
        nonce: Date.now(),
      });
      setActiveTab('discover');
      return;
    }
    if (tab === 'bible' && opts?.ref) {
      setPendingBibleRef(opts.ref);
    }
    setActiveTab(tab);
  };

  const renderContent = () => {
    switch (activeTab) {
      case 'home':
        return <Home
          userName={userName}
          onSongClick={handleCategoryClick}
          onProfileClick={() => setActiveTab('me')}
          onSongSelect={handleSongSelect}
          lastReadSong={lastReadSong}
          showContinueReading={showContinueReading}
          layout={homeLayout}
          forceOpenSermon={triggerSermonOpen}
          onSermonOpened={() => setTriggerSermonOpen(false)}
          lowPowerMode={lowPowerMode}
          effectiveThemeMode={effectiveThemeMode}
          hasUnreadUpdates={hasUnreadUpdates}
          onOpenWhatsNew={() => setShowWhatsNew(true)}
          onAddCustomBook={() => setActiveTab('add-custom-book')}
          onNavigateTab={handleNavigateTab}
        />;
      case 'discover':
        return (
          <DiscoverTab
            onNavigateBibleRef={(ref) => handleNavigateTab('bible', { ref })}
            onNavigateTab={handleNavigateTab}
            onOpenPrayerWall={() => setIsPrayerWallOpen(true)}
            onSongSelect={handleSongSelect}
            kidSafeLocked={kidSafeLocked}
            onSetKidSafeLocked={setKidSafeLocked}
            initialTarget={pendingDiscoverTarget}
            onConsumeTarget={() => setPendingDiscoverTarget(null)}
          />
        );
      case 'songs':
      case 'library':
        return (
          <SongsTab
            initialMode={songsInitialMode}
            lastReadSong={lastReadSong}
            favorites={favorites}
            playlists={playlists}
            onCategoryClick={handleCategoryClick}
            onSongClick={handleSongSelect}
            onOpenSearch={() => setActiveTab('search')}
            onAddCustomBook={() => setActiveTab('add-custom-book')}
            onCreatePlaylist={handleCreatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
          />
        );
      case 'bible':
        return (
          <BibleTab
            externalRefJump={pendingBibleRef}
            onConsumeRefJump={() => setPendingBibleRef(null)}
          />
        );
      case 'search':
        return <Search onBack={() => setActiveTab(previousMainTabRef.current)} onSongSelect={handleSongSelect} />;
      case 'me':
      case 'profile':
        return <MeTab
          userName={userName}
          favorites={favorites}
          onNameChange={handleOnboardingComplete}
          onNavigate={(page) => handleNavigateTab(page)}
          onSongSelect={handleSongSelect}
          onClearFavorites={handleClearFavorites}
          onClearHistory={handleClearHistory}
          onResetApp={handleResetApp}
          fontSize={fontSize}
          onFontSizeChange={setFontSize}
          showContinueReading={showContinueReading}
          onToggleContinueReading={setShowContinueReading}
          homeLayout={homeLayout}
          onLayoutChange={setHomeLayout}
          dailyReminderEnabled={dailyReminderEnabled}
          onToggleDailyReminder={setDailyReminderEnabled}
          dailyReminderTime={dailyReminderTime}
          onDailyReminderTimeChange={setDailyReminderTime}
          themeMode={themeMode}
          effectiveThemeMode={effectiveThemeMode}
          onThemeModeChange={setThemeMode}
          keepScreenOn={keepScreenOn}
          onToggleKeepScreenOn={setKeepScreenOn}
          lowPowerMode={lowPowerMode}
          onToggleLowPowerMode={setLowPowerMode}
          startOnSongbooks={startOnSongbooks}
          onToggleStartOnSongbooks={setStartOnSongbooks}
        />;
      case 'add-custom-book':
        return (
          <AddCustomBook
            onBack={() => setActiveTab(previousMainTabRef.current || 'songs')}
            onSuccess={(_name, _icon, createdBook) => {
              setActiveTab(previousMainTabRef.current || 'songs');
              if (createdBook) {
                setSelectedCategory({ ...createdBook, isCustomBook: true, isCustom: true });
              }
            }}
          />
        );
      case 'add-song':
        return <AddSong onBack={() => setActiveTab('me')} />;
      case 'feedback':
        return <Feedback onBack={() => setActiveTab('me')} />;
      case 'admin':
        return <Admin onBack={() => setActiveTab('me')} />;
      default:
        return <Home
          userName={userName}
          onSongClick={handleCategoryClick}
          onProfileClick={() => setActiveTab('me')}
          onSongSelect={handleSongSelect}
          lastReadSong={lastReadSong}
          showContinueReading={showContinueReading}
          layout={homeLayout}
          forceOpenSermon={triggerSermonOpen}
          onSermonOpened={() => setTriggerSermonOpen(false)}
          lowPowerMode={lowPowerMode}
          effectiveThemeMode={effectiveThemeMode}
          hasUnreadUpdates={hasUnreadUpdates}
          onOpenWhatsNew={() => setShowWhatsNew(true)}
          onAddCustomBook={() => setActiveTab('add-custom-book')}
          onNavigateTab={handleNavigateTab}
        />;
    }
  };

  return (
    <div
      className="min-h-screen text-text-main"
      style={{
        paddingBottom: 'calc(var(--bottom-dock-height, 5.5rem) + 0.5rem)',
        backgroundColor: activeTab === 'bible' ? 'var(--surface-canvas)' : undefined,
      }}
    >
      {showWhatsNew && <WhatsNewModal version={WHATS_NEW_VERSION} onClose={handleDismissWhatsNew} />}

      {/* Top status-bar scrim protector matching hero dark top so Light & Dark icons stay crisp on scroll */}
      <div
        aria-hidden="true"
        className={`fixed top-0 left-0 right-0 z-[100] pointer-events-none transition-opacity duration-200 ${
          scrolledPastTop && !kidSafeLocked && activeTab !== 'bible'
            ? 'opacity-100'
            : 'opacity-0'
        }`}
        style={{
          height: 'env(safe-area-inset-top, 0px)',
          background:
            lowPowerMode
              ? 'rgba(0, 0, 0, 0.96)'
              : activeTab === 'home'
                ? 'color-mix(in srgb, var(--fc-home-sky-top, #211C35) 96%, transparent)'
                : effectiveThemeMode === 'light'
                  ? 'linear-gradient(180deg, rgba(227, 217, 247, 0.98) 0%, rgba(239, 234, 249, 0.96) 100%)'
                  : 'linear-gradient(180deg, rgba(33, 28, 53, 0.98) 0%, rgba(22, 20, 33, 0.96) 100%)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        }}
      />

      <main className="max-w-md mx-auto min-h-screen relative">
        {renderContent()}
      </main>

      {/* Soft bottom canvas fade + safe-area protector for gesture & 3-button navigation bars */}
      <div
        className={`fixed bottom-0 left-0 right-0 z-[100] pointer-events-none transition-[opacity,height] duration-300 ${
          kidSafeLocked || (activeTab === 'bible' && Boolean(bibleDockState?.hideForSheet))
            ? 'opacity-0'
            : 'opacity-100'
        }`}
        style={{
          height: 'calc(var(--bottom-dock-height, 4.75rem) + 14px)',
          background:
            'linear-gradient(180deg, transparent 0%, color-mix(in srgb, var(--surface-canvas) 82%, transparent) 46%, var(--surface-canvas) 72%, var(--surface-canvas) 100%)',
        }}
      />
      <BottomNav
        activeTab={activeTab}
        setActiveTab={(tab) => handleNavigateTab(tab)}
        hidden={kidSafeLocked}
        immersiveHidden={
          (activeTab === 'bible' && Boolean(bibleDockState?.hideForSheet)) ||
          (isReaderImmersive && activeTab !== 'bible')
        }
        bibleDockState={activeTab === 'bible' ? bibleDockState : null}
        showMiniPlayer
        onOpenFullPlayer={() => setIsFullPlayerOpen(true)}
      />
      <NowPlayingModal
        onOpenBibleRef={(ref) => handleNavigateTab('bible', { ref })}
        onOpenLinkedSong={() => setActiveTab('songs')}
        onOpenArtist={() => setActiveTab('songs')}
      />
      <PrayerWallModal
        isOpen={isPrayerWallOpen}
        onClose={() => setIsPrayerWallOpen(false)}
      />
    </div>
  );
}

function App() {
  return (
    <AudioPlayerProvider>
      <AppShell />
    </AudioPlayerProvider>
  );
}

export default App;
