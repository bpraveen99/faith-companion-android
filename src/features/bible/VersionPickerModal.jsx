import React, { useState, useEffect } from 'react';
import { X, Download, Check, Trash2, ShieldCheck, Globe } from 'lucide-react';
import {
  downloadTranslationOffline,
  removeTranslationOffline,
  getInstalledTranslations,
} from './bibleStorage';

/**
 * YouVersion-style Translation Picker with offline package sizes, download progress & management.
 */
const VersionPickerModal = ({
  isOpen,
  onClose,
  translations = [],
  activeTranslationId,
  secondaryTranslationId,
  selectionTarget = 'primary', // 'primary' | 'secondary'
  onSelectTranslation,
}) => {
  const [installedMap, setInstalledMap] = useState(() => getInstalledTranslations());
  const [progressMap, setProgressMap] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    setInstalledMap(getInstalledTranslations());
    const onBack = (e) => {
      e.preventDefault();
      onClose?.();
    };
    window.addEventListener('app:back_requested', onBack);
    return () => window.removeEventListener('app:back_requested', onBack);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleDownload = async (tr) => {
    setProgressMap((p) => ({ ...p, [tr.id]: 1 }));
    try {
      const next = await downloadTranslationOffline(tr.id, (pct) => {
        setProgressMap((p) => ({ ...p, [tr.id]: pct }));
      });
      setInstalledMap({ ...next });
    } finally {
      setProgressMap((p) => {
        const copy = { ...p };
        delete copy[tr.id];
        return copy;
      });
    }
  };

  const handleRemove = async (trId) => {
    const next = await removeTranslationOffline(trId);
    setInstalledMap({ ...next });
  };

  return (
    <div className="fixed inset-0 z-[1650] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
      <div className="w-full max-w-md fc-solid rounded-t-[28px] sm:rounded-[28px] max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-[var(--surface-border)] flex items-center justify-between">
          <div>
            <h2 className="text-base font-extrabold text-text-main">
              {selectionTarget === 'secondary' ? 'Select Compare Version' : 'Bible Translations'}
            </h2>
            <p className="text-[11px] text-text-muted">
              Licensed offline 66-book split packages
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full fc-card flex items-center justify-center text-text-main"
          >
            <X size={17} />
          </button>
        </div>

        <div className="p-4 space-y-2.5 overflow-y-auto">
          {translations.map((tr) => {
            const isSelected =
              selectionTarget === 'secondary'
                ? secondaryTranslationId === tr.id
                : activeTranslationId === tr.id;
            const isInstalled = Boolean(installedMap[tr.id]);
            const dlPct = progressMap[tr.id];
            const sizeMb = tr.sizeBytes ? `${(tr.sizeBytes / 1024 / 1024).toFixed(1)} MB` : '4.2 MB';

            return (
              <div
                key={tr.id}
                className={`fc-card rounded-2xl p-3.5 flex items-center justify-between gap-3 ${
                  isSelected ? 'ring-2 ring-[var(--accent-violet)]' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectTranslation?.(tr.id);
                    onClose?.();
                  }}
                  className="flex-1 text-left min-w-0"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-extrabold px-2 py-0.5 rounded-full fc-accent-soft text-accent-violet">
                      {tr.shortName}
                    </span>
                    <span className="text-sm font-bold text-text-main truncate">{tr.name}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-text-muted">
                    <span className="inline-flex items-center gap-1">
                      <Globe size={11} />
                      {tr.language === 'te' ? 'Telugu' : 'English'}
                    </span>
                    <span>• {sizeMb}</span>
                    {tr.licensed && (
                      <span className="inline-flex items-center gap-0.5 text-emerald-500 font-semibold">
                        <ShieldCheck size={11} /> Licensed
                      </span>
                    )}
                  </div>
                </button>

                <div className="flex items-center gap-1.5 shrink-0">
                  {dlPct !== undefined ? (
                    <span className="text-xs font-extrabold text-accent-violet tabular-nums px-2">
                      {dlPct}%
                    </span>
                  ) : isInstalled ? (
                    <>
                      <span className="px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-600 text-[11px] font-bold inline-flex items-center gap-1">
                        <Check size={11} /> Offline
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemove(tr.id)}
                        className="w-8 h-8 rounded-full text-rose-500 hover:bg-rose-500/10 flex items-center justify-center"
                        title="Remove Offline Cache"
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleDownload(tr)}
                      className="w-9 h-9 rounded-full fc-accent-soft text-accent-violet flex items-center justify-center active:scale-95"
                      title={`Download ${tr.shortName} Offline`}
                    >
                      <Download size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default VersionPickerModal;
