#!/usr/bin/env node
/**
 * Faith Companion 2.0.0 — Spiritual Books PDF -> Chaptered JSON + WebP Converter
 *
 * Scans D:\Praveen\church-songs-app\Literature for PDFs and outputs:
 *   /public/books/{bookId}/cover.webp      (450x600 rendered/extracted from Page 1)
 *   /public/books/{bookId}/thumb.webp      (180x240)
 *   /public/books/{bookId}/manifest.json   (Book metadata + ordered chapters)
 *   /public/books/{bookId}/chapters/001.json ... (Canonical heading/paragraph blocks)
 *   /public/books/catalog.json             (Shelf catalog ready for R2/Firestore sync)
 *
 * Usage:
 *   node scripts/prepare-books.mjs [--input=<dir>] [--output=<dir>]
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
    output: path.resolve(REPO_ROOT, '..', 'LiteratureBuild'),
  };
  for (const arg of argv) {
    if (arg.startsWith('--input=')) opts.input = path.resolve(arg.slice(8));
    else if (arg.startsWith('--output=')) opts.output = path.resolve(arg.slice(9));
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
    .replace(/\b(fi|fl)\s+([a-z]{2,})/gi, '$1$2')
    .replace(/([a-z])(fi|fl)\s+([a-z]+)/gi, '$1$2$3')
    .replace(/\bL\s+ORD\b/g, 'LORD')
    .replace(/\bG\s+OD\b/g, 'GOD')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractCleanPageLines(textContent) {
  const lines = [];
  let curY = null;
  let curXEnd = null;
  let curFontMax = 10;
  let buf = '';

  for (const item of textContent.items) {
    const s = item.str;
    if (!s) continue;
    const x = item.transform[4];
    const y = item.transform[5];
    const fontSize = Math.abs(item.transform[0]) || Math.abs(item.transform[3]) || 10;

    if (curY === null || Math.abs(y - curY) > fontSize * 0.45) {
      if (buf.trim()) lines.push({ text: normalizeSpacing(buf), y: curY, fontSize: curFontMax });
      buf = s;
      curY = y;
      curXEnd = x + item.width;
      curFontMax = fontSize;
    } else {
      const gap = x - curXEnd;
      if (gap > fontSize * 0.20 && !buf.endsWith(' ') && !s.startsWith(' ')) buf += ' ';
      buf += s;
      curXEnd = Math.max(curXEnd, x + item.width);
      curFontMax = Math.max(curFontMax, fontSize);
    }
  }
  if (buf.trim()) lines.push({ text: normalizeSpacing(buf), y: curY, fontSize: curFontMax });
  return lines;
}

async function extractPage1Cover(doc, outBookDir, bookId) {
  const p1 = await doc.getPage(1);
  const ops = await p1.getOperatorList();
  for (let i = 0; i < ops.fnArray.length; i++) {
    if (ops.fnArray[i] === pdfjsLib.OPS.paintImageXObject || ops.fnArray[i] === pdfjsLib.OPS.paintJpegXObject) {
      const objName = ops.argsArray[i][0];
      const imgObj = await new Promise((res) => p1.objs.get(objName, res));
      if (!imgObj || !imgObj.data || !imgObj.width || !imgObj.height) continue;

      const channels = Math.round(imgObj.data.length / (imgObj.width * imgObj.height));
      if (channels !== 3 && channels !== 4 && channels !== 1) continue;

      const coverRel = `public/books/${bookId}/cover.webp`;
      const thumbRel = `public/books/${bookId}/thumb.webp`;
      const pipeline = sharp(Buffer.from(imgObj.data), {
        raw: { width: imgObj.width, height: imgObj.height, channels },
      });

      await pipeline.clone().resize(450, 600, { fit: 'cover' }).webp({ quality: 84 }).toFile(path.join(outBookDir, 'cover.webp'));
      await pipeline.clone().resize(180, 240, { fit: 'cover' }).webp({ quality: 80 }).toFile(path.join(outBookDir, 'thumb.webp'));
      return { coverKey: coverRel, thumbKey: thumbRel };
    }
  }
  return { coverKey: null, thumbKey: null };
}

function linesToParagraphBlocks(pageLines, bookTitleUpper, chapterTitleUpper = '') {
  const blocks = [];
  let para = '';
  let seenChapterHeading = false;

  const flushPara = () => {
    const clean = normalizeSpacing(para.trim());
    if (clean) blocks.push({ type: 'paragraph', text: clean });
    para = '';
  };

  for (const ln of pageLines) {
    const t = ln.text;
    const upper = t.toUpperCase();
    // Skip running page numbers, running book title, and duplicate running chapter headers
    if (/^\d{1,3}$/.test(t) || upper === bookTitleUpper) continue;
    if (chapterTitleUpper && upper === chapterTitleUpper) {
      if (seenChapterHeading) continue;
      seenChapterHeading = true;
    }

    const looksLikeHeading =
      (t.length <= 72 && ln.fontSize >= 12.5 && !/[.,;]$/.test(t)) ||
      (/^[A-Z0-9\s,'’:-]{4,60}$/.test(t) && t.length > 3);

    if (looksLikeHeading) {
      flushPara();
      blocks.push({ type: 'heading', level: 2, text: t });
    } else {
      para = para ? `${para} ${t}` : t;
      if (/[.!?…”"]$/.test(t) && t.length < 75) {
        flushPara();
      }
    }
  }
  flushPara();
  return blocks;
}

function buildChaptersFromPages(pagesData, metaTitle) {
  const bookTitleUpper = metaTitle.toUpperCase();

  // Detect numbered chapter headers starting on their own page/line: e.g. line `1` + chapter title, or `CHAPTER 1`
  const chapterStarts = [];
  let introStartIdx = -1;

  for (let p = 0; p < pagesData.length; p++) {
    const lines = pagesData[p].lines;
    if (!lines.length) continue;

    if (introStartIdx === -1 && lines[0].text.toUpperCase() === 'INTRODUCTION') {
      introStartIdx = p;
      chapterStarts.push({ pageIdx: p, title: 'Introduction', chapterNo: 0 });
      continue;
    }

    // Look for pattern: page header number, optional book title, then standalone chapter number `1..99` + ALL-CAPS title
    const filtered = lines.filter((l) => l.text.toUpperCase() !== bookTitleUpper);
    for (let i = 0; i < Math.min(4, filtered.length - 1); i++) {
      if (/^\d{1,2}$/.test(filtered[i].text)) {
        const nextLine = filtered[i + 1].text;
        const nVal = parseInt(filtered[i].text, 10);
        if (nVal >= 1 && nVal <= 60 && /^[A-Z][A-Z0-9\s,'’:-]{3,}$/.test(nextLine) && !nextLine.startsWith('CONTENTS')) {
          let rawTitle = nextLine;
          // Join wrapped 2nd line of an ALL-CAPS chapter title if present
          const lineAfter = filtered[i + 2];
          if (lineAfter && /^[A-Z][A-Z0-9\s,'’:-]{2,}$/.test(lineAfter.text) && lineAfter.fontSize >= filtered[i + 1].fontSize * 0.9) {
            rawTitle = `${rawTitle} ${lineAfter.text}`;
          }
          chapterStarts.push({
            pageIdx: p,
            rawUpper: rawTitle.toUpperCase(),
            title: rawTitle.replace(/\b\w+/g, (w) => w[0] + w.slice(1).toLowerCase()),
            chapterNo: nVal,
          });
          break;
        }
      }
    }
  }

  // Fallback: chunk every ~12 pages if a plain PDF has no detectable chapter markers
  if (!chapterStarts.length) {
    const chunks = [];
    for (let start = 0; start < pagesData.length; start += 12) {
      const end = Math.min(pagesData.length, start + 12);
      const combined = pagesData.slice(start, end).flatMap((pd) => pd.lines);
      chunks.push({ title: `Part ${chunks.length + 1}`, lines: combined });
    }
    return chunks.map((ch, idx) => {
      const blocks = linesToParagraphBlocks(ch.lines, bookTitleUpper);
      const wordCount = blocks.reduce((sum, b) => sum + (b.text ? b.text.split(/\s+/).length : 0), 0);
      return { chapterNo: idx + 1, title: ch.title, wordCount, readMinutes: Math.max(1, Math.ceil(wordCount / 180)), blocks };
    });
  }

  // Build ordered chapters from detected boundaries
  const result = [];
  for (let c = 0; c < chapterStarts.length; c++) {
    const startPage = chapterStarts[c].pageIdx;
    const endPage = c + 1 < chapterStarts.length ? chapterStarts[c + 1].pageIdx : pagesData.length;
    const lines = pagesData.slice(startPage, endPage).flatMap((pd) => pd.lines);
    const blocks = linesToParagraphBlocks(lines, bookTitleUpper, chapterStarts[c].rawUpper || '');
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

async function processPdf(pdfPath, outputRoot, categoryName = 'Christian Living') {
  const data = new Uint8Array(fs.readFileSync(pdfPath));
  const doc = await pdfjsLib.getDocument({ data, disableFontFace: true }).promise;
  const meta = await doc.getMetadata().catch(() => ({ info: {} }));
  const info = meta?.info || {};

  const title = (info.Title || path.basename(pdfPath, '.pdf').replace(/[-_]+/g, ' ')).trim();
  const author = (info.Author || 'Christian Resource').trim();
  const summary = (info.Subject || '').trim();
  const bookId = slugify(path.basename(pdfPath, '.pdf'));

  const outBookDir = path.join(outputRoot, 'public', 'books', bookId);
  const chaptersDir = path.join(outBookDir, 'chapters');
  fs.mkdirSync(chaptersDir, { recursive: true });

  const { coverKey, thumbKey } = await extractPage1Cover(doc, outBookDir, bookId);

  const pagesData = [];
  for (let p = 1; p <= doc.numPages; p++) {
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
      key: `public/books/${bookId}/chapters/${fname}`,
      sizeBytes: chBytes,
    });
  }

  const manifest = {
    id: bookId,
    title,
    author,
    category: categoryName,
    ageGroup: null,
    language: 'en',
    summary,
    pageCount: doc.numPages,
    chapterCount: chapters.length,
    totalReadMinutes,
    sizeBytes: totalSizeBytes,
    coverKey,
    thumbKey,
    manifestKey: `public/books/${bookId}/manifest.json`,
    linkedAudioTrackId: null,
    fallbackPdfKey: null,
    published: true,
    chapters: chapterMeta,
  };
  fs.writeFileSync(path.join(outBookDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

  console.log(`[${bookId}] "${title}" by ${author}: ${doc.numPages} PDF pages -> ${chapters.length} chapters, ${totalReadMinutes} min read, cover=${coverKey ? 'webp' : 'none'}, ${(totalSizeBytes / 1024).toFixed(1)} KB JSON`);
  const { chapters: _omit, ...catalogEntry } = manifest;
  return catalogEntry;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!fs.existsSync(opts.input)) {
    console.error(`Input Literature directory not found: ${opts.input}`);
    process.exit(1);
  }

  const pdfs = fs.readdirSync(opts.input).filter((f) => f.toLowerCase().endsWith('.pdf')).sort();
  if (!pdfs.length) {
    console.error(`No .pdf files found in ${opts.input}`);
    process.exit(1);
  }

  const catalog = [];
  for (const file of pdfs) {
    const entry = await processPdf(path.join(opts.input, file), opts.output);
    catalog.push(entry);
  }

  const catalogDir = path.join(opts.output, 'public', 'books');
  fs.mkdirSync(catalogDir, { recursive: true });
  fs.writeFileSync(path.join(catalogDir, 'catalog.json'), JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), books: catalog }, null, 2));
  console.log(`\nWrote book JSONs & covers to: ${opts.output}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
