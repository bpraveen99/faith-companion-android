import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { resolvePlanLocale } from './plansCatalogService';

const INSTALLED_PLANS_KEY = 'fc_plans_installed_v1';
const MAX_DECOMPRESSED_BYTES = 8 * 1024 * 1024;
const IDB_NAME = 'fc_reading_plans_db_v1';
const IDB_STORE = 'plan_bundles';
const memoryCache = new Map();
const activeDownloads = new Map();

const isNative = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

const toHex = (buffer) =>
  Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

const computeSha256Hex = async (bytes) => {
  if (typeof crypto === 'undefined' || !crypto.subtle) return '';
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return toHex(digest);
};

const isGzipMagic = (bytes) => bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;

const gunzipBytesWithCap = async (compressedBytes) => {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Gzip decompression is not supported on this device.');
  }
  const ds = new DecompressionStream('gzip');
  const stream = new Blob([compressedBytes]).stream().pipeThrough(ds);
  const reader = stream.getReader();
  const chunks = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_DECOMPRESSED_BYTES) {
      await reader.cancel();
      throw new Error('Plan file exceeded maximum allowed size.');
    }
    chunks.push(value);
  }

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
};

/* ---------------- Web IndexedDB Fallback ---------------- */
const openIdb = () =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE)) {
        db.createObjectStore(IDB_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

const idbGet = async (key) => {
  try {
    const db = await openIdb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(key);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
};

const idbSet = async (key, val) => {
  try {
    const db = await openIdb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(val, key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore Web storage fallback failure
  }
};

/* ---------------- Version Pointer Registry ---------------- */
const getInstalledMap = () => {
  try {
    return JSON.parse(localStorage.getItem(INSTALLED_PLANS_KEY)) || {};
  } catch {
    return {};
  }
};

const saveInstalledMeta = (planId, lang, version) => {
  const map = getInstalledMap();
  map[`${planId}:${lang}`] = { version, savedAt: Date.now() };
  try {
    localStorage.setItem(INSTALLED_PLANS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
};

const getNativePath = (planId, lang, version) => `plans_cache/${planId}/${lang}/v${version}.json`;

export const readCachedPlanPayload = async (planId, lang = 'en') => {
  const cacheKey = `${planId}:${lang}`;
  if (memoryCache.has(cacheKey)) return memoryCache.get(cacheKey);

  const meta = getInstalledMap()[cacheKey];
  if (isNative() && meta?.version) {
    try {
      const res = await Filesystem.readFile({
        path: getNativePath(planId, lang, meta.version),
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      const parsed = JSON.parse(res.data);
      if (parsed?.days?.length) {
        memoryCache.set(cacheKey, parsed);
        return parsed;
      }
    } catch {
      // fall through to IDB
    }
  }

  const fromIdb = await idbGet(cacheKey);
  if (fromIdb?.days?.length) {
    memoryCache.set(cacheKey, fromIdb);
    return fromIdb;
  }

  return null;
};

const writeCachedPlanPayload = async (planId, lang, version, payload) => {
  const cacheKey = `${planId}:${lang}`;
  memoryCache.set(cacheKey, payload);
  await idbSet(cacheKey, payload);

  if (isNative()) {
    try {
      await Filesystem.writeFile({
        path: getNativePath(planId, lang, version),
        data: JSON.stringify(payload),
        directory: Directory.Data,
        encoding: Encoding.UTF8,
        recursive: true,
      });
    } catch {
      // IndexedDB copy remains available in WebView
    }
  }
  saveInstalledMeta(planId, lang, version);
};

export const getInstalledPlanVersion = (planId, lang = 'en') => {
  return getInstalledMap()[`${planId}:${lang}`]?.version || 0;
};

/**
 * Ensures the localized plan JSON (`planId` + `lang`) is available offline on device.
 * - Uses permanent offline cache whenever latestVersion matches or device is offline.
 * - Otherwise downloads `plan.json.gz` from Cloudflare R2, verifies SHA-256, decompresses & caches permanently.
 */
export const ensurePlanDownloaded = async (plan, preferredLang, { onProgress } = {}) => {
  const locale = resolvePlanLocale(plan, preferredLang);
  if (!plan?.id || !locale) {
    throw new Error('Plan metadata is missing.');
  }

  const lang = locale.language || 'en';
  const latestVersion = Number(locale.latestVersion || 1);
  const installedVersion = getInstalledPlanVersion(plan.id, lang);

  // 1. Offline or up-to-date fast path
  const cached = await readCachedPlanPayload(plan.id, lang);
  if (cached && (installedVersion >= latestVersion || (typeof navigator !== 'undefined' && !navigator.onLine))) {
    return cached;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Connect to the internet to download this reading plan.');
  }

  const dlKey = `${plan.id}:${lang}:v${latestVersion}`;
  if (activeDownloads.has(dlKey)) return activeDownloads.get(dlKey);

  const job = (async () => {
    const url = locale.downloadUrl;
    if (!url) {
      throw new Error('Download URL is not configured for this reading plan.');
    }

    onProgress?.(10);
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Could not download plan (HTTP ${res.status}).`);
    }

    const rawBytes = new Uint8Array(await res.arrayBuffer());
    onProgress?.(60);

    let jsonBytes = rawBytes;
    if (isGzipMagic(rawBytes)) {
      if (locale.checksum) {
        const gzSha = await computeSha256Hex(rawBytes);
        if (gzSha && gzSha !== locale.checksum) {
          throw new Error('Downloaded plan file failed integrity check.');
        }
      }
      jsonBytes = await gunzipBytesWithCap(rawBytes);
    }

    onProgress?.(85);
    if (locale.uncompressedChecksum) {
      const rawSha = await computeSha256Hex(jsonBytes);
      if (rawSha && rawSha !== locale.uncompressedChecksum) {
        throw new Error('Extracted plan content failed integrity check.');
      }
    }

    const text = new TextDecoder('utf-8').decode(jsonBytes);
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.days) || parsed.days.length === 0) {
      throw new Error('Invalid reading plan format.');
    }

    await writeCachedPlanPayload(plan.id, lang, latestVersion, parsed);
    onProgress?.(100);
    return parsed;
  })();

  activeDownloads.set(dlKey, job);
  try {
    return await job;
  } catch (err) {
    // If update download fails, fall back gracefully to existing older cached version if present
    if (cached) return cached;
    throw err;
  } finally {
    activeDownloads.delete(dlKey);
  }
};
