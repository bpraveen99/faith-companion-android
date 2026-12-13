/**
 * Dynamic Bible Topics & Promises catalog service:
 * - Syncs lightweight index `topicsConfig/catalog` from Firestore with 12-hour TTL & offline fallback.
 * - Keeps bundled 6 topics + local fallback covers (`/assets/topics/<id>.jpg`) + theme tokens + slim passage refs
 *   so Bible Topics remain 100% functional offline and backward-compatible with `findRelatedTopicId`.
 * - Full rich topic payloads (introduction, insights, reflections, prayer, related links) load via `topicDownloadManager.js`
 *   using bundled v1 fallbacks + Cloudflare R2 `.json.gz` OTA updates.
 */
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import bundledTopicsData from './bundledTopicsData.json';

const TOPICS_CACHE_KEY = 'fc_topics_catalog_v2';
const LEGACY_CACHE_KEY = 'fc_topics_catalog_v1';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000;
const FALLBACK_R2_BASE = 'https://pub-35706ce3e7154f6fb8085550acb8986f.r2.dev';
const R2_BASE = (import.meta.env.VITE_R2_PUBLIC_URL || FALLBACK_R2_BASE).replace(/\/+$/, '');

export const DEFAULT_TOPIC_THEMES = {
  peace: {
    deep: '#254B65',
    lightTint: '#E5EDF2',
    accent: '#4C7C9B',
    darkDeep: '#9ECAE6',
    darkTint: 'rgba(109, 153, 181, 0.16)',
    darkAccent: '#7EB2D4',
  },
  strength: {
    deep: '#62451F',
    lightTint: '#F5EBD8',
    accent: '#B8893A',
    darkDeep: '#F0C97E',
    darkTint: 'rgba(197, 154, 81, 0.16)',
    darkAccent: '#D8A955',
  },
  love: {
    deep: '#743E51',
    lightTint: '#F5E5EA',
    accent: '#B86A82',
    darkDeep: '#F0AEBF',
    darkTint: 'rgba(194, 128, 148, 0.16)',
    darkAccent: '#D88FA3',
  },
  guidance: {
    deep: '#305D49',
    lightTint: '#E4EFE8',
    accent: '#5A8B73',
    darkDeep: '#97CFB2',
    darkTint: 'rgba(114, 157, 130, 0.16)',
    darkAccent: '#78B696',
  },
  healing: {
    deep: '#50406F',
    lightTint: '#EEE8F6',
    accent: '#8E6FB8',
    darkDeep: '#C9B5EC',
    darkTint: 'rgba(165, 139, 199, 0.16)',
    darkAccent: '#A98CD8',
  },
  gratitude: {
    deep: '#71602F',
    lightTint: '#F7F0DE',
    accent: '#AF9243',
    darkDeep: '#EBD38A',
    darkTint: 'rgba(197, 172, 100, 0.16)',
    darkAccent: '#CFB56A',
  },
};

const BUNDLED_TOPIC_META = [
  { id: 'peace', category: 'Emotions', featuredOrder: 1, sortOrder: 1 },
  { id: 'strength', category: 'Faith & Growth', featuredOrder: 2, sortOrder: 2 },
  { id: 'love', category: 'Knowing God', featuredOrder: 3, sortOrder: 3 },
  { id: 'guidance', category: 'Daily Life', featuredOrder: 4, sortOrder: 4 },
  { id: 'healing', category: 'Difficult Seasons', featuredOrder: 5, sortOrder: 5 },
  { id: 'gratitude', category: 'Worship', featuredOrder: 6, sortOrder: 6 },
];

export const DEFAULT_TOPICS_CATALOG = {
  catalogVersion: 1,
  schemaVersion: 1,
  supportedLanguages: [{ code: 'en', label: 'English' }],
  categories: [
    'Emotions',
    'Faith & Growth',
    'Knowing God',
    'Daily Life',
    'Difficult Seasons',
    'Worship',
    'Prayer',
    'Christian Living',
  ],
  topics: BUNDLED_TOPIC_META.map((meta) => {
    const payload = bundledTopicsData?.en?.[meta.id] || {};
    const theme = DEFAULT_TOPIC_THEMES[meta.id] || DEFAULT_TOPIC_THEMES.peace;
    const dlKey = `topics/${meta.id}/en/v1/topic.json.gz`;
    return {
      id: meta.id,
      category: meta.category,
      featuredOrder: meta.featuredOrder,
      sortOrder: meta.sortOrder,
      active: true,
      defaultLanguage: 'en',
      availableLanguages: ['en'],
      coverKey: `topics/covers/${meta.id}.jpg`,
      accent: theme.accent,
      theme,
      shortTitle: payload.shortTitle || meta.id,
      title: payload.title || meta.id,
      subtitle: payload.subtitle || '',
      keywords: payload.keywords || [],
      passageCount: (payload.passages || []).length,
      latestVersion: Number(payload.version || 1),
      downloadKey: dlKey,
      downloadUrl: `${R2_BASE}/${dlKey}`,
      verses: (payload.passages || []).map((p) => ({
        ref: p.ref,
        jumpRef: p.jumpRef,
        text: p.text,
      })),
      locales: {
        en: {
          language: 'en',
          languageLabel: 'English',
          latestVersion: Number(payload.version || 1),
          schemaVersion: 1,
          shortTitle: payload.shortTitle || meta.id,
          title: payload.title || meta.id,
          subtitle: payload.subtitle || '',
          keywords: payload.keywords || [],
          passageCount: (payload.passages || []).length,
          downloadKey: dlKey,
          downloadUrl: `${R2_BASE}/${dlKey}`,
        },
      },
    };
  }),
};

let inflightFetch = null;

const resolveR2Url = (rawUrl, key) => {
  const raw = String(rawUrl || '').trim();
  if (/^https?:\/\//i.test(raw)) return raw;
  if (R2_BASE && key) return `${R2_BASE}/${String(key).replace(/^\/+/, '')}`;
  return '';
};

const normalizeTheme = (id, rawTheme, fallbackAccent) => {
  const base = DEFAULT_TOPIC_THEMES[id] || DEFAULT_TOPIC_THEMES.peace;
  const accent = rawTheme?.accent || fallbackAccent || base.accent;
  return {
    deep: rawTheme?.deep || base.deep,
    lightTint: rawTheme?.lightTint || base.lightTint,
    accent,
    darkDeep: rawTheme?.darkDeep || base.darkDeep,
    darkTint: rawTheme?.darkTint || base.darkTint,
    darkAccent: rawTheme?.darkAccent || base.darkAccent,
  };
};

const normalizeTopic = (item, idx = 0) => {
  if (!item || !item.id || item.active === false) return null;
  const id = String(item.id).trim();
  const availableLanguages =
    Array.isArray(item.availableLanguages) && item.availableLanguages.length > 0
      ? item.availableLanguages
      : item.locales
        ? Object.keys(item.locales)
        : [item.defaultLanguage || 'en'];
  const defaultLanguage = item.defaultLanguage || availableLanguages[0] || 'en';

  const normalizedLocales = {};
  for (const langCode of availableLanguages) {
    const rawLoc = item.locales?.[langCode] || {};
    const ver = Number(rawLoc.latestVersion || item.latestVersion || 1);
    const dlKey = rawLoc.downloadKey || item.downloadKey || `topics/${id}/${langCode}/v${ver}/topic.json.gz`;
    normalizedLocales[langCode] = {
      ...rawLoc,
      language: langCode,
      languageLabel: rawLoc.languageLabel || (langCode === 'te' ? 'తెలుగు' : 'English'),
      latestVersion: ver,
      schemaVersion: Number(rawLoc.schemaVersion || item.schemaVersion || 1),
      shortTitle: rawLoc.shortTitle || item.shortTitle || item.title || id,
      title: rawLoc.title || item.title || item.shortTitle || id,
      subtitle: rawLoc.subtitle || item.subtitle || item.description || '',
      keywords: Array.isArray(rawLoc.keywords) ? rawLoc.keywords : item.keywords || [],
      passageCount: Number(rawLoc.passageCount ?? item.passageCount ?? 0),
      downloadKey: dlKey,
      downloadUrl: resolveR2Url(rawLoc.downloadUrl || item.downloadUrl, dlKey),
      downloadSizeBytes: Number(rawLoc.downloadSizeBytes || item.downloadSizeBytes || 0),
      uncompressedSizeBytes: Number(rawLoc.uncompressedSizeBytes || item.uncompressedSizeBytes || 0),
      checksum: rawLoc.checksum || item.checksum || '',
      uncompressedChecksum: rawLoc.uncompressedChecksum || item.uncompressedChecksum || '',
      compression: rawLoc.compression || item.compression || 'gzip',
    };
  }

  const defLoc = normalizedLocales[defaultLanguage] || Object.values(normalizedLocales)[0];
  const verses = Array.isArray(item.verses)
    ? item.verses.filter((v) => v?.ref && v?.jumpRef)
    : bundledTopicsData?.en?.[id]?.passages?.map((p) => ({ ref: p.ref, jumpRef: p.jumpRef })) || [];
  const localCoverFallback = `/assets/topics/${id}.jpg`;
  const theme = normalizeTheme(id, item.theme, item.accent);

  return {
    id,
    shortTitle: item.shortTitle || defLoc?.shortTitle || id,
    title: item.title || defLoc?.title || id,
    subtitle: item.subtitle || item.description || defLoc?.subtitle || '',
    category: item.category || 'Faith & Growth',
    keywords: Array.isArray(item.keywords) ? item.keywords : defLoc?.keywords || [],
    accent: theme.accent,
    theme,
    featuredOrder:
      item.featuredOrder !== undefined && item.featuredOrder !== null ? Number(item.featuredOrder) : null,
    sortOrder: Number(item.sortOrder ?? idx + 1),
    active: item.active !== false,
    defaultLanguage,
    availableLanguages,
    passageCount: Number(item.passageCount ?? defLoc?.passageCount ?? verses.length),
    latestVersion: Number(item.latestVersion || defLoc?.latestVersion || 1),
    downloadKey: item.downloadKey || defLoc?.downloadKey,
    downloadUrl: resolveR2Url(item.downloadUrl || defLoc?.downloadUrl, item.downloadKey || defLoc?.downloadKey),
    locales: normalizedLocales,
    coverKey: item.coverKey || `topics/covers/${id}.jpg`,
    coverUrl: resolveR2Url(item.coverUrl, item.coverKey || `topics/covers/${id}.jpg`) || localCoverFallback,
    localCoverFallback,
    verses,
  };
};

export const resolveTopicLocale = (topic, preferredLang) => {
  if (!topic) return null;
  const lang = preferredLang && topic.locales?.[preferredLang] ? preferredLang : topic.defaultLanguage || 'en';
  return topic.locales?.[lang] || Object.values(topic.locales || {})[0] || null;
};

const normalizeTopicsCatalog = (raw) => {
  const rawTopics = Array.isArray(raw?.topics) ? raw.topics : Object.values(raw?.topics || {});
  const topics = rawTopics
    .map((t, idx) => normalizeTopic(t, idx))
    .filter(Boolean)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const nonEmptyCategories = [];
  const presentCats = new Set(topics.map((t) => t.category));
  const preferredOrder = Array.isArray(raw?.categories) ? raw.categories : DEFAULT_TOPICS_CATALOG.categories;
  preferredOrder.forEach((c) => {
    if (presentCats.has(c) && !nonEmptyCategories.includes(c)) nonEmptyCategories.push(c);
  });
  topics.forEach((t) => {
    if (t.category && !nonEmptyCategories.includes(t.category)) nonEmptyCategories.push(t.category);
  });

  const featuredTopics = topics
    .filter((t) => t.featuredOrder !== null && !Number.isNaN(t.featuredOrder))
    .sort((a, b) => a.featuredOrder - b.featuredOrder)
    .slice(0, 6);

  return {
    catalogVersion: Number(raw?.catalogVersion || 1),
    schemaVersion: Number(raw?.schemaVersion || 1),
    fetchedAt: Number(raw?.fetchedAt || 0),
    supportedLanguages: Array.isArray(raw?.supportedLanguages)
      ? raw.supportedLanguages
      : DEFAULT_TOPICS_CATALOG.supportedLanguages,
    categories: nonEmptyCategories,
    topics,
    featuredTopics: featuredTopics.length > 0 ? featuredTopics : topics.slice(0, 6),
  };
};

export const getCachedTopicsCatalogSnapshot = () => {
  try {
    const raw = localStorage.getItem(TOPICS_CACHE_KEY) || localStorage.getItem(LEGACY_CACHE_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && parsed.topics) {
      return normalizeTopicsCatalog(parsed);
    }
  } catch {
    // Fallback below
  }
  return normalizeTopicsCatalog(DEFAULT_TOPICS_CATALOG);
};

const saveTopicsSnapshot = (rawDoc) => {
  try {
    localStorage.setItem(TOPICS_CACHE_KEY, JSON.stringify(rawDoc));
  } catch {
    // Ignore quota errors
  }
};

/**
 * Fetches `topicsConfig/catalog` from Firestore with 12h TTL & request deduplication.
 */
export const fetchTopicsCatalog = async ({ forceRefresh = false } = {}) => {
  const cached = getCachedTopicsCatalogSnapshot();
  const isFresh = cached.fetchedAt > 0 && Date.now() - cached.fetchedAt < CACHE_TTL_MS;

  if (!forceRefresh && isFresh) {
    return { ...cached, fromCache: true };
  }

  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ...cached, fromCache: true };
  }

  if (inflightFetch) return inflightFetch;

  inflightFetch = (async () => {
    try {
      const snap = await getDoc(doc(db, 'topicsConfig', 'catalog'));
      if (snap.exists()) {
        const rawToStore = {
          ...snap.data(),
          fetchedAt: Date.now(),
        };
        saveTopicsSnapshot(rawToStore);
        return { ...normalizeTopicsCatalog(rawToStore), fromCache: false };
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

/**
 * Finds the best matching topic ID for a Scripture passage (used by BibleTab VerseExportSheet).
 */
export const findRelatedTopicId = (osis, chapter, verses = []) => {
  if (!osis || !chapter) return null;
  const catalog = getCachedTopicsCatalogSnapshot();
  const verseSet = new Set((verses || []).map((v) => Number(v)));

  for (const topic of catalog.topics) {
    for (const entry of topic.verses || []) {
      const m = String(entry.jumpRef || '').match(/^([1-3]?[A-Z]+)\s+(\d+)(?::(\d+))?/i);
      if (!m) continue;
      const [, eOsis, eCh, eV] = m;
      if (eOsis.toUpperCase() === osis.toUpperCase() && Number(eCh) === Number(chapter)) {
        if (!eV || verseSet.size === 0 || verseSet.has(Number(eV))) {
          return topic.id;
        }
      }
    }
  }

  for (const topic of catalog.topics) {
    for (const entry of topic.verses || []) {
      const m = String(entry.jumpRef || '').match(/^([1-3]?[A-Z]+)/i);
      if (m && m[1].toUpperCase() === osis.toUpperCase()) {
        return topic.id;
      }
    }
  }
  return null;
};
