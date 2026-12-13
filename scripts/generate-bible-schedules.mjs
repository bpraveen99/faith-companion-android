#!/usr/bin/env node
/**
 * Generates editable local source schedules for:
 *   - nt-90.json (90 days, all 260 NT chapters)
 *   - bible-365.json (365 days, all 1,189 OT+NT chapters)
 * Output: ../BibleBuild/plans-src/{nt-90,bible-365}.json
 * Uses granular episode milestones (scripts/bible-milestones.mjs) + real NKJV verses
 * so every day's title, devotional focus, pausePrompt, reflectionPrompt, and prayer are unique.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findEpisode } from './bible-milestones.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');
const PLANS_SRC = path.resolve(REPO_ROOT, '..', 'PlansBuild', 'plans-src', 'en');
const NKJV_DIR = path.resolve(REPO_ROOT, 'public', 'bibles', 'nkjv', 'books');

const CANON = [
  { osis: 'GEN', name: 'Genesis', ch: 50, t: 'OT' },
  { osis: 'EXO', name: 'Exodus', ch: 40, t: 'OT' },
  { osis: 'LEV', name: 'Leviticus', ch: 27, t: 'OT' },
  { osis: 'NUM', name: 'Numbers', ch: 36, t: 'OT' },
  { osis: 'DEU', name: 'Deuteronomy', ch: 34, t: 'OT' },
  { osis: 'JOS', name: 'Joshua', ch: 24, t: 'OT' },
  { osis: 'JDG', name: 'Judges', ch: 21, t: 'OT' },
  { osis: 'RUT', name: 'Ruth', ch: 4, t: 'OT' },
  { osis: '1SA', name: '1 Samuel', ch: 31, t: 'OT' },
  { osis: '2SA', name: '2 Samuel', ch: 24, t: 'OT' },
  { osis: '1KI', name: '1 Kings', ch: 22, t: 'OT' },
  { osis: '2KI', name: '2 Kings', ch: 25, t: 'OT' },
  { osis: '1CH', name: '1 Chronicles', ch: 29, t: 'OT' },
  { osis: '2CH', name: '2 Chronicles', ch: 36, t: 'OT' },
  { osis: 'EZR', name: 'Ezra', ch: 10, t: 'OT' },
  { osis: 'NEH', name: 'Nehemiah', ch: 13, t: 'OT' },
  { osis: 'EST', name: 'Esther', ch: 10, t: 'OT' },
  { osis: 'JOB', name: 'Job', ch: 42, t: 'OT' },
  { osis: 'PSA', name: 'Psalms', ch: 150, t: 'OT' },
  { osis: 'PRO', name: 'Proverbs', ch: 31, t: 'OT' },
  { osis: 'ECC', name: 'Ecclesiastes', ch: 12, t: 'OT' },
  { osis: 'SNG', name: 'Song of Solomon', ch: 8, t: 'OT' },
  { osis: 'ISA', name: 'Isaiah', ch: 66, t: 'OT' },
  { osis: 'JER', name: 'Jeremiah', ch: 52, t: 'OT' },
  { osis: 'LAM', name: 'Lamentations', ch: 5, t: 'OT' },
  { osis: 'EZK', name: 'Ezekiel', ch: 48, t: 'OT' },
  { osis: 'DAN', name: 'Daniel', ch: 12, t: 'OT' },
  { osis: 'HOS', name: 'Hosea', ch: 14, t: 'OT' },
  { osis: 'JOL', name: 'Joel', ch: 3, t: 'OT' },
  { osis: 'AMO', name: 'Amos', ch: 9, t: 'OT' },
  { osis: 'OBA', name: 'Obadiah', ch: 1, t: 'OT' },
  { osis: 'JON', name: 'Jonah', ch: 4, t: 'OT' },
  { osis: 'MIC', name: 'Micah', ch: 7, t: 'OT' },
  { osis: 'NAM', name: 'Nahum', ch: 3, t: 'OT' },
  { osis: 'HAB', name: 'Habakkuk', ch: 3, t: 'OT' },
  { osis: 'ZEP', name: 'Zephaniah', ch: 3, t: 'OT' },
  { osis: 'HAG', name: 'Haggai', ch: 2, t: 'OT' },
  { osis: 'ZEC', name: 'Zechariah', ch: 14, t: 'OT' },
  { osis: 'MAL', name: 'Malachi', ch: 4, t: 'OT' },
  { osis: 'MAT', name: 'Matthew', ch: 28, t: 'NT' },
  { osis: 'MRK', name: 'Mark', ch: 16, t: 'NT' },
  { osis: 'LUK', name: 'Luke', ch: 24, t: 'NT' },
  { osis: 'JHN', name: 'John', ch: 21, t: 'NT' },
  { osis: 'ACT', name: 'Acts', ch: 28, t: 'NT' },
  { osis: 'ROM', name: 'Romans', ch: 16, t: 'NT' },
  { osis: '1CO', name: '1 Corinthians', ch: 16, t: 'NT' },
  { osis: '2CO', name: '2 Corinthians', ch: 13, t: 'NT' },
  { osis: 'GAL', name: 'Galatians', ch: 6, t: 'NT' },
  { osis: 'EPH', name: 'Ephesians', ch: 6, t: 'NT' },
  { osis: 'PHP', name: 'Philippians', ch: 4, t: 'NT' },
  { osis: 'COL', name: 'Colossians', ch: 4, t: 'NT' },
  { osis: '1TH', name: '1 Thessalonians', ch: 5, t: 'NT' },
  { osis: '2TH', name: '2 Thessalonians', ch: 3, t: 'NT' },
  { osis: '1TI', name: '1 Timothy', ch: 6, t: 'NT' },
  { osis: '2TI', name: '2 Timothy', ch: 4, t: 'NT' },
  { osis: 'TIT', name: 'Titus', ch: 3, t: 'NT' },
  { osis: 'PHM', name: 'Philemon', ch: 1, t: 'NT' },
  { osis: 'HEB', name: 'Hebrews', ch: 13, t: 'NT' },
  { osis: 'JAS', name: 'James', ch: 5, t: 'NT' },
  { osis: '1PE', name: '1 Peter', ch: 5, t: 'NT' },
  { osis: '2PE', name: '2 Peter', ch: 3, t: 'NT' },
  { osis: '1JN', name: '1 John', ch: 5, t: 'NT' },
  { osis: '2JN', name: '2 John', ch: 1, t: 'NT' },
  { osis: '3JN', name: '3 John', ch: 1, t: 'NT' },
  { osis: 'JUD', name: 'Jude', ch: 1, t: 'NT' },
  { osis: 'REV', name: 'Revelation', ch: 22, t: 'NT' }
];

const nkjvCache = new Map();
function getBookChapters(osis) {
  if (!nkjvCache.has(osis)) {
    const raw = JSON.parse(fs.readFileSync(path.join(NKJV_DIR, `${osis}.json`), 'utf8'));
    nkjvCache.set(osis, raw);
  }
  return nkjvCache.get(osis);
}

// Picks an inspiring, non-genealogy-heavy verse from the target chapters
function pickQuoteVerse(slice, seedIdx = 0) {
  const candidates = [];
  for (const item of slice) {
    const book = getBookChapters(item.osis);
    const versesMap = book?.chapters?.[String(item.ch)] || {};
    for (const [v, txt] of Object.entries(versesMap)) {
      if (!txt || txt.length < 45 || txt.length > 230) continue;
      if (/\bbegot\b|\blived\s+\w+\s+hundred\b|\bsons of\b/i.test(txt)) continue;
      candidates.push({ name: item.name, ch: item.ch, v, text: txt });
    }
  }
  if (candidates.length > 0) {
    return candidates[(seedIdx * 7) % candidates.length];
  }
  const fallback = slice[0];
  const fbMap = getBookChapters(fallback.osis)?.chapters?.[String(fallback.ch)] || {};
  return { name: fallback.name, ch: fallback.ch, v: '1', text: fbMap['1'] || '' };
}

function expandChapters(booksList) {
  const list = [];
  for (const b of booksList) {
    for (let ch = 1; ch <= b.ch; ch++) {
      list.push({ osis: b.osis, name: b.name, ch });
    }
  }
  return list;
}

function summarizeSlice(items) {
  if (!items.length) return '';
  const groups = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.osis === item.osis) {
      last.end = item.ch;
    } else {
      groups.push({ osis: item.osis, name: item.name, start: item.ch, end: item.ch });
    }
  }
  return groups
    .map((g) => (g.start === g.end ? `${g.name} ${g.start}` : `${g.name} ${g.start}–${g.end}`))
    .join(' · ');
}

function toPassages(prefix, items) {
  return items.map((it, idx) => ({
    id: `${prefix}-p${idx + 1}`,
    osis: it.osis,
    book: it.name,
    chapter: it.ch,
    startVerse: null,
    endVerse: null,
    label: `${it.name} ${it.ch}`,
  }));
}

const FOCUS_ANGLES = [
  'Notice what this passage reveals about God’s patient faithfulness.',
  'Watch how ordinary obedience opens space for God’s grace.',
  'Pay attention to what human weakness here points us to in Christ.',
  'Look closely at how promise and accountability walk side by side.',
  'Trace one recurring phrase or contrast that anchors this reading.',
];

const REFL_STYLES = [
  (ref, ep) => `In ${ref} (${ep.label}), write one verse or turning point that stood out personally to you today.`,
  (ref, ep) => `After reading ${ref}, how does "${ep.label}" speak to a choice or conversation on your plate today?`,
  (ref, ep) => `Look back across ${ref}: what step of trust or gratitude does today's reading invite from you?`,
  (ref, ep) => `Carry one truth from ${ref} (${ep.label}) into today—how will you put it into practice before tonight?`,
];

function buildNT90() {
  const ntList = expandChapters(CANON.filter((b) => b.t === 'NT'));
  const totalDays = 90;
  const days = [];

  for (let d = 1; d <= totalDays; d++) {
    const startIdx = Math.round(((d - 1) * ntList.length) / totalDays);
    const endIdx = Math.round((d * ntList.length) / totalDays);
    const slice = ntList.slice(startIdx, endIdx);
    const first = slice[0];
    const last = slice[slice.length - 1];
    const rangeLabel = summarizeSlice(slice);

    const epFirst = findEpisode(first.osis, first.ch);
    const epLast = findEpisode(last.osis, last.ch);
    const quoteObj = pickQuoteVerse(slice, d);

    const para1 =
      epFirst && epLast && epFirst.label === epLast.label
        ? `${epFirst.label} (${rangeLabel}): ${epFirst.insight}`
        : `${rangeLabel} moves from ${epFirst?.label || first.name} into ${epLast?.label || last.name}. ${epFirst?.insight || ''} Meanwhile ${last.name} reminds us: ${epLast?.insight || ''}`.trim();

    const para2 = `${FOCUS_ANGLES[d % FOCUS_ANGLES.length]} ${epLast?.prompt || ''}`.trim();

    days.push({
      day: d,
      title: `${epFirst?.label || first.name} · ${rangeLabel}`,
      readTime: '12 min read',
      callout: {
        quote: quoteObj.text,
        ref: `${quoteObj.name} ${quoteObj.ch}:${quoteObj.v}`,
      },
      devotional: [para1, para2],
      pausePrompt: `${epFirst?.prompt || 'What catches your eye here?'} (${rangeLabel})`,
      passages: toPassages(`nt-d${d}`, slice),
      reflectionPrompt: REFL_STYLES[d % REFL_STYLES.length](rangeLabel, epFirst || { label: first.name }),
      prayer: `${epLast?.pray || 'Lord Jesus, speak clearly through Your Word.'} Seal the truth of ${rangeLabel} in my heart today. Amen.`,
    });
  }

  return {
    planId: 'nt-90',
    language: 'en',
    schemaVersion: 1,
    version: 1,
    days,
  };
}

function buildBible365() {
  const otList = expandChapters(CANON.filter((b) => b.t === 'OT'));
  const ntList = expandChapters(CANON.filter((b) => b.t === 'NT'));
  const totalDays = 365;
  const days = [];

  for (let d = 1; d <= totalDays; d++) {
    const otStart = Math.round(((d - 1) * otList.length) / totalDays);
    const otEnd = Math.round((d * otList.length) / totalDays);
    const ntStart = Math.round(((d - 1) * ntList.length) / totalDays);
    const ntEnd = Math.round((d * ntList.length) / totalDays);

    const otSlice = otList.slice(otStart, otEnd);
    const ntSlice = ntList.slice(ntStart, ntEnd);
    const combined = [...otSlice, ...ntSlice];

    const otFirst = otSlice[0];
    const otLast = otSlice[otSlice.length - 1];
    const ntPrimary = ntSlice[0] || null;

    const epOtFirst = findEpisode(otFirst.osis, otFirst.ch);
    const epOtLast = findEpisode(otLast.osis, otLast.ch);
    const epNt = ntPrimary ? findEpisode(ntPrimary.osis, ntPrimary.ch) : null;

    const otLabel = summarizeSlice(otSlice);
    const ntLabel = ntPrimary ? summarizeSlice(ntSlice) : '';
    const titleLabel = summarizeSlice(combined);

    const calloutTarget = ntPrimary || otLast;
    const quoteObj = pickQuoteVerse(ntSlice.length ? ntSlice : otSlice, d);

    const devLines = [
      epOtFirst && epOtLast && epOtFirst.label !== epOtLast.label
        ? `Old Testament (${otLabel}): Moving from ${epOtFirst.label} into ${epOtLast.label}. ${epOtLast.insight}`
        : `Old Testament (${otLabel} — ${epOtFirst?.label || otFirst.name}): ${epOtFirst?.insight || ''}`,
    ];

    if (ntPrimary && epNt) {
      devLines.push(`New Testament (${ntLabel} — ${epNt.label}): ${epNt.insight}`);
    } else {
      devLines.push(`Take an extra moment inside ${otLabel} today: ${FOCUS_ANGLES[d % FOCUS_ANGLES.length]}`);
    }

    const primaryEp = epNt || epOtLast || epOtFirst;
    const pausePrompt = ntPrimary
      ? `${epOtFirst?.prompt || ''} Alongside ${ntLabel}: ${epNt?.prompt || ''}`.trim()
      : `${epOtFirst?.prompt || ''} (${otLabel})`.trim();

    const reflectionPrompt = REFL_STYLES[d % REFL_STYLES.length](titleLabel, primaryEp);
    const prayerCore = epNt ? `${epOtFirst?.pray || ''} ${epNt.pray}` : (epOtLast?.pray || epOtFirst?.pray || '');
    const prayer = `${prayerCore.replace(/\s+Amen\.?$/i, '').trim()} Help me carry ${titleLabel} into faithful steps today. Amen.`;

    days.push({
      day: d,
      title: `${primaryEp?.label || titleLabel} · ${titleLabel}`,
      readTime: '15 min read',
      callout: {
        quote: quoteObj.text,
        ref: `${quoteObj.name} ${quoteObj.ch}:${quoteObj.v}`,
      },
      devotional: devLines,
      pausePrompt,
      passages: toPassages(`b365-d${d}`, combined),
      reflectionPrompt,
      prayer,
    });
  }

  return {
    planId: 'bible-365',
    language: 'en',
    schemaVersion: 1,
    version: 1,
    days,
  };
}

function assertUniquePerDay(plan) {
  const prayers = new Set(plan.days.map((d) => d.prayer));
  const prompts = new Set(plan.days.map((d) => d.reflectionPrompt));
  const pauses = new Set(plan.days.map((d) => d.pausePrompt));
  if (prayers.size !== plan.days.length || prompts.size !== plan.days.length || pauses.size !== plan.days.length) {
    throw new Error(
      `Uniqueness check failed in ${plan.planId}: prayers=${prayers.size}/${plan.days.length}, prompts=${prompts.size}, pauses=${pauses.size}`
    );
  }
}

fs.mkdirSync(PLANS_SRC, { recursive: true });
const nt90 = buildNT90();
const b365 = buildBible365();
assertUniquePerDay(nt90);
assertUniquePerDay(b365);

fs.writeFileSync(path.join(PLANS_SRC, 'nt-90.json'), JSON.stringify(nt90, null, 2), 'utf8');
fs.writeFileSync(path.join(PLANS_SRC, 'bible-365.json'), JSON.stringify(b365, null, 2), 'utf8');
console.log(
  `✓ Generated nt-90.json (${nt90.days.length} unique days) & bible-365.json (${b365.days.length} unique days) with 0 duplicate prompts/prayers.`
);
