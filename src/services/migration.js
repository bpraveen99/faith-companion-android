
import { db } from '../config/firebase';
import { collection, doc, writeBatch, serverTimestamp } from 'firebase/firestore';
// Import data files directly
// Note: In a larger app we might fetch these, but here we can just import them since they are part of the bundle
import supplementSongs from '../data/books/supplement.json';
import hymnsSongs from '../data/books/hymns.json';
import teluguSongs from '../data/books/aradhana.json';
import chorusesSongs from '../data/books/choruses.json';

export const migrateSongsToFirestore = async () => {
    const allSongs = [...supplementSongs, ...hymnsSongs, ...teluguSongs, ...chorusesSongs];
    const groupedSongs = {};
    let songCount = 0;

    console.log(`Starting migration of ${allSongs.length} songs...`);

    // 1. Group by Category
    for (const song of allSongs) {
        const category = song.displayName || 'Unknown';
        if (!groupedSongs[category]) {
            groupedSongs[category] = [];
        }

        // Create compatible ID
        // Note: The previous sync logic expected 'id' on the song object.
        // We use the same ID generation logic as before: Category-Number
        const safeCategory = category.replace(/\s+/g, '');
        const id = `${safeCategory}-${song.songNumber}`;

        const songData = {
            id: id,
            title: song.title || '',
            number: String(song.songNumber),
            category: category,
            lyrics: song.lyrics || '',
            // No version per song needed, the book has a version
            // But we keep it if useful for conflict res, though book version is enough for sync trigger.
            // Let's keep a version on the song just in case, or simpler: clean data.
            // We'll stick to simple data. wrapper 'songs' will be efficient.
            youtube: song.youtube || '',
            spotify: song.spotify || '',
            tags: song.tags || [],
            createdAt: Date.now(),
            deleted: false
        };

        groupedSongs[category].push(songData);
        songCount++;
    }

    // 2. Write Songbooks
    const batch = writeBatch(db);
    let bookCount = 0;

    for (const [category, songs] of Object.entries(groupedSongs)) {
        // Use category name as ID for the songbook document (e.g. 'Hymns')
        // Clean it up for ID usage (no spaces)
        const docId = category.replace(/\s+/g, '');
        const docRef = doc(db, 'songbooks', docId);

        const bookData = {
            category: category,
            songs: songs,
            version: Date.now(),
            updatedAt: serverTimestamp()
        };

        batch.set(docRef, bookData);
        bookCount++;
        console.log(`Prepared book: ${category} with ${songs.length} songs.`);
    }

    try {
        await batch.commit();
        console.log("Migration completed successfully!");
        return { success: true, count: songCount, books: bookCount };
    } catch (error) {
        console.error("Migration failed:", error);
        return { success: false, error };
    }
};
