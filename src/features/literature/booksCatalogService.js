import { doc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';
import starterManifest from './starterManifest.json';

const CATALOG_CACHE_KEY = 'fc_books_catalog_cache_v1';
const CACHE_TTL_MS = 12 * 60 * 60 * 1000; // 12h remote refresh TTL
const FALLBACK_R2_BASE = 'https://pub-35706ce3e7154f6fb8085550acb8986f.r2.dev';
const R2_BASE = (import.meta.env.VITE_R2_PUBLIC_URL || FALLBACK_R2_BASE).replace(/\/+$/, '');

let inflightFetch = null;

const normalizeKey = (key) => String(key || '').replace(/^\/+/, '').replace(/^public\//, '');

const resolveR2Url = (explicitUrl, fallbackKey) => {
  if (explicitUrl && /^https?:\/\//i.test(explicitUrl)) return explicitUrl;
  const cleanKey = normalizeKey(fallbackKey);
  return cleanKey ? `${R2_BASE}/${cleanKey}` : '';
};

const normalizeBook = (raw, fromLocal = false) => {
  if (!raw || !raw.id || raw.published === false) return null;
  const coverKey = normalizeKey(raw.coverKey || `books/${raw.id}/cover.webp`);
  const thumbKey = normalizeKey(raw.thumbKey || `books/${raw.id}/thumb.webp`);
  const manifestKey = normalizeKey(raw.manifestKey || `books/${raw.id}/manifest.json`);
  const downloadKey = normalizeKey(raw.downloadKey || `books/${raw.id}/bundle.json.gz`);

  return {
    ...raw,
    workId: raw.workId || raw.id,
    language: String(raw.language || 'en').toLowerCase(),
    coverKey,
    thumbKey,
    manifestKey,
    downloadKey,
    coverUrl: resolveR2Url(raw.coverUrl, coverKey),
    thumbUrl: resolveR2Url(raw.thumbUrl, thumbKey),
    manifestUrl: resolveR2Url(raw.manifestUrl, manifestKey),
    downloadUrl: resolveR2Url(raw.downloadUrl, downloadKey),
    _fromLocal: fromLocal,
  };
};

const normalizeCatalogPayload = (raw, { fromLocal = false } = {}) => {
  const rawBooks = Array.isArray(raw?.books)
    ? raw.books
    : Object.values(raw?.books || {});
  const books = rawBooks
    .map((b) => normalizeBook(b, fromLocal))
    .filter(Boolean);

  const categories = Array.isArray(raw?.categories) && raw.categories.length > 0
    ? raw.categories
    : Array.from(new Set(books.map((b) => b.category).filter(Boolean)));

  const langMap = new Map();
  for (const b of books) {
    if (b.language && !langMap.has(b.language)) {
      langMap.set(b.language, b.languageLabel || b.language.toUpperCase());
    }
  }
  const supportedLanguages = Array.isArray(raw?.supportedLanguages) && raw.supportedLanguages.length > 0
    ? raw.supportedLanguages
    : Array.from(langMap.entries()).map(([code, label]) => ({ code, label }));

  const featuredWorkIds = Array.isArray(raw?.featuredWorkIds) && raw.featuredWorkIds.length > 0
    ? raw.featuredWorkIds
    : Array.from(new Set(books.filter((b) => b.featured).map((b) => b.workId)));

  return {
    catalogVersion: Number(raw?.catalogVersion || 1),
    schemaVersion: Number(raw?.schemaVersion || 1),
    fetchedAt: Number(raw?.fetchedAt || 0),
    verifiedOnline: Boolean(raw?.verifiedOnline),
    generatedAt: raw?.generatedAt || null,
    categories,
    supportedLanguages,
    featuredWorkIds,
    books,
  };
};

export const getCachedBooksCatalogSnapshot = () => {
  try {
    const cached = JSON.parse(localStorage.getItem(CATALOG_CACHE_KEY));
    if (cached && cached.books) {
      return normalizeCatalogPayload(cached);
    }
  } catch {
    // fallback below
  }
  return normalizeCatalogPayload({
    catalogVersion: 1,
    schemaVersion: 1,
    books: [starterManifest],
  }, { fromLocal: true });
};

const saveCatalogSnapshot = (rawDoc) => {
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(rawDoc));
  } catch {
    // ignore storage quota errors
  }
};

const fetchJsonSafe = async (url) => {
  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (res.ok) return await res.json();
  } catch {
    // ignore
  }
  return null;
};

/**
 * Fetches `booksConfig/catalog` from Firestore (with 12h TTL cache),
 * falling back cleanly to local `/books/catalog.json` or `${R2_BASE}/books/catalog.json`.
 */
export const fetchRemoteBooksCatalog = async ({ forceRefresh = false } = {}) => {
  const cached = getCachedBooksCatalogSnapshot();
  const isFresh = cached.fetchedAt > 0 && Date.now() - cached.fetchedAt < CACHE_TTL_MS;

  if (!forceRefresh && isFresh && cached.books.length > 0) {
    return { ...cached, fromCache: true };
  }

  if (inflightFetch) return inflightFetch;

  inflightFetch = (async () => {
    try {
      const online = typeof navigator === 'undefined' || navigator.onLine !== false;
      if (online) {
        try {
          const snap = await getDoc(doc(db, 'booksConfig', 'catalog'));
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
        } catch {
          // Firestore doc may not exist or rules pending; fall back to R2/local catalog.json
        }

        const r2Catalog = await fetchJsonSafe(`${R2_BASE}/books/catalog.json`);
        if (r2Catalog?.books?.length) {
          const rawToStore = { ...r2Catalog, fetchedAt: Date.now(), verifiedOnline: true };
          saveCatalogSnapshot(rawToStore);
          return { ...normalizeCatalogPayload(rawToStore), fromCache: false };
        }
      }

      const localCatalog = await fetchJsonSafe('/books/catalog.json');
      if (localCatalog?.books?.length) {
        return { ...normalizeCatalogPayload(localCatalog, { fromLocal: true }), fromCache: true };
      }

      return { ...cached, fromCache: true };
    } finally {
      inflightFetch = null;
    }
  })();

  return inflightFetch;
};
