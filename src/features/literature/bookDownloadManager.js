import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';

const OFFLINE_BOOKS_KEY = 'fc_offline_books_v1';
const IDB_NAME = 'fc_literature_books_db_v1';
const IDB_STORE = 'book_bundles';
const MAX_DECOMPRESSED_BYTES = 16 * 1024 * 1024;
const R2_BASE = (import.meta.env.VITE_R2_PUBLIC_URL || 'https://pub-35706ce3e7154f6fb8085550acb8986f.r2.dev').replace(/\/+$/, '');

const isNative = () => {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
};

const normalizeKey = (key) => String(key || '').replace(/^\/+/, '').replace(/^public\//, '');

const buildAssetCandidates = (key, explicitUrl, preferLocal = false) => {
  const clean = normalizeKey(key);
  const urls = [];
  if (preferLocal) {
    if (clean) urls.push(`/${clean}`);
    if (explicitUrl) urls.push(explicitUrl);
    if (R2_BASE && clean) urls.push(`${R2_BASE}/${clean}`);
  } else {
    if (explicitUrl) urls.push(explicitUrl);
    if (R2_BASE && clean) urls.push(`${R2_BASE}/${clean}`);
    if (clean) urls.push(`/${clean}`);
  }
  return Array.from(new Set(urls.filter(Boolean)));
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

const gunzipBytes = async (compressedBytes) => {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Gzip decompression unsupported');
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
      throw new Error('Book bundle exceeded size cap');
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

const idbDelete = async (key) => {
  try {
    const db = await openIdb();
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
};

const idbListKeys = async (prefix) => {
  try {
    const db = await openIdb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      if (typeof store.getAllKeys === 'function' && typeof IDBKeyRange !== 'undefined') {
        const range = IDBKeyRange.bound(prefix, `${prefix}\uffff`);
        const req = store.getAllKeys(range);
        req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
        req.onerror = () => resolve([]);
      } else {
        const out = [];
        const req = store.openCursor();
        req.onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (!cursor) {
            resolve(out);
            return;
          }
          if (String(cursor.key).startsWith(prefix)) {
            out.push(cursor.key);
          }
          cursor.continue();
        };
        req.onerror = () => resolve(out);
      }
    });
  } catch {
    return [];
  }
};

/* ---------------- Registry ---------------- */
export const getOfflineBooksMap = () => {
  try {
    return JSON.parse(localStorage.getItem(OFFLINE_BOOKS_KEY)) || {};
  } catch {
    return {};
  }
};

const persistOfflineRegistry = (map) => {
  try {
    localStorage.setItem(OFFLINE_BOOKS_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
  return { ...map };
};

export const readOfflineBookBundle = async (bookId) => {
  if (!bookId) return null;
  if (isNative()) {
    try {
      const res = await Filesystem.readFile({
        path: `offline_books/${bookId}/bundle.json`,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      return JSON.parse(res.data);
    } catch {
      // fall through to IndexedDB
    }
  }
  return idbGet(bookId);
};

export const saveCachedBookManifest = async (bookId, manifest) => {
  if (!bookId || !manifest || !Array.isArray(manifest.chapters)) return;
  await idbSet(`toc:${bookId}`, {
    manifest,
    savedAt: Date.now(),
  });
};

export const readCachedBookManifest = async (bookId) => {
  if (!bookId) return null;
  const bundle = await readOfflineBookBundle(bookId);
  if (bundle?.manifest && Array.isArray(bundle.manifest.chapters)) {
    return bundle.manifest;
  }
  const entry = await idbGet(`toc:${bookId}`);
  return entry?.manifest && Array.isArray(entry.manifest.chapters) ? entry.manifest : null;
};

export const saveOfflineBookChapter = async (bookId, chapterNo, data) => {
  if (!bookId || !chapterNo || !data) return;
  const padded = String(chapterNo).padStart(3, '0');
  if (isNative()) {
    Filesystem.writeFile({
      path: `offline_books/${bookId}/chapters/${padded}.json`,
      data: JSON.stringify(data),
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true,
    }).catch(() => {});
  }
  await idbSet(`ch:${bookId}:${padded}`, data);
};

export const readOfflineBookChapter = async (bookId, chapterNo, expectedBuiltAt = '') => {
  if (!bookId || !chapterNo) return { exact: null, stale: null };
  const bundle = await readOfflineBookBundle(bookId);
  const fromBundle = bundle?.chapters?.[String(chapterNo)] || bundle?.chapters?.[chapterNo];
  if (fromBundle) {
    const stamped = bundle.builtAt ? { ...fromBundle, _builtAt: bundle.builtAt } : fromBundle;
    if (!expectedBuiltAt || !bundle.builtAt || bundle.builtAt === expectedBuiltAt) {
      return { exact: stamped, stale: null };
    }
    return { exact: null, stale: stamped };
  }

  const padded = String(chapterNo).padStart(3, '0');
  if (isNative()) {
    try {
      const res = await Filesystem.readFile({
        path: `offline_books/${bookId}/chapters/${padded}.json`,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      const cached = JSON.parse(res.data);
      if (!expectedBuiltAt || cached?._builtAt === expectedBuiltAt) {
        return { exact: cached, stale: null };
      }
      return { exact: null, stale: cached };
    } catch {
      // fall through to IndexedDB chapter cache
    }
  }

  const webCached = await idbGet(`ch:${bookId}:${padded}`);
  if (webCached) {
    if (!expectedBuiltAt || !webCached?._builtAt || webCached._builtAt === expectedBuiltAt) {
      return { exact: webCached, stale: null };
    }
    return { exact: null, stale: webCached };
  }

  return { exact: null, stale: null };
};

export const getCachedChapterNumbers = async (bookId, starterBookId = '') => {
  const nums = new Set();
  if (!bookId) return [];
  if (starterBookId && bookId === starterBookId) {
    nums.add(1);
  }

  const bundle = await readOfflineBookBundle(bookId);
  if (bundle?.chapters && typeof bundle.chapters === 'object') {
    Object.keys(bundle.chapters).forEach((k) => {
      const n = Number(k);
      if (Number.isFinite(n) && n > 0) nums.add(n);
    });
  }

  if (isNative()) {
    try {
      const dir = await Filesystem.readdir({
        path: `offline_books/${bookId}/chapters`,
        directory: Directory.Data,
      });
      (dir?.files || []).forEach((f) => {
        const name = typeof f === 'string' ? f : f?.name;
        const m = String(name || '').match(/^(\d+)\.json$/);
        if (m) nums.add(Number(m[1]));
      });
    } catch {
      // ignore missing chapter dir
    }
  }

  const idbKeys = await idbListKeys(`ch:${bookId}:`);
  idbKeys.forEach((k) => {
    const suffix = String(k).split(':').pop();
    const n = Number(suffix);
    if (Number.isFinite(n) && n > 0) nums.add(n);
  });

  return Array.from(nums).sort((a, b) => a - b);
};

/**
 * Downloads an entire book edition for offline reading.
 * Prefers the single-request gzip bundle (`bundle.json.gz`) with SHA-256 verification,
 * falling back cleanly to per-chapter JSON fetches if needed.
 */
export const downloadBookOffline = async (manifest, { onProgress } = {}) => {
  if (!manifest?.id) throw new Error('Invalid book manifest');
  const bookId = manifest.id;
  const preferLocal = Boolean(manifest._fromLocal);
  onProgress?.(5);

  const dlCandidates = buildAssetCandidates(
    manifest.downloadKey || `books/${bookId}/bundle.json.gz`,
    manifest.downloadUrl,
    preferLocal
  );

  for (const url of dlCandidates) {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) continue;
      onProgress?.(45);
      const buf = new Uint8Array(await res.arrayBuffer());
      if (manifest.checksum) {
        const digest = await computeSha256Hex(buf);
        if (digest && digest !== manifest.checksum) {
          throw new Error('Downloaded book bundle failed integrity check.');
        }
      }
      onProgress?.(70);
      const rawBytes = isGzipMagic(buf) ? await gunzipBytes(buf) : buf;
      const parsed = JSON.parse(new TextDecoder('utf-8').decode(rawBytes));
      if (!parsed || typeof parsed !== 'object' || !parsed.chapters) continue;

      if (isNative()) {
        await Filesystem.writeFile({
          path: `offline_books/${bookId}/bundle.json`,
          data: JSON.stringify(parsed),
          directory: Directory.Data,
          encoding: Encoding.UTF8,
          recursive: true,
        });
      }
      await idbSet(bookId, parsed);
      onProgress?.(100);

      const registry = getOfflineBooksMap();
      registry[bookId] = {
        savedAt: Date.now(),
        sizeBytes: Number(manifest.downloadSizeBytes || manifest.sizeBytes || buf.byteLength),
        builtAt: manifest.builtAt || parsed.builtAt || '',
      };
      return persistOfflineRegistry(registry);
    } catch {
      // Try next URL or fall back to individual chapter download below
    }
  }

  // Fallback: fetch each chapter JSON individually and assemble bundle
  const chapters = manifest.chapters || [];
  if (!chapters.length) throw new Error('Book has no chapters available.');
  const chapterPayloads = {};
  let done = 0;

  for (const ch of chapters) {
    const chKey = ch.key || `books/${bookId}/chapters/${String(ch.chapterNo).padStart(3, '0')}.json`;
    const urls = buildAssetCandidates(chKey, null, preferLocal);
    let chData = null;
    for (const u of urls) {
      try {
        const r = await fetch(u, { cache: 'no-store' });
        if (r.ok) {
          chData = await r.json();
          break;
        }
      } catch {
        // next url
      }
    }
    if (!chData) {
      throw new Error(`Unable to download Chapter ${ch.chapterNo}. Check your connection.`);
    }
    chapterPayloads[String(ch.chapterNo)] = chData;
    await saveOfflineBookChapter(
      bookId,
      ch.chapterNo,
      manifest.builtAt ? { ...chData, _builtAt: manifest.builtAt } : chData
    );
    done += 1;
    onProgress?.(Math.round((done / chapters.length) * 100));
  }

  const bundleObj = { schemaVersion: 1, builtAt: manifest.builtAt || '', manifest, chapters: chapterPayloads };
  if (isNative()) {
    await Filesystem.writeFile({
      path: `offline_books/${bookId}/bundle.json`,
      data: JSON.stringify(bundleObj),
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true,
    });
  }
  await idbSet(bookId, bundleObj);

  const registry = getOfflineBooksMap();
  registry[bookId] = {
    savedAt: Date.now(),
    sizeBytes: Number(manifest.downloadSizeBytes || manifest.sizeBytes || 0),
    builtAt: manifest.builtAt || '',
  };
  return persistOfflineRegistry(registry);
};

/**
 * Removes offline book files without touching reading progress, bookmarks, notes, or highlights.
 */
export const removeBookOffline = async (bookId) => {
  if (!bookId) return getOfflineBooksMap();
  if (isNative()) {
    try {
      await Filesystem.rmdir({
        path: `offline_books/${bookId}`,
        directory: Directory.Data,
        recursive: true,
      });
    } catch {
      // ignore missing folder
    }
  }
  await idbDelete(bookId);
  const registry = getOfflineBooksMap();
  delete registry[bookId];
  return persistOfflineRegistry(registry);
};
