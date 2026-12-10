#!/usr/bin/env node
/**
 * Faith Companion — Bible Zefania XML -> Bundled NKJV + Versioned R2 .json.gz Builder
 *
 * Parses Zefania XML Bibles in ../Bibles and emits:
 *   1. ../BibleBuild/r2/bible/{id}/v{ver}/bible.json.gz  (upload-ready R2 immutable bundles)
 *   2. ../BibleBuild/r2/catalog-seed.json                 (Firestore bibleConfig/catalog seed)
 *   3. ../BibleBuild/public/bibles/{id}/books/{OSIS}.json (split per-book JSONs)
 *   4. ./public/bibles/nkjv/books/{OSIS}.json             (APK-bundled default NKJV)
 *   5. ./src/features/bible/bundledBibleMeta.json         (exact bundled NKJV version & checksum)
 *
 * Usage:
 *   node scripts/prepare-bibles.mjs [--input=<dir>] [--output=<dir>] [--versions=nkjv:1,kjv:1,te-bsi:1] [--r2-base=<url>] [--no-bundle-nkjv]
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const SCHEMA_VERSION = 1;

// Standard 66-book Protestant Canon -> OSIS 3-letter canonical codes
const OSIS_BOOKS = [
  null,
  'GEN', 'EXO', 'LEV', 'NUM', 'DEU', 'JOS', 'JDG', 'RUT', '1SA', '2SA',
  '1KI', '2KI', '1CH', '2CH', 'EZR', 'NEH', 'EST', 'JOB', 'PSA', 'PRO',
  'ECC', 'SNG', 'ISA', 'JER', 'LAM', 'EZK', 'DAN', 'HOS', 'JOL', 'AMO',
  'OBA', 'JON', 'MIC', 'NAM', 'HAB', 'ZEP', 'HAG', 'ZEC', 'MAL',
  'MAT', 'MRK', 'LUK', 'JHN', 'ACT', 'ROM', '1CO', '2CO', 'GAL', 'EPH',
  'PHP', 'COL', '1TH', '2TH', '1TI', '2TI', 'TIT', 'PHM', 'HEB', 'JAS',
  '1PE', '2PE', '1JN', '2JN', '3JN', 'JUD', 'REV'
];

const TELUGU_BOOK_NAMES = {
  GEN: 'ఆదికాండము', EXO: 'నిర్గమకాండము', LEV: 'లేవీయకాండము', NUM: 'సంఖ్యాకాండము', DEU: 'ద్వితీయోపదేశకాండము',
  JOS: 'యెహోషువ', JDG: 'న్యాయాధిపతులు', RUT: 'రూతు', '1SA': '1 సమూయేలు', '2SA': '2 సమూయేలు',
  '1KI': '1 రాజులు', '2KI': '2 రాజులు', '1CH': '1 దినవృత్తాంతములు', '2CH': '2 దినవృత్తాంతములు',
  EZR: 'ఎజ్రా', NEH: 'నెహెమ్యా', EST: 'ఎస్తేరు', JOB: 'యోబు', PSA: 'కీర్తనల గ్రంథము', PRO: 'సామెతలు',
  ECC: 'ప్రసంగి', SNG: 'పరమగీతము', ISA: 'యెషయా', JER: 'యిర్మీయా', LAM: 'విలాపవాక్యములు', EZK: 'యెహెజ్కేలు',
  DAN: 'దానియేలు', HOS: 'హోషేయ', JOL: 'యోవేలు', AMO: 'ఆమోసు', OBA: 'ఓబద్యా', JON: 'యోనా',
  MIC: 'మీకా', NAM: 'నహూము', HAB: 'హబక్కూకు', ZEP: 'జెఫన్యా', HAG: 'హగ్గయి', ZEC: 'జెకర్యా', MAL: 'మలాకీ',
  MAT: 'మత్తయి సువార్త', MRK: 'మార్కు సువార్త', LUK: 'లూకా సువార్త', JHN: 'యోహాను సువార్త',
  ACT: 'అపొస్తలుల కార్యములు', ROM: 'రోమీయులకు', '1CO': '1 కొరింథీయులకు', '2CO': '2 కొరింథీయులకు',
  GAL: 'గలతీయులకు', EPH: 'ఎఫెసీయులకు', PHP: 'ఫిలిప్పీయులకు', COL: 'కొలొస్సయులకు',
  '1TH': '1 థెస్సలొనీకయులకు', '2TH': '2 థెస్సలొనీకయులకు', '1TI': '1 తిమోతికి', '2TI': '2 తిమోతికి',
  TIT: 'తీతుకు', PHM: 'ఫిలేమోనుకు', HEB: 'హెబ్రీయులకు', JAS: 'యాకోబు', '1PE': '1 పేతురు', '2PE': '2 పేతురు',
  '1JN': '1 యోహాను', '2JN': '2 యోహాను', '3JN': '3 యోహాను', JUD: 'యూదా', REV: 'ప్రకటన గ్రంథము'
};

function parseArgs(argv) {
  const opts = {
    input: path.resolve(REPO_ROOT, '..', 'Bibles'),
    output: path.resolve(REPO_ROOT, '..', 'BibleBuild'),
    r2Base: '',
    versions: {},
    bundleNkjv: true,
    catalogVersion: 1,
  };
  for (const arg of argv) {
    if (arg.startsWith('--input=')) opts.input = path.resolve(arg.slice(8));
    else if (arg.startsWith('--output=')) opts.output = path.resolve(arg.slice(9));
    else if (arg.startsWith('--r2-base=')) opts.r2Base = arg.slice(10).replace(/\/+$/, '');
    else if (arg.startsWith('--catalog-version=')) opts.catalogVersion = Number(arg.slice(18)) || 1;
    else if (arg === '--no-bundle-nkjv') opts.bundleNkjv = false;
    else if (arg === '--bundle-nkjv') opts.bundleNkjv = true;
    else if (arg.startsWith('--versions=')) {
      for (const pair of arg.slice(11).split(',')) {
        const [k, v] = pair.split(':').map((s) => s.trim());
        if (k && Number(v) > 0) opts.versions[k] = Number(v);
      }
    }
  }
  return opts;
}

function decodeXmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

function inferBibleConfig(filename) {
  const lower = filename.toLowerCase();
  if (lower.includes('king james') && !lower.includes('new')) {
    return { id: 'kjv', shortName: 'KJV', name: 'King James Version', language: 'English', languageCode: 'en' };
  }
  if (lower.includes('new king james')) {
    return { id: 'nkjv', shortName: 'NKJV', name: 'New King James Version', language: 'English', languageCode: 'en' };
  }
  if (lower.includes('telugu')) {
    return { id: 'te-bsi', shortName: 'తెలుగు (BSI)', name: 'Telugu Bible (BSI)', language: 'Telugu', languageCode: 'te' };
  }
  const base = path.basename(filename, '.xml').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  return { id: base, shortName: base.toUpperCase(), name: path.basename(filename, '.xml'), language: 'English', languageCode: 'en' };
}

function parseAttr(attrStr, attrName) {
  const m = attrStr.match(new RegExp(`${attrName}\\s*=\\s*["']([^"']*)["']`, 'i'));
  return m ? m[1] : '';
}

function parseZefaniaXml(xmlContent, config) {
  const books = [];
  const bookRegex = /<BIBLEBOOK\b([^>]*)>([\s\S]*?)<\/BIBLEBOOK>/gi;
  let bMatch;
  let autoBookNum = 0;

  while ((bMatch = bookRegex.exec(xmlContent)) !== null) {
    autoBookNum += 1;
    const bAttrs = bMatch[1];
    const bBody = bMatch[2];
    const bNum = parseInt(parseAttr(bAttrs, 'bnumber'), 10) || autoBookNum;
    const osis = OSIS_BOOKS[bNum] || `B${bNum}`;
    const enName = parseAttr(bAttrs, 'bname') || osis;
    const displayName = config.languageCode === 'te' ? (TELUGU_BOOK_NAMES[osis] || enName) : enName;

    const chapters = {};
    let verseCount = 0;
    const chapRegex = /<CHAPTER\b([^>]*)>([\s\S]*?)<\/CHAPTER>/gi;
    let cMatch;

    while ((cMatch = chapRegex.exec(bBody)) !== null) {
      const cNum = parseInt(parseAttr(cMatch[1], 'cnumber'), 10);
      if (!cNum) continue;
      const verses = {};
      const versRegex = /<VERS\b([^>]*)>([\s\S]*?)<\/VERS>/gi;
      let vMatch;

      while ((vMatch = versRegex.exec(cMatch[2])) !== null) {
        const vNum = parseInt(parseAttr(vMatch[1], 'vnumber'), 10);
        if (!vNum) continue;
        // Strip inline XML notes/formatting tags if present
        const text = decodeXmlEntities(vMatch[2].replace(/<[^>]+>/g, ''));
        if (!text) continue;
        verses[String(vNum)] = text;
        verseCount += 1;
      }
      if (Object.keys(verses).length > 0) {
        chapters[String(cNum)] = verses;
      }
    }

    books.push({
      bookNumber: bNum,
      osis,
      name: displayName,
      englishName: enName,
      chapterCount: Object.keys(chapters).length,
      verseCount,
      chapters,
    });
  }
  return books;
}

function validateCanon(books, translationId) {
  const expected = new Set(OSIS_BOOKS.slice(1));
  const seen = new Set();
  let totalVerses = 0;

  for (const b of books) {
    if (!b.osis || !expected.has(b.osis)) {
      throw new Error(`[${translationId}] Unexpected book OSIS code: ${b.osis}`);
    }
    if (seen.has(b.osis)) {
      throw new Error(`[${translationId}] Duplicate book OSIS code: ${b.osis}`);
    }
    seen.add(b.osis);
    if (b.chapterCount < 1 || b.verseCount < 1) {
      throw new Error(`[${translationId}] Empty book payload for ${b.osis}`);
    }
    totalVerses += b.verseCount;
  }

  for (const osis of expected) {
    if (!seen.has(osis)) {
      throw new Error(`[${translationId}] Missing canonical book: ${osis}`);
    }
  }
  if (totalVerses < 30000) {
    throw new Error(`[${translationId}] Unexpected low verse count: ${totalVerses}`);
  }
  return totalVerses;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.input)) {
    console.error(`Input Bible directory not found: ${opts.input}`);
    process.exit(1);
  }

  const xmlFiles = fs.readdirSync(opts.input).filter((f) => f.toLowerCase().endsWith('.xml')).sort();
  if (!xmlFiles.length) {
    console.error(`No .xml Bible files found in ${opts.input}`);
    process.exit(1);
  }

  const outSplitBase = path.join(opts.output, 'public', 'bibles');
  const outR2Base = path.join(opts.output, 'r2');
  fs.mkdirSync(outSplitBase, { recursive: true });
  fs.mkdirSync(outR2Base, { recursive: true });

  const bundledPublicDir = path.join(REPO_ROOT, 'public', 'bibles', 'nkjv', 'books');
  if (opts.bundleNkjv) {
    fs.mkdirSync(bundledPublicDir, { recursive: true });
  }

  const manifestVersions = [];
  const catalogTranslations = {};

  for (const file of xmlFiles) {
    const config = inferBibleConfig(file);
    const contentVersion = opts.versions[config.id] || 1;
    const raw = fs.readFileSync(path.join(opts.input, file), 'utf8');
    const books = parseZefaniaXml(raw, config);
    const totalVerses = validateCanon(books, config.id);

    const verDir = path.join(outSplitBase, config.id);
    const booksDir = path.join(verDir, 'books');
    fs.mkdirSync(booksDir, { recursive: true });

    let totalUncompressedBytes = 0;
    const bookIndex = [];
    const booksMap = {};

    for (const b of books) {
      const bookPayload = {
        translationId: config.id,
        contentVersion,
        schemaVersion: SCHEMA_VERSION,
        osis: b.osis,
        bookNumber: b.bookNumber,
        name: b.name,
        englishName: b.englishName,
        chapters: b.chapters,
      };
      const jsonStr = JSON.stringify(bookPayload);
      const bookFileRel = `public/bibles/${config.id}/books/${b.osis}.json`;
      fs.writeFileSync(path.join(booksDir, `${b.osis}.json`), jsonStr);

      if (opts.bundleNkjv && config.id === 'nkjv') {
        fs.writeFileSync(path.join(bundledPublicDir, `${b.osis}.json`), jsonStr);
      }

      totalUncompressedBytes += Buffer.byteLength(jsonStr, 'utf8');
      bookIndex.push({
        bookNumber: b.bookNumber,
        osis: b.osis,
        name: b.name,
        englishName: b.englishName,
        chapterCount: b.chapterCount,
        verseCount: b.verseCount,
        key: bookFileRel,
      });

      booksMap[b.osis] = {
        bookNumber: b.bookNumber,
        osis: b.osis,
        name: b.name,
        englishName: b.englishName,
        chapters: b.chapters,
      };
    }

    // Build single compressed R2 bundle: bible/{id}/v{ver}/bible.json.gz
    const bundlePayload = {
      translationId: config.id,
      shortName: config.shortName,
      name: config.name,
      language: config.languageCode,
      contentVersion,
      schemaVersion: SCHEMA_VERSION,
      bookCount: books.length,
      totalVerses,
      books: booksMap,
    };
    const bundleJson = JSON.stringify(bundlePayload);
    const compressedBuf = zlib.gzipSync(Buffer.from(bundleJson, 'utf8'), { level: 9 });
    const compressedSha256 = crypto.createHash('sha256').update(compressedBuf).digest('hex');
    const uncompressedSha256 = crypto.createHash('sha256').update(bundleJson, 'utf8').digest('hex');

    const r2RelKey = `bible/${config.id}/v${contentVersion}/bible.json.gz`;
    const r2FilePath = path.join(outR2Base, 'bible', config.id, `v${contentVersion}`, 'bible.json.gz');
    fs.mkdirSync(path.dirname(r2FilePath), { recursive: true });
    fs.writeFileSync(r2FilePath, compressedBuf);

    const downloadUrl = opts.r2Base ? `${opts.r2Base}/${r2RelKey}` : r2RelKey;

    const meta = {
      ...config,
      language: config.languageCode,
      contentVersion,
      schemaVersion: SCHEMA_VERSION,
      bookCount: books.length,
      totalVerses,
      sizeBytes: totalUncompressedBytes,
      downloadSizeBytes: compressedBuf.length,
      checksum: compressedSha256,
      uncompressedChecksum: uncompressedSha256,
      books: bookIndex,
    };
    fs.writeFileSync(path.join(verDir, 'meta.json'), JSON.stringify(meta, null, 2));

    catalogTranslations[config.id] = {
      id: config.id,
      name: config.name,
      shortName: config.shortName,
      language: config.language,
      languageCode: config.languageCode,
      latestVersion: contentVersion,
      schemaVersion: SCHEMA_VERSION,
      downloadKey: r2RelKey,
      downloadUrl,
      downloadSizeBytes: compressedBuf.length,
      uncompressedSizeBytes: totalUncompressedBytes,
      checksum: compressedSha256,
      uncompressedChecksum: uncompressedSha256,
      compression: 'gzip',
      isAvailable: true,
      minAppBuild: 1,
    };

    if (opts.bundleNkjv && config.id === 'nkjv') {
      const bundledMeta = {
        translationId: 'nkjv',
        shortName: config.shortName,
        name: config.name,
        language: config.language,
        languageCode: config.languageCode,
        bundledVersion: contentVersion,
        schemaVersion: SCHEMA_VERSION,
        bookCount: books.length,
        totalVerses,
        sizeBytes: totalUncompressedBytes,
        downloadSizeBytes: compressedBuf.length,
        checksum: compressedSha256,
        uncompressedChecksum: uncompressedSha256,
        bundledPathPrefix: './bibles/nkjv/books',
      };
      fs.writeFileSync(
        path.join(REPO_ROOT, 'src', 'features', 'bible', 'bundledBibleMeta.json'),
        JSON.stringify(bundledMeta, null, 2)
      );
    }

    manifestVersions.push({
      id: config.id,
      shortName: config.shortName,
      name: config.name,
      language: config.languageCode,
      contentVersion,
      bookCount: books.length,
      totalVerses,
      sizeBytes: totalUncompressedBytes,
      downloadSizeBytes: compressedBuf.length,
      checksum: compressedSha256,
      metaKey: `public/bibles/${config.id}/meta.json`,
    });

    console.log(
      `[${config.id} v${contentVersion}] ${books.length} books, ${totalVerses} verses | raw ${(totalUncompressedBytes / 1024 / 1024).toFixed(2)} MB | gz ${(compressedBuf.length / 1024 / 1024).toFixed(2)} MB | sha256 ${compressedSha256.slice(0, 12)}...`
    );
  }

  fs.writeFileSync(
    path.join(outSplitBase, 'manifest.json'),
    JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), translations: manifestVersions }, null, 2)
  );

  fs.writeFileSync(
    path.join(outR2Base, 'catalog-seed.json'),
    JSON.stringify(
      {
        catalogVersion: opts.catalogVersion,
        schemaVersion: SCHEMA_VERSION,
        generatedAt: new Date().toISOString(),
        translations: catalogTranslations,
      },
      null,
      2
    )
  );

  console.log(`\nWrote R2 bundles + catalog-seed.json to: ${outR2Base}`);
  if (opts.bundleNkjv) {
    console.log(`Bundled offline NKJV (66 books) into: ${bundledPublicDir}`);
  }
}

main();
