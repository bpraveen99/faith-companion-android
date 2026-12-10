import { parseBibleReference } from '../bible/bibleStorage';

export const DEFAULT_HOME_WIDGETS = [
    { id: 'votd', label: 'Verse of the Day', desc: 'Daily Scripture card with Read, Save & Share', enabled: true },
    { id: 'devotionals', label: "Today's Devotionals", desc: 'Streams in the Desert (EN/TE) & Daily Bread', enabled: true },
    { id: 'resume', label: 'Continue Your Journey', desc: 'Quick jump back into Song, Bible or Book', enabled: true },
    { id: 'plan', label: 'Active Reading Plan', desc: 'Daily Scripture checklist & progress', enabled: true },
    { id: 'prayer', label: 'Prayer Wall Community', desc: 'Praying count & quick Share Prayer button', enabled: false },
];

const STORAGE_KEY = 'fc_home_widgets_v3';

export const loadHomeWidgets = () => {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed) && parsed.length) {
                const defaultsMap = Object.fromEntries(DEFAULT_HOME_WIDGETS.map((w) => [w.id, w]));
                const valid = parsed
                    .filter((item) => item && defaultsMap[item.id])
                    .map((item) => ({ ...defaultsMap[item.id], enabled: Boolean(item.enabled) }));
                // Append any newly added defaults that weren't saved yet
                for (const def of DEFAULT_HOME_WIDGETS) {
                    if (!valid.some((v) => v.id === def.id)) valid.push({ ...def });
                }
                return valid;
            }
        }
    } catch {
        // ignore corrupt storage
    }
    return DEFAULT_HOME_WIDGETS.map((w) => ({ ...w }));
};

export const saveHomeWidgets = (widgets) => {
    try {
        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(widgets.map(({ id, enabled }) => ({ id, enabled })))
        );
    } catch {
        // ignore storage quota errors
    }
};

const OURMANNA_VOTD_CACHE_KEY = 'fc_ourmanna_votd_v1';
const OURMANNA_VOTD_URL = 'https://beta.ourmanna.com/api/v1/get?format=json&order=daily';

const getLocalDateKey = (date = new Date()) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

export const getCachedOurMannaVerse = (date = new Date()) => {
    try {
        const raw = localStorage.getItem(OURMANNA_VOTD_CACHE_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        if (parsed?.dateKey === getLocalDateKey(date) && parsed?.ref && parsed?.canonicalId) {
            return parsed;
        }
    } catch {
        // ignore corrupt cache
    }
    return null;
};

let inflightVotdFetch = null;

/**
 * Fetches today's daily Scripture reference from OurManna once per local calendar day,
 * caching the result so offline Bibles render it consistently without repeated network calls.
 */
export const fetchDailyVerseFromOurManna = async (date = new Date()) => {
    const todayKey = getLocalDateKey(date);
    const cached = getCachedOurMannaVerse(date);
    if (cached) return cached;

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return null;
    }

    if (inflightVotdFetch) return inflightVotdFetch;

    inflightVotdFetch = (async () => {
        const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const timeout = controller ? setTimeout(() => controller.abort(), 12000) : null;
        try {
            const res = await fetch(OURMANNA_VOTD_URL, {
                signal: controller?.signal,
                cache: 'no-store',
            });
            if (!res.ok) return null;
            const json = await res.json();
            const reference = String(json?.verse?.details?.reference || '').trim();
            const fallbackText = String(json?.verse?.details?.text || '').trim();
            const parsed = parseBibleReference(reference);
            if (!parsed) return null;

            const canonicalId = `${parsed.osis}.${parsed.chapter}.${parsed.verse || 1}`;
            const entry = {
                dateKey: todayKey,
                ref: reference,
                canonicalId,
                text: fallbackText,
                source: 'ourmanna',
            };
            try {
                localStorage.setItem(OURMANNA_VOTD_CACHE_KEY, JSON.stringify(entry));
            } catch {
                // Quota guard
            }
            return entry;
        } catch {
            return null;
        } finally {
            if (timeout) clearTimeout(timeout);
            inflightVotdFetch = null;
        }
    })();

    return inflightVotdFetch;
};
