import { db, auth } from '../config/firebase';
import { collection, doc, getDoc, getDocs, setDoc, query, where, orderBy, limit, serverTimestamp } from 'firebase/firestore';
import { signInWithEmailAndPassword, signOut, onAuthStateChanged } from 'firebase/auth';

// --- Auth Services ---
export const loginUser = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const logoutUser = () => signOut(auth);
export const getCurrentUser = () => auth.currentUser;

// --- Data Services ---

// Fetch Latest Metadata (to check for updates)
export const getCloudMetadata = async () => {
    try {
        const docRef = doc(db, 'system', 'metadata');
        const docSnap = await getDoc(docRef);
        return docSnap.exists() ? docSnap.data() : null;
    } catch (error) {
        console.error("Error fetching metadata:", error);
        return null;
    }
};

// Fetch New/Updated Songs since a version
export const getUpdatedSongs = async (localVersion) => {
    try {
        const q = query(collection(db, 'songs'), where('version', '>', localVersion));
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    } catch (error) {
        console.error("Error fetching songs:", error);
        return [];
    }
};

// Fetch Latest Sermon
export const getLatestSermon = async () => {
    try {
        const q = query(
            collection(db, 'sermons'),
            orderBy('date', 'desc'),
            limit(1)
        );
        const querySnapshot = await getDocs(q);
        if (!querySnapshot.empty) {
            const data = querySnapshot.docs[0].data();
            return { id: querySnapshot.docs[0].id, ...data };
        }
        return null;
    } catch (error) {
        console.log("Could not fetch sermon (likely offline)");
        return null;
    }
};

// --- Streams in the Desert Services ---

import { getLocalStreamsContent } from '../data/streamsData';

export const getStreamsSermonFromFirestore = async (dateStr, language = 'en') => {
    try {
        const parts = dateStr.split('-');
        let mm_dd = dateStr;
        if (parts.length === 3) {
            mm_dd = `${parts[1]}-${parts[2]}`;
        }

        const docRef = doc(db, 'streams_in_the_desert', 'overrides');
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            if (data[language] && data[language][mm_dd]) {
                return { id: `${mm_dd}_${language}`, ...data[language][mm_dd] };
            }
        }
        return null;
    } catch (error) {
        console.error("Error fetching Streams sermon:", error);
        return null;
    }
};

export const getStreamsSermon = async (dateStr, language = 'en') => {
    // 1. Try Local File (Offline First, which includes LocalStorage overrides)
    const localContent = getLocalStreamsContent(dateStr, language);
    if (localContent) {
        return localContent;
    }

    return null;
};

export const publishMultipleStreams = async (pendingEdits) => {
    try {
        const updates = { updatedAt: serverTimestamp() };
        
        for (const lang in pendingEdits) {
            for (const dateId in pendingEdits[lang]) {
                updates[`${lang}.${dateId}`] = pendingEdits[lang][dateId];
            }
        }
        
        await setDoc(doc(db, 'streams_in_the_desert', 'overrides'), updates, { merge: true });
        
        await setDoc(doc(db, 'system', 'metadata'), { 
            bookVersions: { streams_in_the_desert: Date.now() } 
        }, { merge: true });

        return { success: true };
    } catch (error) {
        console.error("Error publishing multiple streams:", error);
        throw error;
    }
};
