export const DEFAULT_HOME_WIDGETS = [
    { id: 'votd', label: 'Verse of the Day', desc: 'Daily Scripture card with Read, Save & Share', enabled: true },
    { id: 'devotionals', label: "Today's Devotionals", desc: 'Streams in the Desert (EN/TE) & Daily Bread', enabled: true },
    { id: 'resume', label: 'Continue Activity', desc: 'Quick jump back into Song, Plan or Book', enabled: true },
    { id: 'plan', label: 'Active Reading Plan', desc: 'Daily Scripture checklist & progress', enabled: true },
    { id: 'prayer', label: 'Prayer Wall Community', desc: 'Praying count & quick Share Prayer button', enabled: true },
    { id: 'songbooks', label: 'Songbooks Quick Access', desc: '1-tap chips for Aradhana, Hymns, Choruses', enabled: false },
];

const STORAGE_KEY = 'fc_home_widgets_v2';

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

const DAILY_VERSES = [
    { ref: 'Psalm 23:1', canonicalId: 'PSA.23.1', text: 'The Lord is my shepherd; I shall not want.' },
    { ref: 'Isaiah 41:10', canonicalId: 'ISA.41.10', text: 'Fear thou not; for I am with thee: be not dismayed; for I am thy God.' },
    { ref: 'Psalm 46:10', canonicalId: 'PSA.46.10', text: 'Be still, and know that I am God: I will be exalted among the heathen, I will be exalted in the earth.' },
    { ref: 'Proverbs 3:5-6', canonicalId: 'PRO.3.5', text: 'Trust in the Lord with all thine heart; and lean not unto thine own understanding.' },
    { ref: 'Philippians 4:6-7', canonicalId: 'PHP.4.6', text: 'Be careful for nothing; but in every thing by prayer and supplication with thanksgiving let your requests be made known unto God.' },
    { ref: 'Lamentations 3:22-23', canonicalId: 'LAM.3.22', text: 'It is of the Lord’s mercies that we are not consumed, because his compassions fail not. They are new every morning.' },
    { ref: 'John 14:27', canonicalId: 'JHN.14.27', text: 'Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you.' },
    { ref: 'Psalm 119:105', canonicalId: 'PSA.119.105', text: 'Thy word is a lamp unto my feet, and a light unto my path.' },
    { ref: 'Romans 8:28', canonicalId: 'ROM.8.28', text: 'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.' },
    { ref: 'Joshua 1:9', canonicalId: 'JOS.1.9', text: 'Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed.' },
];

export const getVerseOfTheDay = (date = new Date()) => {
    const startOfYear = new Date(date.getFullYear(), 0, 0);
    const dayOfYear = Math.floor((date - startOfYear) / 86400000);
    return DAILY_VERSES[dayOfYear % DAILY_VERSES.length];
};
