import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';

const CATALOG_CACHE_KEY = 'fc_plans_catalog_cache_v1';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12h remote refresh TTL
const CURRENT_APP_BUILD = 1;
const SUPPORTED_SCHEMA_VERSION = 1;

const FALLBACK_R2_BASE = 'https://pub-35706ce3e7154f6fb8085550acb8986f.r2.dev';
const R2_BASE = (import.meta.env.VITE_R2_PUBLIC_URL || FALLBACK_R2_BASE).replace(/\/+$/, '');

// Lightweight directory fallback (used only before first Firestore sync while offline)
export const DEFAULT_PLANS_SNAPSHOT = {
  catalogVersion: 1,
  schemaVersion: 1,
  fetchedAt: 0,
  verifiedOnline: false,
  supportedLanguages: [{ code: 'en', label: 'English' }],
  categories: ['Prayer & Worship', 'Whole Bible', 'Daily Life', 'Discipleship'],
  featuredPlanIds: ['bible-365'],
  sections: [],
  plans: {
    'bible-365': {
      id: 'bible-365',
      category: 'Whole Bible',
      daysTotal: 365,
      pace: '15 min / day',
      defaultLanguage: 'en',
      availableLanguages: ['en'],
      isAvailable: true,
      minAppBuild: 1,
      coverKey: 'plans/covers/bible-365.jpg',
      coverUrl: `${R2_BASE}/plans/covers/bible-365.jpg`,
      localCoverFallback: '/assets/plans/bible-365.jpg',
      title: 'Bible in 365 Days',
      featuredHeadline: '365 Days in His Word.',
      featuredKicker: 'A Journey of Faith',
      featuredSubbar: 'Genesis to Revelation',
      tagline: "One year. One journey. Discover the fullness of God's Word, one day at a time.",
      about: 'Walk steadily from Genesis to Revelation across one transformative year. Each day pairs Old Testament history, wisdom, and prophecy with New Testament witness.',
      whatYoullExplore: [
        'All 66 books from Genesis to Revelation in balanced daily portions',
        'Brief daily orientation before reading your chapters',
        'Consistent space to pray and reflect on what stood out',
      ],
      latestVersion: 1,
      downloadKey: 'plans/bible-365/en/v1/plan.json.gz',
      downloadUrl: `${R2_BASE}/plans/bible-365/en/v1/plan.json.gz`,
      locales: {
        en: {
          language: 'en',
          languageLabel: 'English',
          latestVersion: 1,
          title: 'Bible in 365 Days',
          category: 'Whole Bible',
          pace: '15 min / day',
          featuredHeadline: '365 Days in His Word.',
          featuredKicker: 'A Journey of Faith',
          featuredSubbar: 'Genesis to Revelation',
          tagline: "One year. One journey. Discover the fullness of God's Word, one day at a time.",
          about: 'Walk steadily from Genesis to Revelation across one transformative year.',
          whatYoullExplore: [
            'All 66 books from Genesis to Revelation in balanced daily portions',
            'Brief daily orientation before reading your chapters',
            'Consistent space to pray and reflect on what stood out',
          ],
          downloadKey: 'plans/bible-365/en/v1/plan.json.gz',
          downloadUrl: `${R2_BASE}/plans/bible-365/en/v1/plan.json.gz`,
        },
      },
    },
    'nt-90': {
      id: 'nt-90',
      category: 'Whole Bible',
      daysTotal: 90,
      pace: '12 min / day',
      defaultLanguage: 'en',
      availableLanguages: ['en'],
      isAvailable: true,
      minAppBuild: 1,
      coverKey: 'plans/covers/nt-90.jpg',
      coverUrl: `${R2_BASE}/plans/covers/nt-90.jpg`,
      localCoverFallback: '/assets/plans/nt-90.jpg',
      title: 'New Testament in 90 Days',
      tagline: 'Walk through the Gospels, Acts, Epistles, and Revelation in three focused months.',
      about: 'Read all 260 chapters of the New Testament across ninety days.',
      whatYoullExplore: [
        'Every chapter of the Gospels, Acts, Epistles, and Revelation',
        "Focused chapter guides highlighting Christ's teachings",
        'Manageable 2 to 4 chapter daily portions',
      ],
      latestVersion: 1,
      downloadKey: 'plans/nt-90/en/v1/plan.json.gz',
      downloadUrl: `${R2_BASE}/plans/nt-90/en/v1/plan.json.gz`,
    },
    'prayer-30': {
      id: 'prayer-30',
      category: 'Prayer & Worship',
      daysTotal: 30,
      pace: '5 min / day',
      defaultLanguage: 'en',
      availableLanguages: ['en'],
      isAvailable: true,
      minAppBuild: 1,
      coverKey: 'plans/covers/prayer-30.jpg',
      coverUrl: `${R2_BASE}/plans/covers/prayer-30.jpg`,
      localCoverFallback: '/assets/plans/prayer-30.jpg',
      title: '30 Days of Prayer',
      tagline: 'Learn to pray honestly with Jesus through Psalms, the Gospels, and the early church.',
      about: 'Over thirty days, sit with the prayers of Jesus, David, Paul, Hannah, and the early church to build a steady daily rhythm.',
      whatYoullExplore: [
        'Turning worry into grateful petition through Philippians 4',
        "Praying phrase by phrase through the Lord's Prayer",
        'Practicing honest lament, intercession, listening, and praise',
      ],
      latestVersion: 1,
      downloadKey: 'plans/prayer-30/en/v1/plan.json.gz',
      downloadUrl: `${R2_BASE}/plans/prayer-30/en/v1/plan.json.gz`,
    },
    'psalms-worship': {
      id: 'psalms-worship',
      category: 'Prayer & Worship',
      daysTotal: 30,
      pace: '6 min / day',
      defaultLanguage: 'en',
      availableLanguages: ['en'],
      isAvailable: true,
      minAppBuild: 1,
      coverKey: 'plans/covers/psalms-worship.jpg',
      coverUrl: `${R2_BASE}/plans/covers/psalms-worship.jpg`,
      localCoverFallback: '/assets/plans/psalms-worship.jpg',
      title: 'Worship Through the Psalms',
      tagline: 'Thirty days of praise, thanksgiving, longing, and trust through selected Psalms.',
      about: 'Journey through thirty treasured Psalms and let Scripture tune your heart to worship.',
      whatYoullExplore: [
        "Resting in the Good Shepherd's care through Psalms 23, 27, and 91",
        "Bringing honest sorrow and repentance to God's mercy",
        'Cultivating joyful praise in every season of life',
      ],
      latestVersion: 1,
      downloadKey: 'plans/psalms-worship/en/v1/plan.json.gz',
      downloadUrl: `${R2_BASE}/plans/psalms-worship/en/v1/plan.json.gz`,
    },
    'christ-work': {
      id: 'christ-work',
      category: 'Discipleship',
      daysTotal: 21,
      pace: '5 min / day',
      defaultLanguage: 'en',
      availableLanguages: ['en'],
      isAvailable: true,
      minAppBuild: 1,
      coverKey: 'plans/covers/christ-work.jpg',
      coverUrl: `${R2_BASE}/plans/covers/christ-work.jpg`,
      localCoverFallback: '/assets/plans/christ-work.jpg',
      title: 'Following Christ at Work',
      tagline: 'Serve with integrity, humility, and joy in every vocation and daily calling.',
      about: 'Spend three weeks discovering how excellence, integrity, patience, and servant leadership turn ordinary work into worship.',
      whatYoullExplore: [
        'Seeing everyday work through Colossians 3:23 and Genesis 2',
        'Handling workplace stress, deadlines, and difficult relationships',
        'Practicing quiet faithfulness, honesty, and rest',
      ],
      latestVersion: 1,
      downloadKey: 'plans/christ-work/en/v1/plan.json.gz',
      downloadUrl: `${R2_BASE}/plans/christ-work/en/v1/plan.json.gz`,
    },
    'faith-daily': {
      id: 'faith-daily',
      category: 'Daily Life',
      daysTotal: 14,
      pace: '5 min / day',
      defaultLanguage: 'en',
      availableLanguages: ['en'],
      isAvailable: true,
      minAppBuild: 1,
      coverKey: 'plans/covers/faith-daily.jpg',
      coverUrl: `${R2_BASE}/plans/covers/faith-daily.jpg`,
      localCoverFallback: '/assets/plans/faith-daily.jpg',
      title: 'Faith in Daily Life',
      tagline: 'Practical encouragement for patience, decisions, relationships, and trusting God.',
      about: 'Walk through fourteen grounded Scriptures for steady everyday discipleship.',
      whatYoullExplore: [
        "Seeking God's wisdom before big and small choices",
        'Guarding your words, patience, and peace under pressure',
        'Walking by steady trust rather than anxious guesswork',
      ],
      latestVersion: 1,
      downloadKey: 'plans/faith-daily/en/v1/plan.json.gz',
      downloadUrl: `${R2_BASE}/plans/faith-daily/en/v1/plan.json.gz`,
    },
  },
};

let inflightFetch = null;

const resolveR2Url = (rawUrl, key) => {
  const candidate = rawUrl || key || '';
  if (!candidate) return '';
  if (/^https?:\/\//i.test(candidate)) return candidate;
  return `${R2_BASE}/${candidate.replace(/^\/+/, '')}`;
};

const normalizePlan = (item) => {
  if (!item || !item.id) return null;
  const availableLanguages = Array.isArray(item.availableLanguages) && item.availableLanguages.length > 0
    ? item.availableLanguages
    : item.locales
      ? Object.keys(item.locales)
      : [item.defaultLanguage || 'en'];
  const defaultLanguage = item.defaultLanguage || availableLanguages[0] || 'en';

  const normalizedLocales = {};
  for (const langCode of availableLanguages) {
    const rawLoc = item.locales?.[langCode] || {};
    const dlKey = rawLoc.downloadKey || item.downloadKey || `plans/${item.id}/${langCode}/v${rawLoc.latestVersion || item.latestVersion || 1}/plan.json.gz`;
    normalizedLocales[langCode] = {
      ...rawLoc,
      language: langCode,
      languageLabel: rawLoc.languageLabel || (langCode === 'te' ? 'తెలుగు' : 'English'),
      title: rawLoc.title || item.title || item.id,
      category: rawLoc.category || item.category || 'Devotionals',
      pace: rawLoc.pace || item.pace || '5 min / day',
      tagline: rawLoc.tagline || item.tagline || '',
      about: rawLoc.about || item.about || item.tagline || '',
      whatYoullExplore: Array.isArray(rawLoc.whatYoullExplore) ? rawLoc.whatYoullExplore : (item.whatYoullExplore || []),
      latestVersion: Number(rawLoc.latestVersion || item.latestVersion || 1),
      schemaVersion: Number(rawLoc.schemaVersion || item.schemaVersion || 1),
      downloadKey: dlKey,
      downloadUrl: resolveR2Url(rawLoc.downloadUrl || item.downloadUrl, dlKey),
      downloadSizeBytes: Number(rawLoc.downloadSizeBytes || item.downloadSizeBytes || 0),
      uncompressedSizeBytes: Number(rawLoc.uncompressedSizeBytes || item.uncompressedSizeBytes || 0),
      checksum: rawLoc.checksum || item.checksum || '',
      uncompressedChecksum: rawLoc.uncompressedChecksum || item.uncompressedChecksum || '',
      compression: rawLoc.compression || 'gzip',
      sampleDay1: rawLoc.sampleDay1 || item.sampleDay1 || null,
      featuredHeadline: rawLoc.featuredHeadline || item.featuredHeadline || '',
      featuredKicker: rawLoc.featuredKicker || item.featuredKicker || '',
      featuredSubbar: rawLoc.featuredSubbar || item.featuredSubbar || '',
    };
  }

  const defLoc = normalizedLocales[defaultLanguage] || Object.values(normalizedLocales)[0];
  return {
    id: item.id,
    category: item.category || defLoc.category,
    daysTotal: Number(item.daysTotal || 30),
    pace: item.pace || defLoc.pace,
    defaultLanguage,
    availableLanguages,
    isAvailable: item.isAvailable !== false,
    minAppBuild: Number(item.minAppBuild || 1),
    schemaVersion: Number(item.schemaVersion || defLoc.schemaVersion || 1),
    coverKey: item.coverKey || `plans/covers/${item.id}.jpg`,
    coverUrl: resolveR2Url(item.coverUrl, item.coverKey || `plans/covers/${item.id}.jpg`),
    localCoverFallback: `/assets/plans/${item.id}.jpg`,
    title: defLoc.title,
    tagline: defLoc.tagline,
    about: defLoc.about,
    whatYoullExplore: defLoc.whatYoullExplore,
    featuredHeadline: defLoc.featuredHeadline,
    featuredKicker: defLoc.featuredKicker,
    featuredSubbar: defLoc.featuredSubbar,
    sampleDay1: defLoc.sampleDay1,
    locales: normalizedLocales,
  };
};

export const isPlanCompatible = (plan) => {
  if (!plan || plan.isAvailable === false) return false;
  return (plan.schemaVersion || 1) <= SUPPORTED_SCHEMA_VERSION && (plan.minAppBuild || 1) <= CURRENT_APP_BUILD;
};

export const resolvePlanLocale = (plan, preferredLang) => {
  if (!plan) return null;
  const lang = preferredLang && plan.locales?.[preferredLang] ? preferredLang : plan.defaultLanguage || 'en';
  return plan.locales?.[lang] || Object.values(plan.locales || {})[0] || null;
};

const normalizeCatalogPayload = (raw) => {
  const rawPlans = raw?.plans || {};
  const list = Array.isArray(rawPlans) ? rawPlans : Object.values(rawPlans);
  const plansMap = {};
  for (const item of list) {
    const norm = normalizePlan(item);
    if (norm && isPlanCompatible(norm)) {
      plansMap[norm.id] = norm;
    }
  }
  return {
    catalogVersion: Number(raw?.catalogVersion || 1),
    schemaVersion: Number(raw?.schemaVersion || 1),
    fetchedAt: Number(raw?.fetchedAt || 0),
    verifiedOnline: Boolean(raw?.verifiedOnline),
    supportedLanguages: Array.isArray(raw?.supportedLanguages) && raw.supportedLanguages.length > 0
      ? raw.supportedLanguages
      : [{ code: 'en', label: 'English' }],
    categories: Array.isArray(raw?.categories) && raw.categories.length > 0
      ? raw.categories
      : ['Prayer & Worship', 'Whole Bible', 'Daily Life', 'Discipleship'],
    featuredPlanIds: Array.isArray(raw?.featuredPlanIds) ? raw.featuredPlanIds : [],
    sections: Array.isArray(raw?.sections) ? raw.sections.filter((s) => s && s.active) : [],
    plansMap,
    plansList: Object.values(plansMap),
  };
};

export const getCachedPlansCatalogSnapshot = () => {
  try {
    const cached = JSON.parse(localStorage.getItem(CATALOG_CACHE_KEY));
    if (cached && cached.plans) {
      return normalizeCatalogPayload(cached);
    }
  } catch {
    // fallback below
  }
  return normalizeCatalogPayload(DEFAULT_PLANS_SNAPSHOT);
};

const saveCatalogSnapshot = (rawDoc) => {
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(rawDoc));
  } catch {
    // ignore quota
  }
};

/**
 * Fetches `plansConfig/catalog` from Firestore with 12h TTL & request deduplication.
 * Caches ONLY lightweight directory metadata (full plan day JSONs live permanently on device via planDownloadManager).
 */
export const fetchPlansCatalog = async ({ forceRefresh = false } = {}) => {
  const cached = getCachedPlansCatalogSnapshot();
  const isFresh = cached.fetchedAt > 0 && Date.now() - cached.fetchedAt < CACHE_TTL_MS;

  if (!forceRefresh && isFresh) {
    return { ...cached, fromCache: true };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return { ...cached, fromCache: true };
  }

  if (inflightFetch) return inflightFetch;

  inflightFetch = (async () => {
    try {
      const snap = await getDoc(doc(db, 'plansConfig', 'catalog'));
      if (snap.exists()) {
        const data = snap.data();
        const rawToStore = {
          ...data,
          fetchedAt: Date.now(),
          verifiedOnline: true,
        };
        saveCatalogSnapshot(rawToStore);
        return { ...normalizeCatalogPayload(rawToStore), fromCache: false };
      }
      return { ...cached, fromCache: true };
    } catch {
      return { ...cached, fromCache: true };
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
};
