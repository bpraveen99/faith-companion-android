import { stageVersionedBookFiles, commitInstalledVersion } from './bibleRegistry';
import { resolveDownloadUrl } from './bibleCatalogService';

const MAX_DECOMPRESSED_BYTES = 25 * 1024 * 1024;
const REQUIRED_BOOKS_MIN = 66;
const activeDownloads = new Map();

const toHex = (buffer) =>
  Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

const computeSha256Hex = async (bytes) => {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    throw new Error('SHA-256 verification unavailable in this environment.');
  }
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return toHex(digest);
};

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
      throw new Error('Downloaded archive exceeded safety size limit.');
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

const isGzipMagic = (bytes) => bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;

const validateBibleBundlePayload = (payload, translationMeta) => {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Invalid Bible package format.');
  }
  if (payload.translationId && payload.translationId !== translationMeta.id) {
    throw new Error('Translation ID mismatch in downloaded file.');
  }
  if (payload.schemaVersion && payload.schemaVersion !== 1) {
    throw new Error('Incompatible Bible format version.');
  }
  const booksObj = payload.books;
  if (!booksObj || typeof booksObj !== 'object' || Array.isArray(booksObj)) {
    throw new Error('Bible books map is missing.');
  }
  const keys = Object.keys(booksObj);
  if (keys.length < REQUIRED_BOOKS_MIN) {
    throw new Error(`Incomplete Bible package (${keys.length}/66 books).`);
  }

  let verseCount = 0;
  for (const osis of keys) {
    const book = booksObj[osis];
    if (!book?.chapters || typeof book.chapters !== 'object') {
      throw new Error(`Missing chapters in book ${osis}.`);
    }
    for (const chObj of Object.values(book.chapters)) {
      if (chObj && typeof chObj === 'object') {
        verseCount += Object.keys(chObj).length;
      }
    }
  }
  if (verseCount < 30000) {
    throw new Error(`Incomplete Scripture text (${verseCount} verses).`);
  }
  return { booksObj, verseCount };
};

export const isDownloadInProgress = (id) => activeDownloads.has(id);

/**
 * Reusable staged downloader/verifier/activator for versioned compressed Bible bundles.
 * Keeps existing offline content untouched on network, checksum, decompression, or write failure.
 */
export const downloadAndInstallTranslation = async ({
  translationMeta,
  onProgress,
  onStageChange,
  signal,
}) => {
  const id = translationMeta?.id;
  if (!id) throw new Error('Missing translation metadata.');
  if (activeDownloads.has(id)) {
    return activeDownloads.get(id);
  }

  const job = (async () => {
    const url = resolveDownloadUrl(translationMeta);
    if (!url) {
      throw new Error(
        'Cloud Bible download server (R2) is not configured yet. Bundled NKJV remains available offline.'
      );
    }

    onStageChange?.('downloading');
    onProgress?.(1);

    const res = await fetch(url, { signal, cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Download failed (HTTP ${res.status}).`);
    }

    const expectedBytes =
      Number(res.headers.get('content-length')) || Number(translationMeta.downloadSizeBytes) || 0;

    let rawBytes;
    if (res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const chunks = [];
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        received += value.byteLength;
        if (expectedBytes > 0) {
          onProgress?.(Math.min(78, Math.max(2, Math.round((received / expectedBytes) * 78))));
        }
      }
      rawBytes = new Uint8Array(received);
      let pos = 0;
      for (const c of chunks) {
        rawBytes.set(c, pos);
        pos += c.byteLength;
      }
    } else {
      rawBytes = new Uint8Array(await res.arrayBuffer());
      onProgress?.(78);
    }

    onStageChange?.('validating');
    onProgress?.(82);

    let jsonBytes;
    if (isGzipMagic(rawBytes)) {
      if (
        translationMeta.downloadSizeBytes &&
        rawBytes.byteLength !== translationMeta.downloadSizeBytes
      ) {
        throw new Error('Downloaded file size does not match catalog.');
      }
      if (translationMeta.checksum) {
        const actualSha = await computeSha256Hex(rawBytes);
        if (actualSha !== translationMeta.checksum) {
          throw new Error('Checksum verification failed. Existing Bible preserved.');
        }
      }
      jsonBytes = await gunzipBytesWithCap(rawBytes);
    } else {
      // Handle transparent CDN gunzip if server auto-decompressed payload
      if (translationMeta.uncompressedChecksum) {
        const actualUncompressedSha = await computeSha256Hex(rawBytes);
        if (actualUncompressedSha !== translationMeta.uncompressedChecksum) {
          throw new Error('Payload integrity verification failed.');
        }
      }
      jsonBytes = rawBytes;
    }

    const decodedText = new TextDecoder('utf-8').decode(jsonBytes);
    const parsed = JSON.parse(decodedText);
    const { booksObj, verseCount } = validateBibleBundlePayload(parsed, translationMeta);

    onStageChange?.('activating');
    onProgress?.(88);

    const targetVersion = Number(parsed.contentVersion || translationMeta.latestVersion || 1);
    const storagePath = await stageVersionedBookFiles(id, targetVersion, booksObj, (frac) => {
      onProgress?.(88 + Math.round(frac * 11));
    });

    const updatedRegistry = await commitInstalledVersion({
      translationId: id,
      version: targetVersion,
      schemaVersion: Number(parsed.schemaVersion || 1),
      source: 'downloaded',
      path: storagePath,
      sizeBytes: jsonBytes.byteLength,
      downloadSizeBytes: rawBytes.byteLength,
      checksum: translationMeta.checksum || '',
      bookCount: Object.keys(booksObj).length,
      totalVerses: verseCount,
      installedAt: Date.now(),
    });

    onProgress?.(100);
    return updatedRegistry;
  })();

  activeDownloads.set(id, job);
  try {
    return await job;
  } finally {
    activeDownloads.delete(id);
  }
};
