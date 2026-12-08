#!/usr/bin/env node
/**
 * Faith Companion 2.0.0 — Bible Zefania XML -> Split 66-Book JSON Converter
 *
 * Parses Zefania XML Bibles in D:\Praveen\church-songs-app\Bibles and emits:
 *   /public/bibles/manifest.json
 *   /public/bibles/{translationId}/meta.json
 *   /public/bibles/{translationId}/books/{OSIS}.json   (66 split book JSONs, canonical BOOK.CH.V IDs)
 *
 * Usage:
 *   node scripts/prepare-bibles.mjs [--input=<dir>] [--output=<dir>]
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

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
  };
  for (const arg of argv) {
    if (arg.startsWith('--input=')) opts.input = path.resolve(arg.slice(8));
    else if (arg.startsWith('--output=')) opts.output = path.resolve(arg.slice(9));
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
    return { id: 'kjv', shortName: 'KJV', name: 'King James Version (1769)', language: 'en', copyright: 'Public Domain', licensed: true };
  }
  if (lower.includes('new king james')) {
    return { id: 'nkjv', shortName: 'NKJV', name: 'New King James Version (1982)', language: 'en', copyright: 'Thomas Nelson (Licensed)', licensed: true };
  }
  if (lower.includes('telugu')) {
    return { id: 'te-bsi', shortName: 'తెలుగు (BSI)', name: 'Telugu Bible (BSI)', language: 'te', copyright: 'Bible Society of India (Licensed)', licensed: true };
  }
  const base = path.basename(filename, '.xml').replace(/[^a-z0-9]+/gi, '-').toLowerCase();
  return { id: base, shortName: base.toUpperCase(), name: path.basename(filename, '.xml'), language: 'en', copyright: 'Licensed', licensed: true };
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
    const displayName = config.language === 'te' ? (TELUGU_BOOK_NAMES[osis] || enName) : enName;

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
        verses[String(vNum)] = text;
        verseCount += 1;
      }
      chapters[String(cNum)] = verses;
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

  const outBase = path.join(opts.output, 'public', 'bibles');
  fs.mkdirSync(outBase, { recursive: true });

  const manifestVersions = [];

  for (const file of xmlFiles) {
    const config = inferBibleConfig(file);
    const raw = fs.readFileSync(path.join(opts.input, file), 'utf8');
    const books = parseZefaniaXml(raw, config);

    const verDir = path.join(outBase, config.id);
    const booksDir = path.join(verDir, 'books');
    fs.mkdirSync(booksDir, { recursive: true });

    let totalBytes = 0;
    let totalVerses = 0;
    const bookIndex = [];

    for (const b of books) {
      const bookPayload = {
        translationId: config.id,
        osis: b.osis,
        bookNumber: b.bookNumber,
        name: b.name,
        englishName: b.englishName,
        chapters: b.chapters,
      };
      const jsonStr = JSON.stringify(bookPayload);
      const bookFileRel = `public/bibles/${config.id}/books/${b.osis}.json`;
      fs.writeFileSync(path.join(booksDir, `${b.osis}.json`), jsonStr);

      totalBytes += Buffer.byteLength(jsonStr, 'utf8');
      totalVerses += b.verseCount;
      bookIndex.push({
        bookNumber: b.bookNumber,
        osis: b.osis,
        name: b.name,
        englishName: b.englishName,
        chapterCount: b.chapterCount,
        verseCount: b.verseCount,
        key: bookFileRel,
      });
    }

    const meta = {
      ...config,
      bookCount: books.length,
      totalVerses,
      sizeBytes: totalBytes,
      books: bookIndex,
    };
    fs.writeFileSync(path.join(verDir, 'meta.json'), JSON.stringify(meta, null, 2));

    manifestVersions.push({
      id: config.id,
      shortName: config.shortName,
      name: config.name,
      language: config.language,
      bookCount: books.length,
      totalVerses,
      sizeBytes: totalBytes,
      copyright: config.copyright,
      licensed: config.licensed,
      metaKey: `public/bibles/${config.id}/meta.json`,
    });

    console.log(`[${config.id}] ${config.name}: ${books.length} books, ${totalVerses} verses, ${(totalBytes / 1024 / 1024).toFixed(2)} MB JSON`);
  }

  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    translations: manifestVersions,
  };
  fs.writeFileSync(path.join(outBase, 'manifest.json'), JSON.stringify(manifest, null, 2));
  console.log(`\nWrote Bible manifest & split 66-book JSONs to: ${opts.output}`);
}

main();
