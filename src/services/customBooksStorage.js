import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { removeBookFromHistoryById, removeSongFromHistoryById } from '../utils/history';

const FILE_NAME = 'custom_songbooks_data.json';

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
        return JSON.parse(result.data);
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

export const createCustomBook = async (name, iconId = 'book') => {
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
};

export const deleteCustomBook = async (bookId) => {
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
    } catch(e) {}

    // Clear from Recent Searches
    removeBookFromHistoryById(bookId);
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

    const newSong = {
        id: `csong_${Date.now()}`,
        number: songData.number || nextNumber,
        title: songData.title.trim(),
        language: songData.language || 'English',
        lyrics: songData.lyrics.trim(),
        isCustom: true,
        bookId: bookId,
        createdAt: Date.now()
    };

    data.songs[bookId].push(newSong);
    await writeData(data);
    return newSong;
};

export const updateCustomSong = async (bookId, songId, updatedData) => {
    const data = await readData();
    if (!data.songs[bookId]) return null;

    const index = data.songs[bookId].findIndex(s => s.id === songId);
    if (index === -1) return null;

    data.songs[bookId][index] = {
        ...data.songs[bookId][index],
        ...updatedData,
        updatedAt: Date.now()
    };

    await writeData(data);
    return data.songs[bookId][index];
};

export const deleteCustomSong = async (bookId, songId) => {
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
    } catch(e) {}

    // Clear from Recent Searches
    removeSongFromHistoryById(songId);
};
