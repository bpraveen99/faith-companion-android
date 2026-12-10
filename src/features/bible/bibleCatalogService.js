import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import BUNDLED_NKJV_META from './bundledBibleMeta.json';

const CATALOG_CACHE_KEY = 'fc_bible_catalog_cache_v1';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const CURRENT_APP_BUILD = 1;
const SUPPORTED_SCHEMA_VERSION = 1;

const R2_BASE = (import.meta.env.VITE_R2_PUBLIC_URL || '').replace(/\/+$/, '');

export const DEFAULT_TRANSLATIONS = [
  {
    id: 'nkjv',
    shortName: 'NKJV',
    name: 'New King James Version',
    language: 'en',
    languageLabel: 'English',
    latestVersion: BUNDLED_NKJV_META.bundledVersion,
    schemaVersion: BUNDLED_NKJV_META.schemaVersion,
    sizeBytes: BUNDLED_NKJV_META.sizeBytes,
    downloadSizeBytes: BUNDLED_NKJV_META.downloadSizeBytes,
    checksum: BUNDLED_NKJV_META.checksum,
    uncompressedChecksum: BUNDLED_NKJV_META.uncompressedChecksum,
    compression: 'gzip',
    downloadKey: `bible/nkjv/v${BUNDLED_NKJV_META.bundledVersion}/bible.json.gz`,
    downloadUrl: '',
    isAvailable: true,
    minAppBuild: 1,
  },
  {
    id: 'kjv',
    shortName: 'KJV',
    name: 'King James Version',
    language: 'en',
    languageLabel: 'English',
    latestVersion: 1,
    schemaVersion: 1,
    sizeBytes: 4362570,
    downloadSizeBytes: 1271757,
    checksum: 'ee57cb07e46f7898c458cbf7ccc1aafa1cd05e8a172eb10ea758b6feb8800888',
    uncompressedChecksum: 'a34680028d213226a00748eb68bc819cba4bc40af64ca8e6f634ba59719c7443',
    compression: 'gzip',
    downloadKey: 'bible/kjv/v1/bible.json.gz',
    downloadUrl: '',
    isAvailable: true,
    minAppBuild: 1,
  },
  {
    id: 'te-bsi',
    shortName: 'తెలుగు (BSI)',
    name: 'Telugu Bible (BSI)',
    language: 'te',
    languageLabel: 'Telugu',
    latestVersion: 1,
    schemaVersion: 1,
    sizeBytes: 10424697,
    downloadSizeBytes: 1708037,
    checksum: 'c2dcf60774b81554b8a980a831f528717deb54b560366123a67893cdcaeb7558',
    uncompressedChecksum: '7bfd17d346e0e3fd3cea8905cf1d4c789b4e1afd4ec0c2d7376ca2b0dfeebb98',
    compression: 'gzip',
    downloadKey: 'bible/te-bsi/v1/bible.json.gz',
    downloadUrl: '',
    isAvailable: true,
    minAppBuild: 1,
  },
];

let inflightFetch = null;

const normalizeTranslation = (item) => {
  if (!item || !item.id) return null;
  const langCode = item.languageCode || (item.language === 'Telugu' || item.language === 'te' ? 'te' : 'en');
  const rawUrl = item.downloadUrl || item.downloadKey || '';
  const resolvedUrl = /^https?:\/\//i.test(rawUrl)
    ? rawUrl
    : R2_BASE && rawUrl
      ? `${R2_BASE}/${rawUrl.replace(/^\/+/, '')}`
      : '';

  return {
    id: item.id,
    shortName: item.shortName || item.id.toUpperCase(),
    name: item.name || item.id,
    language: langCode,
    languageLabel: item.language && item.language.length > 2 ? item.language : langCode === 'te' ? 'Telugu' : 'English',
    latestVersion: Number(item.latestVersion || item.contentVersion || 1),
    schemaVersion: Number(item.schemaVersion || 1),
    sizeBytes: Number(item.uncompressedSizeBytes || item.sizeBytes || 4300000),
    downloadSizeBytes: Number(item.downloadSizeBytes || item.sizeBytes || 1400000),
    checksum: item.checksum || '',
    uncompressedChecksum: item.uncompressedChecksum || '',
    compression: item.compression || 'gzip',
    downloadUrl: resolvedUrl,
    downloadKey: item.downloadKey || rawUrl,
    isAvailable: item.isAvailable !== false,
    minAppBuild: Number(item.minAppBuild || 1),
    updatedAt: item.updatedAt || null,
  };
};

export const getCachedCatalogSnapshot = () => {
  try {
    const cached = JSON.parse(localStorage.getItem(CATALOG_CACHE_KEY));
    if (cached && Array.isArray(cached.translations) && cached.translations.length > 0) {
      return cached;
    }
  } catch {
    // Fallback below
  }
  return {
    catalogVersion: 1,
    fetchedAt: 0,
    verifiedOnline: false,
    translations: DEFAULT_TRANSLATIONS.map(normalizeTranslation),
  };
};

const saveCatalogSnapshot = (snapshot) => {
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Quota guard
  }
};

export const isTranslationCompatible = (tr) => {
  if (!tr) return false;
  return (tr.schemaVersion || 1) <= SUPPORTED_SCHEMA_VERSION && (tr.minAppBuild || 1) <= CURRENT_APP_BUILD;
};

export const isUpdateAvailable = (tr, installedEntry) => {
  if (!tr || !installedEntry) return false;
  if (!isTranslationCompatible(tr)) return false;
  return (tr.latestVersion || 1) > (installedEntry.version || 0);
};

export const resolveDownloadUrl = (tr) => {
  if (!tr) return '';
  if (tr.downloadUrl && /^https?:\/\//i.test(tr.downloadUrl)) return tr.downloadUrl;
  const rel = tr.downloadKey || `bible/${tr.id}/v${tr.latestVersion || 1}/bible.json.gz`;
  return R2_BASE ? `${R2_BASE}/${rel.replace(/^\/+/, '')}` : '';
};

/**
 * Fetches Bible catalog from Firestore `bibleConfig/catalog` (with 24h TTL & deduplication),
 * falling back cleanly to cached metadata when offline without marking failed fetches as fresh.
 */
export const fetchBibleCatalog = async ({ forceRefresh = false } = {}) => {
  const cached = getCachedCatalogSnapshot();
  const isFresh = cached.fetchedAt > 0 && Date.now() - cached.fetchedAt < CACHE_TTL_MS;

  if (!forceRefresh && isFresh) {
    return {
      ...cached,
      fromCache: true,
    };
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return {
      ...cached,
      fromCache: true,
      verifiedOnline: false,
      offline: true,
    };
  }

  if (inflightFetch && !forceRefresh) return inflightFetch;

  inflightFetch = (async () => {
    try {
      const docRef = doc(db, 'bibleConfig', 'catalog');
      const snap = await getDoc(docRef);

      if (snap.exists()) {
        const data = snap.data();
        const rawMap = data?.translations;
        const list = Array.isArray(rawMap)
          ? rawMap.map(normalizeTranslation).filter(Boolean)
          : rawMap && typeof rawMap === 'object'
            ? Object.values(rawMap).map(normalizeTranslation).filter(Boolean)
            : [];

        if (list.length > 0) {
          const snapshot = {
            catalogVersion: Number(data.catalogVersion || 1),
            fetchedAt: Date.now(),
            verifiedOnline: true,
            translations: list,
          };
          saveCatalogSnapshot(snapshot);
          return { ...snapshot, fromCache: false };
        }
      }

      // Optional fallback if only R2 manifest is populated before Firestore catalog is created
      if (R2_BASE) {
        const res = await fetch(`${R2_BASE}/bibles/manifest.json`, { cache: 'no-store' });
        if (res.ok) {
          const manifest = await res.json();
          const list = Array.isArray(manifest.translations)
            ? manifest.translations.map(normalizeTranslation).filter(Boolean)
            : [];
          if (list.length > 0) {
            const snapshot = {
              catalogVersion: Number(manifest.version || 1),
              fetchedAt: Date.now(),
              verifiedOnline: true,
              translations: list,
            };
            saveCatalogSnapshot(snapshot);
            return { ...snapshot, fromCache: false };
          }
        }
      }

      return {
        ...cached,
        fromCache: true,
        verifiedOnline: false,
      };
    } catch {
      return {
        ...cached,
        fromCache: true,
        verifiedOnline: false,
      };
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
};
