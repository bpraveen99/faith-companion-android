import streamsEn from './importedStreamsEn.json' with { type: "json" };
import streamsTe from './importedStreamsTe.json' with { type: "json" };

// Local database for "Streams in the Desert" sermons
// Format: "MM-DD": { en: { title, content }, te: { title, content } }

export const STREAMS_DATA = {
    // ... manual entries if needed
};

export const getLocalStreamsContent = (dateStr, language) => {
    // dateStr expected in "YYYY-MM-DD" or "MM-DD"
    const parts = dateStr.split('-');
    let mm_dd = dateStr;
    if (parts.length === 3) {
        mm_dd = `${parts[1]}-${parts[2]}`;
    }

    let sourceData = null;
    if (language === 'en') sourceData = streamsEn;
    if (language === 'te') sourceData = streamsTe;

    // 1. Get Base Data (JSON)
    let baseEntry = null;
    if (sourceData && sourceData[mm_dd]) {
        baseEntry = sourceData[mm_dd];
    } else if (STREAMS_DATA[mm_dd] && STREAMS_DATA[mm_dd][language]) {
        // Fallback to manual dictionary if valid
        baseEntry = STREAMS_DATA[mm_dd][language];
    }

    // 2. Check for Local Storage Override (Synced Content)
    try {
        const storageKey = `streams_${mm_dd}_${language}`;
        const overrideStr = localStorage.getItem(storageKey);

        if (overrideStr) {
            const override = JSON.parse(overrideStr);
            const overrideTime = getTimestamp(override.updatedAt);
            const baseTime = baseEntry ? getTimestamp(baseEntry.updatedAt) : 0;

            // Use override ONLY if it's newer than base
            // If base is missing, use override.
            if (!baseEntry || overrideTime > baseTime) {
                return {
                    id: `${mm_dd}_${language}_synced`,
                    title: override.title,
                    content: override.content,
                    date: dateStr,
                    source: 'synced_override',
                    updatedAt: overrideTime
                };
            }
        }
    } catch (e) {
        console.warn('Error reading streams from localStorage', e);
    }

    // 3. Return Base Data if no override or override is older
    if (baseEntry) {
        return {
            id: `${mm_dd}_${language}_imported`,
            title: baseEntry.title,
            content: baseEntry.content || "Content coming soon...",
            date: dateStr,
            source: 'local_json',
            updatedAt: getTimestamp(baseEntry.updatedAt)
        };
    }

    return null;
};

// Helper to normalized timestamps (Firestore Timestamp, millis, or date string)
const getTimestamp = (val) => {
    if (!val) return 0;
    if (typeof val === 'number') return val;
    if (val.toMillis) return val.toMillis(); // Firestore object
    if (val.seconds) return val.seconds * 1000; // Firestore JSON
    if (val instanceof Date) return val.getTime();
    return 0;
};
