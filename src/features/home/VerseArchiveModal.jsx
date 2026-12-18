import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { getLocalDateKey, getVotdArchiveMap } from './homeWidgetsConfig';
import { classifyWalkStatus, getWalkProgress } from './todaysWalkStorage';
import { resolveVerseRefForTranslation } from '../bible/bibleStorage';

const WEEKDAYS_MON_FIRST = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

const parseDateKeyLocal = (key) => {
  const [y, m, d] = String(key || '').split('-').map(Number);
  if (!y || !m || !d) return new Date();
  return new Date(y, m - 1, d, 12, 0, 0, 0);
};

const formatLongDay = (key) =>
  parseDateKeyLocal(key).toLocaleDateString(undefined, { day: 'numeric', month: 'long' });

const VerseArchiveModal = ({
  isOpen,
  onClose,
  activeTranslationId = 'nkjv',
  initialDateKey,
  onOpenArchivedDate,
}) => {
  const todayKey = getLocalDateKey();
  const [isLightMode, setIsLightMode] = useState(
    () =>
      typeof document !== 'undefined' &&
      document.documentElement.getAttribute('data-mode') === 'light'
  );
  const [archiveMap, setArchiveMap] = useState(() => getVotdArchiveMap());
  const [selectedKey, setSelectedKey] = useState(() => initialDateKey || todayKey);
  const [viewMonth, setViewMonth] = useState(() => {
    const dt = parseDateKeyLocal(initialDateKey || todayKey);
    return { year: dt.getFullYear(), month: dt.getMonth() };
  });
  const [resolvedPreview, setResolvedPreview] = useState(null);

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    const sync = () =>
      setIsLightMode(document.documentElement.getAttribute('data-mode') === 'light');
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-mode'],
    });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const freshMap = getVotdArchiveMap();
    setArchiveMap(freshMap);
    const startKey = initialDateKey && freshMap[initialDateKey] ? initialDateKey : todayKey;
    setSelectedKey(startKey);
    const dt = parseDateKeyLocal(startKey);
    setViewMonth({ year: dt.getFullYear(), month: dt.getMonth() });
  }, [isOpen, initialDateKey, todayKey]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const onBack = (e) => {
      e.preventDefault();
      onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, onClose]);

  const selectedEntry = archiveMap[selectedKey] || null;

  useEffect(() => {
    let active = true;
    if (!isOpen || !selectedEntry?.ref) {
      setResolvedPreview(null);
      return undefined;
    }
    resolveVerseRefForTranslation(activeTranslationId, selectedEntry.ref).then((res) => {
      if (active) setResolvedPreview(res);
    });
    return () => {
      active = false;
    };
  }, [isOpen, selectedEntry?.ref, activeTranslationId]);

  const theme = useMemo(
    () =>
      isLightMode
        ? {
            bg: '#FAF9F6',
            card: '#FFFFFF',
            previewBg: '#E6ECE7',
            border: '#E1E7E2',
            text: '#25332B',
            muted: '#616E66',
            primary: '#345B49',
            primaryText: '#FFFFFF',
            dotGold: '#E2BF80',
          }
        : {
            bg: '#151F19',
            card: '#1D2922',
            previewBg: '#1E2C24',
            border: '#2D3F34',
            text: '#EDF1E9',
            muted: '#9FB0A5',
            primary: '#528A6E',
            primaryText: '#0F1914',
            dotGold: '#E2BF80',
          },
    [isLightMode]
  );

  if (!isOpen) return null;

  const { year, month } = viewMonth;
  const firstDay = new Date(year, month, 1);
  const startOffsetMonFirst = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const monthLabel = firstDay.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const todayDt = new Date();
  const isAtCurrentMonth =
    year > todayDt.getFullYear() ||
    (year === todayDt.getFullYear() && month >= todayDt.getMonth());

  const cells = [];
  for (let i = 0; i < startOffsetMonFirst; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) {
    const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    cells.push({ day: d, key });
  }

  const walkStatus = selectedEntry ? classifyWalkStatus(getWalkProgress(selectedKey)) : 'not_started';
  const previewText = resolvedPreview?.text || selectedEntry?.text || '';
  const previewRef = resolvedPreview?.displayRef || selectedEntry?.ref || '';
  const previewVersion =
    resolvedPreview?.shortName || selectedEntry?.sourceTranslation || '';

  return createPortal(
    <div
      className="fixed inset-0 z-[1560] flex flex-col animate-fade-in overflow-hidden"
      style={{ backgroundColor: theme.bg, color: theme.text }}
    >
      {/* Header */}
      <header
        className="px-4 pb-3 shrink-0"
        style={{ paddingTop: 'calc(0.85rem + env(safe-area-inset-top, 0px))' }}
      >
        <div className="max-w-lg mx-auto flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to Home"
            className="w-11 h-11 rounded-full border flex items-center justify-center transition active:scale-95 shrink-0"
            style={{
              backgroundColor: theme.card,
              borderColor: theme.border,
              color: theme.text,
            }}
          >
            <ChevronLeft size={19} aria-hidden="true" />
          </button>

          <div className="text-center min-w-0">
            <h1 className="text-[16px] font-bold leading-tight">Verse archive</h1>
            <p className="text-[12px] mt-0.5" style={{ color: theme.muted }}>
              Revisit His Word
            </p>
          </div>

          <div className="w-11 h-11 shrink-0" />
        </div>
      </header>

      <main
        className="flex-1 overflow-y-auto px-4 pt-2"
        style={{ paddingBottom: 'calc(3.5rem + env(safe-area-inset-bottom, 0px))' }}
      >
        <div className="max-w-lg mx-auto space-y-5">
          {/* Month Navigation */}
          <div className="flex items-center justify-between px-1">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() =>
                setViewMonth((prev) =>
                  prev.month === 0
                    ? { year: prev.year - 1, month: 11 }
                    : { year: prev.year, month: prev.month - 1 }
                )
              }
              className="w-11 h-11 rounded-full flex items-center justify-center transition active:scale-90"
              style={{ color: theme.text }}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </button>

            <span className="text-[16px] font-bold">{monthLabel}</span>

            <button
              type="button"
              disabled={isAtCurrentMonth}
              aria-label="Next month"
              onClick={() => {
                if (isAtCurrentMonth) return;
                setViewMonth((prev) =>
                  prev.month === 11
                    ? { year: prev.year + 1, month: 0 }
                    : { year: prev.year, month: prev.month + 1 }
                );
              }}
              className="w-11 h-11 rounded-full flex items-center justify-center transition active:scale-90 disabled:opacity-25"
              style={{ color: theme.text }}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </button>
          </div>

          {/* Mon-Sun Grid */}
          <div className="space-y-1.5">
            <div className="grid grid-cols-7 text-center">
              {WEEKDAYS_MON_FIRST.map((w, idx) => (
                <span
                  key={`${w}-${idx}`}
                  className="text-[12px] font-bold py-1"
                  style={{ color: theme.muted }}
                >
                  {w}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-y-1.5 text-center">
              {cells.map((cell, idx) => {
                if (!cell) return <div key={`empty-${idx}`} />;
                const isFuture = cell.key > todayKey;
                const hasVerse = Boolean(archiveMap[cell.key]) && !isFuture;
                const isSelected = cell.key === selectedKey;

                return (
                  <div key={cell.key} className="flex items-center justify-center">
                    <button
                      type="button"
                      disabled={!hasVerse}
                      onClick={() => {
                        if (hasVerse) setSelectedKey(cell.key);
                      }}
                      aria-label={`${formatLongDay(cell.key)}${hasVerse ? ' — Verse available' : ' — Unavailable'}`}
                      aria-pressed={isSelected}
                      className={`w-11 h-11 rounded-full flex flex-col items-center justify-center transition ${
                        isSelected
                          ? 'font-bold shadow-sm'
                          : hasVerse
                            ? 'font-bold hover:opacity-80 active:scale-95'
                            : 'font-normal opacity-40 cursor-default'
                      }`}
                      style={
                        isSelected
                          ? {
                              backgroundColor: theme.primary,
                              color: theme.primaryText,
                            }
                          : { color: hasVerse ? theme.text : theme.muted }
                      }
                    >
                      <span className="text-[14px] leading-none">{cell.day}</span>
                      {hasVerse && (
                        <span
                          className="w-1.5 h-1.5 rounded-full mt-1"
                          style={{
                            backgroundColor: isSelected ? theme.dotGold : theme.primary,
                          }}
                        />
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-2 text-[12px] px-1" style={{ color: theme.muted }}>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: theme.primary }}
            />
            <span>Verse available</span>
          </div>

          {/* Selected Date Details */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2 px-1">
              <div>
                <h2 className="text-[20px] font-bold leading-tight">{formatLongDay(selectedKey)}</h2>
                <p className="text-[12px] mt-0.5" style={{ color: theme.muted }}>
                  {selectedKey === todayKey ? "Today's verse" : 'Selected day'}
                </p>
              </div>
              {selectedEntry && walkStatus !== 'not_started' && (
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border"
                  style={{
                    backgroundColor: theme.previewBg,
                    borderColor: theme.border,
                    color: theme.primary,
                  }}
                >
                  {walkStatus === 'completed' && <Check size={11} aria-hidden="true" />}
                  <span>
                    {walkStatus === 'completed'
                      ? 'Walk completed'
                      : walkStatus === 'finished'
                        ? 'Walk finished'
                        : 'Walk in progress'}
                  </span>
                </span>
              )}
            </div>

            {selectedEntry ? (
              <>
                <div
                  className="rounded-2xl p-4 sm:p-5 border space-y-2"
                  style={{
                    backgroundColor: theme.previewBg,
                    borderColor: theme.border,
                  }}
                >
                  <p
                    className={`text-[11px] font-extrabold ${
                      resolvedPreview?.language === 'te' ? '' : 'uppercase tracking-[0.12em]'
                    }`}
                    style={{ color: theme.primary }}
                  >
                    {previewRef}
                    {previewVersion ? ` · ${previewVersion}` : ''}
                  </p>
                  <p
                    className={`${
                      resolvedPreview?.language === 'te'
                        ? 'font-sans text-[17px] leading-[1.72]'
                        : 'font-serif text-[19px] leading-[1.45]'
                    }`}
                    style={{ color: theme.text }}
                  >
                    {previewText}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenArchivedDate?.(selectedEntry)}
                  className="w-full min-h-[52px] rounded-2xl px-5 py-3.5 text-[15px] font-bold flex items-center justify-between shadow-sm transition active:scale-[0.99]"
                  style={{
                    backgroundColor: theme.primary,
                    color: theme.primaryText,
                  }}
                >
                  <span>Open verse</span>
                  <ArrowRight size={18} aria-hidden="true" />
                </button>
              </>
            ) : (
              <div
                className="rounded-2xl p-5 border text-center text-[13px]"
                style={{
                  backgroundColor: theme.card,
                  borderColor: theme.border,
                  color: theme.muted,
                }}
              >
                No stored verse for this date.
              </div>
            )}

            <p className="text-[12px] px-1" style={{ color: theme.muted }}>
              Dates without a stored verse are unavailable.
            </p>
          </div>
        </div>
      </main>
    </div>,
    document.body
  );
};

export default VerseArchiveModal;
