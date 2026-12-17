import { BIBLE_BOOKS, parseBibleReference } from '../bible/bibleStorage';

const LIT_HIGHLIGHTS_KEY = 'fc_lit_highlights_v1';
const LIT_BOOKMARKS_KEY = 'fc_lit_bookmarks_v1';
const LIT_NOTES_KEY = 'fc_lit_notes_v1';
const LIT_SAVED_BOOKS_KEY = 'fc_lit_saved_books_v1';
const LIT_BOOK_PROGRESS_KEY = 'fc_book_progress_v1';
const LIT_DASH_TAB_KEY = 'fc_lit_dash_tab_v1';

const safeReadJson = (key) => {
  try {
    const parsed = JSON.parse(localStorage.getItem(key));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

/* ---------------- Book-Level Saved Bookmarks & Progress ---------------- */

export const getSavedBooksMap = () => safeReadJson(LIT_SAVED_BOOKS_KEY);

export const toggleSavedBookEntry = (book) => {
  const id = typeof book === 'string' ? book : book?.id;
  if (!id) return getSavedBooksMap();
  const map = getSavedBooksMap();
  if (map[id]) {
    delete map[id];
  } else {
    map[id] = {
      id,
      workId: (typeof book === 'object' && book?.workId) || id,
      language: (typeof book === 'object' && book?.language) || 'en',
      savedAt: Date.now(),
    };
  }
  localStorage.setItem(LIT_SAVED_BOOKS_KEY, JSON.stringify(map));
  return { ...map };
};

export const getPreferredLitTab = (hasStartedBooks = false) => {
  try {
    const stored = localStorage.getItem(LIT_DASH_TAB_KEY);
    if (stored && ['mybooks', 'explore', 'saved', 'finished'].includes(stored)) {
      return stored;
    }
  } catch {
    // ignore
  }
  return hasStartedBooks ? 'mybooks' : 'explore';
};

export const setPreferredLitTab = (tab) => {
  try {
    localStorage.setItem(LIT_DASH_TAB_KEY, tab);
  } catch {
    // ignore
  }
};

export const getBookProgressMap = () => safeReadJson(LIT_BOOK_PROGRESS_KEY);

export const normalizeBookProgress = (entry) => {
  if (!entry) return null;
  if (typeof entry === 'number') {
    return {
      chapterNo: Math.max(1, entry),
      scrollPct: 0,
      completedChapters: [],
      startedAt: 0,
      lastReadAt: 0,
      finishedAt: null,
      completionHistory: [],
    };
  }
  if (typeof entry === 'object' && (entry.chapterNo || entry.finishedAt || entry.completionHistory?.length)) {
    return {
      chapterNo: Math.max(1, Number(entry.chapterNo) || 1),
      scrollPct: Math.min(100, Math.max(0, Number(entry.scrollPct) || 0)),
      completedChapters: Array.isArray(entry.completedChapters) ? entry.completedChapters : [],
      startedAt: Number(entry.startedAt) || 0,
      lastReadAt: Number(entry.lastReadAt) || 0,
      finishedAt: entry.finishedAt ? Number(entry.finishedAt) : null,
      completionHistory: Array.isArray(entry.completionHistory) ? entry.completionHistory : [],
      anchorBlockId: entry.anchorBlockId || null,
      anchorBlockIndex:
        entry.anchorBlockIndex !== undefined && entry.anchorBlockIndex !== null
          ? Number(entry.anchorBlockIndex)
          : null,
    };
  }
  return null;
};

export const computeBookProgressPct = (entry, totalChapters = 1) => {
  const norm = normalizeBookProgress(entry);
  if (!norm) return 0;
  const total = Math.max(1, Number(totalChapters) || 1);
  if (norm.finishedAt) return 100;
  const completedSet = new Set(norm.completedChapters);
  const curDone = completedSet.has(norm.chapterNo);
  // Meaningful coverage: completed chapters + current chapter fractional scroll (never inflated just by jumping to last chapter)
  const fractional = curDone ? 0 : Math.min(1, norm.scrollPct / 100);
  const covered = completedSet.size + fractional;
  if (covered === 0 && norm.chapterNo > 1 && norm.completedChapters.length === 0) {
    // Legacy saved-progress fallback before chapter-level completion tracking existed
    return Math.min(99, Math.max(1, Math.round(((norm.chapterNo - 1 + fractional) / total) * 100)));
  }
  return Math.min(99, Math.max(norm.lastReadAt ? 1 : 0, Math.round((covered / total) * 100)));
};

export const saveBookProgressState = (
  bookId,
  {
    chapterNo,
    scrollPct = 0,
    totalChapters = 1,
    markChapterComplete = false,
    anchorBlockId = undefined,
    anchorBlockIndex = undefined,
  } = {}
) => {
  if (!bookId || !chapterNo) return getBookProgressMap();
  const map = getBookProgressMap();
  const prev = normalizeBookProgress(map[bookId]);
  const now = Date.now();
  const completedSet = new Set(prev?.completedChapters || []);
  if (markChapterComplete || scrollPct >= 92) {
    completedSet.add(Number(chapterNo));
  }
  const completedChapters = Array.from(completedSet).sort((a, b) => a - b);
  const total = Math.max(1, Number(totalChapters) || 1);
  const justFinished = !prev?.finishedAt && completedChapters.length >= total;
  const finishedAt = justFinished ? now : prev?.finishedAt || null;
  const history = Array.isArray(prev?.completionHistory) ? [...prev.completionHistory] : [];
  if (justFinished) history.push(now);

  map[bookId] = {
    chapterNo: Number(chapterNo),
    scrollPct: Math.min(100, Math.max(0, Math.round(scrollPct))),
    completedChapters,
    startedAt: prev?.startedAt || now,
    lastReadAt: now,
    finishedAt,
    completionHistory: history,
    anchorBlockId: anchorBlockId !== undefined ? anchorBlockId : prev?.anchorBlockId || null,
    anchorBlockIndex: anchorBlockIndex !== undefined ? anchorBlockIndex : prev?.anchorBlockIndex ?? null,
  };
  localStorage.setItem(LIT_BOOK_PROGRESS_KEY, JSON.stringify(map));
  return { ...map };
};

export const startNewReadingSession = (bookId) => {
  if (!bookId) return getBookProgressMap();
  const map = getBookProgressMap();
  const prev = normalizeBookProgress(map[bookId]);
  const now = Date.now();
  const history = Array.isArray(prev?.completionHistory) ? [...prev.completionHistory] : [];
  if (prev?.finishedAt && !history.includes(prev.finishedAt)) {
    history.push(prev.finishedAt);
  }
  map[bookId] = {
    chapterNo: 1,
    scrollPct: 0,
    completedChapters: [],
    startedAt: now,
    lastReadAt: now,
    finishedAt: null,
    completionHistory: history,
  };
  localStorage.setItem(LIT_BOOK_PROGRESS_KEY, JSON.stringify(map));
  return { ...map };
};

export const deleteLitBookmark = (key) => {
  const map = getLitBookmarks();
  delete map[key];
  localStorage.setItem(LIT_BOOKMARKS_KEY, JSON.stringify(map));
  return { ...map };
};

export const getLitHighlights = () => safeReadJson(LIT_HIGHLIGHTS_KEY);

export const saveLitHighlightsMap = (nextMap) => {
  const safe = nextMap && typeof nextMap === 'object' ? nextMap : {};
  localStorage.setItem(LIT_HIGHLIGHTS_KEY, JSON.stringify(safe));
  return { ...safe };
};

export const setLitHighlights = (keysOrRecords = [], colorOrNull) => {
  const map = getLitHighlights();
  for (const entry of keysOrRecords) {
    if (!entry) continue;
    if (typeof entry === 'string') {
      if (colorOrNull) {
        const existing = map[entry];
        map[entry] =
          existing && typeof existing === 'object'
            ? { ...existing, color: colorOrNull, updatedAt: Date.now() }
            : colorOrNull;
      } else {
        delete map[entry];
      }
    } else if (typeof entry === 'object' && entry.id) {
      if (colorOrNull) {
        map[entry.id] = {
          ...entry,
          color: colorOrNull,
          updatedAt: Date.now(),
        };
      } else {
        delete map[entry.id];
      }
    }
  }
  return saveLitHighlightsMap(map);
};

export const getHighlightBelongsToChapter = (key, raw, bookId, chapterNo) => {
  if (!bookId || !chapterNo) return false;
  if (raw && typeof raw === 'object') {
    return raw.bookId === bookId && Number(raw.chapterNo) === Number(chapterNo);
  }
  return String(key || '').startsWith(`${bookId}:${chapterNo}:`);
};

export const replaceChapterHighlights = (bookId, chapterNo, nextChapterRecords = []) => {
  const map = getLitHighlights();
  const next = {};
  for (const [k, v] of Object.entries(map)) {
    if (!getHighlightBelongsToChapter(k, v, bookId, chapterNo)) {
      next[k] = v;
    }
  }
  for (const rec of nextChapterRecords) {
    if (!rec?.id || !rec?.color) continue;
    next[rec.id] = rec;
  }
  return saveLitHighlightsMap(next);
};

export const getLitBookmarks = () => safeReadJson(LIT_BOOKMARKS_KEY);

export const toggleLitBookmarks = (items = []) => {
  const map = getLitBookmarks();
  const valid = items.filter((it) => it?.key);
  if (!valid.length) return { ...map };
  const allSaved = valid.every((it) => Boolean(map[it.key]));

  for (const it of valid) {
    if (allSaved) {
      delete map[it.key];
    } else {
      map[it.key] = {
        key: it.key,
        bookId: it.bookId,
        bookTitle: it.bookTitle,
        chapterNo: it.chapterNo,
        chapterTitle: it.chapterTitle,
        blockIndex: it.blockIndex,
        blockId: it.blockId || null,
        startOffset: it.startOffset ?? null,
        endOffset: it.endOffset ?? null,
        exactText: it.exactText || null,
        prefix: it.prefix || null,
        suffix: it.suffix || null,
        contentVersion: it.contentVersion || null,
        ref: it.ref || null,
        excerpt: String(it.excerpt || '').slice(0, 220),
        savedAt: Date.now(),
      };
    }
  }
  localStorage.setItem(LIT_BOOKMARKS_KEY, JSON.stringify(map));
  return { ...map };
};

export const getLitNotes = () => safeReadJson(LIT_NOTES_KEY);

export const saveLitNote = (key, noteText, meta = {}) => {
  const map = getLitNotes();
  const trimmed = String(noteText || '').trim();
  if (!trimmed) {
    delete map[key];
  } else {
    map[key] = {
      key,
      bookId: meta.bookId,
      bookTitle: meta.bookTitle,
      chapterNo: meta.chapterNo,
      chapterTitle: meta.chapterTitle,
      blockIndex: meta.blockIndex,
      blockId: meta.blockId || null,
      startOffset: meta.startOffset ?? null,
      endOffset: meta.endOffset ?? null,
      exactText: meta.exactText || null,
      prefix: meta.prefix || null,
      suffix: meta.suffix || null,
      contentVersion: meta.contentVersion || null,
      ref: meta.ref || null,
      excerpt: String(meta.excerpt || '').slice(0, 180),
      text: trimmed,
      updatedAt: Date.now(),
    };
  }
  localStorage.setItem(LIT_NOTES_KEY, JSON.stringify(map));
  return { ...map };
};

/**
 * Parses a Scripture reference from Literature (e.g. "Psalm 105:1-4", "Genesis 15:13,14", "Acts 4:33; 6:8")
 * into `{ osis, chapter, verse, endVerse, label }`.
 */
export const parseBookBibleRef = (rawRef = '') => {
  const firstSegment = String(rawRef || '').split(/[;&]/)[0].trim();
  if (!firstSegment) return null;
  const parsed = parseBibleReference(firstSegment);
  if (!parsed) return null;

  // Handle comma verse ranges like "Genesis 15:13,14" or "2 Peter 1:20,21"
  let endVerse = parsed.endVerse;
  if (parsed.verse) {
    const commaMatch = firstSegment.match(/:\s*\d{1,3}\s*,\s*(\d{1,3})/);
    if (commaMatch) {
      const candidateEnd = Number(commaMatch[1]);
      if (candidateEnd > parsed.verse && candidateEnd <= parsed.verse + 20) {
        endVerse = candidateEnd;
      }
    }
  }

  return {
    osis: parsed.osis,
    chapter: parsed.chapter,
    verse: parsed.verse || 1,
    endVerse: endVerse || parsed.verse || 1,
    label: firstSegment,
  };
};

// Build strict regex from canonical book names (excludes loose short tokens to prevent false matches)
const BOOK_NAMES_SORTED = BIBLE_BOOKS.flatMap((b) => {
  const variants = [b.name];
  if (b.name === 'Psalms') variants.push('Psalm');
  if (b.name === 'Song of Solomon') variants.push('Song of Songs');
  return variants;
}).sort((a, b) => b.length - a.length);

const ESCAPED_BOOK_NAMES = BOOK_NAMES_SORTED.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
export const INLINE_BIBLE_REF_REGEX = new RegExp(
  `\\b((?:${ESCAPED_BOOK_NAMES})\\s+\\d{1,3}:\\d{1,3}(?:\\s*[-–,]\\s*\\d{1,3})*)\\b`,
  'g'
);

export const findFirstBibleRefInText = (text = '') => {
  const str = String(text || '');
  INLINE_BIBLE_REF_REGEX.lastIndex = 0;
  const m = INLINE_BIBLE_REF_REGEX.exec(str);
  return m ? parseBookBibleRef(m[1]) : null;
};
