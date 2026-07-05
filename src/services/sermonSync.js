
import { db } from '../config/firebase';
import { doc, getDoc } from 'firebase/firestore';

/**
 * Syncs Sermon Overrides from Firestore to LocalStorage
 * Strategy: Fetch ALL overrides from `streams_in_the_desert` collection.
 * Since this collection only contains *changes*, it should be small enough to fetch all at once.
 * 
 * Future Optimization: Track `lastSyncTime` and only fetch `updatedAt > lastSyncTime`.
 */
const SYNC_KEY = 'church_app_streams_last_sync';

export const syncOfflineSermons = async () => {
    try {
        console.log("Starting Sermon Sync...");
        const docRef = doc(db, 'streams_in_the_desert', 'overrides');
        const docSnap = await getDoc(docRef);

        if (!docSnap.exists()) {
            console.log("No sermon overrides found in cloud.");
            return { success: true, count: 0 };
        }

        const data = docSnap.data();
        let count = 0;

        ['en', 'te'].forEach(lang => {
            if (data[lang]) {
                for (const [dateId, sermonData] of Object.entries(data[lang])) {
                    const storageKey = `streams_${dateId}_${lang}`;
                    localStorage.setItem(storageKey, JSON.stringify({
                        title: sermonData.title,
                        content: sermonData.content,
                        updatedAt: sermonData.updatedAt || Date.now()
                    }));
                    count++;
                }
            }
        });

        localStorage.setItem(SYNC_KEY, Date.now().toString());

        console.log(`Synced ${count} sermon overrides.`);
        return { success: true, count };
    } catch (error) {
        console.error("Sermon Sync Failed:", error);
        return { success: false, error: error.message };
    }
};
