#!/usr/bin/env node
/**
 * Faith Companion — Multilingual Reading Plans Validator & Cloudflare R2 + Firestore Seed Packager
 *
 * Reads editable local JSONs in:
 *   ../BibleBuild/plans-src/plans-catalog-meta.json
 *   ../BibleBuild/plans-src/{lang}/{planId}.json
 *
 * Emits:
 *   1. ../BibleBuild/r2/plans/{planId}/{lang}/v{ver}/plan.json.gz  (immutable localized R2 bundles)
 *   2. ../BibleBuild/r2/plans/covers/{planId}.jpg                   (shared cover art across languages)
 *   3. ../BibleBuild/r2/plans-catalog-seed.json                     (Firestore plansConfig/catalog doc)
 *
 * Usage:
 *   node scripts/prepare-plans.mjs [--r2-base=https://...]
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
const PLANS_SRC_DIR = path.resolve(REPO_ROOT, '..', 'PlansBuild', 'plans-src');
const R2_OUT_DIR = path.resolve(REPO_ROOT, '..', 'PlansBuild', 'r2');
const COVERS_SRC_DIR = path.resolve(REPO_ROOT, 'public', 'assets', 'plans');
const NKJV_BOOKS_DIR = path.resolve(REPO_ROOT, 'public', 'bibles', 'nkjv', 'books');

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

function validatePlan(planMeta, langCode, payload) {
  if (!payload || payload.planId !== planMeta.id) {
    throw new Error(`Plan ID mismatch in ${langCode}/${planMeta.id}.json (got "${payload?.planId}").`);
  }
  if ((payload.language || langCode) !== langCode) {
    throw new Error(`Language mismatch in ${langCode}/${planMeta.id}.json (got "${payload.language}").`);
  }
  if (!Array.isArray(payload.days) || payload.days.length !== planMeta.daysTotal) {
    throw new Error(
      `Plan "${langCode}/${planMeta.id}" expected ${planMeta.daysTotal} days, got ${payload.days?.length || 0}.`
    );
  }

  const chapterSet = new Set();

  payload.days.forEach((dayObj, idx) => {
    const expectedDay = idx + 1;
    if (dayObj.day !== expectedDay) {
      throw new Error(`Plan "${langCode}/${planMeta.id}" day index ${idx} has day=${dayObj.day}, expected ${expectedDay}.`);
    }
    if (!dayObj.title || !Array.isArray(dayObj.devotional) || dayObj.devotional.length === 0) {
      throw new Error(`Plan "${langCode}/${planMeta.id}" Day ${expectedDay} is missing title or devotional.`);
    }
    if (!Array.isArray(dayObj.passages) || dayObj.passages.length === 0) {
      throw new Error(`Plan "${langCode}/${planMeta.id}" Day ${expectedDay} has no passages.`);
    }

    for (const p of dayObj.passages) {
      const bookData = getNkjvBook(p.osis);
      const chKey = String(p.chapter);
      const versesMap = bookData.chapters?.[chKey];
      if (!versesMap) {
        throw new Error(`Invalid chapter ${p.osis} ${p.chapter} in "${langCode}/${planMeta.id}" Day ${expectedDay}.`);
      }
      const maxVerse = Math.max(...Object.keys(versesMap).map(Number));
      if (p.startVerse != null && !versesMap[String(p.startVerse)]) {
        throw new Error(
          `Invalid startVerse ${p.osis} ${p.chapter}:${p.startVerse} (max ${maxVerse}) in "${langCode}/${planMeta.id}" Day ${expectedDay}.`
        );
      }
      if (p.endVerse != null && !versesMap[String(p.endVerse)]) {
        throw new Error(
          `Invalid endVerse ${p.osis} ${p.chapter}:${p.endVerse} (max ${maxVerse}) in "${langCode}/${planMeta.id}" Day ${expectedDay}.`
        );
      }
      chapterSet.add(`${p.osis}:${p.chapter}`);
    }
  });

  if (planMeta.id === 'nt-90' && chapterSet.size !== 260) {
    throw new Error(`nt-90 (${langCode}) must cover all 260 NT chapters, got ${chapterSet.size}.`);
  }
  if (planMeta.id === 'bible-365' && chapterSet.size !== 1189) {
    throw new Error(`bible-365 (${langCode}) must cover all 1,189 Bible chapters, got ${chapterSet.size}.`);
  }

  return chapterSet.size;
}

function main() {
  const { r2Base } = parseArgs(process.argv.slice(2));
  const metaPath = path.join(PLANS_SRC_DIR, 'plans-catalog-meta.json');
  if (!fs.existsSync(metaPath)) {
    throw new Error(`Missing plans-catalog-meta.json at ${metaPath}`);
  }

  const catalogMeta = JSON.parse(fs.readFileSync(metaPath, 'utf8').replace(/^\uFEFF/, ''));
  const coversOutDir = path.join(R2_OUT_DIR, 'plans', 'covers');
  fs.mkdirSync(coversOutDir, { recursive: true });

  const seedPlans = {};

  for (const [planId, meta] of Object.entries(catalogMeta.plans || {})) {
    const coverSrc = path.join(COVERS_SRC_DIR, `${planId}.jpg`);
    if (!fs.existsSync(coverSrc)) {
      throw new Error(`Missing plan cover artwork: ${coverSrc}`);
    }
    fs.copyFileSync(coverSrc, path.join(coversOutDir, `${planId}.jpg`));
    const coverKey = `plans/covers/${planId}.jpg`;
    const coverUrl = `${r2Base}/${coverKey}`;

    const localesMap = {};
    const availableLanguages = [];
    const entries = Object.entries(meta.locales || {});
    if (entries.length === 0) {
      throw new Error(`Plan "${planId}" has no locales entries in plans-catalog-meta.json.`);
    }

    for (const [langCode, localeMeta] of entries) {
      const srcFile = path.join(PLANS_SRC_DIR, langCode, `${planId}.json`);
      if (!fs.existsSync(srcFile)) {
        throw new Error(`Missing localized plan source JSON: ${srcFile}`);
      }
      const rawPayload = JSON.parse(fs.readFileSync(srcFile, 'utf8').replace(/^\uFEFF/, ''));
      const payload = { ...rawPayload, language: rawPayload.language || langCode };
      const uniqueChapters = validatePlan(meta, langCode, payload);

      const ver = Number(localeMeta.latestVersion || payload.version || 1);
      const jsonBytes = Buffer.from(JSON.stringify(payload), 'utf8');
      const gzBytes = zlib.gzipSync(jsonBytes, { level: 9 });

      const planOutDir = path.join(R2_OUT_DIR, 'plans', planId, langCode, `v${ver}`);
      fs.mkdirSync(planOutDir, { recursive: true });
      fs.writeFileSync(path.join(planOutDir, 'plan.json.gz'), gzBytes);

      const downloadKey = `plans/${planId}/${langCode}/v${ver}/plan.json.gz`;

      localesMap[langCode] = {
        ...localeMeta,
        language: langCode,
        latestVersion: ver,
        schemaVersion: Number(catalogMeta.schemaVersion || 1),
        downloadKey,
        downloadUrl: `${r2Base}/${downloadKey}`,
        downloadSizeBytes: gzBytes.byteLength,
        uncompressedSizeBytes: jsonBytes.byteLength,
        checksum: sha256Hex(gzBytes),
        uncompressedChecksum: sha256Hex(jsonBytes),
        compression: 'gzip',
        sampleDay1: payload.days[0],
      };
      availableLanguages.push(langCode);

      console.log(
        `✓ ${planId}/${langCode} (v${ver}): ${payload.days.length} days, ${uniqueChapters} chapters, ` +
          `${(gzBytes.byteLength / 1024).toFixed(1)} KB gz`
      );
    }

    const defaultLang = meta.defaultLanguage && localesMap[meta.defaultLanguage] ? meta.defaultLanguage : availableLanguages[0];
    const def = localesMap[defaultLang];

    seedPlans[planId] = {
      id: planId,
      category: meta.category,
      daysTotal: meta.daysTotal,
      pace: meta.pace,
      defaultLanguage: defaultLang,
      availableLanguages,
      isAvailable: meta.isAvailable !== false,
      minAppBuild: Number(meta.minAppBuild || 1),
      coverKey,
      coverUrl,
      // Top-level default convenience fields for quick preview / compatibility
      title: def.title,
      tagline: def.tagline,
      about: def.about,
      whatYoullExplore: def.whatYoullExplore,
      latestVersion: def.latestVersion,
      downloadKey: def.downloadKey,
      downloadUrl: def.downloadUrl,
      sampleDay1: def.sampleDay1,
      featuredHeadline: def.featuredHeadline || undefined,
      featuredKicker: def.featuredKicker || undefined,
      featuredSubbar: def.featuredSubbar || undefined,
      locales: localesMap,
    };
  }

  const catalogSeed = {
    catalogVersion: Number(catalogMeta.catalogVersion || 1),
    schemaVersion: Number(catalogMeta.schemaVersion || 1),
    supportedLanguages: catalogMeta.supportedLanguages || [{ code: 'en', label: 'English' }],
    generatedAt: new Date().toISOString(),
    categories: catalogMeta.categories || [],
    featuredPlanIds: catalogMeta.featuredPlanIds || [],
    sections: catalogMeta.sections || [],
    plans: seedPlans,
  };

  const seedOutPath = path.join(R2_OUT_DIR, 'plans-catalog-seed.json');
  fs.writeFileSync(seedOutPath, JSON.stringify(catalogSeed, null, 2), 'utf8');
  console.log(`\nSeed ready: ${seedOutPath}`);
}

main();
