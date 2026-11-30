// ... imports ...
import { CATEGORIES } from '../data/categories';

// Load all JSON files from the data/books directory
const jsonModules = import.meta.glob('../data/books/*.json', { eager: true });

// Map legacy documentIds and category names to our internal category IDs
const CATEGORY_MAPPING = {
    'EnglishHymns': 'hymns',
    'EnglishChoruses': 'choruses',
    'TeluguSongs': 'Aradhana Geethalu',
    'EnglishSupplement': 'supplement',
    'ChristmasCarols': 'christmasCarols',
    'Christmas Carols': 'christmasCarols',
    'christmasCarols': 'christmasCarols',
};

const parseJsonSongs = (modules) => {
    let allSongs = [];

    for (const path in modules) {
        const content = modules[path].default || modules[path];

        if (!Array.isArray(content)) continue;
        if (content.length === 0) continue;

        if (!content[0].songNumber && !content[0].number && !content[0].title) continue;

        const fileFallbackCategory = path.toLowerCase().includes('christmascarols')
            ? 'christmasCarols'
            : 'supplement';

        const songs = content.map((item, index) => {
            const songNumber = item.songNumber ?? item.number ?? (index + 1);
            const categoryId = CATEGORY_MAPPING[item.documentId]
                || CATEGORY_MAPPING[item.category]
                || fileFallbackCategory;
            return {
                id: `${categoryId}_${songNumber}`,
                number: songNumber.toString(),
                title: item.title,
                category: categoryId,
                documentId: item.documentId,
                lyrics: item.lyrics,
                teluguTitle: item.teluguTitle,
                romanizedTitle: item.romanizedTitle,
                romanizedLyrics: item.romanizedLyrics,
                teluguLyrics: item.teluguLyrics,
                youtube: item.youtube,
                spotify: item.spotify,
                tags: item.tags || []
            };
        });

        allSongs = [...allSongs, ...songs];
    }

    return allSongs;
};

// Parse all and combine
const BASE_SONGS = parseJsonSongs(jsonModules);

// --- Local Storage & Favorites Handling ---
const STORAGE_KEY = 'church_app_custom_songs';
const FAVORITES_KEY = 'church_app_favorites';
const DEV_MODE_KEY = 'church_app_dev_mode';

export const getStoredSongs = () => {
    try {
        const stored = localStorage.getItem(STORAGE_KEY);
        return stored ? JSON.parse(stored) : [];
    } catch (e) {
        console.error("Error loading stored songs", e);
        return [];
    }
};

// Alias for compatibility
export const getLocalSongs = getStoredSongs;

export const getAllSongs = () => {
    const custom = getStoredSongs();

    // Create a Map to deduplicate by Category + Number
    const songMap = new Map();

    // 1. Add Base Songs first
    BASE_SONGS.forEach(song => {
        const key = `${song.category}_${song.number}`.toLowerCase();
        songMap.set(key, song);
    });

    // 2. Add/Overlay Custom Songs (Cloud updates or new songs)
    custom.forEach(song => {
        // If it has a number and category, try to match/override
        if (song.category && song.number) {
            const key = `${song.category}_${song.number}`.toLowerCase();
            songMap.set(key, song);
        } else {
            // If it's a song without a number (rare) or unique, just add it with its ID
            songMap.set(song.id, song);
        }
    });

    // Convert back to array
    return Array.from(songMap.values());
};

export const saveSong = (song) => {
    const custom = getStoredSongs();
    const existingIndex = custom.findIndex(s => s.id === song.id);

    let updated;
    if (existingIndex >= 0) {
        updated = [...custom];
        updated[existingIndex] = song;
    } else {
        updated = [...custom, song];
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    return true;
};

export const saveBulkSongs = (newSongs) => {
    const currentSongs = getStoredSongs();
    let updatedSongs = [...currentSongs];

    // Validate and identify valid songs
    const validSongs = newSongs.filter(s => s.title && s.lyrics).map(s => ({
        ...s,
        id: s.id || Date.now() + Math.random().toString() // Ensure ID
    }));

    if (validSongs.length === 0) return 0;

    // Merge Logic: Update existing or Append new
    validSongs.forEach(newSong => {
        const index = updatedSongs.findIndex(s => s.id === newSong.id);
        if (index !== -1) {
            updatedSongs[index] = newSong; // Update
        } else {
            updatedSongs.push(newSong); // Add
        }
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedSongs));
    return validSongs.length;
};

export const deleteSong = (songId) => {
    const custom = getStoredSongs();
    const updated = custom.filter(s => s.id !== songId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
};

// Alias for compatibility
export const deleteLocalSong = deleteSong;

// Favorites
export const getFavorites = () => {
    try {
        const stored = localStorage.getItem(FAVORITES_KEY);
        return stored ? JSON.parse(stored) : [];
    } catch {
        return [];
    }
};

export const toggleFavorite = (songId) => {
    const favs = getFavorites();
    let newFavs;
    if (favs.includes(songId)) {
        newFavs = favs.filter(id => id !== songId);
    } else {
        newFavs = [...favs, songId];
    }
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(newFavs));
    return newFavs;
};

// Dev Mode
export const isDevMode = () => {
    return localStorage.getItem(DEV_MODE_KEY) === 'true';
};

export const setDevMode = (enabled) => {
    localStorage.setItem(DEV_MODE_KEY, String(enabled));
};

export const clearAllData = () => {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(FAVORITES_KEY);
    // localStorage.removeItem(DEV_MODE_KEY); // Usually keep dev mode setting
};
