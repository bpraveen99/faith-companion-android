#!/usr/bin/env node
/**
 * Faith Companion — Multilingual Bible Topics Validator & Cloudflare R2 + Firestore Seed Packager
 *
 * Reads editable local JSONs in:
 *   ../TopicsBuild/topics-src/topics-catalog-meta.json
 *   ../TopicsBuild/topics-src/{lang}/{topicId}.json
 *
 * Emits:
 *   1. ../TopicsBuild/r2/topics/{topicId}/{lang}/v{ver}/topic.json.gz (immutable localized R2 bundles)
 *   2. ../TopicsBuild/r2/topics/covers/{topicId}.jpg                  (cover art)
 *   3. ../TopicsBuild/r2/topics-catalog-seed.json                    (Firestore topicsConfig/catalog doc)
 *   4. src/features/topics/bundledTopicsData.json                    (bundled v1 offline fallback payloads)
 *
 * Usage:
 *   node scripts/prepare-topics.mjs [--r2-base=https://...]
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const DEFAULT_R2_BASE = 'https://pub-35706ce3e7154f6fb8085550acb8986f.r2.dev';
const TOPICS_SRC_DIR = path.resolve(REPO_ROOT, '..', 'TopicsBuild', 'topics-src');
const R2_OUT_DIR = path.resolve(REPO_ROOT, '..', 'TopicsBuild', 'r2');
const COVERS_SRC_DIR = path.resolve(REPO_ROOT, 'public', 'assets', 'topics');
const NKJV_BOOKS_DIR = path.resolve(REPO_ROOT, 'public', 'bibles', 'nkjv', 'books');
const BUNDLED_DATA_OUT = path.resolve(REPO_ROOT, 'src', 'features', 'topics', 'bundledTopicsData.json');

const BUNDLED_TOPIC_IDS = new Set(['peace', 'strength', 'love', 'guidance', 'healing', 'gratitude']);

const parseArgs = (argv) => {
  let r2Base = DEFAULT_R2_BASE;
  for (const arg of argv) {
    if (arg.startsWith('--r2-base=')) {
      r2Base = arg.slice(10).replace(/\/+$/, '');
    }
  }
  return { r2Base };
};

const sha256Hex = (buf) => crypto.createHash('sha256').update(buf).digest('hex');

const bookCache = new Map();
function getNkjvBook(osis) {
  if (!bookCache.has(osis)) {
    const filePath = path.join(NKJV_BOOKS_DIR, `${osis}.json`);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Missing canonical Bible file for OSIS "${osis}": ${filePath}`);
    }
    bookCache.set(osis, JSON.parse(fs.readFileSync(filePath, 'utf8')));
  }
  return bookCache.get(osis);
}

function validateVerseRef(topicLabel, label, item) {
  if (!item || !item.osis || !item.chapter || !item.ref || !item.jumpRef) {
    throw new Error(`${topicLabel} ${label} is missing osis/chapter/ref/jumpRef.`);
  }
  const bookData = getNkjvBook(item.osis);
  const chKey = String(item.chapter);
  const versesMap = bookData.chapters?.[chKey];
  if (!versesMap) {
    throw new Error(`${topicLabel} ${label} has invalid chapter ${item.osis} ${item.chapter}.`);
  }
  const maxVerse = Math.max(...Object.keys(versesMap).map(Number));
  if (item.startVerse != null && !versesMap[String(item.startVerse)]) {
    throw new Error(`${topicLabel} ${label} has invalid startVerse ${item.osis} ${item.chapter}:${item.startVerse} (max ${maxVerse}).`);
  }
  if (item.endVerse != null && !versesMap[String(item.endVerse)]) {
    throw new Error(`${topicLabel} ${label} has invalid endVerse ${item.osis} ${item.chapter}:${item.endVerse} (max ${maxVerse}).`);
  }
  if (!item.text || typeof item.text !== 'string') {
    throw new Error(`${topicLabel} ${label} is missing fallback text.`);
  }
}

function validateTopicPayload(topicMeta, langCode, payload) {
  const label = `"${langCode}/${topicMeta.id}"`;
  if (!payload || payload.id !== topicMeta.id) {
    throw new Error(`Topic ID mismatch in ${label} (got "${payload?.id}").`);
  }
  if ((payload.language || langCode) !== langCode) {
    throw new Error(`Language mismatch in ${label} (got "${payload.language}").`);
  }
  if (!payload.title || !payload.shortTitle) {
    throw new Error(`Topic ${label} is missing title or shortTitle.`);
  }
  if (!payload.introduction) {
    throw new Error(`Topic ${label} is missing introduction.`);
  }
  validateVerseRef(label, 'featuredPromise', payload.featuredPromise);

  if (!Array.isArray(payload.passages) || payload.passages.length === 0) {
    throw new Error(`Topic ${label} has no passages.`);
  }
  payload.passages.forEach((p, idx) => {
    validateVerseRef(label, `passage #${idx + 1}`, p);
    if (!p.title || !p.insight) {
      throw new Error(`Topic ${label} passage #${idx + 1} (${p.ref}) is missing title or insight.`);
    }
  });

  if (!Array.isArray(payload.reflectionPrompts) || payload.reflectionPrompts.length === 0) {
    throw new Error(`Topic ${label} has no reflectionPrompts.`);
  }
  payload.reflectionPrompts.forEach((rp, idx) => {
    if (!rp.id || !rp.question) {
      throw new Error(`Topic ${label} reflectionPrompt #${idx + 1} is missing id or question.`);
    }
  });

  if (!payload.prayer?.title || !payload.prayer?.text) {
    throw new Error(`Topic ${label} is missing prayer title or text.`);
  }
}

function main() {
  const { r2Base } = parseArgs(process.argv.slice(2));
  const metaPath = path.join(TOPICS_SRC_DIR, 'topics-catalog-meta.json');
  if (!fs.existsSync(metaPath)) {
    throw new Error(`Missing topics-catalog-meta.json at ${metaPath}`);
  }

  const catalogMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8').replace(/^\uFEFF/, ''));
  const supportedLangLabels = new Map(
    (catalogMeta.supportedLanguages || [{ code: 'en', label: 'English' }]).map((l) => [l.code, l.label])
  );
  const coversOutDir = path.join(R2_OUT_DIR, 'topics', 'covers');
  fs.mkdirSync(coversOutDir, { recursive: true });

  const seedTopics = [];
  const bundledData = {};

  const langDirs = fs
    .readdirSync(TOPICS_SRC_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  for (const topicMeta of catalogMeta.topics || []) {
    const topicId = topicMeta.id;
    const coverSrc = path.join(COVERS_SRC_DIR, `${topicId}.jpg`);
    if (fs.existsSync(coverSrc)) {
      fs.copyFileSync(coverSrc, path.join(coversOutDir, `${topicId}.jpg`));
    } else if (!fs.existsSync(path.join(coversOutDir, `${topicId}.jpg`))) {
      throw new Error(`Missing topic cover artwork: ${coverSrc}`);
    }

    const coverKey = topicMeta.coverKey || `topics/covers/${topicId}.jpg`;
    const coverUrl = `${r2Base}/${coverKey}`;

    const localesMap = {};
    const availableLanguages = [];

    for (const langCode of langDirs) {
      const srcFile = path.join(TOPICS_SRC_DIR, langCode, `${topicId}.json`);
      if (!fs.existsSync(srcFile)) continue;

      const rawPayload = JSON.parse(fs.readFileSync(srcFile, 'utf8').replace(/^\uFEFF/, ''));
      const payload = { ...rawPayload, language: rawPayload.language || langCode };
      validateTopicPayload(topicMeta, langCode, payload);

      const ver = Number(topicMeta.locales?.[langCode]?.latestVersion || payload.version || 1);
      const payloadWithVer = { ...payload, version: ver };
      const jsonBytes = Buffer.from(JSON.stringify(payloadWithVer), 'utf8');
      const gzBytes = zlib.gzipSync(jsonBytes, { level: 9 });

      const outDir = path.join(R2_OUT_DIR, 'topics', topicId, langCode, `v${ver}`);
      fs.mkdirSync(outDir, { recursive: true });
      fs.writeFileSync(path.join(outDir, 'topic.json.gz'), gzBytes);

      const downloadKey = `topics/${topicId}/${langCode}/v${ver}/topic.json.gz`;

      localesMap[langCode] = {
        language: langCode,
        languageLabel: supportedLangLabels.get(langCode) || (langCode === 'te' ? 'తెలుగు' : 'English'),
        latestVersion: ver,
        schemaVersion: Number(catalogMeta.schemaVersion || 1),
        shortTitle: payload.shortTitle,
        title: payload.title,
        subtitle: payload.subtitle || '',
        keywords: payload.keywords || [],
        passageCount: payload.passages.length,
        downloadKey,
        downloadUrl: `${r2Base}/${downloadKey}`,
        downloadSizeBytes: gzBytes.byteLength,
        uncompressedSizeBytes: jsonBytes.byteLength,
        checksum: sha256Hex(gzBytes),
        uncompressedChecksum: sha256Hex(jsonBytes),
        compression: 'gzip',
      };
      availableLanguages.push(langCode);

      if (BUNDLED_TOPIC_IDS.has(topicId)) {
        if (!bundledData[langCode]) bundledData[langCode] = {};
        bundledData[langCode][topicId] = payloadWithVer;
      }

      console.log(
        `✓ ${topicId}/${langCode} (v${ver}): ${payload.passages.length} passages, ` +
          `${(gzBytes.byteLength / 1024).toFixed(1)} KB gz`
      );
    }

    if (availableLanguages.length === 0) {
      throw new Error(`Topic "${topicId}" has no localized JSON files under ${TOPICS_SRC_DIR}.`);
    }

    const defaultLang =
      topicMeta.defaultLanguage && localesMap[topicMeta.defaultLanguage]
        ? topicMeta.defaultLanguage
        : availableLanguages[0];
    const def = localesMap[defaultLang];
    const defPayload = bundledData[defaultLang]?.[topicId] ||
      JSON.parse(fs.readFileSync(path.join(TOPICS_SRC_DIR, defaultLang, `${topicId}.json`), 'utf8').replace(/^\uFEFF/, ''));

    // Slim verse references so findRelatedTopicId works without downloading all bundles
    const slimVerses = (defPayload.passages || []).map((p) => ({
      ref: p.ref,
      jumpRef: p.jumpRef,
    }));

    seedTopics.push({
      id: topicId,
      category: topicMeta.category,
      featuredOrder: topicMeta.featuredOrder ?? null,
      sortOrder: Number(topicMeta.sortOrder ?? seedTopics.length + 1),
      active: topicMeta.active !== false,
      minAppBuild: Number(topicMeta.minAppBuild || 1),
      defaultLanguage: defaultLang,
      availableLanguages,
      coverKey,
      coverUrl,
      accent: topicMeta.theme?.accent || topicMeta.accent || '#6d4aff',
      theme: topicMeta.theme || null,
      shortTitle: def.shortTitle,
      title: def.title,
      subtitle: def.subtitle,
      keywords: def.keywords,
      passageCount: def.passageCount,
      latestVersion: def.latestVersion,
      downloadKey: def.downloadKey,
      downloadUrl: def.downloadUrl,
      downloadSizeBytes: def.downloadSizeBytes,
      uncompressedSizeBytes: def.uncompressedSizeBytes,
      checksum: def.checksum,
      uncompressedChecksum: def.uncompressedChecksum,
      compression: def.compression,
      verses: slimVerses,
      locales: localesMap,
    });
  }

  const catalogSeed = {
    catalogVersion: Number(catalogMeta.catalogVersion || 1),
    schemaVersion: Number(catalogMeta.schemaVersion || 1),
    supportedLanguages: catalogMeta.supportedLanguages || [{ code: 'en', label: 'English' }],
    generatedAt: new Date().toISOString(),
    categories: catalogMeta.categories || [],
    topics: seedTopics,
  };

  const seedOutPath = path.join(R2_OUT_DIR, 'topics-catalog-seed.json');
  fs.writeFileSync(seedOutPath, JSON.stringify(catalogSeed, null, 2), 'utf8');

  fs.mkdirSync(path.dirname(BUNDLED_DATA_OUT), { recursive: true });
  fs.writeFileSync(BUNDLED_DATA_OUT, JSON.stringify(bundledData), 'utf8');

  console.log(`\n✓ Seed ready: ${seedOutPath}`);
  console.log(`✓ Bundled v1 payloads ready: ${BUNDLED_DATA_OUT}`);
}

main();
