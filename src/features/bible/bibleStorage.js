import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';
import PptxGenJS from 'pptxgenjs';
import STARTER_PACK from './bibleStarterPack.json';

const R2_BASE = (import.meta.env.VITE_R2_PUBLIC_URL || '').replace(/\/+$/, '');

const INSTALLED_KEY = 'fc_bible_installed_v1';
const HIGHLIGHTS_KEY = 'fc_bible_highlights_v1';
const NOTES_KEY = 'fc_bible_notes_v1';
const COLLECTIONS_KEY = 'fc_bible_collections_v1';
const PREFS_KEY = 'fc_bible_prefs_v1';

export const DEFAULT_TRANSLATIONS = [
  {
    id: 'kjv',
    shortName: 'KJV',
    name: 'King James Version (1769)',
    language: 'en',
    bookCount: 66,
    totalVerses: 31102,
    sizeBytes: 4360128,
    copyright: 'Public Domain',
    licensed: true,
  },
  {
    id: 'nkjv',
    shortName: 'NKJV',
    name: 'New King James Version (1982)',
    language: 'en',
    bookCount: 66,
    totalVerses: 31102,
    sizeBytes: 4321250,
    copyright: 'Thomas Nelson (Licensed)',
    licensed: true,
  },
  {
    id: 'te-bsi',
    shortName: 'తెలుగు (BSI)',
    name: 'Telugu Bible (BSI)',
    language: 'te',
    bookCount: 66,
    totalVerses: 31101,
    sizeBytes: 10422255,
    copyright: 'Bible Society of India (Licensed)',
    licensed: true,
  },
];

// Canonical 66-book Protestant Canon
export const BIBLE_BOOKS = [
  { osis: 'GEN', n: 1, t: 'OT', name: 'Genesis', te: 'ఆదికాండము', ch: 50, a: ['gen', 'ge', 'gn'] },
  { osis: 'EXO', n: 2, t: 'OT', name: 'Exodus', te: 'నిర్గమకాండము', ch: 40, a: ['exo', 'ex', 'exod'] },
  { osis: 'LEV', n: 3, t: 'OT', name: 'Leviticus', te: 'లేవీయకాండము', ch: 27, a: ['lev', 'le', 'lv'] },
  { osis: 'NUM', n: 4, t: 'OT', name: 'Numbers', te: 'సంఖ్యాకాండము', ch: 36, a: ['num', 'nu', 'nm'] },
  { osis: 'DEU', n: 5, t: 'OT', name: 'Deuteronomy', te: 'ద్వితీయోపదేశకాండము', ch: 34, a: ['deu', 'deut', 'dt'] },
  { osis: 'JOS', n: 6, t: 'OT', name: 'Joshua', te: 'యెహోషువ', ch: 24, a: ['jos', 'josh'] },
  { osis: 'JDG', n: 7, t: 'OT', name: 'Judges', te: 'న్యాయాధిపతులు', ch: 21, a: ['jdg', 'judg'] },
  { osis: 'RUT', n: 8, t: 'OT', name: 'Ruth', te: 'రూతు', ch: 4, a: ['rut', 'ruth', 'ru'] },
  { osis: '1SA', n: 9, t: 'OT', name: '1 Samuel', te: '1 సమూయేలు', ch: 31, a: ['1sa', '1sam'] },
  { osis: '2SA', n: 10, t: 'OT', name: '2 Samuel', te: '2 సమూయేలు', ch: 24, a: ['2sa', '2sam'] },
  { osis: '1KI', n: 11, t: 'OT', name: '1 Kings', te: '1 రాజులు', ch: 22, a: ['1ki', '1kgs'] },
  { osis: '2KI', n: 12, t: 'OT', name: '2 Kings', te: '2 రాజులు', ch: 25, a: ['2ki', '2kgs'] },
  { osis: '1CH', n: 13, t: 'OT', name: '1 Chronicles', te: '1 దినవృత్తాంతములు', ch: 29, a: ['1ch', '1chr'] },
  { osis: '2CH', n: 14, t: 'OT', name: '2 Chronicles', te: '2 దినవృత్తాంతములు', ch: 36, a: ['2ch', '2chr'] },
  { osis: 'EZR', n: 15, t: 'OT', name: 'Ezra', te: 'ఎజ్రా', ch: 10, a: ['ezr', 'ezra'] },
  { osis: 'NEH', n: 16, t: 'OT', name: 'Nehemiah', te: 'నెహెమ్యా', ch: 13, a: ['neh', 'ne'] },
  { osis: 'EST', n: 17, t: 'OT', name: 'Esther', te: 'ఎస్తేరు', ch: 10, a: ['est', 'esth'] },
  { osis: 'JOB', n: 18, t: 'OT', name: 'Job', te: 'యోబు', ch: 42, a: ['job', 'jb'] },
  { osis: 'PSA', n: 19, t: 'OT', name: 'Psalms', te: 'కీర్తనల గ్రంథము', ch: 150, a: ['psa', 'psalm', 'psalms', 'ps'] },
  { osis: 'PRO', n: 20, t: 'OT', name: 'Proverbs', te: 'సామెతలు', ch: 31, a: ['pro', 'prov', 'pr'] },
  { osis: 'ECC', n: 21, t: 'OT', name: 'Ecclesiastes', te: 'ప్రసంగి', ch: 12, a: ['ecc', 'eccl'] },
  { osis: 'SNG', n: 22, t: 'OT', name: 'Song of Solomon', te: 'పరమగీతము', ch: 8, a: ['sng', 'song', 'sos'] },
  { osis: 'ISA', n: 23, t: 'OT', name: 'Isaiah', te: 'యెషయా', ch: 66, a: ['isa', 'is'] },
  { osis: 'JER', n: 24, t: 'OT', name: 'Jeremiah', te: 'యిర్మీయా', ch: 52, a: ['jer', 'jr'] },
  { osis: 'LAM', n: 25, t: 'OT', name: 'Lamentations', te: 'విలాపవాక్యములు', ch: 5, a: ['lam', 'la'] },
  { osis: 'EZK', n: 26, t: 'OT', name: 'Ezekiel', te: 'యెహెజ్కేలు', ch: 48, a: ['ezk', 'ezek'] },
  { osis: 'DAN', n: 27, t: 'OT', name: 'Daniel', te: 'దానియేలు', ch: 12, a: ['dan', 'dn'] },
  { osis: 'HOS', n: 28, t: 'OT', name: 'Hosea', te: 'హోషేయ', ch: 14, a: ['hos'] },
  { osis: 'JOL', n: 29, t: 'OT', name: 'Joel', te: 'యోవేలు', ch: 3, a: ['jol', 'joel'] },
  { osis: 'AMO', n: 30, t: 'OT', name: 'Amos', te: 'ఆమోసు', ch: 9, a: ['amo', 'am'] },
  { osis: 'OBA', n: 31, t: 'OT', name: 'Obadiah', te: 'ఓబద్యా', ch: 1, a: ['oba', 'obad'] },
  { osis: 'JON', n: 32, t: 'OT', name: 'Jonah', te: 'యోనా', ch: 4, a: ['jon', 'jonah'] },
  { osis: 'MIC', n: 33, t: 'OT', name: 'Micah', te: 'మీకా', ch: 7, a: ['mic'] },
  { osis: 'NAM', n: 34, t: 'OT', name: 'Nahum', te: 'నహూము', ch: 3, a: ['nam', 'nah'] },
  { osis: 'HAB', n: 35, t: 'OT', name: 'Habakkuk', te: 'హబక్కూకు', ch: 3, a: ['hab'] },
  { osis: 'ZEP', n: 36, t: 'OT', name: 'Zephaniah', te: 'జెఫన్యా', ch: 3, a: ['zep', 'zeph'] },
  { osis: 'HAG', n: 37, t: 'OT', name: 'Haggai', te: 'హగ్గయి', ch: 2, a: ['hag'] },
  { osis: 'ZEC', n: 38, t: 'OT', name: 'Zechariah', te: 'జెకర్యా', ch: 14, a: ['zec', 'zech'] },
  { osis: 'MAL', n: 39, t: 'OT', name: 'Malachi', te: 'మలాకీ', ch: 4, a: ['mal'] },
  { osis: 'MAT', n: 40, t: 'NT', name: 'Matthew', te: 'మత్తయి సువార్త', ch: 28, a: ['mat', 'matt', 'mt'] },
  { osis: 'MRK', n: 41, t: 'NT', name: 'Mark', te: 'మార్కు సువార్త', ch: 16, a: ['mrk', 'mark', 'mk'] },
  { osis: 'LUK', n: 42, t: 'NT', name: 'Luke', te: 'లూకా సువార్త', ch: 24, a: ['luk', 'luke', 'lk'] },
  { osis: 'JHN', n: 43, t: 'NT', name: 'John', te: 'యోహాను సువార్త', ch: 21, a: ['jhn', 'john', 'jn', 'joh'] },
  { osis: 'ACT', n: 44, t: 'NT', name: 'Acts', te: 'అపొస్తలుల కార్యములు', ch: 28, a: ['act', 'acts', 'ac'] },
  { osis: 'ROM', n: 45, t: 'NT', name: 'Romans', te: 'రోమీయులకు', ch: 16, a: ['rom', 'ro'] },
  { osis: '1CO', n: 46, t: 'NT', name: '1 Corinthians', te: '1 కొరింథీయులకు', ch: 16, a: ['1co', '1cor'] },
  { osis: '2CO', n: 47, t: 'NT', name: '2 Corinthians', te: '2 కొరింథీయులకు', ch: 13, a: ['2co', '2cor'] },
  { osis: 'GAL', n: 48, t: 'NT', name: 'Galatians', te: 'గలతీయులకు', ch: 6, a: ['gal', 'ga'] },
  { osis: 'EPH', n: 49, t: 'NT', name: 'Ephesians', te: 'ఎఫెసీయులకు', ch: 6, a: ['eph'] },
  { osis: 'PHP', n: 50, t: 'NT', name: 'Philippians', te: 'ఫిలిప్పీయులకు', ch: 4, a: ['php', 'phil', 'pp'] },
  { osis: 'COL', n: 51, t: 'NT', name: 'Colossians', te: 'కొలొస్సయులకు', ch: 4, a: ['col'] },
  { osis: '1TH', n: 52, t: 'NT', name: '1 Thessalonians', te: '1 థెస్సలొనీకయులకు', ch: 5, a: ['1th', '1thess'] },
  { osis: '2TH', n: 53, t: 'NT', name: '2 Thessalonians', te: '2 థెస్సలొనీకయులకు', ch: 3, a: ['2th', '2thess'] },
  { osis: '1TI', n: 54, t: 'NT', name: '1 Timothy', te: '1 తిమోతికి', ch: 6, a: ['1ti', '1tim'] },
  { osis: '2TI', n: 55, t: 'NT', name: '2 Timothy', te: '2 తిమోతికి', ch: 4, a: ['2ti', '2tim'] },
  { osis: 'TIT', n: 56, t: 'NT', name: 'Titus', te: 'తీతుకు', ch: 3, a: ['tit', 'titus'] },
  { osis: 'PHM', n: 57, t: 'NT', name: 'Philemon', te: 'ఫిలేమోనుకు', ch: 1, a: ['phm', 'phlm'] },
  { osis: 'HEB', n: 58, t: 'NT', name: 'Hebrews', te: 'హెబ్రీయులకు', ch: 13, a: ['heb'] },
  { osis: 'JAS', n: 59, t: 'NT', name: 'James', te: 'యాకోబు', ch: 5, a: ['jas', 'jam', 'jm'] },
  { osis: '1PE', n: 60, t: 'NT', name: '1 Peter', te: '1 పేతురు', ch: 5, a: ['1pe', '1pet'] },
  { osis: '2PE', n: 61, t: 'NT', name: '2 Peter', te: '2 పేతురు', ch: 3, a: ['2pe', '2pet'] },
  { osis: '1JN', n: 62, t: 'NT', name: '1 John', te: '1 యోహాను', ch: 5, a: ['1jn', '1john'] },
  { osis: '2JN', n: 63, t: 'NT', name: '2 John', te: '2 యోహాను', ch: 1, a: ['2jn', '2john'] },
  { osis: '3JN', n: 64, t: 'NT', name: '3 John', te: '3 యోహాను', ch: 1, a: ['3jn', '3john'] },
  { osis: 'JUD', n: 65, t: 'NT', name: 'Jude', te: 'యూదా', ch: 1, a: ['jud', 'jude'] },
  { osis: 'REV', n: 66, t: 'NT', name: 'Revelation', te: 'ప్రకటన గ్రంథము', ch: 22, a: ['rev', 're'] },
];

export const BOOKS_BY_OSIS = Object.fromEntries(BIBLE_BOOKS.map((b) => [b.osis, b]));

/** Universal shorthand Bible reference parser (e.g. "jn 3 16", "ps 23", "1cor13:4", "యోహాను 3:16") */
export const parseBibleReference = (rawInput = '') => {
  const clean = String(rawInput).trim().toLowerCase().replace(/\s*-\s*/g, ' ');
  const m = clean.match(/^([1-3]?\s?[a-z\u0C00-\u0C7F]+)\.?\s*(\d{1,3})(?:[:\s](\d{1,3}))?/i);
  if (!m) return null;

  const bookToken = m[1].replace(/\s+/g, '');
  const chapter = Number(m[2]);
  const verse = m[3] ? Number(m[3]) : null;

  const book = BIBLE_BOOKS.find((b) => {
    const enNorm = b.name.toLowerCase().replace(/\s+/g, '');
    const teNorm = b.te.toLowerCase().replace(/\s+/g, '');
    return (
      b.osis.toLowerCase() === bookToken ||
      enNorm.startsWith(bookToken) ||
      teNorm.includes(bookToken) ||
      b.a.some((alias) => alias === bookToken)
    );
  });

  if (!book) return null;
  const safeCh = Math.max(1, Math.min(book.ch, chapter || 1));
  return { osis: book.osis, chapter: safeCh, verse };
};

const memoryCache = new Map(); // `${translationId}:${osis}` -> book json

export const fetchBibleManifest = async () => {
  const base = R2_BASE ? `${R2_BASE}/bibles` : '/bibles';
  try {
    const res = await fetch(`${base}/manifest.json`);
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.translations) && data.translations.length > 0) {
        return data.translations;
      }
    }
  } catch {
    // Use default licensed manifest metadata
  }
  return DEFAULT_TRANSLATIONS;
};

export const loadBibleBook = async (translationId, osis) => {
  const key = `${translationId}:${osis}`;
  if (memoryCache.has(key)) return memoryCache.get(key);

  const relPath = `offline_bibles/${translationId}/books/${osis}.json`;

  // 1. Check Capacitor local device storage
  if (Capacitor.isNativePlatform()) {
    try {
      const fileRes = await Filesystem.readFile({
        path: relPath,
        directory: Directory.Data,
        encoding: Encoding.UTF8,
      });
      const parsed = JSON.parse(fileRes.data);
      memoryCache.set(key, parsed);
      return parsed;
    } catch {
      // Not cached yet
    }
  }

  // 2. Fetch from R2 or local public/bibles/
  const urlBase = R2_BASE ? `${R2_BASE}/bibles` : '/bibles';
  const url = `${urlBase}/${translationId}/books/${osis}.json`;
  try {
    const res = await fetch(url);
    if (res.ok) {
      const parsed = await res.json();
      memoryCache.set(key, parsed);
      if (Capacitor.isNativePlatform()) {
        Filesystem.writeFile({
          path: relPath,
          data: JSON.stringify(parsed),
          directory: Directory.Data,
          encoding: Encoding.UTF8,
          recursive: true,
        }).catch(() => {});
      }
      return parsed;
    }
  } catch {
    // Offline fallback below
  }

  // 3. Fallback to bundled starter Scripture chapters (PSA 23, JHN 3, PHP 4 across KJV/NKJV/te-bsi)
  const starterChapters = STARTER_PACK?.[translationId]?.[osis];
  if (starterChapters) {
    const bookMeta = BOOKS_BY_OSIS[osis];
    return {
      translationId,
      osis,
      bookNumber: bookMeta?.n || 1,
      name: translationId === 'te-bsi' ? bookMeta?.te : bookMeta?.name,
      englishName: bookMeta?.name || osis,
      chapters: starterChapters,
      isStarterPartial: true,
    };
  }

  return null;
};

export const getInstalledTranslations = () => {
  try {
    return JSON.parse(localStorage.getItem(INSTALLED_KEY)) || {};
  } catch {
    return {};
  }
};

export const downloadTranslationOffline = async (translationId, onProgress) => {
  const total = BIBLE_BOOKS.length;
  let completed = 0;

  for (const book of BIBLE_BOOKS) {
    const data = await loadBibleBook(translationId, book.osis);
    if (!data || data.isStarterPartial) {
      // Persist whatever book was resolved from network/R2
    }
    completed += 1;
    onProgress?.(Math.round((completed / total) * 100), completed, total);
  }

  const installed = getInstalledTranslations();
  installed[translationId] = {
    downloadedAt: Date.now(),
    booksCount: total,
  };
  localStorage.setItem(INSTALLED_KEY, JSON.stringify(installed));
  return installed;
};

export const removeTranslationOffline = async (translationId) => {
  const installed = getInstalledTranslations();
  delete installed[translationId];
  localStorage.setItem(INSTALLED_KEY, JSON.stringify(installed));

  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.rmdir({
        path: `offline_bibles/${translationId}`,
        directory: Directory.Data,
        recursive: true,
      });
    } catch {
      // Ignore missing directory
    }
  }
  return installed;
};

export const getLoadedBooksSnapshot = (translationId) => {
  const out = {};
  const starter = STARTER_PACK[translationId] || {};
  for (const [osis, chMap] of Object.entries(starter)) {
    const meta = BOOKS_BY_OSIS[osis];
    out[osis] = {
      name: translationId === 'te-bsi' ? meta?.te : meta?.name,
      englishName: meta?.name,
      chapters: chMap,
    };
  }
  for (const [key, book] of memoryCache.entries()) {
    if (key.startsWith(`${translationId}:`) && book?.chapters) {
      out[book.osis] = book;
    }
  }
  return out;
};

/* ---------------- HIGHLIGHTS, NOTES, COLLECTIONS & PREFS ---------------- */
export const getVerseHighlights = () => {
  try {
    return JSON.parse(localStorage.getItem(HIGHLIGHTS_KEY)) || {};
  } catch {
    return {};
  }
};

export const setVerseHighlight = (canonicalId, colorOrNull) => {
  const map = getVerseHighlights();
  if (colorOrNull) map[canonicalId] = colorOrNull;
  else delete map[canonicalId];
  localStorage.setItem(HIGHLIGHTS_KEY, JSON.stringify(map));
  return { ...map };
};

export const getVerseNotes = () => {
  try {
    return JSON.parse(localStorage.getItem(NOTES_KEY)) || {};
  } catch {
    return {};
  }
};

export const saveVerseNote = (canonicalId, noteText) => {
  const map = getVerseNotes();
  if (noteText?.trim()) {
    map[canonicalId] = { text: noteText.trim(), updatedAt: Date.now() };
  } else {
    delete map[canonicalId];
  }
  localStorage.setItem(NOTES_KEY, JSON.stringify(map));
  return { ...map };
};

export const getBibleCollections = () => {
  try {
    const saved = JSON.parse(localStorage.getItem(COLLECTIONS_KEY));
    if (Array.isArray(saved)) return saved;
  } catch {
    // starter below
  }
  const starter = [
    {
      id: 'col-promises',
      name: 'Promises of God',
      items: [
        {
          id: 'PSA.23.1',
          ref: 'Psalm 23:1',
          text: 'The LORD is my shepherd; I shall not want.',
        },
        {
          id: 'PHP.4.13',
          ref: 'Philippians 4:13',
          text: 'I can do all things through Christ which strengtheneth me.',
        },
      ],
    },
    {
      id: 'col-memorize',
      name: 'Verses to Memorize',
      items: [
        {
          id: 'JHN.3.16',
          ref: 'John 3:16',
          text: 'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
        },
      ],
    },
  ];
  localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(starter));
  return starter;
};

export const saveBibleCollections = (collections) => {
  localStorage.setItem(COLLECTIONS_KEY, JSON.stringify(collections));
};

export const getBiblePrefs = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(PREFS_KEY));
    return {
      translationId: parsed?.translationId || 'kjv',
      secondaryTranslationId: parsed?.secondaryTranslationId || 'te-bsi',
      compareEnabled: Boolean(parsed?.compareEnabled),
      fontSize: Number(parsed?.fontSize) || 19,
      useSerif: parsed?.useSerif !== undefined ? Boolean(parsed.useSerif) : true,
      lastPosition: parsed?.lastPosition || { osis: 'PSA', chapter: 23 },
    };
  } catch {
    return {
      translationId: 'kjv',
      secondaryTranslationId: 'te-bsi',
      compareEnabled: false,
      fontSize: 19,
      useSerif: true,
      lastPosition: { osis: 'PSA', chapter: 23 },
    };
  }
};

export const saveBiblePrefs = (prefs) => {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
};

/* ---------------- CHURCH PPTX SLIDE EXPORT ---------------- */
export const exportVersesToPptx = async ({ refTitle, verses, versionLabel }) => {
  const pres = new PptxGenJS();
  pres.layout = 'LAYOUT_16x9';

  const slide = pres.addSlide();
  slide.background = { color: '0D132B' };
  slide.addText(refTitle, {
    x: 0.6,
    y: 0.55,
    w: 8.8,
    h: 0.65,
    fontSize: 28,
    bold: true,
    color: 'F5B731',
  });
  slide.addText(versionLabel || 'Holy Bible', {
    x: 0.6,
    y: 1.15,
    w: 8.8,
    h: 0.4,
    fontSize: 13,
    color: 'A5B4FC',
  });

  const body = (verses || []).map((v) => `${v.verse}. ${v.text}`).join('\n\n');
  slide.addText(body, {
    x: 0.6,
    y: 1.7,
    w: 8.8,
    h: 3.4,
    fontSize: 22,
    color: 'FFFFFF',
    valign: 'top',
  });

  const safeName = refTitle.replace(/[^a-z0-9_-]/gi, '_');
  await pres.writeFile({ fileName: `${safeName}.pptx` });
};
