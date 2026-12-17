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
const VOTD_ARCHIVE_CACHE_KEY = 'fc_votd_archive_v1';
const OURMANNA_VOTD_URL = 'https://beta.ourmanna.com/api/v1/get?format=json&order=daily';
const ROLLOVER_RETRY_MS = 20 * 60 * 1000; // Re-check after 20 min on open when yesterday's ref is returned
const FRESH_INSTALL_REVALIDATE_MS = 4 * 60 * 60 * 1000; // 4h safety net when yesterdayRef isn't known yet
const MAX_LOCAL_ARCHIVE_DAYS = 365;

export const getLocalDateKey = (date = new Date()) => {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const safeReadArchiveMap = () => {
    try {
        const parsed = JSON.parse(localStorage.getItem(VOTD_ARCHIVE_CACHE_KEY));
        return parsed && typeof parsed === 'object' ? parsed : {};
    } catch {
        return {};
    }
};

export const getVotdArchiveMap = () => {
    const map = safeReadArchiveMap();
    const latest = readRawCachedOurManna();
    if (latest?.dateKey && latest?.ref && latest?.canonicalId && !map[latest.dateKey]) {
        map[latest.dateKey] = latest;
        try {
            localStorage.setItem(VOTD_ARCHIVE_CACHE_KEY, JSON.stringify(map));
        } catch {
            // ignore quota error
        }
    }
    return map;
};

export const saveVotdToArchive = (entry) => {
    if (!entry?.dateKey || !entry?.ref || !entry?.canonicalId) return getVotdArchiveMap();
    const map = getVotdArchiveMap();
    map[entry.dateKey] = {
        dateKey: entry.dateKey,
        ref: entry.ref,
        canonicalId: entry.canonicalId,
        text: entry.text || '',
        source: entry.source || 'ourmanna',
        sourceTranslation: entry.sourceTranslation || null,
        fetchedAt: entry.fetchedAt || Date.now(),
    };
    const keys = Object.keys(map).sort();
    if (keys.length > MAX_LOCAL_ARCHIVE_DAYS) {
        for (const oldKey of keys.slice(0, keys.length - MAX_LOCAL_ARCHIVE_DAYS)) {
            delete map[oldKey];
        }
    }
    try {
        localStorage.setItem(VOTD_ARCHIVE_CACHE_KEY, JSON.stringify(map));
    } catch {
        // ignore quota error
    }
    return map;
};

export const getLatestArchivedVerseBefore = (dateKey = getLocalDateKey()) => {
    const map = getVotdArchiveMap();
    const olderKeys = Object.keys(map)
        .filter((k) => k < dateKey && map[k]?.ref && map[k]?.canonicalId)
        .sort()
        .reverse();
    if (olderKeys.length > 0) return map[olderKeys[0]];
    const raw = readRawCachedOurManna();
    if (raw?.dateKey && raw.dateKey !== dateKey && raw?.ref && raw?.canonicalId) {
        return raw;
    }
    return null;
};

const readRawCachedOurManna = () => {
    try {
        const raw = localStorage.getItem(OURMANNA_VOTD_CACHE_KEY);
        if (!raw) return null;
        return JSON.parse(raw);
    } catch {
        return null;
    }
};

export const getCachedOurMannaVerse = (date = new Date()) => {
    const parsed = readRawCachedOurManna();
    if (parsed?.dateKey === getLocalDateKey(date) && parsed?.ref && parsed?.canonicalId) {
        return parsed;
    }
    return null;
};

/**
 * Determines whether today's cached verse needs a passive background re-check on open:
 * - Already confirmed rolled over (ref differs from previous day's verse): no further calls today.
 * - Waiting on rollover (ref matches yesterday's verse): re-check after 20 min on app open.
 * - Unknown rollover (fresh install with no yesterdayRef yet): 1 safety re-check after 4h.
 */
export const shouldRevalidateOurMannaVerse = (cached, now = Date.now()) => {
    if (!cached) return true;
    if (cached.confirmedRollover) return false;
    const elapsed = now - Number(cached.fetchedAt || 0);
    if (cached.pendingRollover) {
        return elapsed >= ROLLOVER_RETRY_MS;
    }
    return elapsed >= FRESH_INSTALL_REVALIDATE_MS;
};

let inflightVotdFetch = null;

/**
 * Fetches today's daily Scripture reference from OurManna with timezone-safe rollover detection:
 * returns cached entry immediately when valid, revalidating passively only when stale/pending rollover
 * or when `forceRefresh` is requested by the user.
 */
export const fetchDailyVerseFromOurManna = async (
    date = new Date(),
    { forceRefresh = false } = {}
) => {
    const todayKey = getLocalDateKey(date);
    const cached = getCachedOurMannaVerse(date);
    if (!forceRefresh && cached && !shouldRevalidateOurMannaVerse(cached)) {
        return cached;
    }

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return cached || null;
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
            if (!res.ok) return cached || null;
            const json = await res.json();
            const reference = String(json?.verse?.details?.reference || '').trim();
            const fallbackText = String(json?.verse?.details?.text || '').trim();
            const sourceTranslation = String(json?.verse?.details?.version || '').trim() || null;
            const parsed = parseBibleReference(reference);
            if (!parsed) return cached || null;

            const rawPrev = readRawCachedOurManna();
            const yesterdayRef =
                rawPrev?.dateKey && rawPrev.dateKey !== todayKey
                    ? rawPrev.ref || null
                    : rawPrev?.yesterdayRef || null;

            // Compare against yesterdayRef OR earlier same-day ref (fresh install midnight catch)
            const changedFromYesterday = Boolean(yesterdayRef && reference !== yesterdayRef);
            const changedWithinToday = Boolean(cached?.ref && reference !== cached.ref);
            const matchesYesterday = Boolean(yesterdayRef && reference === yesterdayRef);

            const confirmedRollover = changedFromYesterday || changedWithinToday || Boolean(cached?.confirmedRollover);
            const pendingRollover = !confirmedRollover && matchesYesterday;

            const canonicalId = `${parsed.osis}.${parsed.chapter}.${parsed.verse || 1}`;
            const entry = {
                dateKey: todayKey,
                ref: reference,
                canonicalId,
                text: fallbackText,
                source: 'ourmanna',
                sourceTranslation,
                fetchedAt: Date.now(),
                yesterdayRef,
                pendingRollover,
                confirmedRollover,
            };
            try {
                localStorage.setItem(OURMANNA_VOTD_CACHE_KEY, JSON.stringify(entry));
            } catch {
                // Quota guard
            }
            saveVotdToArchive(entry);
            return entry;
        } catch {
            return cached || null;
        } finally {
            if (timeout) clearTimeout(timeout);
            inflightVotdFetch = null;
        }
    })();

    return inflightVotdFetch;
};
