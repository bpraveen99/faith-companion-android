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
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const pdfjsLib = require('pdf-parse/lib/pdf.js/v1.10.100/build/pdf.js');

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const opts = {
    input: path.resolve(REPO_ROOT, '..', 'Literature'),
    output: path.resolve(REPO_ROOT, '..', 'LiteratureBuild', 'r2'),
    syncPublic: false,
    syncStarter: false,
  };
  for (const arg of argv) {
    if (arg.startsWith('--input=')) opts.input = path.resolve(arg.slice(8));
    else if (arg.startsWith('--output=')) opts.output = path.resolve(arg.slice(9));
    else if (arg === '--sync-public') opts.syncPublic = true;
    else if (arg === '--sync-starter') opts.syncStarter = true;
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
        // Long numbered teaching points at >=13pt (e.g. "1) Because God has revealed...") belong as paragraphs, not giant H2s
        const isNumberedPointPara = /^\d+[.)]\s+/.test(joined) && (joined.length > 72 || /[.!]$/.test(joined));
        blocks.push({ type: isNumberedPointPara ? 'paragraph' : 'heading', ...(isNumberedPointPara ? {} : { level: 2 }), text: joined });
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
        const startsNewRef = i > startAt && SCRIPTURE_REF_RE.test(ql.text);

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
      const quoteText = verseParas.filter(Boolean).join('\n');
      if (quoteText) {
        blocks.push(ref ? { type: 'quote', ref, text: quoteText } : { type: 'quote', text: quoteText });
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
      const wordCount = blocks.reduce((sum, b) => sum + (b.text ? b.text.split(/\s+/).length : 0), 0);
      return { chapterNo: idx + 1, title: ch.title, wordCount, readMinutes: Math.max(1, Math.ceil(wordCount / 180)), blocks };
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
    const wordCount = blocks.reduce((sum, b) => sum + (b.text ? b.text.split(/\s+/).length : 0), 0);
    result.push({
      chapterNo: c + 1,
      title: chapterStarts[c].title,
      wordCount,
      readMinutes: Math.max(1, Math.ceil(wordCount / 180)),
      blocks,
    });
  }
  return result;
}

async function processPdf(pdfPath, inputDir, outputRoot, metaOverrides = {}) {
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const doc = await pdfjsLib.getDocument({ data, disableFontFace: true }).promise;
  const meta = await doc.getMetadata().catch(() => ({ info: {} }));
  const info = meta?.info || {};

  const pdfStem = path.basename(pdfPath, '.pdf');
  const bookId = slugify(pdfStem);
  const override = metaOverrides[bookId] || {};

  const title = (override.title || info.Title || pdfStem.replace(/[-_]+/g, ' ')).trim();
  const author = (override.author || info.Author || 'Christian Resource').trim();
  const summary = (override.summary ?? info.Subject ?? '').trim();
  const categoryName = (override.category || 'Christian Living').trim();
  const language = (override.language || 'en').trim();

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

  const startPage = Math.max(1, Number(override.contentStartPage) || 1);
  const endPage = Math.min(doc.numPages, Number(override.contentEndPage) || doc.numPages);

  const pagesData = [];
  for (let p = startPage; p <= endPage; p++) {
    const page = await doc.getPage(p);
    const tc = await page.getTextContent();
    pagesData.push({ pageNo: p, lines: extractCleanPageLines(tc) });
  }

  const chapters = buildChaptersFromPages(pagesData, title);
  let totalSizeBytes = 0;
  let totalReadMinutes = 0;
  const chapterMeta = [];

  for (const ch of chapters) {
    const fname = `${String(ch.chapterNo).padStart(3, '0')}.json`;
    const chPayload = { bookId, ...ch };
    const chJson = JSON.stringify(chPayload);
    fs.writeFileSync(path.join(chaptersDir, fname), chJson);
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
    });
  }

  const manifest = {
    id: bookId,
    title,
    author,
    category: categoryName,
    ageGroup: null,
    language,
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
    chapters: chapterMeta,
  };
  fs.writeFileSync(path.join(outBookDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  console.log(`[${bookId}] "${title}" by ${author}: PDF p${startPage}-${endPage}/${doc.numPages} -> ${chapters.length} chapters, ${totalReadMinutes} min read, cover=${coverSource}, ${(totalSizeBytes / 1024).toFixed(1)} KB JSON`);
  const { chapters: _omit, ...catalogEntry } = manifest;
  return { catalogEntry, manifest, firstChapterPath: path.join(chaptersDir, '001.json') };
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.input)) {
    console.error(`Input Literature directory not found: ${opts.input}`);
    process.exit(1);
  }

  const metaPath = path.join(opts.input, 'books-meta.json');
  const metaOverrides = fs.existsSync(metaPath)
    ? JSON.parse(fs.readFileSync(metaPath, 'utf8'))
    : {};

  const pdfs = fs.readdirSync(opts.input).filter((f) => f.toLowerCase().endsWith('.pdf')).sort();
  if (!pdfs.length) {
    console.error(`No .pdf files found in ${opts.input}`);
    process.exit(1);
  }

  const catalog = [];
  let firstBuilt = null;
  for (const file of pdfs) {
    const built = await processPdf(path.join(opts.input, file), opts.input, opts.output, metaOverrides);
    catalog.push(built.catalogEntry);
    if (!firstBuilt) firstBuilt = built;
  }

  const catalogDir = path.join(opts.output, 'books');
  fs.mkdirSync(catalogDir, { recursive: true });
  fs.writeFileSync(path.join(catalogDir, 'catalog.json'), JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), books: catalog }, null, 2));
  console.log(`\nWrote book JSONs & covers to: ${opts.output}`);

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
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
