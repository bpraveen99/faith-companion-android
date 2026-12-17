import dailyBreadData from '../../data/dailyBread.json';
import { getLocalStreamsContent } from '../../data/streamsData';
import { markDevotionalRead } from '../../utils/streakStorage';

const READ_STORAGE_KEY = 'fc_devotional_read_v1';
const OPENED_STORAGE_KEY = 'fc_devotional_opened_v1';
const BOOKMARK_STORAGE_KEY = 'fc_devotional_bookmarks_v1';
const PREFS_STORAGE_KEY = 'fc_devotional_prefs_v1';

export const pad2 = (n) => String(n).padStart(2, '0');

export const toMonthDayKey = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

export const toIsoDate = (date = new Date()) => {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

export const monthDayToDate = (mmDd, referenceYear = new Date().getFullYear()) => {
  const [mm, dd] = String(mmDd || '').split('-').map(Number);
  if (!mm || !dd) return new Date();
  return new Date(referenceYear, mm - 1, dd);
};

export const formatHumanDate = (mmDd, year = new Date().getFullYear()) => {
  const d = monthDayToDate(mmDd, year);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
};

export const formatShortDate = (mmDd, year = new Date().getFullYear()) => {
  const d = monthDayToDate(mmDd, year);
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export const stripHtmlToText = (raw = '') =>
  String(raw)
    .replace(/<center>/gi, '\n')
    .replace(/<\/center>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/\u00AD/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

const extractTrailingAuthor = (text) => {
  const trimmed = text.trim();
  const lineMatch = trimmed.match(/^(.*)\n+\s*([—–\-]\s*[^\n]{1,50})$/s);
  if (lineMatch) {
    return { body: lineMatch[1].trim(), author: lineMatch[2].trim() };
  }
  const inlineMatch = trimmed.match(/^(.*[.!”?"'])\s+([—–\-]\s*(?:[^\s]+\s*){1,6})$/s);
  if (inlineMatch) {
    return { body: inlineMatch[1].trim(), author: inlineMatch[2].trim() };
  }
  return { body: trimmed, author: null };
};

const extractScriptureRef = (verseText) => {
  if (!verseText) return null;
  const parenMatch = verseText.match(/\(([^()]{3,40}\d+:\d+[^()]*)\)\s*$/);
  if (parenMatch) return parenMatch[1].replace(/\s*-\s*/g, ' ').trim();
  const dashMatch = verseText.match(/[—–\-]\s*([^\n—–]{3,40}\d+:\d+[^\n]*)$/);
  if (dashMatch) return dashMatch[1].trim();
  const inlineRef = verseText.match(/([1-3]?\s?[A-Za-z\u0C00-\u0C7F]+\.?\s*-?\s*\d+:\d+(?:-\d+)?)\s*$/);
  return inlineRef ? inlineRef[1].trim() : null;
};

/**
 * Parses raw devotional HTML/text into a structured Scripture Focus + typed body blocks.
 * Cleanly lifts Paragraph 1 as key verse and converts <center><i>...</i></center> into poem blocks.
 */
export const parseDevotionalContent = (rawContent = '') => {
  const cleanRaw = String(rawContent || '')
    .replace(/\r\n/g, '\n')
    .replace(/\u00AD/g, '')
    .trim();

  if (!cleanRaw) {
    return { verseFocus: '', verseRef: null, blocks: [] };
  }

  // Split around <center>...</center> optionally capturing trailing "   —Author"
  const segments = [];
  const centerRegex = /<center>([\s\S]*?)<\/center>(?:[ \t]*([—–\-]\s*[^\n<]+))?/gi;
  let lastIndex = 0;
  let match;

  while ((match = centerRegex.exec(cleanRaw)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: 'prose', raw: cleanRaw.slice(lastIndex, match.index) });
    }
    const poemText = match[1]
      .replace(/<\/?i>/gi, '')
      .replace(/<[^>]+>/g, '')
      .trim();
    const trailingAuthor = match[2] ? match[2].trim() : null;
    if (poemText) {
      const parsedPoem = trailingAuthor
        ? { body: poemText, author: trailingAuthor }
        : extractTrailingAuthor(poemText);
      segments.push({ kind: 'poem', text: parsedPoem.body, author: parsedPoem.author });
    }
    lastIndex = centerRegex.lastIndex;
  }

  if (lastIndex < cleanRaw.length) {
    segments.push({ kind: 'prose', raw: cleanRaw.slice(lastIndex) });
  }

  const allBlocks = [];
  for (const seg of segments) {
    if (seg.kind === 'poem') {
      allBlocks.push({ type: 'poem', text: seg.text, author: seg.author });
      continue;
    }

    const paragraphs = seg.raw
      .replace(/<\/?i>/gi, '')
      .replace(/<[^>]+>/g, '')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    for (const para of paragraphs) {
      const { body, author } = extractTrailingAuthor(para);
      if (author && body.length < 360) {
        allBlocks.push({ type: 'quote', text: body, author });
      } else {
        allBlocks.push({ type: 'paragraph', text: body, author });
      }
    }
  }

  // Lift first block as Scripture Focus if it looks like the opening key verse and more content follows
  let verseFocus = '';
  let verseRef = null;
  let bodyBlocks = allBlocks;

  if (allBlocks.length > 1) {
    const first = allBlocks[0];
    const looksLikeVerse =
      first.text.length <= 520 &&
      (/\d+:\d+/.test(first.text) || /^[“"‘']/.test(first.text) || first.type === 'poem');

    if (looksLikeVerse) {
      verseFocus = first.text;
      verseRef = extractScriptureRef(first.text);
      bodyBlocks = allBlocks.slice(1);
    }
  }

  return { verseFocus, verseRef, blocks: bodyBlocks };
};

export const getDevotionalEntry = (kind, mmDd, lang = 'en') => {
  const year = new Date().getFullYear();
  if (kind === 'streams') {
    const entry = getLocalStreamsContent(toIsoDate(monthDayToDate(mmDd, year)), lang)
      || getLocalStreamsContent(toIsoDate(monthDayToDate(mmDd, year)), 'en');
    if (!entry) return null;
    return {
      kind: 'streams',
      mmDd,
      lang,
      title: entry.title,
      rawContent: entry.content || '',
      ...parseDevotionalContent(entry.content || ''),
    };
  }

  const breadEntry = dailyBreadData[mmDd]?.en;
  if (!breadEntry) return null;
  return {
    kind: 'bread',
    mmDd,
    lang: 'en',
    title: breadEntry.title,
    rawContent: breadEntry.content || '',
    ...parseDevotionalContent(breadEntry.content || ''),
  };
};

/**
 * Returns only the genuinely available languages for a devotional entry on a given MM-DD date.
 */
export const getAvailableDevotionalLanguages = (kind, mmDd) => {
  const year = new Date().getFullYear();
  if (kind === 'streams') {
    const iso = toIsoDate(monthDayToDate(mmDd, year));
    const langs = [];
    if (getLocalStreamsContent(iso, 'en')) langs.push('en');
    if (getLocalStreamsContent(iso, 'te')) langs.push('te');
    return langs;
  }
  return dailyBreadData[mmDd]?.en ? ['en'] : [];
};

/**
 * Computes approximate reading duration in minutes from real devotional text,
 * using Unicode-aware word pacing rather than English character assumptions.
 */
export const estimateReadingMinutes = (rawContent = '', lang = 'en') => {
  const plain = stripHtmlToText(rawContent);
  if (!plain) return null;
  const words = plain.split(/\s+/).filter(Boolean);
  if (words.length >= 15) {
    const wpm = lang === 'en' ? 190 : 120;
    return Math.max(1, Math.round(words.length / wpm));
  }
  const chars = Array.from(plain.replace(/\s+/g, '')).length;
  if (chars < 80) return null;
  return Math.max(1, Math.round(chars / 750));
};

export const getDevotionalOpenedMap = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(OPENED_STORAGE_KEY));
    return {
      streams: Array.isArray(parsed?.streams) ? parsed.streams : [],
      bread: Array.isArray(parsed?.bread) ? parsed.bread : [],
    };
  } catch {
    return { streams: [], bread: [] };
  }
};

export const markDevotionalOpened = (kind, mmDd) => {
  if (!kind || !mmDd) return;
  const map = getDevotionalOpenedMap();
  const list = map[kind] || [];
  if (list.includes(mmDd)) return;
  const updated = { ...map, [kind]: [...list.slice(-30), mmDd] };
  try {
    localStorage.setItem(OPENED_STORAGE_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('app:devotional_read_updated'));
  } catch {
    // Quota guard
  }
};

export const stepMonthDay = (mmDd, deltaDays) => {
  const year = new Date().getFullYear();
  const base = monthDayToDate(mmDd, year);
  base.setDate(base.getDate() + deltaDays);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  base.setHours(0, 0, 0, 0);
  if (base > today) return toMonthDayKey(today);
  return toMonthDayKey(base);
};

export const getDevotionalReadHistory = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(READ_STORAGE_KEY));
    return {
      streams: Array.isArray(parsed?.streams) ? parsed.streams : [],
      bread: Array.isArray(parsed?.bread) ? parsed.bread : [],
    };
  } catch {
    return { streams: [], bread: [] };
  }
};

export const toggleDevotionalRead = (kind, mmDd) => {
  const history = getDevotionalReadHistory();
  const list = history[kind] || [];
  const exists = list.includes(mmDd);
  const nextList = exists ? list.filter((d) => d !== mmDd) : [...list, mmDd];
  const updated = { ...history, [kind]: nextList };
  localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(updated));

  let streakResult = null;
  if (!exists) {
    streakResult = markDevotionalRead();
    window.dispatchEvent(new Event('app:streak_updated'));
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('app:devotional_read_updated'));
  }

  return { history: updated, isNowRead: !exists, streakResult };
};

export const getDevotionalBookmarks = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(BOOKMARK_STORAGE_KEY));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
};

export const isDevotionalBookmarked = (kind, mmDd) => {
  const key = `${kind}:${mmDd}`;
  return getDevotionalBookmarks().some((b) => b.key === key);
};

export const toggleDevotionalBookmark = (kind, mmDd, title) => {
  const key = `${kind}:${mmDd}`;
  const current = getDevotionalBookmarks();
  const exists = current.some((b) => b.key === key);
  const next = exists
    ? current.filter((b) => b.key !== key)
    : [{ key, kind, mmDd, title, savedAt: Date.now() }, ...current];
  localStorage.setItem(BOOKMARK_STORAGE_KEY, JSON.stringify(next));
  return { bookmarks: next, isSaved: !exists };
};

export const getDevotionalReaderPrefs = () => {
  try {
    const parsed = JSON.parse(localStorage.getItem(PREFS_STORAGE_KEY));
    return {
      fontSize: Number(parsed?.fontSize) || 18,
      useSerif: parsed?.useSerif !== undefined ? Boolean(parsed.useSerif) : true,
    };
  } catch {
    return { fontSize: 18, useSerif: true };
  }
};

export const saveDevotionalReaderPrefs = (prefs) => {
  localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
};
