import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import bundledTopicsData from './bundledTopicsData.json';
import { resolveTopicLocale } from './topicsCatalogService';

const INSTALLED_TOPICS_KEY = 'fc_topics_installed_v1';
const MAX_DECOMPRESSED_BYTES = 4 * 1024 * 1024;
const IDB_NAME = 'fc_topics_db_v1';
const IDB_STORE = 'topic_bundles';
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
      throw new Error('Topic file exceeded maximum allowed size.');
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

/* ---------------- Web IndexedDB Cache ---------------- */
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

/* ---------------- Installed Version Registry ---------------- */
const getInstalledMap = () => {
  try {
    return JSON.parse(localStorage.getItem(INSTALLED_TOPICS_KEY)) || {};
  } catch {
    return {};
  }
};

const saveInstalledMeta = (topicId, lang, version) => {
  const map = getInstalledMap();
  map[`${topicId}:${lang}`] = { version, savedAt: Date.now() };
  try {
    localStorage.setItem(INSTALLED_TOPICS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
};

const getNativePath = (topicId, lang, version) => `topics_cache/${topicId}/${lang}/v${version}.json`;

export const getBundledTopicPayload = (topicId, lang = 'en') => {
  return bundledTopicsData?.[lang]?.[topicId] || bundledTopicsData?.en?.[topicId] || null;
};

export const readCachedTopicPayload = async (topicId, lang = 'en') => {
  const cacheKey = `${topicId}:${lang}`;
  if (memoryCache.has(cacheKey)) return memoryCache.get(cacheKey);

  const meta = getInstalledMap()[cacheKey];
  if (isNative() && meta?.version) {
    try {
      const res = await Filesystem.readFile({
        path: getNativePath(topicId, lang, meta.version),
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      const parsed = JSON.parse(res.data);
      if (parsed?.passages?.length) {
        memoryCache.set(cacheKey, parsed);
        return parsed;
      }
    } catch {
      // fall through to IDB
    }
  }

  const fromIdb = await idbGet(cacheKey);
  if (fromIdb?.passages?.length) {
    memoryCache.set(cacheKey, fromIdb);
    return fromIdb;
  }

  const bundled = getBundledTopicPayload(topicId, lang);
  if (bundled) {
    memoryCache.set(cacheKey, bundled);
    return bundled;
  }

  return null;
};

const writeCachedTopicPayload = async (topicId, lang, version, payload) => {
  const cacheKey = `${topicId}:${lang}`;
  memoryCache.set(cacheKey, payload);
  await idbSet(cacheKey, payload);

  if (isNative()) {
    try {
      await Filesystem.writeFile({
        path: getNativePath(topicId, lang, version),
        data: JSON.stringify(payload),
        directory: Directory.Data,
        encoding: Encoding.UTF8,
        recursive: true,
      });
    } catch {
      // IndexedDB copy remains available in WebView
    }
  }
  saveInstalledMeta(topicId, lang, version);
};

export const getInstalledTopicVersion = (topicId, lang = 'en') => {
  const cachedVer = getInstalledMap()[`${topicId}:${lang}`]?.version || 0;
  const bundled = getBundledTopicPayload(topicId, lang);
  const bundledVer = Number(bundled?.version || 0);
  return Math.max(cachedVer, bundledVer);
};

/**
 * Ensures the localized topic bundle (`topic.id` + `lang`) is available offline on device.
 * - Uses bundled v1 or cached copy immediately whenever version >= latestVersion or offline.
 * - Downloads `topic.json.gz` from Cloudflare R2 when a newer version (v2+) or new OTA topic (#7+) exists.
 */
export const ensureTopicDownloaded = async (topic, preferredLang) => {
  if (!topic?.id) {
    throw new Error('Topic metadata is missing.');
  }

  const locale = resolveTopicLocale(topic, preferredLang);
  const lang = locale?.language || topic.defaultLanguage || 'en';
  const latestVersion = Number(locale?.latestVersion || topic.latestVersion || 1);
  const installedVersion = getInstalledTopicVersion(topic.id, lang);

  // 1. Offline / bundled / already up-to-date fast path
  const cached = await readCachedTopicPayload(topic.id, lang);
  if (cached && (installedVersion >= latestVersion || (typeof navigator !== 'undefined' && !navigator.onLine))) {
    return cached;
  }

  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    if (cached) return cached;
    throw new Error('Connect to the internet to load this topic.');
  }

  const dlKey = `${topic.id}:${lang}:v${latestVersion}`;
  if (activeDownloads.has(dlKey)) return activeDownloads.get(dlKey);

  const job = (async () => {
    const url = locale?.downloadUrl || topic.downloadUrl;
    if (!url) {
      if (cached) return cached;
      throw new Error('Download URL is not configured for this topic.');
    }

    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Could not load topic (HTTP ${res.status}).`);
    }

    const rawBytes = new Uint8Array(await res.arrayBuffer());
    let jsonBytes = rawBytes;
    if (isGzipMagic(rawBytes)) {
      if (locale?.checksum) {
        const gzSha = await computeSha256Hex(rawBytes);
        if (gzSha && gzSha !== locale.checksum) {
          throw new Error('Downloaded topic file failed integrity check.');
        }
      }
      jsonBytes = await gunzipBytesWithCap(rawBytes);
    }

    if (locale?.uncompressedChecksum) {
      const rawSha = await computeSha256Hex(jsonBytes);
      if (rawSha && rawSha !== locale.uncompressedChecksum) {
        throw new Error('Extracted topic content failed integrity check.');
      }
    }

    const text = new TextDecoder('utf-8').decode(jsonBytes);
    const parsed = JSON.parse(text);
    if (!parsed || !Array.isArray(parsed.passages) || parsed.passages.length === 0) {
      throw new Error('Invalid topic payload format.');
    }

    await writeCachedTopicPayload(topic.id, lang, latestVersion, parsed);
    return parsed;
  })();

  activeDownloads.set(dlKey, job);
  try {
    return await job;
  } catch (err) {
    // Graceful degradation: fall back to bundled v1 / previously cached version if network/R2 fetch fails
    if (cached) return cached;
    throw err;
  } finally {
    activeDownloads.delete(dlKey);
  }
};
