import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { audioBridge } from '../nativeAudioBridge';
import {
  fetchAudioCatalog,
  resolvePlayableUrl,
  getOfflineAudioIndex,
  downloadTrackOffline,
  removeTrackOffline,
  getLikedTrackIds,
  toggleLikedTrackId,
  getFollowedArtistIds,
  toggleFollowedArtistId,
  getUserAudioPlaylists,
  saveUserAudioPlaylists,
  getAudioPlayHistory,
  recordAudioPlay,
} from '../audioService';

const AudioPlayerContext = createContext(null);

export const AudioPlayerProvider = ({ children }) => {
  const [catalog, setCatalog] = useState({ artists: [], albums: [], tracks: [], curatedPlaylists: [] });
  const [catalogLoading, setCatalogLoading] = useState(true);

  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);

  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off'); // 'off' | 'all' | 'one'
  const [speed, setSpeed] = useState(1);
  const [sleepTimer, setSleepTimer] = useState('off'); // 'off' | '15m' | '30m' | '45m' | 'end'
  const [autoplayRadio, setAutoplayRadio] = useState(true);

  const [isFullPlayerOpen, setIsFullPlayerOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);

  const [likedIds, setLikedIds] = useState(() => getLikedTrackIds());
  const [followedArtistIds, setFollowedArtistIds] = useState(() => getFollowedArtistIds());
  const [offlineIndex, setOfflineIndex] = useState(() => getOfflineAudioIndex());
  const [downloadProgress, setDownloadProgress] = useState({}); // trackId -> pct
  const [userPlaylists, setUserPlaylists] = useState(() => getUserAudioPlaylists());
  const [history, setHistory] = useState(() => getAudioPlayHistory());

  const sleepTimeoutRef = useRef(null);
  const lastRecordedTrackIdRef = useRef(null);

  const currentTrack = queue[currentIndex] || null;

  // Load initial catalog from R2 manifest / fallback
  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    const data = await fetchAudioCatalog();
    setCatalog(data);
    setCatalogLoading(false);
  }, []);

  useEffect(() => {
    refreshCatalog();
  }, [refreshCatalog]);

  const tracksById = useMemo(
    () => Object.fromEntries((catalog.tracks || []).map((t) => [t.id, t])),
    [catalog.tracks]
  );

  const albumsById = useMemo(
    () => Object.fromEntries((catalog.albums || []).map((a) => [a.id, a])),
    [catalog.albums]
  );

  const artistsById = useMemo(
    () => Object.fromEntries((catalog.artists || []).map((a) => [a.id, a])),
    [catalog.artists]
  );

  // Sync playback state from Media3 / Web engine
  useEffect(() => {
    const unsub = audioBridge.subscribe((s) => {
      setIsPlaying(Boolean(s.isPlaying));
      setIsBuffering(Boolean(s.isBuffering));
      setElapsed(Number(s.currentTime) || 0);
      if (Number(s.duration) > 0) setDuration(Number(s.duration));
      if (typeof s.currentIndex === 'number' && s.currentIndex >= 0) {
        setCurrentIndex(s.currentIndex);
      }
    });
    return unsub;
  }, []);

  // Gentle visual fallback timer if track has no remote audio file URL yet (preview tracks)
  useEffect(() => {
    if (!isPlaying || !currentTrack || currentTrack.resolvedUrl || currentTrack.streamUrl) {
      return undefined;
    }
    const id = setInterval(() => {
      setElapsed((prev) => {
        const cap = currentTrack.durationSec || 240;
        if (prev + 1 >= cap) return 0;
        return prev + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [isPlaying, currentTrack]);

  // Record listen history when active track changes
  useEffect(() => {
    if (currentTrack?.id && isPlaying && lastRecordedTrackIdRef.current !== currentTrack.id) {
      lastRecordedTrackIdRef.current = currentTrack.id;
      setHistory(recordAudioPlay(currentTrack.id));
    }
  }, [currentTrack?.id, isPlaying]);

  const playTrackList = useCallback(async (trackList, startIdx = 0, options = {}) => {
    const valid = (trackList || []).filter(Boolean);
    if (!valid.length) return;

    const resolvedQueue = await Promise.all(
      valid.map(async (tr) => ({
        ...tr,
        resolvedUrl: await resolvePlayableUrl(tr),
      }))
    );

    const safeIdx = Math.max(0, Math.min(startIdx, resolvedQueue.length - 1));
    setQueue(resolvedQueue);
    setCurrentIndex(safeIdx);
    setElapsed(0);
    setDuration(resolvedQueue[safeIdx]?.durationSec || 0);
    setIsPlaying(true);

    if (options.openPlayer) setIsFullPlayerOpen(true);

    await audioBridge.setQueue(resolvedQueue, safeIdx, true);
  }, []);

  const playTrack = useCallback(
    async (track, customQueue = null, options = {}) => {
      if (!track) return;
      const list = Array.isArray(customQueue) && customQueue.length ? customQueue : [track];
      const idx = Math.max(0, list.findIndex((item) => item.id === track.id));
      await playTrackList(list, idx, options);
    },
    [playTrackList]
  );

  const queueNext = useCallback(async (track) => {
    if (!track) return;
    const url = await resolvePlayableUrl(track);
    const enriched = { ...track, resolvedUrl: url };
    setQueue((prev) => {
      if (!prev.length) return [enriched];
      const copy = [...prev];
      copy.splice(currentIndex + 1, 0, enriched);
      return copy;
    });
  }, [currentIndex]);

  const togglePlay = useCallback(async () => {
    if (!currentTrack) return;
    if (isPlaying) {
      await audioBridge.pause();
    } else {
      await audioBridge.play();
    }
  }, [currentTrack, isPlaying]);

  const nextTrack = useCallback(async () => {
    if (!queue.length) return;
    if (currentIndex + 1 >= queue.length && repeat === 'off' && autoplayRadio) {
      const radioPool = (catalog.tracks || []).filter((t) => !queue.some((q) => q.id === t.id));
      if (radioPool.length > 0) {
        const picked = radioPool[Math.floor(Math.random() * radioPool.length)];
        await playTrack(picked, [...queue, picked]);
        return;
      }
    }
    await audioBridge.next();
  }, [queue, currentIndex, repeat, autoplayRadio, catalog.tracks, playTrack]);

  const prevTrack = useCallback(async () => {
    await audioBridge.previous();
  }, []);

  const seek = useCallback(async (seconds) => {
    await audioBridge.seekTo(seconds);
  }, []);

  const stop = useCallback(async () => {
    await audioBridge.pause();
    setQueue([]);
    setCurrentIndex(0);
    setElapsed(0);
    setDuration(0);
    setIsFullPlayerOpen(false);
    setIsQueueOpen(false);
  }, []);

  const setPlaybackSpeed = useCallback(async (nextSpeed) => {
    setSpeed(nextSpeed);
    await audioBridge.setSpeed(nextSpeed);
  }, []);

  const cycleRepeat = useCallback(async () => {
    const order = ['off', 'all', 'one'];
    const next = order[(order.indexOf(repeat) + 1) % order.length];
    setRepeat(next);
    await audioBridge.setRepeatMode(next);
  }, [repeat]);

  const toggleShuffle = useCallback(async () => {
    const next = !shuffle;
    setShuffle(next);
    await audioBridge.setShuffle(next);
  }, [shuffle]);

  const cycleSleepTimer = useCallback(() => {
    const order = ['off', '15m', '30m', '45m', 'end'];
    const next = order[(order.indexOf(sleepTimer) + 1) % order.length];
    setSleepTimer(next);
    if (sleepTimeoutRef.current) clearTimeout(sleepTimeoutRef.current);

    const minsMap = { '15m': 15, '30m': 30, '45m': 45 };
    if (minsMap[next]) {
      sleepTimeoutRef.current = setTimeout(() => {
        audioBridge.pause();
        setSleepTimer('off');
      }, minsMap[next] * 60 * 1000);
    }
  }, [sleepTimer]);

  const toggleLike = useCallback((trackId) => {
    setLikedIds(toggleLikedTrackId(trackId));
  }, []);

  const toggleFollowArtist = useCallback((artistId) => {
    setFollowedArtistIds(toggleFollowedArtistId(artistId));
  }, []);

  const downloadTrack = useCallback(async (track) => {
    if (!track) return;
    setDownloadProgress((p) => ({ ...p, [track.id]: 5 }));
    try {
      await downloadTrackOffline(track, (pct) => {
        setDownloadProgress((p) => ({ ...p, [track.id]: pct }));
      });
      setOfflineIndex(getOfflineAudioIndex());
    } finally {
      setTimeout(() => {
        setDownloadProgress((p) => {
          const copy = { ...p };
          delete copy[track.id];
          return copy;
        });
      }, 400);
    }
  }, []);

  const removeOffline = useCallback(async (trackId) => {
    const nextIdx = await removeTrackOffline(trackId);
    setOfflineIndex({ ...nextIdx });
  }, []);

  const createUserPlaylist = useCallback((title, initialTrackId = null) => {
    if (!title?.trim()) return null;
    const newPl = {
      id: `user-${Date.now()}`,
      title: title.trim(),
      subtitle: 'Custom worship playlist',
      kind: 'user',
      trackIds: initialTrackId ? [initialTrackId] : [],
      gradient: 'linear-gradient(135deg, #5b3df5 0%, #1d2b64 60%, #f5b731 120%)',
      isPublic: false,
      createdAt: Date.now(),
    };
    setUserPlaylists((prev) => {
      const next = [newPl, ...prev];
      saveUserAudioPlaylists(next);
      return next;
    });
    return newPl;
  }, []);

  const deleteUserPlaylist = useCallback((playlistId) => {
    setUserPlaylists((prev) => {
      const next = prev.filter((p) => p.id !== playlistId);
      saveUserAudioPlaylists(next);
      return next;
    });
  }, []);

  const togglePlaylistTrack = useCallback((playlistId, trackId) => {
    setUserPlaylists((prev) => {
      const next = prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        const exists = pl.trackIds.includes(trackId);
        return {
          ...pl,
          trackIds: exists
            ? pl.trackIds.filter((id) => id !== trackId)
            : [...pl.trackIds, trackId],
        };
      });
      saveUserAudioPlaylists(next);
      return next;
    });
  }, []);

  const moveQueueItem = useCallback((fromIdx, toIdx) => {
    setQueue((prev) => {
      if (
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= prev.length ||
        toIdx >= prev.length ||
        fromIdx === toIdx
      ) {
        return prev;
      }
      const currId = prev[currentIndex]?.id;
      const copy = [...prev];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      if (currId) {
        const nextCurr = copy.findIndex((item) => item.id === currId);
        if (nextCurr >= 0) setCurrentIndex(nextCurr);
      }
      return copy;
    });
  }, [currentIndex]);

  const removeQueueItem = useCallback((idx) => {
    setQueue((prev) => {
      if (prev.length <= 1 || idx === currentIndex) return prev;
      const currId = prev[currentIndex]?.id;
      const next = prev.filter((_, i) => i !== idx);
      const nextCurr = Math.max(0, next.findIndex((item) => item.id === currId));
      setCurrentIndex(nextCurr);
      return next;
    });
  }, [currentIndex]);

  const clearUpcomingQueue = useCallback(() => {
    setQueue((prev) => (prev[currentIndex] ? [prev[currentIndex]] : []));
    setCurrentIndex(0);
  }, [currentIndex]);

  return (
    <AudioPlayerContext.Provider
      value={{
        catalog,
        catalogLoading,
        refreshCatalog,
        tracksById,
        albumsById,
        artistsById,
        queue,
        currentIndex,
        currentTrack,
        isPlaying,
        isBuffering,
        elapsed,
        duration: duration || currentTrack?.durationSec || 0,
        shuffle,
        repeat,
        speed,
        sleepTimer,
        autoplayRadio,
        setAutoplayRadio,
        isFullPlayerOpen,
        setIsFullPlayerOpen,
        isQueueOpen,
        setIsQueueOpen,
        likedIds,
        followedArtistIds,
        offlineIndex,
        downloadProgress,
        userPlaylists,
        history,
        playTrack,
        playTrackList,
        queueNext,
        togglePlay,
        nextTrack,
        prevTrack,
        seek,
        stop,
        setPlaybackSpeed,
        cycleRepeat,
        toggleShuffle,
        cycleSleepTimer,
        toggleLike,
        toggleFollowArtist,
        downloadTrack,
        removeOffline,
        createUserPlaylist,
        deleteUserPlaylist,
        togglePlaylistTrack,
        moveQueueItem,
        removeQueueItem,
        clearUpcomingQueue,
      }}
    >
      {children}
    </AudioPlayerContext.Provider>
  );
};

export const useAudioPlayer = () => {
  const ctx = useContext(AudioPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used within an AudioPlayerProvider');
  }
  return ctx;
};
