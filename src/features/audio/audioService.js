import { Filesystem, Directory } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import PptxGenJS from 'pptxgenjs';

const R2_BASE = (import.meta.env.VITE_R2_PUBLIC_URL || '').replace(/\/+$/, '');
const OFFLINE_INDEX_KEY = 'fc_offline_audio_index_v1';
const USER_PLAYLISTS_KEY = 'fc_audio_user_playlists_v1';
const LIKED_TRACKS_KEY = 'fc_audio_liked_tracks_v1';
const FOLLOWED_ARTISTS_KEY = 'fc_audio_followed_artists_v1';
const PLAY_HISTORY_KEY = 'fc_audio_play_history_v1';

/**
 * Fallback curated + prepared catalog structure strictly matching Section 1 schemas:
 * - Graceful empty `artistIds` / `categoryIds` when ID3 tags were empty/unknown
 * - Individual standalone tracks have `primaryAlbumId: null` (render in "Other Songs You May Like")
 */
const DEFAULT_AUDIO_CATALOG = {
  artists: [
    {
      id: 'hosanna-ministries',
      name: 'Hosanna Ministries',
      verified: true,
      followers: '112K',
      monthlyListeners: '340K',
      languages: ['te', 'en'],
      bio: 'Telugu & bilingual congregational worship, Aradhana volumes, and revival hymns.',
      gradient: 'linear-gradient(135deg, #0ea5e9 0%, #1e1b4b 65%, #7c5cff 125%)',
    },
    {
      id: 'grace-worship',
      name: 'Grace Worship Collective',
      verified: true,
      followers: '24.8K',
      monthlyListeners: '86.4K',
      languages: ['en'],
      bio: 'Acoustic sanctuary worship recordings centered on historic hymns and Scripture meditation.',
      gradient: 'linear-gradient(135deg, #5b3df5 0%, #1d2b64 60%, #f5b731 125%)',
    },
  ],
  albums: [
    {
      id: 'deva-gaanaalu',
      title: 'Deva Gaanaalu',
      subtitle: 'Telugu Classic Worship Collection',
      artistIds: [],
      artistNames: [],
      language: 'te',
      languageLabel: 'Telugu',
      categoryIds: [],
      categoryNames: [],
      year: '2026',
      gradient: 'linear-gradient(135deg, #0ea5e9 0%, #1e1b4b 65%, #7c5cff 125%)',
      artworkUrl: '',
    },
    {
      id: 'still-waters-worship',
      title: 'Still Waters Worship',
      subtitle: 'Acoustic Hymns & Sanctuary Reflections',
      artistIds: ['grace-worship'],
      artistNames: ['Grace Worship Collective'],
      language: 'en',
      languageLabel: 'English',
      categoryIds: ['worship'],
      categoryNames: ['Worship'],
      year: '2026',
      gradient: 'linear-gradient(135deg, #5b3df5 0%, #1d2b64 55%, #f5b731 120%)',
      artworkUrl: '',
    },
  ],
  tracks: [
    {
      id: 'deva-gaanaalu-track-1',
      title: 'Deva Gaanaalu — Track 1',
      primaryAlbumId: 'deva-gaanaalu',
      albumIds: ['deva-gaanaalu'],
      albumTitle: 'Deva Gaanaalu',
      trackNo: 1,
      artistIds: [],
      artistNames: [],
      language: 'te',
      languageLabel: 'Telugu',
      categoryIds: [],
      categoryNames: [],
      durationSec: 379,
      bibleRefs: ['Psalm 100:2'],
      linkedSongId: null,
      lrcText: '[00:05.00]దేవా నిన్ను స్తుతియింతుము\n[00:18.00]ఆత్మతో సత్యముతో ఆరాధింతుము',
      gradient: 'linear-gradient(135deg, #0ea5e9 0%, #1e1b4b 65%, #7c5cff 125%)',
      streamUrl: R2_BASE ? `${R2_BASE}/audio/tracks/deva-gaanaalu-track-1/v1/standard.m4a` : '',
    },
    {
      id: 'deva-gaanaalu-track-2',
      title: 'Deva Gaanaalu — Track 2',
      primaryAlbumId: 'deva-gaanaalu',
      albumIds: ['deva-gaanaalu'],
      albumTitle: 'Deva Gaanaalu',
      trackNo: 2,
      artistIds: [],
      artistNames: [],
      language: 'te',
      languageLabel: 'Telugu',
      categoryIds: [],
      categoryNames: [],
      durationSec: 285,
      bibleRefs: ['Psalm 95:1'],
      linkedSongId: null,
      lrcText: '',
      gradient: 'linear-gradient(135deg, #0ea5e9 0%, #1e1b4b 65%, #7c5cff 125%)',
      streamUrl: R2_BASE ? `${R2_BASE}/audio/tracks/deva-gaanaalu-track-2/v1/standard.m4a` : '',
    },
    {
      id: 'be-still-my-soul-acoustic',
      title: 'Be Still, My Soul (Acoustic)',
      primaryAlbumId: 'still-waters-worship',
      albumIds: ['still-waters-worship'],
      albumTitle: 'Still Waters Worship',
      trackNo: 1,
      artistIds: ['grace-worship'],
      artistNames: ['Grace Worship Collective'],
      language: 'en',
      languageLabel: 'English',
      categoryIds: ['worship', 'classics'],
      categoryNames: ['Worship', 'Classics'],
      durationSec: 245,
      bibleRefs: ['Psalm 46:10'],
      linkedSongId: null,
      lrcText:
        '[00:04.00]Be still, my soul: the Lord is on thy side;\n[00:16.00]Bear patiently the cross of grief or pain;\n[00:28.00]Leave to thy God to order and provide;\n[00:40.00]In every change He faithful will remain.',
      gradient: 'linear-gradient(135deg, #5b3df5 0%, #1d2b64 55%, #f5b731 120%)',
      streamUrl: '',
    },
    {
      id: 'abide-with-me-evening',
      title: 'Abide With Me (Evening Piano)',
      primaryAlbumId: null,
      albumIds: [],
      albumTitle: '',
      trackNo: null,
      artistIds: ['hosanna-ministries'],
      artistNames: ['Hosanna Ministries'],
      language: 'en',
      languageLabel: 'English',
      categoryIds: ['classics'],
      categoryNames: ['Classics'],
      durationSec: 214,
      bibleRefs: ['Luke 24:29'],
      linkedSongId: null,
      lrcText:
        '[00:05.00]Abide with me; fast falls the eventide;\n[00:18.00]The darkness deepens; Lord with me abide.',
      gradient: 'linear-gradient(135deg, #9d50bb 0%, #24193c 65%, #fb7185 120%)',
      streamUrl: '',
    },
    {
      id: 'jeeva-nadhi-telugu-worship',
      title: 'Jeeva Nadhi (Telugu Sanctuary Solo)',
      primaryAlbumId: null,
      albumIds: [],
      albumTitle: '',
      trackNo: null,
      artistIds: [],
      artistNames: [],
      language: 'te',
      languageLabel: 'Telugu',
      categoryIds: ['worship'],
      categoryNames: ['Worship'],
      durationSec: 262,
      bibleRefs: ['John 7:38'],
      linkedSongId: null,
      lrcText: '',
      gradient: 'linear-gradient(135deg, #059669 0%, #111827 72%, #34d399 125%)',
      streamUrl: '',
    },
  ],
  curatedPlaylists: [
    {
      id: 'curated-morning-devotion',
      title: 'Morning Sanctuary Mix',
      subtitle: 'Calm scripture meditation & worship',
      kind: 'curated',
      trackIds: ['be-still-my-soul-acoustic', 'deva-gaanaalu-track-1', 'abide-with-me-evening'],
      gradient: 'linear-gradient(135deg, #5b3df5 0%, #1d2b64 60%, #f5b731 120%)',
      isPublic: true,
    },
    {
      id: 'curated-telugu-revival',
      title: 'Telugu Classic Worship',
      subtitle: 'Timeless Telugu choruses & hymns',
      kind: 'curated',
      trackIds: ['deva-gaanaalu-track-1', 'deva-gaanaalu-track-2', 'jeeva-nadhi-telugu-worship'],
      gradient: 'linear-gradient(135deg, #0ea5e9 0%, #1e1b4b 70%, #7c5cff 125%)',
      isPublic: true,
    },
  ],
};

/** Formats track subtitle cleanly without ever rendering "Unknown Artist" */
export const formatTrackSubtitle = (track, albumsById = {}) => {
  if (!track) return '';
  const artistText = Array.isArray(track.artistNames) && track.artistNames.length > 0
    ? track.artistNames.join(', ')
    : '';
  const albumText =
    track.albumTitle ||
    (track.primaryAlbumId && albumsById[track.primaryAlbumId]?.title) ||
    '';
  const langText =
    track.languageLabel ||
    (track.language === 'te' ? 'Telugu' : track.language === 'en' ? 'English' : '');

  const parts = [artistText || albumText, langText].filter(Boolean);
  return parts.join(' • ') || 'Worship Audio';
};

export const formatDuration = (sec = 0) => {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
};

/** Parses standard `.lrc` lines or plain newline lyrics */
export const parseLrcLines = (rawText = '') => {
  if (!rawText || typeof rawText !== 'string') return [];
  const lines = rawText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const timeRegex = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
  return lines.map((line, index) => {
    const match = line.match(timeRegex);
    if (match) {
      const mins = Number(match[1]);
      const secs = Number(match[2]);
      const ms = match[3] ? Number(match[3].padEnd(3, '0')) : 0;
      return {
        index,
        timeSec: mins * 60 + secs + ms / 1000,
        text: match[4] || '',
        hasTimestamp: true,
      };
    }
    return { index, timeSec: null, text: line, hasTimestamp: false };
  });
};

/**
 * Fetches R2 `manifest.json` if configured and merges cleanly with fallback prepared catalog.
 */
export const fetchAudioCatalog = async () => {
  if (!R2_BASE) {
    return DEFAULT_AUDIO_CATALOG;
  }

  try {
    const res = await fetch(`${R2_BASE}/audio/catalog/manifest.json`, { cache: 'no-cache' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const manifest = await res.json();

    const artists = Array.isArray(manifest.artists) ? manifest.artists : DEFAULT_AUDIO_CATALOG.artists;
    const albums = Array.isArray(manifest.albums)
      ? manifest.albums.map((a) => ({
          ...a,
          artworkUrl: a.artworkPath ? `${R2_BASE}${a.artworkPath}` : a.artworkUrl || '',
        }))
      : DEFAULT_AUDIO_CATALOG.albums;

    const rawTracks = Array.isArray(manifest.tracks) ? manifest.tracks : DEFAULT_AUDIO_CATALOG.tracks;
    const tracks = rawTracks.map((t) => ({
      ...t,
      artistIds: Array.isArray(t.artistIds) ? t.artistIds : [],
      artistNames: Array.isArray(t.artistNames) ? t.artistNames : [],
      categoryIds: Array.isArray(t.categoryIds) ? t.categoryIds : [],
      categoryNames: Array.isArray(t.categoryNames) ? t.categoryNames : [],
      streamUrl: t.audioPath ? `${R2_BASE}${t.audioPath}` : t.streamUrl || '',
      artworkUrl: t.artworkPath ? `${R2_BASE}${t.artworkPath}` : t.artworkUrl || '',
    }));

    const curatedPlaylists = Array.isArray(manifest.playlists)
      ? manifest.playlists
      : DEFAULT_AUDIO_CATALOG.curatedPlaylists;

    return { artists, albums, tracks, curatedPlaylists };
  } catch (err) {
    console.warn('Using bundled audio catalog fallback:', err.message);
    return DEFAULT_AUDIO_CATALOG;
  }
};

/* ---------------- OFFLINE AUDIO STORAGE ---------------- */
export const getOfflineAudioIndex = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(OFFLINE_INDEX_KEY));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const getTotalOfflineBytes = () => {
  const idx = getOfflineAudioIndex();
  return Object.values(idx).reduce((sum, item) => sum + (Number(item.sizeBytes) || 0), 0);
};

export const resolvePlayableUrl = async (track) => {
  if (!track) return '';
  const idx = getOfflineAudioIndex();
  const offlineEntry = idx[track.id];
  if (offlineEntry && Capacitor.isNativePlatform()) {
    try {
      const uriRes = await Filesystem.getUri({
        path: offlineEntry.localPath,
        directory: Directory.Data,
      });
      if (uriRes?.uri) return uriRes.uri;
    } catch {
      // Fallback to network stream
    }
  }
  return track.streamUrl || '';
};

export const downloadTrackOffline = async (track, onProgress) => {
  if (!track) throw new Error('Track required');
  const idx = getOfflineAudioIndex();

  if (!track.streamUrl) {
    // Store metadata reservation for preview/local tracks without external R2 URL yet
    idx[track.id] = {
      trackId: track.id,
      title: track.title,
      localPath: '',
      sizeBytes: 1850000,
      savedAt: Date.now(),
      previewOnly: true,
    };
    localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(idx));
    onProgress?.(100);
    return idx[track.id];
  }

  onProgress?.(15);
  const response = await fetch(track.streamUrl);
  if (!response.ok) throw new Error('Download failed');
  const blob = await response.blob();
  onProgress?.(65);

  const localPath = `offline_audio/${track.id}.m4a`;
  if (Capacitor.isNativePlatform()) {
    const reader = new FileReader();
    const base64 = await new Promise((resolve, reject) => {
      reader.onloadend = () => {
        const result = String(reader.result || '');
        resolve(result.split(',')[1] || '');
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
    await Filesystem.writeFile({
      path: localPath,
      data: base64,
      directory: Directory.Data,
      recursive: true,
    });
  } else if ('caches' in window) {
    const cache = await caches.open('faith-companion-audio-v1');
    await cache.put(track.streamUrl, new Response(blob));
  }

  idx[track.id] = {
    trackId: track.id,
    title: track.title,
    localPath,
    sizeBytes: blob.size || 2000000,
    savedAt: Date.now(),
  };
  localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(idx));
  onProgress?.(100);
  return idx[track.id];
};

export const removeTrackOffline = async (trackId) => {
  const idx = getOfflineAudioIndex();
  const entry = idx[trackId];
  if (entry?.localPath && Capacitor.isNativePlatform()) {
    try {
      await Filesystem.deleteFile({ path: entry.localPath, directory: Directory.Data });
    } catch {
      // File may already be missing
    }
  }
  delete idx[trackId];
  localStorage.setItem(OFFLINE_INDEX_KEY, JSON.stringify(idx));
  return idx;
};

/* ---------------- USER LIBRARY STATE (PLAYLISTS / LIKES / HISTORY) ---------------- */
export const getLikedTrackIds = () => {
  try {
    return JSON.parse(localStorage.getItem(LIKED_TRACKS_KEY)) || [];
  } catch {
    return [];
  }
};

export const toggleLikedTrackId = (trackId) => {
  const current = getLikedTrackIds();
  const next = current.includes(trackId)
    ? current.filter((id) => id !== trackId)
    : [trackId, ...current];
  localStorage.setItem(LIKED_TRACKS_KEY, JSON.stringify(next));
  return next;
};

export const getFollowedArtistIds = () => {
  try {
    return JSON.parse(localStorage.getItem(FOLLOWED_ARTISTS_KEY)) || [];
  } catch {
    return [];
  }
};

export const toggleFollowedArtistId = (artistId) => {
  const current = getFollowedArtistIds();
  const next = current.includes(artistId)
    ? current.filter((id) => id !== artistId)
    : [...current, artistId];
  localStorage.setItem(FOLLOWED_ARTISTS_KEY, JSON.stringify(next));
  return next;
};

export const recordAudioPlay = (trackId) => {
  try {
    const history = JSON.parse(localStorage.getItem(PLAY_HISTORY_KEY)) || [];
    const filtered = history.filter((item) => item.trackId !== trackId);
    const next = [{ trackId, playedAt: Date.now() }, ...filtered].slice(0, 60);
    localStorage.setItem(PLAY_HISTORY_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
};

export const getAudioPlayHistory = () => {
  try {
    return JSON.parse(localStorage.getItem(PLAY_HISTORY_KEY)) || [];
  } catch {
    return [];
  }
};

export const getUserAudioPlaylists = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(USER_PLAYLISTS_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {
    // fallback default starter playlist
  }
  const starter = [
    {
      id: 'user-sunday-morning',
      title: 'Sunday Morning Setlist',
      subtitle: 'Church worship queue & slides',
      kind: 'user',
      trackIds: ['be-still-my-soul-acoustic', 'deva-gaanaalu-track-1'],
      gradient: 'linear-gradient(135deg, #059669 0%, #111827 72%, #34d399 125%)',
      isPublic: false,
      createdAt: Date.now(),
    },
  ];
  localStorage.setItem(USER_PLAYLISTS_KEY, JSON.stringify(starter));
  return starter;
};

export const saveUserAudioPlaylists = (playlists) => {
  localStorage.setItem(USER_PLAYLISTS_KEY, JSON.stringify(playlists));
};

/* ---------------- 3-LAYER RECOMMENDATIONS & DERIVED PILLS ---------------- */
export const buildAudioHomeViewModel = ({
  catalog,
  likedIds = [],
  offlineIndex = {},
  history = [],
  userPlaylists = [],
  activeFilter = 'All',
}) => {
  const tracks = catalog?.tracks || [];
  const albums = catalog?.albums || [];
  const artists = catalog?.artists || [];
  const curatedPlaylists = catalog?.curatedPlaylists || [];

  // Derived Filter Pills: strictly derived from tracks present in catalog!
  const langMap = new Map();
  const catMap = new Map();
  tracks.forEach((t) => {
    if (t.language && t.languageLabel) langMap.set(t.languageLabel, t.language);
    (t.categoryNames || []).forEach((c) => c && catMap.set(c, c));
  });

  const filterPills = [
    'All',
    'Offline',
    ...Array.from(langMap.keys()),
    ...Array.from(catMap.keys()),
  ];

  const matchesFilter = (item, isAlbum = false) => {
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Offline') {
      if (isAlbum) {
        return tracks.some((t) => t.primaryAlbumId === item.id && Boolean(offlineIndex[t.id]));
      }
      return Boolean(offlineIndex[item.id]);
    }
    if (isAlbum) {
      return (
        item.languageLabel === activeFilter ||
        (item.categoryNames || []).includes(activeFilter)
      );
    }
    return (
      item.languageLabel === activeFilter ||
      (item.categoryNames || []).includes(activeFilter)
    );
  };

  // Layer 1 Affinity scoring for tracks
  const recentOrder = new Map(history.map((h, i) => [h.trackId, i]));
  const scoreTrack = (t) => {
    let score = 0;
    if (likedIds.includes(t.id)) score += 30;
    if (offlineIndex[t.id]) score += 15;
    if (recentOrder.has(t.id)) score += Math.max(1, 20 - recentOrder.get(t.id));
    return score;
  };

  const filteredAlbums = albums.filter((a) => matchesFilter(a, true));

  // Individual tracks strictly with primaryAlbumId === null ("Other Songs You May Like")
  const individualTracks = tracks
    .filter((t) => !t.primaryAlbumId && matchesFilter(t, false))
    .sort((a, b) => scoreTrack(b) - scoreTrack(a));

  const filteredAllTracks = tracks
    .filter((t) => matchesFilter(t, false))
    .sort((a, b) => scoreTrack(b) - scoreTrack(a));

  // Hide Artists row completely if no track has attributed artists
  const activeArtistIds = new Set(tracks.flatMap((t) => t.artistIds || []));
  const visibleArtists = artists.filter((a) => activeArtistIds.has(a.id));

  return {
    filterPills,
    filteredAlbums,
    visibleArtists,
    curatedPlaylists,
    userPlaylists,
    individualTracks,
    filteredAllTracks,
  };
};

/* ---------------- CHURCH SETLIST .PPTX EXPORTER ---------------- */
export const exportAudioPlaylistToPptx = async (playlist, tracksById, albumsById) => {
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_16x9';

  const titleSlide = pres.addSlide();
  titleSlide.background = { color: '0D132B' };
  titleSlide.addText(playlist.title || 'Worship Setlist', {
    x: 0.7,
    y: 1.9,
    w: 8.6,
    h: 1.0,
    fontSize: 36,
    bold: true,
    color: 'FFFFFF',
    align: 'center',
  });
  titleSlide.addText(
    `${(playlist.trackIds || []).length} Worship Songs • Prepared in Faith Companion`,
    {
      x: 0.7,
      y: 3.1,
      w: 8.6,
      h: 0.5,
      fontSize: 16,
      color: 'F5B731',
      align: 'center',
    }
  );

  (playlist.trackIds || []).forEach((id, index) => {
    const tr = tracksById[id];
    if (!tr) return;
    const slide = pres.addSlide();
    slide.background = { color: '151A34' };
    slide.addText(`${index + 1}. ${tr.title}`, {
      x: 0.6,
      y: 0.5,
      w: 8.8,
      h: 0.7,
      fontSize: 28,
      bold: true,
      color: 'FFFFFF',
    });
    const sub = formatTrackSubtitle(tr, albumsById);
    if (sub) {
      slide.addText(sub, {
        x: 0.6,
        y: 1.2,
        w: 8.8,
        h: 0.4,
        fontSize: 14,
        color: 'A5B4FC',
      });
    }
    const parsed = parseLrcLines(tr.lrcText || '');
    const lyricsText = parsed.length
      ? parsed.map((l) => l.text).join('\n')
      : (tr.bibleRefs || []).length
        ? `Scripture Reference: ${tr.bibleRefs.join(', ')}`
        : 'Congregational Worship Slide';
    slide.addText(lyricsText, {
      x: 0.6,
      y: 1.85,
      w: 8.8,
      h: 3.2,
      fontSize: 20,
      color: 'E2E8F0',
      valign: 'top',
    });
  });

  const safeName = (playlist.title || 'worship-setlist').replace(/[^a-z0-9_-]/gi, '_');
  await pres.writeFile({ fileName: `${safeName}.pptx` });
};
