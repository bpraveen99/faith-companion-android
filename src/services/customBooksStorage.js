import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { removeBookFromHistoryById, removeSongFromHistoryById } from '../utils/history';
import Sanscript from 'sanscript';

const FILE_NAME = 'custom_songbooks_data.json';

const capitalizeTitle = (title) => {
    if (!title) return title;
    return title.trim().split(/\s+/).map(word =>
        word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
    ).join(' ');
};

const autoRomanize = async (text, language) => {
    return new Promise((resolve) => {
        // Yield to event loop to keep UI smooth during large imports
        setTimeout(() => {
            if (!text || !language) return resolve(text);
            const lang = language.toLowerCase();

            let script = null;
            if (lang.includes('telugu')) script = 'telugu';
            else if (lang.includes('hindi') || lang.includes('marathi')) script = 'devanagari';
            else if (lang.includes('tamil')) script = 'tamil';
            else if (lang.includes('malayalam')) script = 'malayalam';
            else if (lang.includes('kannada')) script = 'kannada';
            else if (lang.includes('bengali')) script = 'bengali';
            else if (lang.includes('gujarati')) script = 'gujarati';
            else if (lang.includes('oriya') || lang.includes('odia')) script = 'oriya';
            else if (lang.includes('punjabi')) script = 'gurmukhi';

            if (script) {
                try {
                    return resolve(Sanscript.t(text, script, 'itrans'));
                } catch (e) {
                    return resolve(text);
                }
            }
            resolve(text);
        }, 0);
    });
};

// Global disk lock to prevent concurrent read/writes corrupting data
let diskLock = Promise.resolve();
const withLock = (action) => {
    return new Promise((resolve, reject) => {
        diskLock = diskLock.then(async () => {
            try { resolve(await action()); } catch (e) { reject(e); }
        });
    });
};

// Background queue for romanization tasks (fire and forget)
let romanizationQueue = [];
let isProcessingQueue = false;

const processRomanizationQueue = async () => {
    if (isProcessingQueue || romanizationQueue.length === 0) return;
    isProcessingQueue = true;

    // Debounce to allow burst imports to queue up first
    await new Promise(r => setTimeout(r, 1000));

    while (romanizationQueue.length > 0) {
        // Take a larger batch
        const batch = romanizationQueue.splice(0, 50);

        // Translate heavily in memory (no disk lock held)
        const translated = [];
        for (const job of batch) {
            translated.push({
                songId: job.songId,
                bookId: job.bookId,
                romanizedTitle: await autoRomanize(job.title, job.language),
                romanizedLyrics: await autoRomanize(job.lyrics, job.language)
            });
        }

        // Atomically apply translations to disk
        await withLock(async () => {
            const data = await readData();
            let hasChanges = false;

            for (const t of translated) {
                if (data.songs[t.bookId]) {
                    const index = data.songs[t.bookId].findIndex(s => s.id === t.songId);
                    if (index !== -1) {
                        data.songs[t.bookId][index].searchRomanizedTitle = t.romanizedTitle;
                        data.songs[t.bookId][index].searchRomanizedLyrics = t.romanizedLyrics;

                        // Clean up old keys if present
                        delete data.songs[t.bookId][index].romanizedTitle;
                        delete data.songs[t.bookId][index].romanizedLyrics;
                        hasChanges = true;
                    }
                }
            }

            if (hasChanges) {
                await writeData(data);
                window.dispatchEvent(new Event('app:custom_songs_updated'));
            }
        });
    }

    isProcessingQueue = false;
};

// Initialize default state
const getInitialState = () => ({
    books: [],
    songs: {} // bookId -> array of songs
});

// Read from device storage
const readData = async () => {
    try {
        const result = await Filesystem.readFile({
            path: FILE_NAME,
            directory: Directory.Data,
            encoding: Encoding.UTF8,
        });
        const parsedData = JSON.parse(result.data);

        // Auto-migration for existing custom books
        let migrated = false;
        Object.keys(parsedData.songs || {}).forEach(bookId => {
            parsedData.songs[bookId].forEach(song => {
                // 1. Rename old keys to new keys if present
                if (song.romanizedTitle !== undefined && !song.searchRomanizedTitle) {
                    song.searchRomanizedTitle = song.romanizedTitle;
                    delete song.romanizedTitle;
                    migrated = true;
                }
                if (song.romanizedLyrics !== undefined && !song.searchRomanizedLyrics) {
                    song.searchRomanizedLyrics = song.romanizedLyrics;
                    delete song.romanizedLyrics;
                    migrated = true;
                }
                
                // 2. If completely missing romanization (e.g. created before feature existed)
                if (song.searchRomanizedTitle === undefined) {
                    song.searchRomanizedTitle = ''; // Temporary placeholder to prevent infinite queuing
                    migrated = true;
                    romanizationQueue.push({
                        bookId,
                        songId: song.id,
                        title: song.title,
                        lyrics: song.lyrics || '',
                        language: song.language || 'English'
                    });
                }
                if (song.searchRomanizedLyrics === undefined) {
                    song.searchRomanizedLyrics = '';
                    migrated = true;
                }
            });
        });

        // Write migration back immediately in background
        if (migrated) {
            writeData(parsedData);
        }
        
        // Start processing if we queued up legacy songs
        if (romanizationQueue.length > 0) {
            processRomanizationQueue();
        }

        return parsedData;
    } catch (e) {
        // File probably doesn't exist yet
        return getInitialState();
    }
};

// Write to device storage
const writeData = async (data) => {
    await Filesystem.writeFile({
        path: FILE_NAME,
        data: JSON.stringify(data),
        directory: Directory.Data,
        encoding: Encoding.UTF8,
    });
};

// --- Books API ---

export const getCustomBooks = async () => {
    const data = await readData();
    return data.books;
};

export const updateCustomBook = async (bookId, name, iconId) => {
    return withLock(async () => {
        const data = await readData();
        const index = data.books.findIndex(b => b.id === bookId);
        if (index === -1) return null;

        data.books[index] = {
            ...data.books[index],
            name: name.trim(),
            icon: iconId,
            updatedAt: Date.now()
        };
        await writeData(data);
        return data.books[index];
    });
};

export const createCustomBook = async (name, iconId = 'book') => {
    return withLock(async () => {
        const data = await readData();
        const newBook = {
            id: `cbook_${Date.now()}`,
            name: name.trim(),
            icon: iconId,
            createdAt: Date.now()
        };
        data.books.push(newBook);
        data.songs[newBook.id] = [];
        await writeData(data);
        return newBook;
    });
};

export const deleteCustomBook = async (bookId) => {
    return withLock(async () => {
        const data = await readData();
        data.books = data.books.filter(b => b.id !== bookId);
        delete data.songs[bookId];
        await writeData(data);

        // Clear from Continue Singing if it was from this book
        try {
            const lastRead = JSON.parse(localStorage.getItem('lastReadSong') || 'null');
            if (lastRead && lastRead.bookId === bookId) {
                localStorage.removeItem('lastReadSong');
                window.dispatchEvent(new Event('app:last_read_cleared'));
            }
        } catch (e) { }

        // Clear from Recent Searches
        removeBookFromHistoryById(bookId);
    });
};

// --- Songs API ---

export const getAllCustomSongs = async () => {
    const data = await readData();
    let allCustomSongs = [];
    for (const book of data.books) {
        if (data.songs[book.id]) {
            const songsWithCategory = data.songs[book.id].map(s => ({
                ...s,
                category: book.name,
                bookIcon: book.icon || 'book'
            }));
            allCustomSongs.push(...songsWithCategory);
        }
    }
    return allCustomSongs;
};

export const getSongsForBook = async (bookId) => {
    const data = await readData();
    return data.songs[bookId] || [];
};

export const addCustomSong = async (bookId, songData) => {
    return withLock(async () => {
        const data = await readData();
        if (!data.songs[bookId]) {
            data.songs[bookId] = [];
        }

        // Auto calculate number if not explicitly set
        let nextNumber = 1;
        if (data.songs[bookId].length > 0) {
            const numbers = data.songs[bookId].map(s => parseInt(s.number) || 0);
            nextNumber = Math.max(...numbers) + 1;
        }

        const language = songData.language || 'English';
        const newSongId = `csong_${Date.now()}_${Math.floor(Math.random() * 10000)}`;

        const newSong = {
            id: newSongId,
            number: songData.number || nextNumber,
            title: capitalizeTitle(songData.title),
            searchRomanizedTitle: '', // Processed in background
            language: language,
            lyrics: songData.lyrics.trim(),
            searchRomanizedLyrics: '', // Processed in background
            isCustom: true,
            bookId: bookId,
            createdAt: Date.now()
        };

        data.songs[bookId].push(newSong);
        await writeData(data);

        // Queue fire-and-forget background romanization job
        romanizationQueue.push({
            bookId,
            songId: newSongId,
            title: songData.title,
            lyrics: songData.lyrics.trim(),
            language
        });
        processRomanizationQueue();

        return newSong;
    });
};

export const updateCustomSong = async (bookId, songId, updatedData) => {
    return withLock(async () => {
        const data = await readData();
        if (!data.songs[bookId]) return null;

        const index = data.songs[bookId].findIndex(s => s.id === songId);
        if (index === -1) return null;

        const finalData = { ...updatedData };
        if (finalData.title) {
            finalData.title = capitalizeTitle(finalData.title);
        }

        const currentSong = data.songs[bookId][index];
        const newLanguage = finalData.language || currentSong.language || 'English';

        if (finalData.title || finalData.language !== undefined) {
            finalData.searchRomanizedTitle = await autoRomanize(finalData.title || currentSong.title, newLanguage);
        }
        if (finalData.lyrics || finalData.language !== undefined) {
            finalData.searchRomanizedLyrics = await autoRomanize(finalData.lyrics ? finalData.lyrics.trim() : currentSong.lyrics, newLanguage);
        }

        // Clean up old keys
        delete currentSong.romanizedTitle;
        delete currentSong.romanizedLyrics;
        delete finalData.romanizedTitle;
        delete finalData.romanizedLyrics;

        data.songs[bookId][index] = {
            ...currentSong,
            ...finalData,
            updatedAt: Date.now()
        };

        await writeData(data);
        return data.songs[bookId][index];
    });
};

export const deleteCustomSong = async (bookId, songId) => {
    return withLock(async () => {
        const data = await readData();
        if (!data.songs[bookId]) return;

        data.songs[bookId] = data.songs[bookId].filter(s => s.id !== songId);

        // Auto-rearrange numbers to close any gaps (since they are read-only and sequential)
        data.songs[bookId] = data.songs[bookId].map((song, index) => ({
            ...song,
            number: index + 1
        }));

        await writeData(data);

        // Clear from Continue Singing if it was this specific song
        try {
            const lastRead = JSON.parse(localStorage.getItem('lastReadSong') || 'null');
            if (lastRead && lastRead.id === songId) {
                localStorage.removeItem('lastReadSong');
                window.dispatchEvent(new Event('app:last_read_cleared'));
            }
        } catch (e) { }

        // Clear from Recent Searches
        removeSongFromHistoryById(songId);
    });
};
