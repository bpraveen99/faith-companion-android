import { Capacitor, registerPlugin } from '@capacitor/core';
import { db } from '../config/firebase';
import { collection, doc, getDoc } from 'firebase/firestore';
import { saveBulkSongs, deleteLocalSong } from '../utils/songStorage';
import { getLatestSermon, getCloudMetadata } from './firebase';
import { syncOfflineSermons } from './sermonSync';

const AppIcon = registerPlugin('AppIcon');

const BOOK_VERSIONS_KEY = 'church_app_book_versions';
const UPDATE_FLAGS_KEY = 'church_app_update_flags'; // Map of bookId -> boolean

// These timestamps represent the version of the data currently bundled in the app.
// If the user's local version is older than this (or non-existent), we use this baseline.
const BASELINE_VERSIONS = {
    // Cloud database keys
    'Hymns': 1779474503476,
    'Choruses': 1779474503476,
    'Telugu': 1779474503476,
    'Supplement': 1779474503476,
    'ChristmasCarols': 1779474503476,

    // Legacy/Local JSON keys
    'EnglishHymns': 1779474503476,
    'EnglishChoruses': 1779474503476,
    'TeluguSongs': 1779474503476,
    'EnglishSupplement': 1779474503476,
    'streams_in_the_desert': 1780747000000 // Updated to reflect recent spelling corrections
};

export const getLocalBookVersions = () => {
    const stored = JSON.parse(localStorage.getItem(BOOK_VERSIONS_KEY) || '{}');
    const result = { ...stored };

    // Ensure we don't downgrade below our bundled baseline
    Object.keys(BASELINE_VERSIONS).forEach(key => {
        if (!result[key] || result[key] < BASELINE_VERSIONS[key]) {
            result[key] = BASELINE_VERSIONS[key];
        }
    });

    return result;
};

export const getUpdateFlags = () => {
    return JSON.parse(localStorage.getItem(UPDATE_FLAGS_KEY) || '{}');
};

// 1. Silent check for updates (called on app load)
export const checkForBookUpdates = async () => {
    if (!navigator.onLine) return;
    try {
        const metadata = await getCloudMetadata();
        if (!metadata) return;

        // Sync optional seasonal app icon override ('auto' | 'christmas' | 'default')
        if (Capacitor.isNativePlatform()) {
            try {
                await AppIcon.setMode({ mode: metadata.appIcon || 'auto' });
            } catch (err) {
                console.warn("Failed to update app icon mode", err);
            }
        }

        if (!metadata.bookVersions) return;

        const localVersions = getLocalBookVersions();
        const updateFlags = getUpdateFlags();
        let changed = false;

                // Compare cloud versions with local versions
        for (const bookId of Object.keys(metadata.bookVersions)) {
            const cloudVersion = metadata.bookVersions[bookId];
            const localVer = localVersions[bookId] || 0;
            if (cloudVersion > localVer) {
                if (bookId === 'streams_in_the_desert') {
                    // Auto-sync in background without bothering the user
                    await syncStreamsUpdate();
                } else {
                    if (!updateFlags[bookId]) {
                        updateFlags[bookId] = true;
                        changed = true;
                    }
                }
            }
        }

        if (changed) {
            localStorage.setItem(UPDATE_FLAGS_KEY, JSON.stringify(updateFlags));
            // Dispatch event to update UI
            window.dispatchEvent(new Event('app:updates_available'));
        }
    } catch (e) {
        console.error("Failed to check for book updates", e);
    }
};

// 2. Fetch specific book when User clicks the Badge
export const syncSpecificBook = async (bookId) => {
    try {
        const docRef = doc(db, 'songbooks', bookId);
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const bookData = docSnap.data();
            let newSongs = [];

            if (bookData.songs && Array.isArray(bookData.songs)) {
                bookData.songs.forEach(song => {
                    if (song.deleted) {
                        deleteLocalSong(song.id);
                    } else {
                        newSongs.push({ ...song, tags: song.tags || [] });
                    }
                });
            }

            if (newSongs.length > 0 || bookData.songs.some(s => s.deleted)) {
                saveBulkSongs(newSongs);
            }

            // Clear the flag and update local version
            const updateFlags = getUpdateFlags();
            updateFlags[bookId] = false;
            localStorage.setItem(UPDATE_FLAGS_KEY, JSON.stringify(updateFlags));

            const localVersions = getLocalBookVersions();
            localVersions[bookId] = bookData.version || Date.now();
            localStorage.setItem(BOOK_VERSIONS_KEY, JSON.stringify(localVersions));

            window.dispatchEvent(new Event('app:updates_available'));
            return true;
        }
        return false;
    } catch (e) {
        console.error("Failed to sync book " + bookId, e);
        return false;
    }
};

export const checkForSermonUpdates = async () => {
    try {
        const CACHE_KEY = 'daily_sermon_cache';
        const cachedStr = localStorage.getItem(CACHE_KEY);
        let cachedId = null;
        if (cachedStr) {
            try {
                const parsed = JSON.parse(cachedStr);
                cachedId = parsed.sermon?.id;
            } catch (e) { }
        }

        const serverSermon = await getLatestSermon();
        if (serverSermon && serverSermon.id !== cachedId) {
            localStorage.setItem(CACHE_KEY, JSON.stringify({
                sermon: serverSermon,
                lastFetch: Date.now()
            }));
            return true;
        }
        return false;
    } catch (e) {
        console.error("Sermon sync failed:", e);
        return false;
    }
};

export const checkForGlobalUpdates = async () => {
    if (!navigator.onLine) return { error: 'offline' };

    // Sync all sermon overrides
    const streamsResult = await syncOfflineSermons();

    if (streamsResult?.count > 0) {
        Object.keys(localStorage).forEach(key => {
            if (key.startsWith('streams_sermon_')) {
                localStorage.removeItem(key);
            }
        });
    }

    const sermonUpdated = await checkForSermonUpdates();

    return {
        streams: streamsResult?.count > 0,
        sermon: sermonUpdated
    };
};

export const syncStreamsUpdate = async () => {
    try {
        const streamsResult = await syncOfflineSermons();

        // Update local version to current time so it stops asking
        const localVersions = getLocalBookVersions();
        localVersions['streams_in_the_desert'] = Date.now();
        localStorage.setItem(BOOK_VERSIONS_KEY, JSON.stringify(localVersions));

        // Clear flag
        const updateFlags = getUpdateFlags();
        updateFlags['streams_in_the_desert'] = false;
        localStorage.setItem(UPDATE_FLAGS_KEY, JSON.stringify(updateFlags));

        window.dispatchEvent(new Event('app:updates_available'));
        return true;
    } catch (e) {
        console.error("Failed to sync streams", e);
        return false;
    }
};
