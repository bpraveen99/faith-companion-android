#!/usr/bin/env node
/**
 * Faith Companion — Local Side-by-Side Book Proofreading & Rich-Text Studio
 *
 * Left pane:  Original PDF synced to the active chapter's page
 * Right pane: Visual formatting toolbar + Markdown editor + Live Reader Preview
 * Saving writes directly to ../LiteratureSource/{bookId}/chapters/*.md and
 * rebuilds ../LiteratureBuild/r2 + public/books + starter files immediately.
 *
 * Usage:
 *   npm run literature:studio
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
import { parseChapterMarkdown, runBookBuild } from './prepare-books.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const SOURCE_ROOT = path.resolve(REPO_ROOT, '..', 'LiteratureSource');
const INPUT_ROOT = path.resolve(REPO_ROOT, '..', 'Literature');
const OUTPUT_ROOT = path.resolve(REPO_ROOT, '..', 'LiteratureBuild', 'r2');
const STUDIO_HTML_PATH = path.join(__dirname, 'studio-ui.html');

const PORT = Number(process.env.STUDIO_PORT || 4175);

function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function readBody(req, maxBytes = 15 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on('data', (c) => {
      total += c.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function safeJoin(baseDir, relPath) {
  const target = path.resolve(baseDir, relPath);
  if (!target.startsWith(baseDir + path.sep) && target !== baseDir) {
    throw new Error('Invalid path');
  }
  return target;
}

function listStudioBooks() {
  if (!fs.existsSync(SOURCE_ROOT)) return [];
  const dirs = fs
    .readdirSync(SOURCE_ROOT)
    .filter((d) => fs.statSync(path.join(SOURCE_ROOT, d)).isDirectory())
    .sort();

  return dirs.map((bookId) => {
    const bookDir = path.join(SOURCE_ROOT, bookId);
    const metaPath = path.join(bookDir, 'book.json');
    const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf8')) : {};
    const chDir = path.join(bookDir, 'chapters');
    const files = fs.existsSync(chDir)
      ? fs.readdirSync(chDir).filter((f) => f.toLowerCase().endsWith('.md')).sort()
      : [];

    const chapters = files.map((file, idx) => {
      const raw = fs.readFileSync(path.join(chDir, file), 'utf8');
      const parsed = parseChapterMarkdown(raw, idx + 1, bookId);
      return {
        file,
        chapterNo: parsed.meta.chapterNo || idx + 1,
        title: parsed.meta.title || file,
        pdfPageStart: parsed.meta.pdfPageStart || 1,
        pdfPageEnd: parsed.meta.pdfPageEnd || parsed.meta.pdfPageStart || 1,
        wordCount: parsed.chapter.wordCount,
        readMinutes: parsed.chapter.readMinutes,
      };
    });

    chapters.sort((a, b) => a.chapterNo - b.chapterNo);

    return {
      id: bookId,
      title: meta.title || bookId,
      author: meta.author || 'Christian Resource',
      pdfFile: meta.pdfFile || null,
      pageCount: meta.pageCount || 0,
      chapters,
    };
  });
}

function streamFileWithRange(req, res, filePath, contentType) {
  const stat = fs.statSync(filePath);
  const range = req.headers.range;
  if (range) {
    const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
    const start = parseInt(startStr, 10) || 0;
    const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': contentType,
    });
    fs.createReadStream(filePath, { start, end }).pipe(res);
  } else {
    res.writeHead(200, {
      'Content-Length': stat.size,
      'Accept-Ranges': 'bytes',
      'Content-Type': contentType,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
  }
}

const MIME_MAP = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

const server = http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url || '/', `http://localhost:${PORT}`);
    const pathname = u.pathname;

    if (req.method === 'GET' && pathname === '/') {
      const html = fs.readFileSync(STUDIO_HTML_PATH, 'utf8');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(html);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/books') {
      return sendJson(res, 200, { books: listStudioBooks() });
    }

    if (req.method === 'GET' && pathname === '/api/chapter') {
      const bookId = u.searchParams.get('bookId') || '';
      const file = u.searchParams.get('file') || '';
      const filePath = safeJoin(path.join(SOURCE_ROOT, bookId, 'chapters'), file);
      if (!fs.existsSync(filePath)) return sendJson(res, 404, { error: 'Chapter not found' });
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = parseChapterMarkdown(raw, 1, bookId);
      return sendJson(res, 200, { raw, ...parsed });
    }

    if (req.method === 'POST' && pathname === '/api/preview') {
      const buf = await readBody(req);
      const { bookId = '', raw = '' } = JSON.parse(buf.toString('utf8'));
      const parsed = parseChapterMarkdown(raw, 1, bookId);
      return sendJson(res, 200, parsed);
    }

    if (req.method === 'POST' && pathname === '/api/chapter') {
      const buf = await readBody(req);
      const { bookId = '', file = '', raw = '' } = JSON.parse(buf.toString('utf8'));
      if (!bookId || !file) return sendJson(res, 400, { error: 'Missing bookId or file' });
      const filePath = safeJoin(path.join(SOURCE_ROOT, bookId, 'chapters'), file);
      fs.writeFileSync(filePath, raw.endsWith('\n') ? raw : `${raw}\n`, 'utf8');
      await runBookBuild({
        input: INPUT_ROOT,
        source: SOURCE_ROOT,
        output: OUTPUT_ROOT,
        onlyBook: bookId,
        syncStarter: true,
        syncPublic: true,
      });
      const parsed = parseChapterMarkdown(raw, 1, bookId);
      return sendJson(res, 200, { saved: true, ...parsed });
    }

    if (req.method === 'POST' && pathname === '/api/sync-android') {
      const cmd = process.platform === 'win32'
        ? 'npm.cmd run build && npx.cmd cap sync android'
        : 'npm run build && npx cap sync android';
      await new Promise((resolve, reject) => {
        exec(cmd, { cwd: REPO_ROOT, maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
          if (err) reject(new Error(stderr || stdout || err.message));
          else resolve();
        });
      });
      return sendJson(res, 200, { synced: true });
    }

    if (req.method === 'POST' && pathname === '/api/upload-asset') {
      const bookId = u.searchParams.get('bookId') || '';
      const rawName = (u.searchParams.get('filename') || `diagram-${Date.now()}.png`).replace(/[^a-zA-Z0-9._-]/g, '-');
      if (!bookId) return sendJson(res, 400, { error: 'Missing bookId' });
      const assetsDir = safeJoin(path.join(SOURCE_ROOT, bookId), 'assets');
      fs.mkdirSync(assetsDir, { recursive: true });
      const buf = await readBody(req);
      const target = safeJoin(assetsDir, rawName);
      fs.writeFileSync(target, buf);
      return sendJson(res, 200, { relPath: `assets/${rawName}` });
    }

    if (req.method === 'GET' && pathname.startsWith('/api/pdf/')) {
      const bookId = decodeURIComponent(pathname.slice('/api/pdf/'.length));
      const bookJsonPath = safeJoin(path.join(SOURCE_ROOT, bookId), 'book.json');
      if (!fs.existsSync(bookJsonPath)) return sendJson(res, 404, { error: 'Book metadata not found' });
      const meta = JSON.parse(fs.readFileSync(bookJsonPath, 'utf8'));
      if (!meta.pdfFile) return sendJson(res, 404, { error: 'PDF file not linked' });
      const pdfPath = safeJoin(INPUT_ROOT, meta.pdfFile);
      if (!fs.existsSync(pdfPath)) return sendJson(res, 404, { error: 'PDF missing' });
      return streamFileWithRange(req, res, pdfPath, 'application/pdf');
    }

    if (req.method === 'GET' && pathname.startsWith('/books/')) {
      // Serve assets from LiteratureSource first, then LiteratureBuild/r2
      const rel = decodeURIComponent(pathname.slice('/books/'.length));
      const parts = rel.split('/');
      const bookId = parts[0];
      const subRel = parts.slice(1).join('/');
      const srcAsset = safeJoin(path.join(SOURCE_ROOT, bookId), subRel);
      const builtAsset = safeJoin(path.join(OUTPUT_ROOT, 'books', bookId), subRel);
      const target = fs.existsSync(srcAsset) ? srcAsset : builtAsset;
      if (!fs.existsSync(target)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_MAP[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(target).pipe(res);
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  } catch (err) {
    console.error('[Studio Error]', err);
    sendJson(res, 500, { error: err.message || 'Server error' });
  }
});

server.listen(PORT, () => {
  const url = `http://localhost:${PORT}`;
  console.log(`\nLiterature Proofreading Studio running at: ${url}`);
  console.log(`Editing source folder: ${SOURCE_ROOT}`);
  console.log(`Rebuilding R2 + public/books automatically on every Save (Ctrl+S).\nPress Ctrl+C to stop.`);
  if (!process.env.NO_OPEN) {
    const openCmd = process.platform === 'win32' ? `start "" "${url}"` : `open "${url}"`;
    exec(openCmd, () => {});
  }
});
