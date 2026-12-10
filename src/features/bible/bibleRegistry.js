import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import BUNDLED_NKJV_META from './bundledBibleMeta.json';

const REGISTRY_REL_PATH = 'bible/installed-versions.json';
const LEGACY_INSTALLED_KEY = 'fc_bible_installed_v1';
const DB_NAME = 'fc_bible_offline_db_v1';
const STORE_NAME = 'books';

let registryPromise = null;

const openWebDb = () =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });

const idbGet = async (key) => {
  const db = await openWebDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
};

const idbPutBatch = async (entries) => {
  const db = await openWebDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    for (const [k, v] of entries) {
      store.put(v, k);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
};

const idbDeletePrefix = async (prefix) => {
  try {
    const db = await openWebDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.openCursor();
      req.onsuccess = () => {
        const cursor = req.result;
        if (!cursor) return;
        if (String(cursor.key).startsWith(prefix)) {
          cursor.delete();
        }
        cursor.continue();
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB cleanup issues
  }
};

const readMirror = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(LEGACY_INSTALLED_KEY));
    if (parsed && typeof parsed === 'object') return parsed;
  } catch {
    // Empty
  }
  return {};
};

const writeMirror = (installedMap) => {
  try {
    localStorage.setItem(LEGACY_INSTALLED_KEY, JSON.stringify(installedMap || {}));
  } catch {
    // Storage quota guard
  }
};

export const getBundledDefaultEntry = () => ({
  translationId: BUNDLED_NKJV_META.translationId,
  version: BUNDLED_NKJV_META.bundledVersion,
  schemaVersion: BUNDLED_NKJV_META.schemaVersion,
  source: 'bundled',
  protected: true,
  path: BUNDLED_NKJV_META.bundledPathPrefix,
  sizeBytes: BUNDLED_NKJV_META.sizeBytes,
  downloadSizeBytes: BUNDLED_NKJV_META.downloadSizeBytes,
  checksum: BUNDLED_NKJV_META.checksum,
  bookCount: BUNDLED_NKJV_META.bookCount,
  installedAt: 0,
});

const readNativeRegistryFile = async () => {
  try {
    const res = await Filesystem.readFile({
      path: REGISTRY_REL_PATH,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    const parsed = JSON.parse(res.data);
    if (parsed && typeof parsed === 'object' && parsed.installedTranslations) {
      return parsed;
    }
  } catch {
    // Not written yet
  }
  return null;
};

const writeNativeRegistryFile = async (registryObj) => {
  if (!Capacitor.isNativePlatform()) return;
  await Filesystem.writeFile({
    path: REGISTRY_REL_PATH,
    data: JSON.stringify(registryObj),
    directory: Directory.Data,
    encoding: Encoding.UTF8,
    recursive: true,
  });
};

const verifyNativeBookExists = async (translationId, version, osis) => {
  try {
    await Filesystem.readFile({
      path: `bible/${translationId}/v${version}/books/${osis}.json`,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    return true;
  } catch {
    return false;
  }
};

const cleanupAbandonedTempNative = async () => {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await Filesystem.rmdir({
      path: 'bible/temp',
      directory: Directory.Data,
      recursive: true,
    });
  } catch {
    // No temp directory present
  }
};

/**
 * Synchronous installed map read used for instant UI hydration (mirrored cleanly on reconcile/commit).
 */
export const getInstalledRegistrySync = () => {
  const mirror = readMirror();
  if (!mirror.nkjv) {
    return { nkjv: getBundledDefaultEntry(), ...mirror };
  }
  return mirror;
};

/**
 * Reconciles persistent registry, removes temp leftovers, migrates valid legacy entries,
 * and ensures bundled NKJV (or a newer valid downloaded NKJV) is always present.
 */
export const reconcileBibleRegistry = async () => {
  if (registryPromise) return registryPromise;

  registryPromise = (async () => {
    await cleanupAbandonedTempNative();

    const mirror = readMirror();
    const nativeDoc = Capacitor.isNativePlatform() ? await readNativeRegistryFile() : null;
    const rawMap = nativeDoc?.installedTranslations || mirror || {};
    const nextMap = {};

    for (const [id, entry] of Object.entries(rawMap)) {
      if (!entry || typeof entry !== 'object') continue;
      // Legacy unversioned entries from older builds without valid version/files should not be trusted blindly
      if (!entry.version && entry.source !== 'bundled') {
        if (Capacitor.isNativePlatform()) {
          try {
            await Filesystem.readFile({
              path: `offline_bibles/${id}/books/GEN.json`,
              directory: Directory.Data,
              encoding: Encoding.UTF8,
            });
            nextMap[id] = {
              translationId: id,
              version: 1,
              schemaVersion: 1,
              source: 'legacy',
              protected: false,
              path: `offline_bibles/${id}/books`,
              installedAt: entry.downloadedAt || Date.now(),
            };
          } catch {
            // Skip stale ghost record
          }
        }
        continue;
      }

      if (entry.source === 'downloaded' && Capacitor.isNativePlatform()) {
        const hasGen = await verifyNativeBookExists(id, entry.version, 'GEN');
        const hasRev = await verifyNativeBookExists(id, entry.version, 'REV');
        if (!hasGen || !hasRev) continue;
      }

      nextMap[id] = entry;
    }

    // Reconcile bundled NKJV vs any downloaded NKJV update
    const bundledDefault = getBundledDefaultEntry();
    const currentNkjv = nextMap.nkjv;
    if (!currentNkjv || currentNkjv.source === 'bundled' || (currentNkjv.version || 0) <= bundledDefault.version) {
      nextMap.nkjv = bundledDefault;
    } else {
      nextMap.nkjv = { ...currentNkjv, protected: true };
    }

    writeMirror(nextMap);
    if (Capacitor.isNativePlatform()) {
      await writeNativeRegistryFile({
        schemaVersion: 1,
        updatedAt: Date.now(),
        installedTranslations: nextMap,
      }).catch(() => {});
    }

    window.dispatchEvent(new CustomEvent('app:bible_registry_updated', { detail: nextMap }));
    return nextMap;
  })();

  return registryPromise;
};

/**
 * Reads a split book JSON from versioned persistent storage (Filesystem on native, IndexedDB on Web).
 */
export const readVersionedBookFile = async (translationId, entry, osis) => {
  if (!entry) return null;

  if (entry.source === 'bundled') {
    try {
      const res = await fetch(`${entry.path || './bibles/nkjv/books'}/${osis}.json`);
      if (res.ok) return await res.json();
    } catch {
      // Fallback below
    }
    return null;
  }

  if (entry.source === 'legacy') {
    if (Capacitor.isNativePlatform()) {
      try {
        const res = await Filesystem.readFile({
          path: `offline_bibles/${translationId}/books/${osis}.json`,
          directory: Directory.Data,
          encoding: Encoding.UTF8,
        });
        return JSON.parse(res.data);
      } catch {
        return null;
      }
    }
    return null;
  }

  // source === 'downloaded'
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await Filesystem.readFile({
        path: `bible/${translationId}/v${entry.version}/books/${osis}.json`,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      return JSON.parse(res.data);
    } catch {
      return null;
    }
  }

  try {
    return await idbGet(`${translationId}:v${entry.version}:${osis}`);
  } catch {
    return null;
  }
};

/**
 * Writes all 66 validated split book files for a new downloaded version before registry activation.
 */
export const stageVersionedBookFiles = async (translationId, version, booksMap, onWriteProgress) => {
  const entries = Object.entries(booksMap || {});
  if (entries.length === 0) throw new Error('Empty Bible books payload');

  if (Capacitor.isNativePlatform()) {
    const chunkSize = 10;
    let done = 0;
    for (let i = 0; i < entries.length; i += chunkSize) {
      const slice = entries.slice(i, i + chunkSize);
      await Promise.all(
        slice.map(([osis, bookObj]) =>
          Filesystem.writeFile({
            path: `bible/${translationId}/v${version}/books/${osis}.json`,
            data: JSON.stringify({
              translationId,
              contentVersion: version,
              schemaVersion: 1,
              osis,
              bookNumber: bookObj.bookNumber,
              name: bookObj.name,
              englishName: bookObj.englishName,
              chapters: bookObj.chapters,
            }),
            directory: Directory.Data,
            encoding: Encoding.UTF8,
            recursive: true,
          })
        )
      );
      done += slice.length;
      onWriteProgress?.(done / entries.length);
    }
    return `bible/${translationId}/v${version}/books`;
  }

  const batch = entries.map(([osis, bookObj]) => [
    `${translationId}:v${version}:${osis}`,
    {
      translationId,
      contentVersion: version,
      schemaVersion: 1,
      osis,
      bookNumber: bookObj.bookNumber,
      name: bookObj.name,
      englishName: bookObj.englishName,
      chapters: bookObj.chapters,
    },
  ]);
  await idbPutBatch(batch);
  onWriteProgress?.(1);
  return `idb://${translationId}/v${version}`;
};

export const commitInstalledVersion = async (newEntry) => {
  const current = { ...getInstalledRegistrySync() };
  const prevEntry = current[newEntry.translationId];

  current[newEntry.translationId] = {
    ...newEntry,
    protected: newEntry.translationId === 'nkjv',
    activatedAt: Date.now(),
  };

  writeMirror(current);
  if (Capacitor.isNativePlatform()) {
    await writeNativeRegistryFile({
      schemaVersion: 1,
      updatedAt: Date.now(),
      installedTranslations: current,
    });
  }
  registryPromise = Promise.resolve({ ...current });

  // Clean up previous version files only after the new pointer is safely committed
  if (prevEntry && prevEntry.source === 'downloaded' && prevEntry.version !== newEntry.version) {
    if (Capacitor.isNativePlatform()) {
      Filesystem.rmdir({
        path: `bible/${newEntry.translationId}/v${prevEntry.version}`,
        directory: Directory.Data,
        recursive: true,
      }).catch(() => {});
    } else {
      idbDeletePrefix(`${newEntry.translationId}:v${prevEntry.version}:`);
    }
  }

  window.dispatchEvent(new CustomEvent('app:bible_registry_updated', { detail: current }));
  return current;
};

export const removeInstalledVersion = async (translationId) => {
  const current = { ...getInstalledRegistrySync() };
  const prevEntry = current[translationId];

  if (translationId === 'nkjv') {
    // Bundled NKJV cannot be deleted; if a downloaded update existed, revert cleanly to bundled NKJV
    if (prevEntry?.source === 'downloaded') {
      if (Capacitor.isNativePlatform()) {
        await Filesystem.rmdir({
          path: `bible/nkjv/v${prevEntry.version}`,
          directory: Directory.Data,
          recursive: true,
        }).catch(() => {});
      } else {
        await idbDeletePrefix(`nkjv:v${prevEntry.version}:`);
      }
      current.nkjv = getBundledDefaultEntry();
      writeMirror(current);
      if (Capacitor.isNativePlatform()) {
        await writeNativeRegistryFile({
          schemaVersion: 1,
          updatedAt: Date.now(),
          installedTranslations: current,
        });
      }
      registryPromise = Promise.resolve({ ...current });
      window.dispatchEvent(new CustomEvent('app:bible_registry_updated', { detail: current }));
    }
    return current;
  }

  delete current[translationId];
  writeMirror(current);
  if (Capacitor.isNativePlatform()) {
    await writeNativeRegistryFile({
      schemaVersion: 1,
      updatedAt: Date.now(),
      installedTranslations: current,
    });
    await Filesystem.rmdir({
      path: `bible/${translationId}`,
      directory: Directory.Data,
      recursive: true,
    }).catch(() => {});
    await Filesystem.rmdir({
      path: `offline_bibles/${translationId}`,
      directory: Directory.Data,
      recursive: true,
    }).catch(() => {});
  } else {
    await idbDeletePrefix(`${translationId}:`);
  }
  registryPromise = Promise.resolve({ ...current });

  window.dispatchEvent(new CustomEvent('app:bible_registry_updated', { detail: current }));
  return current;
};
