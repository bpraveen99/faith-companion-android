import React from 'react';
import { READER_HIGHLIGHT_STYLES } from '../bible/bibleReaderUtils';

const DARK_INLINE_MARKER_STYLES = {
  gold: {
    bg: 'rgba(245, 207, 101, 0.34)',
    underline: 'rgba(245, 207, 101, 0.72)',
  },
  mint: {
    bg: 'rgba(110, 224, 158, 0.30)',
    underline: 'rgba(110, 224, 158, 0.70)',
  },
  sky: {
    bg: 'rgba(114, 194, 248, 0.32)',
    underline: 'rgba(114, 194, 248, 0.72)',
  },
  rose: {
    bg: 'rgba(245, 140, 170, 0.32)',
    underline: 'rgba(245, 140, 170, 0.70)',
  },
  purple: {
    bg: 'rgba(186, 154, 248, 0.32)',
    underline: 'rgba(186, 154, 248, 0.72)',
  },
};

const TOKENIZE_RE = /(\S+)|(\s+)/g;

/**
 * Splits a single styled run into fine-grained word/space segments snapped against highlight & selection boundaries.
 */
const splitRunForRendering = (run, effectiveHighlights, selectedSpans) => {
  const pts = new Set([run.start, run.end]);

  TOKENIZE_RE.lastIndex = 0;
  const wordMeta = [];
  let m;
  while ((m = TOKENIZE_RE.exec(run.text)) !== null) {
    const absStart = run.start + m.index;
    const absEnd = absStart + m[0].length;
    pts.add(absStart);
    pts.add(absEnd);
    wordMeta.push({ absStart, absEnd, isWord: Boolean(m[1]) });
  }

  for (const hl of effectiveHighlights) {
    if (hl.startOffset > run.start && hl.startOffset < run.end) pts.add(hl.startOffset);
    if (hl.endOffset > run.start && hl.endOffset < run.end) pts.add(hl.endOffset);
  }
  for (const sel of selectedSpans) {
    if (sel.startOffset > run.start && sel.startOffset < run.end) pts.add(sel.startOffset);
    if (sel.endOffset > run.start && sel.endOffset < run.end) pts.add(sel.endOffset);
  }

  const sortedPts = Array.from(pts).sort((a, b) => a - b);
  const slices = [];
  for (let i = 0; i < sortedPts.length - 1; i++) {
    const s = sortedPts[i];
    const e = sortedPts[i + 1];
    if (s >= e) continue;
    const text = run.text.slice(s - run.start, e - run.start);
    const meta = wordMeta.find((wm) => s >= wm.absStart && e <= wm.absEnd);
    slices.push({ start: s, end: e, text, isWord: Boolean(meta?.isWord) });
  }
  return slices;
};

const computeEffectiveHighlights = (highlights = [], activeDragSpan = null) => {
  if (!activeDragSpan) return highlights;
  if (activeDragSpan.isEraser) {
    const erased = [];
    for (const h of highlights) {
      if (h.endOffset <= activeDragSpan.startOffset || h.startOffset >= activeDragSpan.endOffset) {
        erased.push(h);
        continue;
      }
      if (h.startOffset < activeDragSpan.startOffset) {
        erased.push({ ...h, endOffset: activeDragSpan.startOffset });
      }
      if (h.endOffset > activeDragSpan.endOffset) {
        erased.push({ ...h, startOffset: activeDragSpan.endOffset });
      }
    }
    return erased;
  }
  return [
    ...highlights,
    {
      id: '__drag__',
      startOffset: activeDragSpan.startOffset,
      endOffset: activeDragSpan.endOffset,
      color: activeDragSpan.color,
    },
  ];
};

const AnnotatedRichText = ({
  runs = [],
  targetId,
  blockIndex,
  highlights = [],
  selectedSpans = [],
  activeDragSpan = null,
  penMode = false,
  isDarkPaper = false,
  onBibleRefClick = null,
  onTapHighlighted = null,
  onTapWordOffset = null,
}) => {
  const effectiveHighlights = computeEffectiveHighlights(highlights, activeDragSpan);

  return runs.map((run, runIdx) => {
    if (run.sup) {
      return (
        <sup
          key={`sup-${runIdx}`}
          className="relative -top-[0.32em] text-[0.72em] font-extrabold leading-none mr-1"
          style={{ color: 'var(--lit-accent)' }}
        >
          {run.text}
        </sup>
      );
    }

    if (run.sourceBadge) {
      return (
        <span
          key={`src-${runIdx}`}
          className="inline-block font-sans text-[11.5px] font-bold px-2.5 py-0.5 rounded-full ml-1 align-middle"
          style={{
            color: 'var(--lit-muted)',
            backgroundColor: 'var(--lit-quote-bg)',
            border: '1px solid var(--lit-border)',
          }}
        >
          {run.text}
        </span>
      );
    }

    const slices = splitRunForRendering(run, effectiveHighlights, selectedSpans);

    const renderedSlices = slices.map((seg, segIdx) => {
      // Find topmost matching highlight (drag stroke takes visual precedence over older strokes)
      let matchedHl = null;
      for (let hi = effectiveHighlights.length - 1; hi >= 0; hi--) {
        const h = effectiveHighlights[hi];
        if (seg.start >= h.startOffset && seg.end <= h.endOffset) {
          matchedHl = h;
          break;
        }
      }
      const isSelected = selectedSpans.some(
        (sel) => seg.start >= sel.startOffset && seg.end <= sel.endOffset
      );

      const hlStyle = matchedHl
        ? READER_HIGHLIGHT_STYLES[matchedHl.color] || READER_HIGHLIGHT_STYLES.gold
        : null;
      const darkMarker = matchedHl
        ? DARK_INLINE_MARKER_STYLES[matchedHl.color] || DARK_INLINE_MARKER_STYLES.gold
        : null;

      let markerStyle;
      let markerClass = '';
      if (isSelected) {
        markerClass = 'fc-lit-marker';
        markerStyle = {
          backgroundColor: 'var(--lit-accent-soft)',
          borderBottom: '2px solid var(--lit-accent)',
        };
      } else if (hlStyle) {
        markerClass = 'fc-lit-marker';
        markerStyle = isDarkPaper
          ? {
              backgroundColor: darkMarker.bg,
              borderBottom: `1.5px solid ${darkMarker.underline}`,
            }
          : {
              backgroundColor: hlStyle.lightBg,
            };
      }

      const handleClick = (e) => {
        if (penMode) return;
        const winSel = window.getSelection?.()?.toString();
        if (winSel && winSel.trim().length > 0) return;

        if (matchedHl && matchedHl.id !== '__drag__' && onTapHighlighted) {
          e.stopPropagation();
          onTapHighlighted(matchedHl);
          return;
        }
        if (run.bibleRef && onBibleRefClick) {
          e.stopPropagation();
          onBibleRefClick(run.bibleRef);
          return;
        }
        if (onTapWordOffset) {
          e.stopPropagation();
          onTapWordOffset(seg.start, seg.end);
        }
      };

      const canInteractInline = !penMode && Boolean(onTapHighlighted || onTapWordOffset || run.bibleRef);

      return (
        <span
          key={`seg-${runIdx}-${segIdx}`}
          data-word-span={seg.isWord ? '1' : undefined}
          data-target-id={seg.isWord ? targetId : undefined}
          data-block-idx={seg.isWord ? blockIndex : undefined}
          data-start={seg.isWord ? seg.start : undefined}
          data-end={seg.isWord ? seg.end : undefined}
          onClick={canInteractInline ? handleClick : undefined}
          className={`${markerClass} ${
            run.bibleRef && !penMode
              ? 'underline decoration-dotted underline-offset-4 font-semibold hover:opacity-80 active:opacity-60 cursor-pointer'
              : !penMode && onTapWordOffset
                ? 'cursor-pointer'
                : ''
          }`}
          style={{
            ...markerStyle,
            color: run.bibleRef ? 'var(--lit-accent)' : undefined,
          }}
        >
          {seg.text}
        </span>
      );
    });

    let node = <React.Fragment key={`run-${runIdx}`}>{renderedSlices}</React.Fragment>;
    if (run.accent) {
      node = (
        <span key={`acc-${runIdx}`} style={{ color: 'var(--lit-accent)' }}>
          {node}
        </span>
      );
    }
    if (run.italic) {
      node = (
        <em key={`em-${runIdx}`} className="italic">
          {node}
        </em>
      );
    }
    if (run.bold) {
      node = (
        <strong key={`b-${runIdx}`} className="font-bold">
          {node}
        </strong>
      );
    }
    return node;
  });
};

export default AnnotatedRichText;
