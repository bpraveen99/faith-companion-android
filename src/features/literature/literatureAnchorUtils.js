import { INLINE_BIBLE_REF_REGEX, parseBookBibleRef } from './literatureStudyStorage';

export const TEXT_MODEL_VERSION = 1;

export const normalizeCanonicalText = (raw = '') => {
  const s = String(raw || '');
  return typeof s.normalize === 'function' ? s.normalize('NFC') : s;
};

/**
 * Safely splits canonical block text into runs covering **bold**, *italic*,
 * ^superscript^, [Source: ...], [accent]...[/accent], and inline clickable Bible refs.
 * Every run includes exact zero-based half-open [start, end) offsets into canonicalText.
 */
export const parseRichRuns = (rawText = '', { verseSuperscript = false } = {}) => {
  let raw = normalizeCanonicalText(rawText);
  if (verseSuperscript) {
    raw = raw.replace(/(^|\n)(\d{1,3})\s+/g, '$1^$2^ ');
  }

  const runs = [];
  let cursor = 0;

  const pushPlainWithRefs = (segment, style) => {
    if (!segment) return;
    INLINE_BIBLE_REF_REGEX.lastIndex = 0;
    let last = 0;
    let m;
    while ((m = INLINE_BIBLE_REF_REGEX.exec(segment)) !== null) {
      if (m.index > last) {
        const plain = segment.slice(last, m.index);
        runs.push({ ...style, text: plain, bibleRef: null, start: cursor, end: cursor + plain.length });
        cursor += plain.length;
      }
      const parsed = parseBookBibleRef(m[1]);
      runs.push({
        ...style,
        text: m[1],
        bibleRef: parsed || null,
        start: cursor,
        end: cursor + m[1].length,
      });
      cursor += m[1].length;
      last = INLINE_BIBLE_REF_REGEX.lastIndex;
    }
    if (last < segment.length) {
      const tail = segment.slice(last);
      runs.push({ ...style, text: tail, bibleRef: null, start: cursor, end: cursor + tail.length });
      cursor += tail.length;
    }
  };

  const walk = (str, style) => {
    const regex =
      /(\*\*([^*]+)\*\*|\*([^*]+)\*|\^([^^]+)\^|\[Source:\s*([^\]]+)\]|\[accent\]([\s\S]*?)\[\/accent\])/gi;
    let lastIdx = 0;
    let match;
    while ((match = regex.exec(str)) !== null) {
      if (match.index > lastIdx) {
        pushPlainWithRefs(str.slice(lastIdx, match.index), style);
      }
      if (match[2] !== undefined) {
        walk(match[2], { ...style, bold: true });
      } else if (match[3] !== undefined) {
        walk(match[3], { ...style, italic: true });
      } else if (match[4] !== undefined) {
        const txt = match[4];
        runs.push({ ...style, sup: true, text: txt, bibleRef: null, start: cursor, end: cursor + txt.length });
        cursor += txt.length;
      } else if (match[5] !== undefined) {
        const txt = `Source: ${match[5].trim()}`;
        runs.push({ ...style, sourceBadge: true, text: txt, bibleRef: null, start: cursor, end: cursor + txt.length });
        cursor += txt.length;
      } else if (match[6] !== undefined) {
        walk(match[6], { ...style, accent: true });
      }
      lastIdx = regex.lastIndex;
    }
    if (lastIdx < str.length) {
      pushPlainWithRefs(str.slice(lastIdx), style);
    }
  };

  walk(raw, {
    bold: false,
    italic: false,
    sup: false,
    accent: false,
    sourceBadge: false,
  });

  const canonicalText = runs.map((r) => r.text).join('');
  return { runs, canonicalText };
};

/**
 * Splits canonical text into readable sentences with exact [start, end) spans,
 * keeping abbreviations and trailing punctuation attached cleanly.
 */
export const splitSentencesWithSpans = (canonicalText = '') => {
  const text = String(canonicalText || '');
  if (!text.trim()) return [];

  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    try {
      const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' });
      const rawSegs = [];
      for (const seg of segmenter.segment(text)) {
        const raw = seg.segment;
        const trimmed = raw.replace(/\s+$/, '');
        if (!trimmed) continue;
        rawSegs.push({
          start: seg.index,
          end: seg.index + trimmed.length,
          text: trimmed,
        });
      }
      // Merge tiny orphan fragments (e.g. "1 Cor." split before verse number)
      const merged = [];
      for (const seg of rawSegs) {
        const prev = merged[merged.length - 1];
        if (
          prev &&
          (/\b(?:[1-3]\s*[A-Za-z]{2,5}|v|vs|vv|ch|Dr|Mr|Mrs|St)\.$/.test(prev.text) ||
            prev.text.length < 4)
        ) {
          prev.end = seg.end;
          prev.text = text.slice(prev.start, prev.end);
        } else {
          merged.push({ ...seg });
        }
      }
      if (merged.length) return merged;
    } catch {
      // fallback below
    }
  }

  const out = [];
  const re = /[^.!?।]+[.!?।]+(?:\s+|$)|[^.!?।]+$/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const trimmed = m[0].replace(/\s+$/, '');
    if (!trimmed) continue;
    out.push({ start: m.index, end: m.index + trimmed.length, text: trimmed });
  }
  return out.length ? out : [{ start: 0, end: text.length, text }];
};

/**
 * Safe grapheme-boundary helpers so prefix/suffix never slice inside a UTF-16 surrogate pair
 * or combining character sequence.
 */
const sliceSafePrefix = (text, startOffset, maxLen = 36) => {
  let idx = Math.max(0, startOffset - maxLen);
  if (idx > 0) {
    const code = text.charCodeAt(idx);
    if (code >= 0xdc00 && code <= 0xdfff) idx = Math.max(0, idx - 1);
  }
  return text.slice(idx, startOffset);
};

const sliceSafeSuffix = (text, endOffset, maxLen = 36) => {
  let end = Math.min(text.length, endOffset + maxLen);
  if (end < text.length) {
    const code = text.charCodeAt(end - 1);
    if (code >= 0xd800 && code <= 0xdbff) end = Math.min(text.length, end + 1);
  }
  return text.slice(endOffset, end);
};

export const extractQuoteContext = (canonicalText = '', startOffset = 0, endOffset = 0) => {
  const safeStart = Math.max(0, Math.min(startOffset, canonicalText.length));
  const safeEnd = Math.max(safeStart, Math.min(endOffset, canonicalText.length));
  return {
    exactText: canonicalText.slice(safeStart, safeEnd),
    prefix: sliceSafePrefix(canonicalText, safeStart, 36),
    suffix: sliceSafeSuffix(canonicalText, safeEnd, 36),
    startOffset: safeStart,
    endOffset: safeEnd,
  };
};

export const getHighlightColor = (entry) => {
  if (!entry) return null;
  return typeof entry === 'string' ? entry : entry.color || null;
};

export const buildHighlightRecord = ({
  id,
  bookId,
  bookTitle,
  chapterNo,
  chapterTitle,
  blockIndex,
  blockId,
  canonicalText,
  startOffset,
  endOffset,
  color,
  contentVersion = 1,
  ref = null,
}) => {
  const ctx = extractQuoteContext(canonicalText, startOffset, endOffset);
  const now = Date.now();
  return {
    id: id || `hl_${now}_${Math.random().toString(36).slice(2, 7)}`,
    bookId,
    bookTitle: bookTitle || '',
    chapterNo: Number(chapterNo) || 1,
    chapterTitle: chapterTitle || '',
    blockIndex: Number(blockIndex) || 0,
    blockId: blockId || `idx_${blockIndex}`,
    startOffset: ctx.startOffset,
    endOffset: ctx.endOffset,
    exactText: ctx.exactText,
    prefix: ctx.prefix,
    suffix: ctx.suffix,
    contentVersion: Number(contentVersion) || 1,
    textModelVersion: TEXT_MODEL_VERSION,
    ref: ref || null,
    color,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
};

/**
 * Splits/trims overlapping highlights in the same block when swiping with Highlighter Pen
 * or Eraser, and merges immediately adjacent same-color spans cleanly.
 */
export const applyStrokeToBlockHighlights = ({
  existingChapterHighlights = [],
  blockId,
  blockIndex,
  canonicalText,
  startOffset,
  endOffset,
  color, // string color id, or 'eraser' / null to erase
  meta = {},
}) => {
  const untouched = [];
  const sameBlock = [];

  for (const h of existingChapterHighlights) {
    const matchesBlock =
      (h.blockId && h.blockId === blockId) ||
      (!h.blockId && h.blockIndex === blockIndex);
    if (!matchesBlock) {
      untouched.push(h);
    } else {
      sameBlock.push(h);
    }
  }

  const nextInBlock = [];
  for (const h of sameBlock) {
    const hStart = Number(h.startOffset ?? 0);
    const hEnd = Number(h.endOffset ?? canonicalText.length);
    if (hEnd <= startOffset || hStart >= endOffset) {
      nextInBlock.push(h);
      continue;
    }
    // Preserve left sliver
    if (hStart < startOffset && canonicalText.slice(hStart, startOffset).trim()) {
      const trimmedLeftEnd = hStart + canonicalText.slice(hStart, startOffset).replace(/\s+$/, '').length;
      if (trimmedLeftEnd > hStart) {
        nextInBlock.push({
          ...h,
          id: `${h.id}_l_${Math.random().toString(36).slice(2, 5)}`,
          ...extractQuoteContext(canonicalText, hStart, trimmedLeftEnd),
          updatedAt: Date.now(),
        });
      }
    }
    // Preserve right sliver
    if (hEnd > endOffset && canonicalText.slice(endOffset, hEnd).trim()) {
      const sliceRight = canonicalText.slice(endOffset, hEnd);
      const leadSpaces = sliceRight.length - sliceRight.replace(/^\s+/, '').length;
      const trimmedRightStart = endOffset + leadSpaces;
      if (hEnd > trimmedRightStart) {
        nextInBlock.push({
          ...h,
          id: `${h.id}_r_${Math.random().toString(36).slice(2, 5)}`,
          ...extractQuoteContext(canonicalText, trimmedRightStart, hEnd),
          updatedAt: Date.now(),
        });
      }
    }
  }

  if (color && color !== 'eraser') {
    nextInBlock.push(
      buildHighlightRecord({
        ...meta,
        blockIndex,
        blockId,
        canonicalText,
        startOffset,
        endOffset,
        color,
      })
    );
  }

  nextInBlock.sort((a, b) => (a.startOffset ?? 0) - (b.startOffset ?? 0));
  const merged = [];
  for (const item of nextInBlock) {
    const prev = merged[merged.length - 1];
    if (
      prev &&
      prev.color === item.color &&
      (item.startOffset ?? 0) <= (prev.endOffset ?? 0) + 2 &&
      /^\s*$/.test(canonicalText.slice(prev.endOffset ?? 0, item.startOffset ?? 0))
    ) {
      const mergedEnd = Math.max(prev.endOffset ?? 0, item.endOffset ?? 0);
      merged[merged.length - 1] = {
        ...prev,
        ...extractQuoteContext(canonicalText, prev.startOffset ?? 0, mergedEnd),
        updatedAt: Date.now(),
      };
    } else {
      merged.push(item);
    }
  }

  return [...untouched, ...merged];
};

const commonSuffixLength = (a = '', b = '') => {
  const max = Math.min(a.length, b.length);
  let count = 0;
  for (let i = 1; i <= max; i++) {
    if (a[a.length - i] === b[b.length - i]) count++;
    else break;
  }
  return count;
};

const commonPrefixLength = (a = '', b = '') => {
  const max = Math.min(a.length, b.length);
  let count = 0;
  for (let i = 0; i < max; i++) {
    if (a[i] === b[i]) count++;
    else break;
  }
  return count;
};

const scoreCandidateContext = (canonicalText, start, end, prefix = '', suffix = '') => {
  const candPrefix = sliceSafePrefix(canonicalText, start, 36);
  const candSuffix = sliceSafeSuffix(canonicalText, end, 36);
  return commonSuffixLength(candPrefix, prefix) + commonPrefixLength(candSuffix, suffix);
};

const findAllExactOccurrences = (haystack, needle) => {
  if (!needle) return [];
  const positions = [];
  let idx = haystack.indexOf(needle);
  while (idx !== -1) {
    positions.push(idx);
    idx = haystack.indexOf(needle, idx + 1);
  }
  return positions;
};

/**
 * Builds canonical block entries (supporting paragraphs, quotes, center, and individual list items)
 * and resolves all annotations/highlights against the active chapter deterministically.
 */
export const buildCanonicalBlockDescriptors = (blocks = []) => {
  const mapByTargetId = new Map();
  const list = [];

  blocks.forEach((b, blockIndex) => {
    if (!b) return;
    if (b.type === 'list') {
      (b.items || []).forEach((itemText, itemIdx) => {
        const id = b.itemIds?.[itemIdx] || (b.id ? `${b.id}_li${itemIdx}` : `idx_${blockIndex}_li${itemIdx}`);
        const { runs, canonicalText } = parseRichRuns(itemText);
        const desc = { targetId: id, blockIndex, itemIdx, block: b, runs, canonicalText };
        mapByTargetId.set(id, desc);
        list.push(desc);
      });
    } else if (b.type === 'paragraph' || b.type === 'quote' || b.type === 'center') {
      const id = b.id || `idx_${blockIndex}`;
      const { runs, canonicalText } = parseRichRuns(b.text, {
        verseSuperscript: b.type === 'quote',
      });
      const desc = { targetId: id, blockIndex, itemIdx: null, block: b, runs, canonicalText };
      mapByTargetId.set(id, desc);
      list.push(desc);
    }
  });

  return { mapByTargetId, list };
};

/**
 * Resolves a saved highlight (legacy string OR resilient anchor record) onto current chapter blocks.
 * Strategies match Section 6:
 *   1. Validate target block + offsets + exactText
 *   2. Exact quote search within target block (context tie-broken)
 *   3. Cross-chapter exact quote search with strict ambiguity guard
 *   4. Otherwise mark unresolved (`needs_review`) without erasing user data.
 */
export const resolveHighlightForChapter = (key, rawEntry, descriptors) => {
  const { mapByTargetId, list } = descriptors;

  // Legacy block-level string format ("gold", "mint", etc.)
  if (typeof rawEntry === 'string') {
    const parts = String(key || '').split(':');
    const blockIdx = Number(parts[2]);
    const target = list.find((d) => d.blockIndex === blockIdx);
    if (!target) {
      return { id: key, color: rawEntry, status: 'needs_review', blockIndex: blockIdx };
    }
    return {
      id: key,
      targetId: target.targetId,
      blockIndex: target.blockIndex,
      startOffset: 0,
      endOffset: target.canonicalText.length,
      color: rawEntry,
      status: 'active',
      legacy: true,
    };
  }

  if (!rawEntry || typeof rawEntry !== 'object' || !rawEntry.color) return null;

  const exact = normalizeCanonicalText(rawEntry.exactText || '');
  const start = Number(rawEntry.startOffset ?? 0);
  const end = Number(rawEntry.endOffset ?? 0);
  const blockTarget =
    (rawEntry.blockId && mapByTargetId.get(rawEntry.blockId)) ||
    list.find((d) => d.blockIndex === rawEntry.blockIndex);

  // Step 1: Validate current block + offsets
  if (blockTarget) {
    if (!exact) {
      return {
        ...rawEntry,
        id: rawEntry.id || key,
        targetId: blockTarget.targetId,
        blockIndex: blockTarget.blockIndex,
        startOffset: 0,
        endOffset: blockTarget.canonicalText.length,
        status: 'active',
      };
    }
    if (
      end > start &&
      end <= blockTarget.canonicalText.length &&
      blockTarget.canonicalText.slice(start, end) === exact
    ) {
      return {
        ...rawEntry,
        id: rawEntry.id || key,
        targetId: blockTarget.targetId,
        blockIndex: blockTarget.blockIndex,
        startOffset: start,
        endOffset: end,
        status: 'active',
      };
    }

    // Step 2: Search within the same block using prefix/suffix tie-breaker
    const sameBlockHits = findAllExactOccurrences(blockTarget.canonicalText, exact);
    if (sameBlockHits.length === 1) {
      const pos = sameBlockHits[0];
      return {
        ...rawEntry,
        id: rawEntry.id || key,
        targetId: blockTarget.targetId,
        blockIndex: blockTarget.blockIndex,
        startOffset: pos,
        endOffset: pos + exact.length,
        status: 'relocated',
      };
    }
    if (sameBlockHits.length > 1) {
      const scored = sameBlockHits
        .map((pos) => ({
          pos,
          score: scoreCandidateContext(
            blockTarget.canonicalText,
            pos,
            pos + exact.length,
            rawEntry.prefix,
            rawEntry.suffix
          ),
        }))
        .sort((a, b) => b.score - a.score);
      if (scored[0].score >= 6 && scored[0].score > scored[1].score + 2) {
        return {
          ...rawEntry,
          id: rawEntry.id || key,
          targetId: blockTarget.targetId,
          blockIndex: blockTarget.blockIndex,
          startOffset: scored[0].pos,
          endOffset: scored[0].pos + exact.length,
          status: 'relocated',
        };
      }
    }
  }

  // Step 3: Cross-chapter search with strict ambiguity guard
  if (exact) {
    const crossHits = [];
    for (const d of list) {
      const hits = findAllExactOccurrences(d.canonicalText, exact);
      for (const pos of hits) {
        crossHits.push({
          desc: d,
          pos,
          score: scoreCandidateContext(
            d.canonicalText,
            pos,
            pos + exact.length,
            rawEntry.prefix,
            rawEntry.suffix
          ),
        });
      }
    }
    if (crossHits.length === 1 && (exact.length >= 16 || crossHits[0].score >= 6)) {
      const win = crossHits[0];
      return {
        ...rawEntry,
        id: rawEntry.id || key,
        targetId: win.desc.targetId,
        blockIndex: win.desc.blockIndex,
        startOffset: win.pos,
        endOffset: win.pos + exact.length,
        status: 'relocated',
      };
    }
    if (crossHits.length > 1) {
      crossHits.sort((a, b) => b.score - a.score);
      if (crossHits[0].score >= 10 && crossHits[0].score > crossHits[1].score + 4) {
        const win = crossHits[0];
        return {
          ...rawEntry,
          id: rawEntry.id || key,
          targetId: win.desc.targetId,
          blockIndex: win.desc.blockIndex,
          startOffset: win.pos,
          endOffset: win.pos + exact.length,
          status: 'relocated',
        };
      }
    }
  }

  return {
    ...rawEntry,
    id: rawEntry.id || key,
    status: 'needs_review',
  };
};

/**
 * Word hit-testing for Highlighter Pen drag gesture with row-gap tolerance fallback.
 */
export const hitTestWordAtPoint = (clientX, clientY, rootEl = document, preferTargetId = null) => {
  if (typeof document === 'undefined') return null;
  const el = document.elementFromPoint(clientX, clientY);
  const direct = el?.closest?.('[data-word-span="1"]');
  if (direct && (!preferTargetId || direct.dataset.targetId === preferTargetId)) {
    return {
      targetId: direct.dataset.targetId,
      blockIndex: Number(direct.dataset.blockIdx),
      start: Number(direct.dataset.start),
      end: Number(direct.dataset.end),
    };
  }

  const container = rootEl || document;
  const selector = preferTargetId
    ? `[data-word-span="1"][data-target-id="${preferTargetId}"]`
    : '[data-word-span="1"]';
  const nodes = container.querySelectorAll(selector);
  let best = null;
  let bestScore = Infinity;

  for (const node of nodes) {
    const r = node.getBoundingClientRect();
    const cy = (r.top + r.bottom) / 2;
    const dy = Math.abs(clientY - cy);
    if (dy > Math.max(r.height * 1.2, 22)) continue;
    const dx = clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0;
    const score = dy * 4 + dx;
    if (score < bestScore) {
      bestScore = score;
      best = {
        targetId: node.dataset.targetId,
        blockIndex: Number(node.dataset.blockIdx),
        start: Number(node.dataset.start),
        end: Number(node.dataset.end),
      };
    }
  }
  return best;
};
