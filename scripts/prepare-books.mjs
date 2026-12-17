#!/usr/bin/env node
/**
 * Faith Companion 2.0.0 — Spiritual Books PDF -> Chaptered JSON + WebP Converter
 *
 * Scans D:\Praveen\church-songs-app\Literature for PDFs (+ matching cover images) and outputs:
 *   ../LiteratureBuild/r2/books/{bookId}/cover.webp      (450x675 from external cover or PDF Page 1)
 *   ../LiteratureBuild/r2/books/{bookId}/thumb.webp      (180x270)
 *   ../LiteratureBuild/r2/books/{bookId}/manifest.json   (Book metadata + ordered chapters)
 *   ../LiteratureBuild/r2/books/{bookId}/chapters/001.json ... (Canonical heading/paragraph blocks)
 *   ../LiteratureBuild/r2/books/catalog.json             (Shelf catalog ready for R2 upload)
 *
 * Usage:
 *   node scripts/prepare-books.mjs [--input=<dir>] [--output=<dir>] [--sync-public] [--sync-starter]
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const pdfjsLib = require('pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const DEFAULT_R2_BASE = 'https://pub-35706ce3e7154f6fb8085550acb8986f.r2.dev';

function parseArgs(argv) {
  const opts = {
    input: path.resolve(REPO_ROOT, '..', 'Literature'),
    source: path.resolve(REPO_ROOT, '..', 'LiteratureSource'),
    output: path.resolve(REPO_ROOT, '..', 'LiteratureBuild', 'r2'),
    r2Base: DEFAULT_R2_BASE,
    syncPublic: false,
    syncStarter: false,
    exportSource: false,
    forceExportSource: false,
    onlyBook: null,
  };
  for (const arg of argv) {
    if (arg.startsWith('--input=')) opts.input = path.resolve(arg.slice(8));
    else if (arg.startsWith('--source=')) opts.source = path.resolve(arg.slice(9));
    else if (arg.startsWith('--output=')) opts.output = path.resolve(arg.slice(9));
    else if (arg.startsWith('--r2-base=')) opts.r2Base = arg.slice(10).trim().replace(/\/+$/, '');
    else if (arg.startsWith('--book=')) opts.onlyBook = slugify(arg.slice(7));
    else if (arg === '--sync-public') opts.syncPublic = true;
    else if (arg === '--sync-starter') opts.syncStarter = true;
    else if (arg === '--export-source') opts.exportSource = true;
    else if (arg === '--force-export-source') {
      opts.exportSource = true;
      opts.forceExportSource = true;
    }
  }
  return opts;
}

function slugify(str) {
  return String(str || 'book')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'book';
}

function normalizeSpacing(text) {
  return text
    .replace(/\u00a0/g, ' ')
    .replace(/\uFB01\s*/g, 'fi')
    .replace(/\uFB02\s*/g, 'fl')
    .replace(/(^|[\s(“"'(\[])(fi|fl)\s+([a-z]{2,})/g, '$1$2$3')
    .replace(/(^|[\s(“"'])(Fi|Fl)\s+([a-z]{2,})/g, '$1$2$3')
    .replace(/-(fi)\s+(lled|ll|rst|nal|ght|nd|xed|rm)/gi, '-$1$2')
    .replace(/-(fl)\s+(esh|ow|ood|at|ock|ed)/gi, '-$1$2')
    .replace(/([a-z])(fi|fl)\s+([a-z]+)/gi, '$1$2$3')
    .replace(/([a-z]*(?:aff|diff|eff|suff|coff|puff|buff|scoff))\s+([a-z]+)/gi, '$1$2')
    .replace(/\b(off)\s+(er(?:s|ed|ing|ings)?)\b/gi, '$1$2')
    .replace(/\bL\s+ORD\b/g, 'LORD')
    .replace(/\bG\s+OD\b/g, 'GOD')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeHeaderKey(str) {
  return String(str || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toUpperCase();
}

function toCleanTitleCase(rawTitle) {
  return String(rawTitle || '')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .toLowerCase()
    .replace(/(^|[\s\-(])([a-z])/g, (_, sep, ch) => sep + ch.toUpperCase());
}

function extractCleanPageLines(textContent) {
  const raw = [];
  for (const item of textContent.items) {
    if (!item.str) continue;
    const x = item.transform[4];
    const y = item.transform[5];
    const fontSize = Math.abs(item.transform[0]) || Math.abs(item.transform[3]) || 10;
    raw.push({
      str: item.str,
      x,
      y,
      width: item.width || 0,
      fontSize,
    });
  }

  // Detect leading raised verse-number superscripts (e.g. "13" raised 3.3pt before "Then He said...")
  for (let i = 0; i < raw.length - 1; i++) {
    const cur = raw[i];
    const trimmed = cur.str.trim();
    if (!/^\d{1,3}$/.test(trimmed) || cur.fontSize > 7.8) continue;
    let next = null;
    for (let j = i + 1; j < raw.length; j++) {
      if (raw[j].str.trim()) {
        next = raw[j];
        break;
      }
    }
    if (!next) continue;
    const dy = cur.y - next.y;
    const xGap = next.x - (cur.x + cur.width);
    if (next.fontSize >= 9 && dy >= 1.0 && dy <= 5.5 && xGap >= -2 && xGap <= 12) {
      cur.isLeadingVerse = true;
      cur.isSup = true;
      cur.targetY = next.y;
      cur.targetFs = next.fontSize;
    }
  }

  const groups = [];
  for (const it of raw) {
    if (!it.str.trim() && !groups.length) continue;
    const last = groups[groups.length - 1];
    const groupY = it.isLeadingVerse ? it.targetY : it.y;

    // Keep trailing inline ordinal superscripts (e.g. "70th") attached without shifting baseline
    const isTrailingSup =
      !it.isLeadingVerse &&
      last &&
      it.fontSize <= 8.5 &&
      it.y > last.y + 1.0 &&
      it.y - last.y <= 9.5 &&
      it.str.trim().length > 0 &&
      it.str.trim().length <= 3 &&
      it.x >= last.xEnd - 4;

    if (isTrailingSup) {
      last.items.push({ ...it, isSup: true, isTrailingSup: true });
      last.xEnd = Math.max(last.xEnd, it.x + it.width);
      continue;
    }

    const refFs = it.isLeadingVerse ? it.targetFs : it.fontSize;
    const tol = last ? Math.max(refFs, last.maxPrimaryFs) * 0.44 : 0;

    if (last && Math.abs(groupY - last.y) <= tol) {
      last.items.push(it);
      last.xEnd = Math.max(last.xEnd, it.x + it.width);
      if (!it.isLeadingVerse && /[A-Za-z0-9]/.test(it.str) && it.fontSize >= last.maxPrimaryFs * 0.85) {
        last.y = groupY;
        last.maxPrimaryFs = Math.max(last.maxPrimaryFs, it.fontSize);
      }
    } else {
      if (!it.str.trim()) continue;
      groups.push({
        y: groupY,
        maxPrimaryFs: refFs,
        xEnd: it.x + it.width,
        items: [it],
      });
    }
  }

  const lines = [];
  for (const g of groups) {
    let baseFs = 0;
    for (const it of g.items) {
      if (!it.isSup && /[A-Za-z0-9]/.test(it.str)) {
        baseFs = Math.max(baseFs, it.fontSize);
      }
    }
    if (!baseFs) baseFs = g.maxPrimaryFs || 10;

    let buf = '';
    let prevEnd = null;
    let prevFs = baseFs;
    let xStart = Infinity;
    let xEnd = 0;

    for (const it of g.items) {
      if (it.str.trim()) {
        xStart = Math.min(xStart, it.x);
        xEnd = Math.max(xEnd, it.x + it.width);
      }
      if (it.isLeadingVerse) {
        const v = it.str.trim();
        if (buf && !buf.endsWith(' ')) buf += ' ';
        buf += `${v} `;
        prevEnd = it.x + it.width;
        prevFs = it.targetFs;
        continue;
      }
      if (it.isTrailingSup) {
        buf += it.str.trim();
        prevEnd = Math.max(prevEnd ?? -Infinity, it.x + it.width);
        continue;
      }

      const gap = prevEnd === null ? 0 : it.x - prevEnd;
      const minFs = Math.min(prevFs, it.fontSize);
      if (prevEnd !== null && gap > minFs * 0.20 && !buf.endsWith(' ') && !it.str.startsWith(' ')) {
        buf += ' ';
      }

      let piece = it.str;
      const isSmallCap =
        !it.isSup &&
        it.fontSize >= baseFs * 0.62 &&
        it.fontSize <= baseFs * 0.78 &&
        Math.abs(it.y - g.y) <= 1.6;

      if (isSmallCap) {
        piece = piece.toUpperCase();
        // Also normalize attached word prefix letters (e.g. "i"+"NTRODUCTION" -> "INTRODUCTION", "l"+"ORD" -> "LORD")
        if (!/\s$/.test(buf) && !/^\s/.test(piece)) {
          buf = buf.replace(/[A-Za-z]+$/, (m) => m.toUpperCase());
        }
      }

      buf += piece;
      prevEnd = Math.max(prevEnd ?? -Infinity, it.x + it.width);
      if (/[A-Za-z0-9]/.test(it.str)) prevFs = it.fontSize;
    }

    const clean = normalizeSpacing(buf);
    if (clean) {
      lines.push({
        text: clean,
        y: g.y,
        xStart: Number.isFinite(xStart) ? xStart : 48,
        xEnd,
        fontSize: baseFs,
      });
    }
  }
  return lines;
}

function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

const LANG_DISPLAY_NAMES = new Intl.DisplayNames(['en'], { type: 'language' });

const LANG_NAME_TO_CODE = {
  english: 'en',
  telugu: 'te',
  hindi: 'hi',
  tamil: 'ta',
  kannada: 'kn',
  malayalam: 'ml',
  marathi: 'mr',
  bengali: 'bn',
  gujarati: 'gu',
  punjabi: 'pa',
  odia: 'or',
  spanish: 'es',
  french: 'fr',
  portuguese: 'pt',
  german: 'de',
  korean: 'ko',
};

const SLUG_LANG_SUFFIXES = [
  ...Object.entries(LANG_NAME_TO_CODE).map(([name, code]) => [`-${name}`, code]),
  ...Object.values(LANG_NAME_TO_CODE).map((code) => [`-${code}`, code]),
];

function deriveWorkAndLanguage(bookId, explicitWorkId, explicitLanguage, explicitLabel) {
  let lang = String(explicitLanguage || '').trim().toLowerCase();
  if (LANG_NAME_TO_CODE[lang]) lang = LANG_NAME_TO_CODE[lang];
  if (!lang) {
    const matched = SLUG_LANG_SUFFIXES.find(([sfx]) => bookId.endsWith(sfx));
    lang = matched ? matched[1] : 'en';
  }
  let workId = explicitWorkId ? slugify(explicitWorkId) : '';
  if (!workId) {
    workId = bookId;
    for (const [sfx] of SLUG_LANG_SUFFIXES) {
      if (workId.endsWith(sfx)) {
        workId = workId.slice(0, -sfx.length);
        break;
      }
    }
  }
  let resolvedLabel = '';
  try {
    const r = LANG_DISPLAY_NAMES.of(lang);
    if (r && r.toLowerCase() !== lang) resolvedLabel = r;
  } catch {
    // Ignore non-ISO tags
  }
  const languageLabel = String(explicitLabel || resolvedLabel || lang.toUpperCase()).trim();
  return { workId: workId || bookId, language: lang, languageLabel };
}

function findExternalCoverImage(inputDir, pdfStem, bookId) {
  const imgExts = new Set(['.png', '.jpg', '.jpeg', '.webp']);
  const files = fs.readdirSync(inputDir).filter((f) => imgExts.has(path.extname(f).toLowerCase()));
  if (!files.length) return null;

  const normalizeCoverSlug = (filename) =>
    slugify(path.basename(filename, path.extname(filename)))
      .replace(/(?:^|-)(cover|front|thumb)(?:-|$)/g, '-')
      .replace(/^-+|-+$/g, '');

  const stemSlug = slugify(pdfStem);
  for (const f of files) {
    const clean = normalizeCoverSlug(f);
    if (clean === bookId || clean === stemSlug) return path.join(inputDir, f);
  }

  // Fallback: tolerate small filename typos (e.g. "gifts-of-the-holy-spirt cover.png")
  let best = null;
  let bestDist = Infinity;
  for (const f of files) {
    const clean = normalizeCoverSlug(f);
    const dist = editDistance(clean, bookId);
    if (dist <= 3 && dist < bestDist) {
      best = path.join(inputDir, f);
      bestDist = dist;
    }
  }
  return best;
}

async function generateBookCoverAssets(doc, inputDir, pdfStem, outBookDir, bookId) {
  const coverRel = `books/${bookId}/cover.webp`;
  const thumbRel = `books/${bookId}/thumb.webp`;
  const externalCoverPath = findExternalCoverImage(inputDir, pdfStem, bookId);

  if (externalCoverPath) {
    const pipeline = sharp(externalCoverPath).rotate();
    await pipeline.clone().resize(450, 675, { fit: 'cover' }).webp({ quality: 86 }).toFile(path.join(outBookDir, 'cover.webp'));
    await pipeline.clone().resize(180, 270, { fit: 'cover' }).webp({ quality: 82 }).toFile(path.join(outBookDir, 'thumb.webp'));
    return { coverKey: coverRel, thumbKey: thumbRel, coverSource: path.basename(externalCoverPath) };
  }

  if (!doc) {
    return { coverKey: null, thumbKey: null, coverSource: 'none' };
  }

  const p1 = await doc.getPage(1);
  const ops = await p1.getOperatorList();
  for (let i = 0; i < ops.fnArray.length; i++) {
    if (ops.fnArray[i] === pdfjsLib.OPS.paintImageXObject || ops.fnArray[i] === pdfjsLib.OPS.paintJpegXObject) {
      const objName = ops.argsArray[i][0];
      const imgObj = await new Promise((res) => p1.objs.get(objName, res));
      if (!imgObj || !imgObj.data || !imgObj.width || !imgObj.height) continue;

      const channels = Math.round(imgObj.data.length / (imgObj.width * imgObj.height));
      if (channels !== 3 && channels !== 4 && channels !== 1) continue;

      const pipeline = sharp(Buffer.from(imgObj.data), {
        raw: { width: imgObj.width, height: imgObj.height, channels },
      });

      await pipeline.clone().resize(450, 675, { fit: 'cover' }).webp({ quality: 84 }).toFile(path.join(outBookDir, 'cover.webp'));
      await pipeline.clone().resize(180, 270, { fit: 'cover' }).webp({ quality: 80 }).toFile(path.join(outBookDir, 'thumb.webp'));
      return { coverKey: coverRel, thumbKey: thumbRel, coverSource: 'pdf-page-1' };
    }
  }
  return { coverKey: null, thumbKey: null, coverSource: 'none' };
}

function isRunningHeaderOrFooter(ln, bookTitleUpper, chapterTitleUpper = '') {
  const t = ln.text;
  const upper = normalizeHeaderKey(t);
  if (ln.y > 542 && ln.fontSize <= 9.5) return true;
  if (ln.y < 46 && ln.fontSize <= 11.5 && /^\d{1,3}$/.test(t)) return true;
  if (/^\d{1,3}$/.test(t) && ln.y < 60) return true;
  if (ln.fontSize <= 9.5 && (upper === bookTitleUpper || (chapterTitleUpper && upper === chapterTitleUpper))) {
    return true;
  }
  return false;
}

const SCRIPTURE_REF_RE = /^(?:[1-3]\s+)?[A-Za-z]+(?:\s+[A-Za-z]+){0,2}\s+\d+:\d+(?:[,\s–-]+\d+)*(?:\s*\([A-Z]{2,6}\))?$/;

const CANONICAL_BOOK_NAMES_LIST = [
  '1 Chronicles', '2 Chronicles',
  '1 Corinthians', '2 Corinthians',
  '1 Thessalonians', '2 Thessalonians',
  '1 Timothy', '2 Timothy',
  '1 Samuel', '2 Samuel',
  '1 Kings', '2 Kings',
  '1 Peter', '2 Peter',
  '1 John', '2 John', '3 John',
  'Song of Solomon', 'Song of Songs',
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy',
  'Joshua', 'Judges', 'Ruth',
  'Ezra', 'Nehemiah', 'Esther', 'Job',
  'Psalms', 'Psalm', 'Proverbs', 'Ecclesiastes',
  'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel',
  'Hosea', 'Joel', 'Amos', 'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
  'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans',
  'Galatians', 'Ephesians', 'Philippians', 'Colossians',
  'Titus', 'Philemon', 'Hebrews', 'James', 'Jude', 'Revelation',
];

const CANONICAL_BOOK_ALT = CANONICAL_BOOK_NAMES_LIST
  .map((n) => n.replace(/\s+/g, '\\s+'))
  .join('|');
const SCRIPTURE_VERSE_SPEC_RE = '\\d{1,3}:\\d{1,3}(?:\\s*[-–,]\\s*\\d{1,3})*(?:\\s*\\([A-Z]{2,6}\\))?';
const STANDALONE_CANONICAL_REF_RE = new RegExp(`^(?:\\*\\*)?((?:${CANONICAL_BOOK_ALT})\\s+${SCRIPTURE_VERSE_SPEC_RE})(?:\\*\\*)?$`, 'i');
const INLINE_LEADING_REF_RE = new RegExp(`^(?:\\*\\*)?((?:${CANONICAL_BOOK_ALT})\\s+${SCRIPTURE_VERSE_SPEC_RE})(?:\\*\\*)?\\s+(.+)$`, 'i');

/**
 * Splits a quote block when multiple Scripture references are stacked inside the same blockquote
 * (either as standalone reference lines like `Hebrews 2:3,4` or inline ref + verse text like
 * `Acts 10:38 how God anointed...`).
 */
function splitStackedQuoteBlocks(initialRef, rawLines) {
  const out = [];
  const trimmedLines = (rawLines || []).map((l) => String(l ?? '').trimEnd());
  // Find index of last non-empty line to handle trailing attributions cleanly
  let lastNonEmptyIdx = -1;
  for (let i = trimmedLines.length - 1; i >= 0; i--) {
    if (trimmedLines[i].trim()) {
      lastNonEmptyIdx = i;
      break;
    }
  }

  let curRef = initialRef ? String(initialRef).trim() : null;
  let curLines = [];

  const flush = () => {
    const text = curLines.join('\n').trim();
    if (text) {
      out.push(curRef ? { type: 'quote', ref: curRef, text } : { type: 'quote', text });
    } else if (curRef) {
      // Standalone reference line with no body text
      out.push(out.length === 0 && initialRef ? { type: 'quote', ref: curRef, text: '' } : { type: 'quote', text: curRef });
    }
    curRef = null;
    curLines = [];
  };

  for (let i = 0; i < trimmedLines.length; i++) {
    const trimmed = trimmedLines[i].trim();
    if (!trimmed) {
      if (curLines.length > 0) curLines.push('');
      continue;
    }

    const standaloneMatch = trimmed.match(STANDALONE_CANONICAL_REF_RE);
    if (standaloneMatch) {
      const refVal = standaloneMatch[1].trim();
      if (!curRef && curLines.length === 0) {
        curRef = refVal;
        continue;
      }
      if (!curRef && curLines.length > 0 && i === lastNonEmptyIdx) {
        curRef = refVal;
        continue;
      }
      if (curLines.length > 0 || curRef) {
        flush();
      }
      curRef = refVal;
      continue;
    }

    const inlineMatch = trimmed.match(INLINE_LEADING_REF_RE);
    if (inlineMatch) {
      const refVal = inlineMatch[1].trim();
      const restText = inlineMatch[2].trim();
      if (!curRef && curLines.length === 0) {
        curRef = refVal;
        if (restText) curLines.push(restText);
        continue;
      }
      flush();
      curRef = refVal;
      if (restText) curLines.push(restText);
      continue;
    }

    curLines.push(trimmed);
  }

  if (curLines.length > 0 || curRef) {
    flush();
  }

  return out;
}

function linesToParagraphBlocks(pagesSlice, bookTitleUpper, chapterTitleUpper = '', bodyFs = 12, chapterNoHint = null) {
  const blocks = [];
  let maxBodyRightX = 350;
  for (const pd of pagesSlice) {
    for (const ln of pd.lines) {
      if (!isRunningHeaderOrFooter(ln, bookTitleUpper, chapterTitleUpper) && Math.abs(ln.fontSize - bodyFs) <= 0.8) {
        maxBodyRightX = Math.max(maxBodyRightX, ln.xEnd);
      }
    }
  }

  // Strip running headers/footers and opening chapter title on page 0 (already displayed in UI reader header)
  const cleanLines = [];
  for (let pi = 0; pi < pagesSlice.length; pi++) {
    const rawPageLines = pagesSlice[pi].lines.filter((ln) => !isRunningHeaderOrFooter(ln, bookTitleUpper, chapterTitleUpper));
    if (!rawPageLines.length) continue;

    // Determine page left margin (handles alternating recto/verso margins like 51 vs 54)
    let pageLeftX = Infinity;
    for (const ln of rawPageLines) {
      if (ln.fontSize < 15 && ln.xStart < 72) pageLeftX = Math.min(pageLeftX, ln.xStart);
    }
    if (!Number.isFinite(pageLeftX)) pageLeftX = 51;

    let startIdx = 0;
    if (pi === 0) {
      // Skip standalone chapter number at top of opening page
      if (
        startIdx < rawPageLines.length &&
        rawPageLines[startIdx].y >= 470 &&
        /^\d{1,2}$/.test(rawPageLines[startIdx].text) &&
        (chapterNoHint === null || parseInt(rawPageLines[startIdx].text, 10) === chapterNoHint || rawPageLines[startIdx].fontSize >= 15)
      ) {
        startIdx++;
      }
      // Skip wrapped chapter title line(s) at top of opening page
      let accHeader = '';
      while (startIdx < rawPageLines.length) {
        const cand = rawPageLines[startIdx];
        const candUpper = normalizeHeaderKey(cand.text);
        const nextAcc = accHeader ? `${accHeader} ${candUpper}` : candUpper;
        const matchesChapterTitle =
          chapterTitleUpper &&
          (candUpper === chapterTitleUpper || chapterTitleUpper.startsWith(nextAcc));
        if (cand.fontSize >= 15 || (matchesChapterTitle && cand.y >= 420)) {
          accHeader = nextAcc;
          startIdx++;
          if (chapterTitleUpper && accHeader === chapterTitleUpper) break;
        } else {
          break;
        }
      }
    }

    for (let li = startIdx; li < rawPageLines.length; li++) {
      const ln = rawPageLines[li];
      cleanLines.push({
        ...ln,
        pageIdx: pi,
        pageLeftX,
        isFirstOnPage: li === startIdx,
      });
    }
  }

  let curRole = null; // 'heading' | 'quote' | 'paragraph'
  let bufLines = [];
  let prevLn = null;
  let inHangingList = false;
  let hangingLeftX = 0;

  const isBulletLineStart = (text) =>
    /^(?:[•●▪▫◦‣]|-\s+)\s*\S/.test(text) || /^\d+[.)]\s+\S/.test(text) || /^[a-z]\)\s+\S/i.test(text);

  const flushBlock = () => {
    if (!curRole || !bufLines.length) {
      curRole = null;
      bufLines = [];
      return;
    }

    if (curRole === 'heading') {
      const joined = normalizeSpacing(bufLines.map((l) => l.text).join(' '));
      if (joined) {
        // Numbered point headings (e.g. "1) Egyptian slavery", "2) Babylonian captivity...") render as level 3 bold-italic subheadings
        const isNumberedPointHeading = /^\d+[.)]\s+/.test(joined) && joined.length <= 72 && !/[.]$/.test(joined);
        const isNumberedPointPara = /^\d+[.)]\s+/.test(joined) && (joined.length > 72 || /[.!]$/.test(joined));
        if (isNumberedPointPara) {
          blocks.push({ type: 'paragraph', text: joined });
        } else {
          blocks.push({ type: 'heading', level: isNumberedPointHeading ? 3 : 2, text: joined });
        }
      }
    } else if (curRole === 'quote') {
      let ref = null;
      let startAt = 0;
      if (bufLines.length > 1 && SCRIPTURE_REF_RE.test(bufLines[0].text)) {
        ref = bufLines[0].text;
        startAt = 1;
      }
      const verseParas = [];
      let curQ = '';
      let prevQ = null;
      for (let i = startAt; i < bufLines.length; i++) {
        const ql = bufLines[i];
        const qDy = prevQ && prevQ.pageIdx === ql.pageIdx ? prevQ.y - ql.y : null;
        const startsNewVerse = /^\d{1,3}\s+\S/.test(ql.text);
        const prevWasShortPoemLine = prevQ && prevQ.xEnd < maxBodyRightX - 75 && /[,;:!?.”"']$/.test(prevQ.text);
        const startsNewRef =
          i > startAt &&
          (SCRIPTURE_REF_RE.test(ql.text) ||
            STANDALONE_CANONICAL_REF_RE.test(ql.text) ||
            INLINE_LEADING_REF_RE.test(ql.text));

        if (!curQ) {
          curQ = ql.text;
        } else if (startsNewVerse || startsNewRef || prevWasShortPoemLine || (qDy !== null && qDy > prevQ.fontSize * 1.4)) {
          verseParas.push(normalizeSpacing(curQ));
          curQ = ql.text;
        } else {
          curQ = `${curQ} ${ql.text}`;
        }
        prevQ = ql;
      }
      if (curQ) verseParas.push(normalizeSpacing(curQ));
      const splitQuotes = splitStackedQuoteBlocks(ref, verseParas);
      if (splitQuotes.length > 0) {
        blocks.push(...splitQuotes);
      } else if (ref) {
        blocks.push({ type: 'quote', text: ref });
      }
    } else {
      const joined = normalizeSpacing(bufLines.map((l) => l.text).join(' '));
      if (joined) blocks.push({ type: 'paragraph', text: joined });
    }

    curRole = null;
    bufLines = [];
  };

  for (const ln of cleanLines) {
    const t = ln.text;
    const isQuoteLine = ln.fontSize <= Math.min(10.1, bodyFs - 1.2);
    const isHeadingFont = ln.fontSize >= bodyFs + 0.8;
    const isAllCapsHeading =
      /^[A-Z0-9\s,'’:?“-]{4,64}$/.test(t) &&
      t.length > 3 &&
      !/^[0-9\s]+$/.test(t) &&
      !/[.,;—–-]$/.test(t) &&
      !/\b(AND|OR|THE|OF|TO|IN|FOR|THAT|WITH|FROM|INTO|BY|AS|IS|ARE|WAS|WERE)$/i.test(t);

    let role = 'paragraph';
    if (isQuoteLine) role = 'quote';
    else if (isHeadingFont || (curRole !== 'paragraph' && isAllCapsHeading)) role = 'heading';

    const dy = prevLn && prevLn.pageIdx === ln.pageIdx ? prevLn.y - ln.y : null;
    const isIndented = ln.xStart >= ln.pageLeftX + 14;
    const bulletStart = isBulletLineStart(t);

    if (curRole === null) {
      curRole = role;
      bufLines.push(ln);
      inHangingList = bulletStart;
      hangingLeftX = bulletStart ? ln.pageLeftX + 18 : 0;
    } else if (role !== curRole) {
      flushBlock();
      curRole = role;
      bufLines.push(ln);
      inHangingList = role === 'paragraph' && bulletStart;
      hangingLeftX = inHangingList ? ln.pageLeftX + 18 : 0;
    } else if (curRole === 'heading') {
      const largeBreak = dy !== null && dy > prevLn.fontSize * 1.45;
      if (largeBreak || /^\d+[.)]\s+/.test(t)) {
        flushBlock();
        curRole = role;
      }
      bufLines.push(ln);
    } else if (curRole === 'quote') {
      // Keep contiguous scripture reference + verses inside one quote card unless separated by a large gap
      const gapBreak = dy !== null && dy > prevLn.fontSize * 2.2 && !SCRIPTURE_REF_RE.test(prevLn.text);
      if (gapBreak) {
        flushBlock();
        curRole = role;
      }
      bufLines.push(ln);
    } else {
      // Paragraph continuation vs new paragraph
      const samePageParaGap = dy !== null && dy > prevLn.fontSize * 1.32;
      const isHangingContinuation =
        inHangingList &&
        !bulletStart &&
        Math.abs(ln.xStart - hangingLeftX) <= 8 &&
        (dy === null || dy <= prevLn.fontSize * 1.36);
      const newIndentBreak = isIndented && !isHangingContinuation;
      const crossPageEndBreak =
        ln.isFirstOnPage &&
        prevLn &&
        /[.!?…”"]$/.test(prevLn.text) &&
        prevLn.xEnd < maxBodyRightX - 75;

      if (bulletStart || samePageParaGap || newIndentBreak || crossPageEndBreak) {
        flushBlock();
        curRole = 'paragraph';
        inHangingList = bulletStart;
        hangingLeftX = bulletStart ? ln.pageLeftX + 18 : 0;
      }
      bufLines.push(ln);
    }

    prevLn = ln;
  }

  flushBlock();
  return blocks;
}

function detectBodyFontSize(pagesData, bookTitleUpper) {
  const charCounts = new Map();
  for (const pd of pagesData) {
    for (const ln of pd.lines) {
      if (isRunningHeaderOrFooter(ln, bookTitleUpper)) continue;
      const rounded = Math.round(ln.fontSize * 2) / 2;
      if (rounded >= 10.5 && rounded <= 13) {
        charCounts.set(rounded, (charCounts.get(rounded) || 0) + ln.text.length);
      }
    }
  }
  let bestFs = 12;
  let bestChars = 0;
  for (const [fsVal, count] of charCounts.entries()) {
    if (count > bestChars) {
      bestChars = count;
      bestFs = fsVal;
    }
  }
  return bestFs;
}

function buildChaptersFromPages(pagesData, metaTitle) {
  const bookTitleUpper = normalizeHeaderKey(metaTitle);
  const bodyFs = detectBodyFontSize(pagesData, bookTitleUpper);

  // Detect numbered chapter headers starting on their own page/line: e.g. line `1` + chapter title, or `CHAPTER 1`
  const chapterStarts = [];
  let introStartIdx = -1;

  const BACK_MATTER_HEADINGS = new Set([
    'ABOUT ALL PEOPLES CHURCH',
    'FREE PUBLICATIONS',
    'CHRYSALIS COUNSELING',
    'PARTNER WITH ALL PEOPLES CHURCH',
    'ALL PEOPLES CHURCH BIBLE COLLEGE',
  ]);
  let contentEndIdx = pagesData.length;

  for (let p = 0; p < pagesData.length; p++) {
    const lines = pagesData[p].lines;
    if (!lines.length) continue;

    const filtered = lines.filter((l) => !isRunningHeaderOrFooter(l, bookTitleUpper));
    if (!filtered.length) continue;

    const firstUpper = normalizeHeaderKey(filtered[0].text);
    if (firstUpper === 'JOIN US ONLINE') {
      pagesData[p].lines = [];
      continue;
    }

    if (chapterStarts.length > 0 && BACK_MATTER_HEADINGS.has(firstUpper)) {
      contentEndIdx = p;
      break;
    }

    if (introStartIdx === -1 && firstUpper === 'INTRODUCTION') {
      introStartIdx = p;
      chapterStarts.push({ pageIdx: p, rawUpper: 'INTRODUCTION', title: 'Introduction', chapterNo: 0 });
      continue;
    }

    // Look for pattern: page header number, optional book title, then standalone chapter number `1..99` + large title
    let matchedChapterStart = false;
    for (let i = 0; i < Math.min(4, filtered.length - 1); i++) {
      if (/^\d{1,2}$/.test(filtered[i].text)) {
        const nextLine = filtered[i + 1].text;
        const nVal = parseInt(filtered[i].text, 10);
        const isTitleCandidate =
          /^[A-Z][A-Z0-9\s,'’:()?&-]{3,}$/.test(nextLine) ||
          (filtered[i].fontSize >= 15 && filtered[i + 1].fontSize >= 15 && nextLine.length >= 3);
        if (nVal >= 1 && nVal <= 60 && isTitleCandidate && !/^contents/i.test(nextLine)) {
          let rawTitle = nextLine;
          // Join wrapped 2nd line of a chapter title if present
          const lineAfter = filtered[i + 2];
          if (
            lineAfter &&
            ((/^[A-Z(][A-Z0-9\s,'’:()?&-]{2,}$/.test(lineAfter.text) &&
              lineAfter.fontSize >= filtered[i + 1].fontSize * 0.9) ||
              lineAfter.fontSize >= 15)
          ) {
            rawTitle = `${rawTitle} ${lineAfter.text}`;
          }
          chapterStarts.push({
            pageIdx: p,
            rawUpper: normalizeHeaderKey(rawTitle),
            title: toCleanTitleCase(rawTitle),
            chapterNo: nVal,
          });
          matchedChapterStart = true;
          break;
        }
      }
    }

    // Also promote large standalone closing section headings (e.g., "Bibliography", "Do You Know The God Who Loves You?")
    if (
      !matchedChapterStart &&
      chapterStarts.length > 0 &&
      filtered[0].fontSize >= 15 &&
      filtered[0].text.length >= 5 &&
      !/^\d+$/.test(filtered[0].text) &&
      !/^contents/i.test(filtered[0].text)
    ) {
      chapterStarts.push({
        pageIdx: p,
        rawUpper: normalizeHeaderKey(filtered[0].text),
        title: toCleanTitleCase(filtered[0].text),
        chapterNo: chapterStarts.length,
      });
    }
  }

  // Fallback: chunk every ~12 pages if a plain PDF has no detectable chapter markers
  if (!chapterStarts.length) {
    const chunks = [];
    for (let start = 0; start < pagesData.length; start += 12) {
      const end = Math.min(pagesData.length, start + 12);
      chunks.push({ title: `Part ${chunks.length + 1}`, pages: pagesData.slice(start, end) });
    }
    return chunks.map((ch, idx) => {
      const blocks = linesToParagraphBlocks(ch.pages, bookTitleUpper, '', bodyFs, null);
      const wordCount = computeWordCount(blocks);
      return {
        chapterNo: idx + 1,
        title: ch.title,
        pdfPageStart: ch.pages[0]?.pageNo || 1,
        pdfPageEnd: ch.pages[ch.pages.length - 1]?.pageNo || 1,
        wordCount,
        readMinutes: Math.max(1, Math.ceil(wordCount / 180)),
        blocks,
      };
    });
  }

  // Build ordered chapters from detected boundaries
  const result = [];
  for (let c = 0; c < chapterStarts.length; c++) {
    const startPage = chapterStarts[c].pageIdx;
    const endPage = c + 1 < chapterStarts.length ? chapterStarts[c + 1].pageIdx : contentEndIdx;
    const chPages = pagesData.slice(startPage, endPage);
    const blocks = linesToParagraphBlocks(
      chPages,
      bookTitleUpper,
      chapterStarts[c].rawUpper || '',
      bodyFs,
      chapterStarts[c].chapterNo
    );
    const wordCount = computeWordCount(blocks);
    result.push({
      chapterNo: c + 1,
      title: chapterStarts[c].title,
      pdfPageStart: chPages[0]?.pageNo || 1,
      pdfPageEnd: chPages[chPages.length - 1]?.pageNo || chPages[0]?.pageNo || 1,
      wordCount,
      readMinutes: Math.max(1, Math.ceil(wordCount / 180)),
      blocks,
    });
  }
  return result;
}

export function computeWordCount(blocks = []) {
  let words = 0;
  const countStr = (s) => {
    const trimmed = String(s || '').replace(/\[\/?accent\]/gi, '').trim();
    if (trimmed) words += trimmed.split(/\s+/).length;
  };
  for (const b of blocks) {
    if (!b) continue;
    if (b.ref) countStr(b.ref);
    if (b.text) countStr(b.text);
    if (b.caption) countStr(b.caption);
    if (Array.isArray(b.items)) b.items.forEach(countStr);
    if (Array.isArray(b.headers)) b.headers.forEach(countStr);
    if (Array.isArray(b.rows)) b.rows.forEach((r) => Array.isArray(r) && r.forEach(countStr));
  }
  return words;
}

export function blocksToMarkdown(ch) {
  const lines = [
    '---',
    `chapterNo: ${ch.chapterNo}`,
    `title: ${ch.title || `Chapter ${ch.chapterNo}`}`,
    `pdfPageStart: ${ch.pdfPageStart || 1}`,
    `pdfPageEnd: ${ch.pdfPageEnd || ch.pdfPageStart || 1}`,
    '---',
    '',
  ];

  const blocks = ch.blocks || [];
  let i = 0;
  while (i < blocks.length) {
    const b = blocks[i];
    if (b.type === 'heading') {
      const hashes = b.level === 3 ? '###' : '##';
      lines.push(`${hashes} ${b.text}`, '');
      i++;
      continue;
    }
    if (b.type === 'center') {
      lines.push('> [!center]');
      for (const ln of String(b.text || '').split('\n')) {
        lines.push(`> ${ln}`);
      }
      lines.push('');
      i++;
      continue;
    }
    if (b.type === 'quote') {
      lines.push(b.ref ? `> [!quote] ${b.ref}` : '> [!quote]');
      for (const ln of String(b.text || '').split('\n')) {
        // Convert leading verse numbers ("10 Of this...") to ^10^ so they're clearly editable in Markdown
        const fmt = ln.replace(/^(\d{1,3})\s+/, '^$1^ ');
        lines.push(`> ${fmt}`);
      }
      lines.push('');
      i++;
      continue;
    }
    if (b.type === 'list') {
      (b.items || []).forEach((it, idx) => {
        const marker = b.markers?.[idx] || (b.ordered ? `${idx + 1}.` : '-');
        lines.push(`${marker} ${it}`);
      });
      lines.push('');
      i++;
      continue;
    }
    if (b.type === 'table') {
      const headers = b.headers || [];
      if (headers.length) {
        lines.push(`| ${headers.join(' | ')} |`);
        lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
        for (const r of b.rows || []) {
          lines.push(`| ${r.join(' | ')} |`);
        }
        lines.push('');
      }
      i++;
      continue;
    }
    if (b.type === 'image') {
      lines.push(`![${b.caption || ''}](${b.src || b.key || ''})`, '');
      i++;
      continue;
    }
    // Group consecutive "• " bullet paragraphs cleanly into a Markdown list
    if (b.type === 'paragraph' && /^[•●▪▫◦‣]\s+/.test(b.text || '')) {
      while (i < blocks.length && blocks[i].type === 'paragraph' && /^[•●▪▫◦‣]\s+/.test(blocks[i].text || '')) {
        lines.push(`- ${blocks[i].text.replace(/^[•●▪▫◦‣]\s+/, '')}`);
        i++;
      }
      lines.push('');
      continue;
    }
    // Store trailing tight line breaks ("God Bless!\nAshish Raichur") as Markdown two-space hard breaks
    const outText = String(b.text || '').replace(/\n/g, '  \n');
    lines.push(b.indent ? `-> ${outText}` : outText, '');
    i++;
  }

  return `${lines.join('\n').trim()}\n`;
}

export function parseChapterMarkdown(mdRaw, fallbackChapterNo = 1, bookId = '') {
  const text = String(mdRaw || '').replace(/\r\n/g, '\n');
  const meta = {
    chapterNo: fallbackChapterNo,
    title: `Chapter ${fallbackChapterNo}`,
    pdfPageStart: 1,
    pdfPageEnd: 1,
  };
  let body = text;

  const fmMatch = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (fmMatch) {
    for (const line of fmMatch[1].split('\n')) {
      const colon = line.indexOf(':');
      if (colon === -1) continue;
      const k = line.slice(0, colon).trim();
      const v = line.slice(colon + 1).trim();
      if (k === 'chapterNo' || k === 'pdfPageStart' || k === 'pdfPageEnd') {
        const n = parseInt(v, 10);
        if (Number.isFinite(n)) meta[k] = n;
      } else if (k === 'title' && v) {
        meta.title = v;
      }
    }
    body = fmMatch[2];
  }

  const rawLines = body.split('\n');
  const blocks = [];
  let idx = 0;

  const isQuoteStart = (l) => /^\s*>/.test(l);
  const isHeading = (l) => /^\s*#{1,3}\s+/.test(l);
  const isBullet = (l) => /^\s*[-*•]\s+\S/.test(l);
  const isOrdered = (l) => /^\s*(?:\d+[.)]|[a-z]\))\s+\S/i.test(l);
  const isTableRow = (l) => /^\s*\|.*\|\s*$/.test(l);
  const isImageLine = (l) => /^\s*!\[([^\]]*)\]\(([^)]+)\)\s*$/.test(l);

  while (idx < rawLines.length) {
    const line = rawLines[idx];
    if (!line.trim()) {
      idx++;
      continue;
    }

    // 1. Heading (## or ###)
    const hMatch = line.match(/^\s*(#{1,3})\s+(.+?)\s*$/);
    if (hMatch) {
      const level = hMatch[1].length >= 3 ? 3 : 2;
      blocks.push({ type: 'heading', level, text: hMatch[2].trim() });
      idx++;
      continue;
    }

    // 2. Image ![caption](path)
    const imgMatch = line.match(/^\s*!\[([^\]]*)\]\(([^)]+)\)\s*$/);
    if (imgMatch) {
      const rawSrc = imgMatch[2].trim();
      const key = rawSrc.startsWith('books/') || rawSrc.startsWith('http')
        ? rawSrc
        : bookId
          ? `books/${bookId}/${rawSrc.replace(/^\.?\//, '')}`
          : rawSrc;
      blocks.push({ type: 'image', key, caption: imgMatch[1].trim() });
      idx++;
      continue;
    }

    // 3. Blockquote / Scripture Quote / Centered Callout
    if (isQuoteStart(line)) {
      const qLines = [];
      while (idx < rawLines.length && isQuoteStart(rawLines[idx])) {
        qLines.push(rawLines[idx].replace(/^\s*>\s?/, ''));
        idx++;
      }
      const first = (qLines[0] || '').trim();
      if (/^\[!center\]/i.test(first)) {
        const rest = qLines.slice(1).join('\n').trim();
        if (rest) blocks.push({ type: 'center', text: rest });
      } else if (/^\[!quote\]/i.test(first)) {
        const ref = first.replace(/^\[!quote\]\s*/i, '').trim() || null;
        blocks.push(...splitStackedQuoteBlocks(ref, qLines.slice(1)));
      } else {
        const firstIsLooseRef = qLines.length > 1 && SCRIPTURE_REF_RE.test(first);
        if (firstIsLooseRef && !STANDALONE_CANONICAL_REF_RE.test(first)) {
          blocks.push(...splitStackedQuoteBlocks(first, qLines.slice(1)));
        } else {
          blocks.push(...splitStackedQuoteBlocks(null, qLines));
        }
      }
      continue;
    }

    // 4. Markdown Table
    if (isTableRow(line) && idx + 1 < rawLines.length && /^\s*\|[\s:|-]+\|\s*$/.test(rawLines[idx + 1])) {
      const parseCells = (r) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseCells(rawLines[idx]);
      idx += 2; // skip header & separator
      const rows = [];
      while (idx < rawLines.length && isTableRow(rawLines[idx])) {
        rows.push(parseCells(rawLines[idx]));
        idx++;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // 5. Bullet or Numbered List
    if (isBullet(line) || isOrdered(line)) {
      const ordered = isOrdered(line);
      const items = [];
      const markers = [];
      while (idx < rawLines.length && (ordered ? isOrdered(rawLines[idx]) : isBullet(rawLines[idx]))) {
        if (ordered) {
          const m = rawLines[idx].match(/^\s*((?:\d+[.)]|[a-z]\)))\s+([\s\S]*)$/i);
          markers.push(m[1]);
          items.push(m[2].trim());
        } else {
          items.push(rawLines[idx].replace(/^\s*[-*•]\s+/, '').trim());
        }
        idx++;
      }
      blocks.push(ordered ? { type: 'list', ordered: true, markers, items } : { type: 'list', ordered: false, items });
      continue;
    }

    // 6. Standard Paragraph (joins soft-wrapped lines with space; preserves hard line breaks ending in 2+ spaces, "\", or <br>)
    const pLines = [];
    let indent = false;
    if (/^\s*->\s+/.test(line)) indent = true;
    while (
      idx < rawLines.length &&
      rawLines[idx].trim() &&
      !isHeading(rawLines[idx]) &&
      !isQuoteStart(rawLines[idx]) &&
      !isBullet(rawLines[idx]) &&
      !isOrdered(rawLines[idx]) &&
      !isTableRow(rawLines[idx]) &&
      !isImageLine(rawLines[idx])
    ) {
      pLines.push(rawLines[idx].replace(/^\s*->\s+/, ''));
      idx++;
    }
    let pText = '';
    for (let li = 0; li < pLines.length; li++) {
      const curRaw = pLines[li].replace(/<br\s*\/?>/gi, '\n');
      const isHardBreak = /(?: {2,}|\\)$/.test(curRaw);
      const cleanLine = curRaw.replace(/\\$/, '').trim();
      if (!pText) {
        pText = cleanLine;
      } else {
        const prevRaw = pLines[li - 1];
        const prevHard = /(?: {2,}|\\)$|<br\s*\/?>$/i.test(prevRaw);
        pText += prevHard ? `\n${cleanLine}` : ` ${cleanLine}`;
      }
      if (isHardBreak && li === pLines.length - 1) pText = pText.trimEnd();
    }
    pText = pText.trim();
    if (pText) blocks.push(indent ? { type: 'paragraph', indent: true, text: pText } : { type: 'paragraph', text: pText });
  }

  const wordCount = computeWordCount(blocks);
  return {
    meta,
    chapter: {
      bookId,
      chapterNo: meta.chapterNo,
      title: meta.title,
      wordCount,
      readMinutes: Math.max(1, Math.ceil(wordCount / 180)),
      blocks,
    },
  };
}

function finalizeBookOutputs({ outBookDir, manifest, chapterPayloads, r2Base }) {
  const cleanBase = String(r2Base || DEFAULT_R2_BASE).replace(/\/+$/, '');
  const bookId = manifest.id;
  const downloadKey = `books/${bookId}/bundle.json.gz`;

  const enrichedManifest = {
    ...manifest,
    coverUrl: `${cleanBase}/${manifest.coverKey}`,
    thumbUrl: `${cleanBase}/${manifest.thumbKey}`,
    manifestUrl: `${cleanBase}/${manifest.manifestKey}`,
    downloadKey,
    downloadUrl: `${cleanBase}/${downloadKey}`,
    compression: 'gzip',
  };

  const bundleObj = {
    schemaVersion: 1,
    builtAt: enrichedManifest.builtAt,
    manifest: enrichedManifest,
    chapters: chapterPayloads,
  };
  const jsonBuf = Buffer.from(JSON.stringify(bundleObj), 'utf8');
  const gzBuf = zlib.gzipSync(jsonBuf, { level: 9 });
  fs.writeFileSync(path.join(outBookDir, 'bundle.json.gz'), gzBuf);

  enrichedManifest.downloadSizeBytes = gzBuf.byteLength;
  enrichedManifest.uncompressedSizeBytes = jsonBuf.byteLength;
  enrichedManifest.checksum = crypto.createHash('sha256').update(gzBuf).digest('hex');

  fs.writeFileSync(path.join(outBookDir, 'manifest.json'), JSON.stringify(enrichedManifest, null, 2));
  const { chapters: _omit, ...catalogEntry } = enrichedManifest;
  return { catalogEntry, manifest: enrichedManifest };
}

export async function compileBookFromSource(sourceBookDir, inputDir, outputRoot, metaOverrides = {}, pdfDoc = null, pdfStem = '', opts = {}) {
  const bookId = path.basename(sourceBookDir);
  const bookJsonPath = path.join(sourceBookDir, 'book.json');
  const sourceMeta = fs.existsSync(bookJsonPath) ? JSON.parse(fs.readFileSync(bookJsonPath, 'utf8')) : {};
  const override = metaOverrides[bookId] || {};

  const title = (override.title || sourceMeta.title || bookId.replace(/-/g, ' ')).trim();
  const author = (override.author || sourceMeta.author || 'Christian Resource').trim();
  const summary = (override.summary ?? sourceMeta.summary ?? '').trim();
  const categoryName = (override.category || sourceMeta.category || 'Christian Living').trim();
  const featured = Boolean(override.featured ?? sourceMeta.featured);
  const { workId, language, languageLabel } = deriveWorkAndLanguage(
    bookId,
    override.workId || sourceMeta.workId,
    override.language || sourceMeta.language,
    override.languageLabel || sourceMeta.languageLabel
  );

  const outBookDir = path.join(outputRoot, 'books', bookId);
  const chaptersOutDir = path.join(outBookDir, 'chapters');
  fs.mkdirSync(chaptersOutDir, { recursive: true });
  // Remove stale chapter JSONs in case chapters were renumbered/trimmed
  for (const oldF of fs.readdirSync(chaptersOutDir).filter((f) => f.endsWith('.json'))) {
    fs.unlinkSync(path.join(chaptersOutDir, oldF));
  }

  // Copy optional source assets folder (inline diagrams/illustrations) into output
  const sourceAssetsDir = path.join(sourceBookDir, 'assets');
  if (fs.existsSync(sourceAssetsDir)) {
    const outAssetsDir = path.join(outBookDir, 'assets');
    fs.rmSync(outAssetsDir, { recursive: true, force: true });
    fs.cpSync(sourceAssetsDir, outAssetsDir, { recursive: true });
  }

  const { coverKey, thumbKey, coverSource } = await generateBookCoverAssets(
    pdfDoc,
    inputDir,
    pdfStem || bookId,
    outBookDir,
    bookId
  );

  const srcChDir = path.join(sourceBookDir, 'chapters');
  const mdFiles = fs.existsSync(srcChDir)
    ? fs.readdirSync(srcChDir).filter((f) => f.toLowerCase().endsWith('.md')).sort()
    : [];

  let totalSizeBytes = 0;
  let totalReadMinutes = 0;
  const chapterMeta = [];
  const chapterPayloads = {};

  mdFiles.forEach((file, idx) => {
    const raw = fs.readFileSync(path.join(srcChDir, file), 'utf8');
    const { meta, chapter } = parseChapterMarkdown(raw, idx + 1, bookId);
    const chNo = meta.chapterNo || idx + 1;
    const fname = `${String(chNo).padStart(3, '0')}.json`;
    const payload = { ...chapter, chapterNo: chNo };
    const chJson = JSON.stringify(payload);
    fs.writeFileSync(path.join(chaptersOutDir, fname), chJson);
    chapterPayloads[String(chNo)] = payload;
    const chBytes = Buffer.byteLength(chJson, 'utf8');
    totalSizeBytes += chBytes;
    totalReadMinutes += payload.readMinutes;
    chapterMeta.push({
      chapterNo: chNo,
      title: payload.title,
      wordCount: payload.wordCount,
      readMinutes: payload.readMinutes,
      key: `books/${bookId}/chapters/${fname}`,
      sizeBytes: chBytes,
      pdfPageStart: meta.pdfPageStart || 1,
      pdfPageEnd: meta.pdfPageEnd || meta.pdfPageStart || 1,
    });
  });

  chapterMeta.sort((a, b) => a.chapterNo - b.chapterNo);

  const baseManifest = {
    id: bookId,
    workId,
    title,
    author,
    category: categoryName,
    featured,
    ageGroup: null,
    language,
    languageLabel,
    summary,
    pageCount: sourceMeta.pageCount || (pdfDoc ? pdfDoc.numPages : 0),
    chapterCount: chapterMeta.length,
    totalReadMinutes,
    sizeBytes: totalSizeBytes,
    coverKey,
    thumbKey,
    manifestKey: `books/${bookId}/manifest.json`,
    linkedAudioTrackId: sourceMeta.linkedAudioTrackId || null,
    fallbackPdfKey: null,
    published: true,
    builtAt: new Date().toISOString(),
    chapters: chapterMeta,
  };

  const { catalogEntry, manifest } = finalizeBookOutputs({
    outBookDir,
    manifest: baseManifest,
    chapterPayloads,
    r2Base: opts.r2Base,
  });

  console.log(`[${bookId}] (from Markdown source) "${title}" -> ${chapterMeta.length} chapters, ${totalReadMinutes} min read, ${(manifest.downloadSizeBytes / 1024).toFixed(1)} KB gz, cover=${coverSource}`);
  return { catalogEntry, manifest, firstChapterPath: path.join(chaptersOutDir, '001.json') };
}

async function processPdf(pdfPath, inputDir, sourceRoot, outputRoot, metaOverrides = {}, opts = {}) {
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const doc = await pdfjsLib.getDocument({ data, disableFontFace: true }).promise;
  const meta = await doc.getMetadata().catch(() => ({ info: {} }));
  const info = meta?.info || {};

  const pdfStem = path.basename(pdfPath, '.pdf');
  const bookId = slugify(pdfStem);
  const override = metaOverrides[bookId] || {};

  const sourceBookDir = path.join(sourceRoot, bookId);
  const sourceChaptersDir = path.join(sourceBookDir, 'chapters');
  const hasExistingSource =
    fs.existsSync(sourceChaptersDir) &&
    fs.readdirSync(sourceChaptersDir).some((f) => f.toLowerCase().endsWith('.md'));

  // Prefer human-edited Markdown source when present (unless regenerating source from PDF)
  if (!opts.exportSource && hasExistingSource) {
    return compileBookFromSource(sourceBookDir, inputDir, outputRoot, metaOverrides, doc, pdfStem, opts);
  }

  const title = (override.title || info.Title || pdfStem.replace(/[-_]+/g, ' ')).trim();
  const author = (override.author || info.Author || 'Christian Resource').trim();
  const summary = (override.summary ?? info.Subject ?? '').trim();
  const categoryName = (override.category || 'Christian Living').trim();
  const featured = Boolean(override.featured);
  const { workId, language, languageLabel } = deriveWorkAndLanguage(
    bookId,
    override.workId,
    override.language,
    override.languageLabel
  );

  const startPage = Math.max(1, Number(override.contentStartPage) || 1);
  const endPage = Math.min(doc.numPages, Number(override.contentEndPage) || doc.numPages);

  const pagesData = [];
  for (let p = startPage; p <= endPage; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    pagesData.push({ pageNo: p, lines: extractCleanPageLines(tc) });
  }

  const chapters = buildChaptersFromPages(pagesData, title);

  if (opts.exportSource) {
    fs.mkdirSync(sourceChaptersDir, { recursive: true });
    fs.mkdirSync(path.join(sourceBookDir, 'assets'), { recursive: true });
    const bookMetaPath = path.join(sourceBookDir, 'book.json');
    if (opts.forceExportSource || !fs.existsSync(bookMetaPath)) {
      fs.writeFileSync(
        bookMetaPath,
        JSON.stringify(
          {
            id: bookId,
            pdfFile: path.basename(pdfPath),
            title,
            author,
            category: categoryName,
            language,
            summary,
            pageCount: doc.numPages,
            contentStartPage: startPage,
            contentEndPage: endPage,
            linkedAudioTrackId: null,
          },
          null,
          2
        )
      );
    }

    let writtenCount = 0;
    let skippedCount = 0;
    for (const ch of chapters) {
      const fname = `${String(ch.chapterNo).padStart(3, '0')}-${slugify(ch.title).slice(0, 40)}.md`;
      const existingMatch = fs
        .readdirSync(sourceChaptersDir)
        .find((f) => f.startsWith(`${String(ch.chapterNo).padStart(3, '0')}-`) && f.endsWith('.md'));
      const targetPath = path.join(sourceChaptersDir, existingMatch || fname);
      if (!opts.forceExportSource && fs.existsSync(targetPath)) {
        skippedCount++;
        continue;
      }
      fs.writeFileSync(targetPath, blocksToMarkdown(ch));
      writtenCount++;
    }
    console.log(`[${bookId}] Exported Markdown source -> ${sourceChaptersDir} (wrote ${writtenCount}, kept existing ${skippedCount})`);
    return compileBookFromSource(sourceBookDir, inputDir, outputRoot, metaOverrides, doc, pdfStem, opts);
  }

  const outBookDir = path.join(outputRoot, 'books', bookId);
  const chaptersDir = path.join(outBookDir, 'chapters');
  fs.mkdirSync(chaptersDir, { recursive: true });

  const { coverKey, thumbKey, coverSource } = await generateBookCoverAssets(
    doc,
    inputDir,
    pdfStem,
    outBookDir,
    bookId
  );

  let totalSizeBytes = 0;
  let totalReadMinutes = 0;
  const chapterMeta = [];
  const chapterPayloads = {};

  for (const ch of chapters) {
    const fname = `${String(ch.chapterNo).padStart(3, '0')}.json`;
    const { pdfPageStart: _s, pdfPageEnd: _e, ...cleanCh } = ch;
    const chPayload = { bookId, ...cleanCh };
    const chJson = JSON.stringify(chPayload);
    fs.writeFileSync(path.join(chaptersDir, fname), chJson);
    chapterPayloads[String(ch.chapterNo)] = chPayload;
    const chBytes = Buffer.byteLength(chJson, 'utf8');
    totalSizeBytes += chBytes;
    totalReadMinutes += ch.readMinutes;
    chapterMeta.push({
      chapterNo: ch.chapterNo,
      title: ch.title,
      wordCount: ch.wordCount,
      readMinutes: ch.readMinutes,
      key: `books/${bookId}/chapters/${fname}`,
      sizeBytes: chBytes,
      pdfPageStart: ch.pdfPageStart,
      pdfPageEnd: ch.pdfPageEnd,
    });
  }

  const baseManifest = {
    id: bookId,
    workId,
    title,
    author,
    category: categoryName,
    featured,
    ageGroup: null,
    language,
    languageLabel,
    summary,
    pageCount: doc.numPages,
    chapterCount: chapters.length,
    totalReadMinutes,
    sizeBytes: totalSizeBytes,
    coverKey,
    thumbKey,
    manifestKey: `books/${bookId}/manifest.json`,
    linkedAudioTrackId: null,
    fallbackPdfKey: null,
    published: true,
    builtAt: new Date().toISOString(),
    chapters: chapterMeta,
  };

  const { catalogEntry, manifest } = finalizeBookOutputs({
    outBookDir,
    manifest: baseManifest,
    chapterPayloads,
    r2Base: opts.r2Base,
  });

  console.log(`[${bookId}] "${title}" by ${author}: PDF p${startPage}-${endPage}/${doc.numPages} -> ${chapters.length} chapters, ${totalReadMinutes} min read, ${(manifest.downloadSizeBytes / 1024).toFixed(1)} KB gz, cover=${coverSource}`);
  return { catalogEntry, manifest, firstChapterPath: path.join(chaptersDir, '001.json') };
}

export async function runBookBuild(customOpts = {}) {
  const opts = { ...parseArgs(process.argv.slice(2)), ...customOpts };
  if (!fs.existsSync(opts.input)) {
    throw new Error(`Input Literature directory not found: ${opts.input}`);
  }

  const metaPath = path.join(opts.input, 'books-meta.json');
  const metaOverrides = fs.existsSync(metaPath)
    ? JSON.parse(fs.readFileSync(metaPath, 'utf8'))
    : {};

  const pdfs = fs.readdirSync(opts.input).filter((f) => f.toLowerCase().endsWith('.pdf')).sort();
  if (!pdfs.length) {
    throw new Error(`No .pdf files found in ${opts.input}`);
  }

  const catalog = [];
  const processedIds = new Set();
  let firstBuilt = null;
  for (const file of pdfs) {
    const bid = slugify(path.basename(file, '.pdf'));
    if (metaOverrides[bid]?.skip) {
      console.log(`[${bid}] Skipped (skip: true in books-meta.json)`);
      continue;
    }
    processedIds.add(bid);
    if (opts.onlyBook && bid !== opts.onlyBook) {
      // Preserve existing catalog entry for non-targeted books during fast single-book rebuilds
      const existingManifestPath = path.join(opts.output, 'books', bid, 'manifest.json');
      if (fs.existsSync(existingManifestPath)) {
        const em = JSON.parse(fs.readFileSync(existingManifestPath, 'utf8'));
        const { chapters: _omit, ...entry } = em;
        catalog.push(entry);
        continue;
      }
    }
    const built = await processPdf(path.join(opts.input, file), opts.input, opts.source, opts.output, metaOverrides, opts);
    catalog.push(built.catalogEntry);
    if (!firstBuilt) firstBuilt = built;
  }

  // Also compile any Markdown-only book folders in ../LiteratureSource (e.g. non-PDF editions imported via Markdown)
  if (fs.existsSync(opts.source)) {
    for (const dirName of fs.readdirSync(opts.source).sort()) {
      const srcBookDir = path.join(opts.source, dirName);
      if (!fs.statSync(srcBookDir).isDirectory()) continue;
      if (processedIds.has(dirName) || metaOverrides[dirName]?.skip) continue;
      const chDir = path.join(srcBookDir, 'chapters');
      if (!fs.existsSync(chDir) || !fs.readdirSync(chDir).some((f) => f.toLowerCase().endsWith('.md'))) continue;
      if (opts.onlyBook && dirName !== opts.onlyBook) {
        const existingManifestPath = path.join(opts.output, 'books', dirName, 'manifest.json');
        if (fs.existsSync(existingManifestPath)) {
          const em = JSON.parse(fs.readFileSync(existingManifestPath, 'utf8'));
          const { chapters: _omit, ...entry } = em;
          catalog.push(entry);
          continue;
        }
      }
      const built = await compileBookFromSource(srcBookDir, opts.input, opts.output, metaOverrides, null, dirName, opts);
      catalog.push(built.catalogEntry);
      if (!firstBuilt) firstBuilt = built;
    }
  }

  const generatedAt = new Date().toISOString();
  const categories = Array.from(new Set(catalog.map((b) => b.category).filter(Boolean)));
  const langMap = new Map();
  for (const b of catalog) {
    if (b.language && !langMap.has(b.language)) {
      langMap.set(b.language, b.languageLabel || b.language);
    }
  }
  const supportedLanguages = Array.from(langMap.entries()).map(([code, label]) => ({ code, label }));
  const featuredWorkIds = Array.from(
    new Set(catalog.filter((b) => b.featured).map((b) => b.workId || b.id))
  );
  if (!featuredWorkIds.length && catalog[0]) {
    featuredWorkIds.push(catalog[0].workId || catalog[0].id);
  }

  const catalogDir = path.join(opts.output, 'books');
  fs.mkdirSync(catalogDir, { recursive: true });
  fs.writeFileSync(
    path.join(catalogDir, 'catalog.json'),
    JSON.stringify({ version: 1, generatedAt, books: catalog }, null, 2)
  );

  const firestoreSeed = {
    catalogVersion: 1,
    schemaVersion: 1,
    generatedAt,
    supportedLanguages,
    categories,
    featuredWorkIds,
    books: catalog,
  };
  const seedPath = path.join(opts.output, 'books-catalog-seed.json');
  fs.writeFileSync(seedPath, JSON.stringify(firestoreSeed, null, 2));
  console.log(`\nWrote book JSONs, covers & bundles to: ${catalogDir}`);
  console.log(`Wrote Firestore seed JSON to: ${seedPath}`);

  if (opts.syncStarter && firstBuilt) {
    const litDir = path.resolve(REPO_ROOT, 'src', 'features', 'literature');
    fs.writeFileSync(path.join(litDir, 'starterManifest.json'), JSON.stringify(firstBuilt.manifest, null, 2));
    if (fs.existsSync(firstBuilt.firstChapterPath)) {
      fs.copyFileSync(firstBuilt.firstChapterPath, path.join(litDir, 'starterChapter001.json'));
    }
    console.log(`Synced starterManifest & starterChapter001 from "${firstBuilt.manifest.id}"`);
  }

  if (opts.syncPublic) {
    const publicBooksDir = path.resolve(REPO_ROOT, 'public', 'books');
    fs.rmSync(publicBooksDir, { recursive: true, force: true });
    fs.cpSync(catalogDir, publicBooksDir, { recursive: true });
    console.log(`Copied built books into local app static folder: ${publicBooksDir}`);
  }
  return catalog;
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  runBookBuild().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
