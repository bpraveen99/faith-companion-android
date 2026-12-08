#!/usr/bin/env node
/**
 * Faith Companion 2.0.0 — Tag-First Audio Prep & R2 Catalog Snapshot Builder
 *
 * Scans an input Audio directory recursively, reads ID3/MP4 tags via `music-metadata`,
 * strips generic dummy placeholder tags, deduplicates & converts embedded cover art to WebP,
 * transcodes audio to AAC .m4a (+faststart) capped to source bitrate, and outputs a ready-to-upload
 * Cloudflare R2 directory tree + versioned JSON catalog snapshots.
 *
 * Usage:
 *   node scripts/prepare-audio.mjs [options]
 *
 * Options:
 *   --input=<dir>                 Source audio folder (default: ../Audio)
 *   --output=<dir>                Output build folder (default: ../AudioBuild)
 *   --version=<n>                 Catalog snapshot version integer (default: 1)
 *   --default-lang=<code>         Fallback ISO language code if untagged (default: te)
 *   --infer-album-from-folder     Treat parent folder as Album when Album ID3 tag is blank/dummy
 *   --dry-run                     Analyze tags & print warnings without writing media/files
 *   --skip-transcode              Generate catalog JSON & WebP art without running ffmpeg
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import Sanscript from 'sanscript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const AUDIO_EXTENSIONS = new Set(['.mp3', '.m4a', '.aac', '.wav', '.flac', '.ogg']);
const DUMMY_TITLE_RE = /^(track\s*\d+|audio\s*\d+|song\s*\d+|untitled(\s*\d+)?)$/i;
const DUMMY_ARTIST_VALUES = new Set(['artist', 'unknown', 'unknown artist', 'various', 'various artists', 'n/a', 'none']);
const DUMMY_ALBUM_VALUES = new Set(['album', 'unknown', 'unknown album', 'misc', 'singles', 'n/a', 'none']);
const DUMMY_GENRE_VALUES = new Set(['genre', 'unknown', 'other', 'none', 'n/a', 'misc']);
const FOLDER_SKIP_AS_ALBUM = new Set(['audio', 'individualsongs', 'individual songs', 'standalone', 'telugu', 'english', 'hindi']);

function parseArgs(argv) {
  const opts = {
    input: path.resolve(REPO_ROOT, '..', 'Audio'),
    output: path.resolve(REPO_ROOT, '..', 'AudioBuild'),
    version: 1,
    defaultLang: 'te',
    inferAlbumFromFolder: false,
    dryRun: false,
    skipTranscode: false,
  };
  for (const arg of argv) {
    if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--skip-transcode') opts.skipTranscode = true;
    else if (arg === '--infer-album-from-folder') opts.inferAlbumFromFolder = true;
    else if (arg.startsWith('--input=')) opts.input = path.resolve(arg.slice(8));
    else if (arg.startsWith('--output=')) opts.output = path.resolve(arg.slice(9));
    else if (arg.startsWith('--version=')) opts.version = Math.max(1, parseInt(arg.slice(10), 10) || 1);
    else if (arg.startsWith('--default-lang=')) opts.defaultLang = arg.slice(15).trim().toLowerCase() || 'te';
  }
  return opts;
}

function walkAudioFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkAudioFiles(full, out);
    } else if (entry.isFile() && AUDIO_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      out.push(full);
    }
  }
  return out.sort();
}

function slugify(value, fallback = 'item') {
  const clean = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (clean) return clean;
  const hash = crypto.createHash('sha1').update(String(value || fallback)).digest('hex').slice(0, 8);
  return `${fallback}-${hash}`;
}

function allocateUniqueId(baseSlug, usedSet, fallbackPrefix) {
  let id = baseSlug || `${fallbackPrefix}-1`;
  let counter = 2;
  while (usedSet.has(id)) {
    id = `${baseSlug}-${counter++}`;
  }
  usedSet.add(id);
  return id;
}

function cleanTitleFromFilename(filePath) {
  const base = path.basename(filePath, path.extname(filePath));
  return base
    .replace(/^\d{1,3}[\s._-]+/, '')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeLanguage(rawLang, filePath, fallbackLang) {
  const candidate = String(rawLang || '').trim().toLowerCase();
  const map = { te: 'te', tel: 'te', telugu: 'te', en: 'en', eng: 'en', english: 'en', hi: 'hi', hin: 'hi', hindi: 'hi', ta: 'ta', tamil: 'ta' };
  if (map[candidate]) return map[candidate];

  const pathLower = filePath.toLowerCase();
  if (pathLower.includes(`${path.sep}telugu${path.sep}`)) return 'te';
  if (pathLower.includes(`${path.sep}english${path.sep}`)) return 'en';
  if (pathLower.includes(`${path.sep}hindi${path.sep}`)) return 'hi';
  return fallbackLang;
}

function buildSearchAliases(values) {
  const aliases = new Set();
  for (const val of values) {
    if (!val) continue;
    const raw = String(val).trim();
    if (!raw) continue;
    const lower = raw.toLowerCase();
    aliases.add(lower);
    const collapsed = lower.replace(/aa/g, 'a').replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/[^a-z0-9\u0c00-\u0c7f\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (collapsed) aliases.add(collapsed);

    // If Telugu script is present, also emit Romanized ITRANS alias
    if (/[\u0c00-\u0c7f]/.test(raw)) {
      try {
        const roman = Sanscript.t(raw, 'telugu', 'itrans').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        if (roman) aliases.add(roman);
      } catch {
        // ignore transliteration edge errors
      }
    }
  }
  return [...aliases];
}

function parseRealArtists(common) {
  const rawList = [];
  if (Array.isArray(common.artists) && common.artists.length) rawList.push(...common.artists);
  else if (common.artist) rawList.push(common.artist);

  const cleaned = [];
  for (const entry of rawList) {
    for (const part of String(entry).split(/\s*(?:;|feat\.?|ft\.?)\s*/i)) {
      const name = part.trim();
      if (!name || DUMMY_ARTIST_VALUES.has(name.toLowerCase())) continue;
      if (!cleaned.includes(name)) cleaned.push(name);
    }
  }
  return cleaned;
}

function parseRealGenres(common) {
  const raw = Array.isArray(common.genre) ? common.genre : common.genre ? [common.genre] : [];
  const categories = [];
  for (const g of raw) {
    const clean = String(g || '').trim();
    if (!clean || DUMMY_GENRE_VALUES.has(clean.toLowerCase())) continue;
    if (!categories.includes(clean)) categories.push(clean);
  }
  return categories;
}

function findFfmpegBinary() {
  const candidates = [];
  // Check PATH first
  const probe = spawnSync('where.exe', ['ffmpeg'], { encoding: 'utf8' });
  if (probe.status === 0 && probe.stdout) {
    for (const line of probe.stdout.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (trimmed && fs.existsSync(trimmed)) candidates.push(trimmed);
    }
  }
  // Check common Windows locations & WinGet Packages/Links
  const localAppData = process.env.LOCALAPPDATA || '';
  candidates.push(
    'C:\\ffmpeg\\bin\\ffmpeg.exe',
    'D:\\ffmpeg\\bin\\ffmpeg.exe',
    path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'ffmpeg.exe')
  );
  const wingetPkgs = path.join(localAppData, 'Microsoft', 'WinGet', 'Packages');
  if (fs.existsSync(wingetPkgs)) {
    for (const pkg of fs.readdirSync(wingetPkgs)) {
      if (!pkg.toLowerCase().includes('ffmpeg')) continue;
      const pkgDir = path.join(wingetPkgs, pkg);
      for (const sub of fs.readdirSync(pkgDir, { withFileTypes: true })) {
        if (sub.isDirectory()) candidates.push(path.join(pkgDir, sub.name, 'bin', 'ffmpeg.exe'));
      }
    }
  }
  for (const c of candidates) {
    if (c && fs.existsSync(c)) return c;
  }
  return null;
}

async function writeCoverWebpPair(imageBuffer, baseOutputDir, relFolder) {
  const outDir = path.join(baseOutputDir, relFolder);
  fs.mkdirSync(outDir, { recursive: true });
  const coverRel = `${relFolder}/cover.webp`.replace(/\\/g, '/');
  const thumbRel = `${relFolder}/thumb.webp`.replace(/\\/g, '/');

  await sharp(imageBuffer)
    .resize(600, 600, { fit: 'cover', position: 'centre' })
    .webp({ quality: 84 })
    .toFile(path.join(baseOutputDir, coverRel));

  await sharp(imageBuffer)
    .resize(240, 240, { fit: 'cover', position: 'centre' })
    .webp({ quality: 80 })
    .toFile(path.join(baseOutputDir, thumbRel));

  return { coverKey: coverRel, thumbKey: thumbRel };
}

function chooseTargetKbps(bitrateBps) {
  const kbps = Math.round((bitrateBps || 128000) / 1000);
  if (kbps <= 48) return 48;
  if (kbps <= 64) return 64;
  if (kbps <= 96) return 96;
  return 128;
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { parseFile } = await import('music-metadata');

  const files = walkAudioFiles(opts.input);
  if (!files.length) {
    console.error(`No audio files found under: ${opts.input}`);
    process.exit(1);
  }

  let ffmpegBin = null;
  if (!opts.dryRun && !opts.skipTranscode) {
    try {
      const mod = await import('ffmpeg-static');
      if (mod?.default && fs.existsSync(mod.default)) ffmpegBin = mod.default;
    } catch {
      // optional dependency
    }
    if (!ffmpegBin) ffmpegBin = findFfmpegBinary();
    if (!ffmpegBin) {
      console.warn('Warning: ffmpeg not found. Install ffmpeg (e.g. `winget install Gyan.FFmpeg`) or pass --skip-transcode / --dry-run.');
    }
  }

  console.log(`Scanning ${files.length} audio file(s) from ${opts.input}`);
  if (opts.dryRun) console.log('Mode: DRY RUN (no files written)\n');

  const usedTrackIds = new Set();
  const usedAlbumIds = new Set();
  const usedArtistIds = new Set();

  const artistsMap = new Map();
  const albumsMap = new Map();
  const categoriesMap = new Map();
  const tracksList = [];
  const warnings = [];
  const albumArtSource = new Map(); // albumId -> Buffer
  const trackArtSource = new Map(); // trackId -> Buffer

  for (const filePath of files) {
    const meta = await parseFile(filePath, { duration: true });
    const common = meta.common || {};
    const format = meta.format || {};

    // Title
    const rawTitle = String(common.title || '').trim();
    const isDummyTitle = !rawTitle || DUMMY_TITLE_RE.test(rawTitle);
    const title = isDummyTitle ? cleanTitleFromFilename(filePath) : rawTitle;
    if (isDummyTitle && rawTitle) {
      warnings.push(`${path.basename(filePath)}: Ignored dummy Title "${rawTitle}" -> used filename "${title}"`);
    }

    // Artists
    const artistNames = parseRealArtists(common);
    if (!artistNames.length && common.artist) {
      warnings.push(`${path.basename(filePath)}: Ignored dummy Artist "${common.artist}" -> left empty (no "Unknown Artist")`);
    }
    const artistIds = artistNames.map((name) => {
      const existing = [...artistsMap.values()].find((a) => a.name.toLowerCase() === name.toLowerCase());
      if (existing) return existing.id;
      const id = allocateUniqueId(slugify(name, 'artist'), usedArtistIds, 'artist');
      artistsMap.set(id, {
        id,
        name,
        nameTelugu: /[\u0c00-\u0c7f]/.test(name) ? name : '',
        type: /choir|ministries|fellowship|band|team/i.test(name) ? 'ministry' : 'individual',
        languages: [],
        bio: '',
        coverKey: null,
        thumbKey: null,
        verified: false,
        followerCount: 0,
        albumCount: 0,
        trackCount: 0,
        relatedArtistIds: [],
        published: true,
      });
      return id;
    });

    // Album resolution
    let rawAlbum = String(common.album || '').trim();
    const albumIsDummy = DUMMY_ALBUM_VALUES.has(rawAlbum.toLowerCase());
    if (albumIsDummy) {
      const parentName = path.basename(path.dirname(filePath));
      if (opts.inferAlbumFromFolder && !FOLDER_SKIP_AS_ALBUM.has(parentName.toLowerCase())) {
        warnings.push(`${path.basename(filePath)}: Ignored dummy Album "${rawAlbum}" -> inferred "${parentName}" from folder`);
        rawAlbum = parentName;
      } else {
        warnings.push(`${path.basename(filePath)}: Ignored dummy Album "${rawAlbum}" -> standalone track (tip: set Album ID3 tag or pass --infer-album-from-folder)`);
        rawAlbum = '';
      }
    }

    const language = normalizeLanguage(common.language?.[0] || common.comment?.[0]?.text, filePath, opts.defaultLang);
    const categoryTitles = parseRealGenres(common);
    if (!categoryTitles.length && common.genre?.length) {
      warnings.push(`${path.basename(filePath)}: Ignored dummy Genre "${common.genre.join(', ')}" -> left empty`);
    }
    const categoryIds = categoryTitles.map((cat) => {
      const id = slugify(cat, 'cat');
      if (!categoriesMap.has(id)) {
        categoriesMap.set(id, {
          id,
          title: cat,
          titleTelugu: '',
          imageKey: null,
          sortOrder: categoriesMap.size + 1,
          published: true,
        });
      }
      return id;
    });

    // Track ID & Album grouping
    const trackId = allocateUniqueId(slugify(title, 'track'), usedTrackIds, 'track');
    let primaryAlbumId = null;
    let albumTitle = null;

    if (rawAlbum) {
      let existingAlb = [...albumsMap.values()].find((a) => a.title.toLowerCase() === rawAlbum.toLowerCase());
      if (!existingAlb) {
        const albumId = allocateUniqueId(slugify(rawAlbum, 'album'), usedAlbumIds, 'album');
        existingAlb = {
          id: albumId,
          title: rawAlbum,
          titleTelugu: /[\u0c00-\u0c7f]/.test(rawAlbum) ? rawAlbum : '',
          releaseType: 'album',
          releaseDate: common.year ? `${common.year}-01-01` : new Date().toISOString().slice(0, 10),
          artistIds: [],
          artistNames: [],
          languages: [],
          categoryIds: [],
          moods: [],
          trackIds: [],
          trackCount: 0,
          totalDurationSec: 0,
          coverKey: null,
          thumbKey: null,
          playCount: 0,
          access: 'public',
          published: true,
          featuredOrder: albumsMap.size + 1,
        };
        albumsMap.set(albumId, existingAlb);
      }
      primaryAlbumId = existingAlb.id;
      albumTitle = existingAlb.title;
    }

    const durationSec = Math.round(format.duration || 0);
    const trackNo = Number.isFinite(common.track?.no) ? common.track.no : null;
    const targetKbps = chooseTargetKbps(format.bitrate);
    const streamRelKey = `public/audio/tracks/${trackId}/v1/standard.m4a`;

    // Embedded picture
    const pic = common.picture?.[0];
    if (pic?.data?.length) {
      if (primaryAlbumId && !albumArtSource.has(primaryAlbumId)) {
        albumArtSource.set(primaryAlbumId, Buffer.from(pic.data));
      } else if (!primaryAlbumId) {
        trackArtSource.set(trackId, Buffer.from(pic.data));
      }
    }

    const searchAliases = buildSearchAliases([title, albumTitle, ...artistNames]);

    const trackDoc = {
      id: trackId,
      title,
      titleTelugu: /[\u0c00-\u0c7f]/.test(title) ? title : '',
      searchAliases,
      artistIds,
      artistNames,
      primaryAlbumId,
      albumIds: primaryAlbumId ? [primaryAlbumId] : [],
      albumTitle,
      trackNo,
      releaseDate: common.year ? `${common.year}-01-01` : new Date().toISOString().slice(0, 10),
      language,
      categoryIds,
      moods: [],
      tempoBpm: null,
      durationSec,
      sizeBytes: fs.statSync(filePath).size,
      mediaVersion: 1,
      sourceBitrateKbps: Math.round((format.bitrate || 0) / 1000),
      targetBitrateKbps: targetKbps,
      streams: {
        standard: streamRelKey,
        low: null,
        high: null,
        hls: null,
      },
      coverKey: null,
      thumbKey: null,
      lrcKey: null,
      linkedSongId: null,
      bibleRefs: [],
      isDownloadable: true,
      playCount: 0,
      popularityScore: 0,
      relatedTrackIds: [],
      access: 'public',
      published: true,
      _srcFile: filePath,
    };

    tracksList.push(trackDoc);

    // Update aggregates on Artist & Album
    for (const aId of artistIds) {
      const ar = artistsMap.get(aId);
      ar.trackCount += 1;
      if (!ar.languages.includes(language)) ar.languages.push(language);
    }
    if (primaryAlbumId) {
      const alb = albumsMap.get(primaryAlbumId);
      alb.trackIds.push(trackId);
      alb.trackCount += 1;
      alb.totalDurationSec += durationSec;
      if (!alb.languages.includes(language)) alb.languages.push(language);
      for (const cId of categoryIds) if (!alb.categoryIds.includes(cId)) alb.categoryIds.push(cId);
      for (const aId of artistIds) if (!alb.artistIds.includes(aId)) alb.artistIds.push(aId);
      for (const aName of artistNames) if (!alb.artistNames.includes(aName)) alb.artistNames.push(aName);
    }
  }

  for (const alb of albumsMap.values()) {
    for (const aId of alb.artistIds) {
      if (artistsMap.has(aId)) artistsMap.get(aId).albumCount += 1;
    }
  }

  // Write outputs unless dry-run
  if (!opts.dryRun) {
    // 1. Convert artwork
    for (const [albumId, buf] of albumArtSource.entries()) {
      const { coverKey, thumbKey } = await writeCoverWebpPair(buf, opts.output, `public/audio/images/albums/${albumId}`);
      const alb = albumsMap.get(albumId);
      alb.coverKey = coverKey;
      alb.thumbKey = thumbKey;
    }
    for (const [trackId, buf] of trackArtSource.entries()) {
      const { coverKey, thumbKey } = await writeCoverWebpPair(buf, opts.output, `public/audio/images/tracks/${trackId}`);
      const tr = tracksList.find((t) => t.id === trackId);
      tr.coverKey = coverKey;
      tr.thumbKey = thumbKey;
    }
    // Mirror album artwork keys onto album tracks
    for (const tr of tracksList) {
      if (tr.primaryAlbumId && albumsMap.has(tr.primaryAlbumId)) {
        const alb = albumsMap.get(tr.primaryAlbumId);
        tr.coverKey = alb.coverKey;
        tr.thumbKey = alb.thumbKey;
      }
    }

    // 2. Transcode audio to flat versioned R2 key
    for (const tr of tracksList) {
      const outPath = path.join(opts.output, tr.streams.standard);
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      if (ffmpegBin && !opts.skipTranscode) {
        execFileSync(
          ffmpegBin,
          ['-y', '-i', tr._srcFile, '-vn', '-c:a', 'aac', '-b:a', `${tr.targetBitrateKbps}k`, '-movflags', '+faststart', outPath],
          { stdio: 'pipe' }
        );
        tr.sizeBytes = fs.statSync(outPath).size;
      }
    }

    // 3. Emit versioned R2 JSON catalog snapshots
    const catVer = opts.version;
    const catDir = path.join(opts.output, `public/audio/catalog/v${catVer}`);
    fs.mkdirSync(catDir, { recursive: true });

    const cleanTracks = tracksList.map(({ _srcFile, sourceBitrateKbps, targetBitrateKbps, ...rest }) => rest);
    const snapshotFiles = {
      'albums.json': [...albumsMap.values()],
      'tracks.json': cleanTracks,
      'artists.json': [...artistsMap.values()],
      'categories.json': [...categoriesMap.values()],
      'playlists.json': [],
      'home-sections.json': [
        { id: 'latest_albums', title: 'Albums', type: 'albums', layout: 'horizontal', source: 'latest', limit: 12, sortOrder: 1, isEnabled: true },
        { id: 'other_songs', title: 'Other Songs You May Like', type: 'tracks', layout: 'vertical', source: 'latest', limit: 20, sortOrder: 2, isEnabled: true },
      ],
    };

    for (const [fname, data] of Object.entries(snapshotFiles)) {
      fs.writeFileSync(path.join(catDir, fname), JSON.stringify(data, null, 2));
    }

    const manifest = {
      version: catVer,
      generatedAt: new Date().toISOString(),
      albumsKey: `public/audio/catalog/v${catVer}/albums.json`,
      tracksKey: `public/audio/catalog/v${catVer}/tracks.json`,
      artistsKey: `public/audio/catalog/v${catVer}/artists.json`,
      categoriesKey: `public/audio/catalog/v${catVer}/categories.json`,
      playlistsKey: `public/audio/catalog/v${catVer}/playlists.json`,
      homeSectionsKey: `public/audio/catalog/v${catVer}/home-sections.json`,
    };
    fs.writeFileSync(path.join(opts.output, 'public/audio/catalog/manifest.json'), JSON.stringify(manifest, null, 2));
  }

  // Summary report
  console.log('--- Summary ---');
  console.log(`Albums:     ${albumsMap.size}`);
  console.log(`Tracks:     ${tracksList.length} (${tracksList.filter((t) => !t.primaryAlbumId).length} standalone)`);
  console.log(`Artists:    ${artistsMap.size}`);
  console.log(`Categories: ${categoriesMap.size}`);
  if (!opts.dryRun) console.log(`Output:     ${opts.output}`);
  if (warnings.length) {
    console.log('\nWarnings:');
    for (const w of warnings) console.log(`  - ${w}`);
  }
  console.log('\nTracks Preview:');
  for (const t of tracksList) {
    console.log(`  * [${t.id}] "${t.title}" | lang=${t.language} | album=${t.albumTitle || '(standalone)'} | dur=${t.durationSec}s | target=${t.targetBitrateKbps}k | artists=${t.artistNames.join(', ') || '(none)'}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
