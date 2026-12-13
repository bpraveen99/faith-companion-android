/**
 * Shared scripture reader utilities (highlight palette and translator-italic formatter)
 * reused identically across BibleTab and Reading Plans Step 2 Scripture reader.
 */
import React from 'react';

export const READER_HIGHLIGHT_STYLES = {
  gold: {
    border: '#F5CF65',
    lightBg: 'rgba(245, 207, 101, 0.28)',
    darkBg: 'rgba(245, 207, 101, 0.20)',
  },
  mint: {
    border: '#83CFA4',
    lightBg: 'rgba(131, 207, 164, 0.28)',
    darkBg: 'rgba(131, 207, 164, 0.20)',
  },
  sky: {
    border: '#86C5ED',
    lightBg: 'rgba(134, 197, 237, 0.28)',
    darkBg: 'rgba(134, 197, 237, 0.20)',
  },
  rose: {
    border: '#F2A0B5',
    lightBg: 'rgba(242, 160, 181, 0.28)',
    darkBg: 'rgba(242, 160, 181, 0.20)',
  },
  purple: {
    border: '#B7A1E8',
    lightBg: 'rgba(183, 161, 232, 0.28)',
    darkBg: 'rgba(183, 161, 232, 0.20)',
  },
};

/** Renders translator-supplied "[word]" notes in clean print-Bible italics without brackets */
export const renderScriptureText = (rawText) => {
  const str = String(rawText || '');
  if (!str.includes('[')) return str;
  const parts = str.split(/(\[[^\]\n]{1,60}\])/g);
  return parts.map((part, idx) => {
    if (part.startsWith('[') && part.endsWith(']')) {
      return (
        <em key={idx} className="italic opacity-80">
          {part.slice(1, -1)}
        </em>
      );
    }
    return part;
  });
};
