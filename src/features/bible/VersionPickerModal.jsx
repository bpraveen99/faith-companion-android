import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Trash2,
  Globe,
  RefreshCw,
  ArrowUpCircle,
  AlertCircle,
} from 'lucide-react';
import {
  downloadTranslationOffline,
  removeTranslationOffline,
  getInstalledTranslations,
  fetchBibleCatalog,
  isUpdateAvailable,
  isTranslationCompatible,
} from './bibleStorage';

const STAGE_LABELS = {
  downloading: 'Downloading',
  validating: 'Verifying',
  activating: 'Installing',
};

/**
 * Manage Bible Versions modal:
 * - Installed Versions (bundled NKJV + downloaded Bibles) with Selected/Select & automatic Update badges
 * - Available to Download list with verified progress, cancel, and retry handling
 * - Catalog Refresh check against Firestore `bibleConfig/catalog`
 */
const VersionPickerModal = ({
  isOpen,
  onClose,
  translations = [],
  activeTranslationId,
  secondaryTranslationId,
  selectionTarget = 'primary', // 'primary' | 'secondary'
  onSelectTranslation,
  onCatalogRefreshed,
}) => {
  const [installedMap, setInstalledMap] = useState(() => getInstalledTranslations());
  const [progressMap, setProgressMap] = useState({});
  const [stageMap, setStageMap] = useState({});
  const [errorMap, setErrorMap] = useState({});
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [catalogStatus, setCatalogStatus] = useState({ verifiedOnline: true, offline: false });
  const abortControllersRef = useRef({});
  const onCloseRef = useRef(onClose);
  const onCatalogRefreshedRef = useRef(onCatalogRefreshed);
  onCloseRef.current = onClose;
  onCatalogRefreshedRef.current = onCatalogRefreshed;

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setInstalledMap(getInstalledTranslations());
    setErrorMap({});

    fetchBibleCatalog({ forceRefresh: false }).then((res) => {
      if (cancelled) return;
      if (res?.translations?.length) {
        onCatalogRefreshedRef.current?.(res.translations);
      }
      setCatalogStatus({
        verifiedOnline: Boolean(res?.verifiedOnline),
        offline: Boolean(res?.offline),
      });
    });

    const onRegistryUpdated = (e) => {
      setInstalledMap(e?.detail || getInstalledTranslations());
    };
    const onBack = (e) => {
      e.preventDefault();
      onCloseRef.current?.();
    };
    window.addEventListener('app:bible_registry_updated', onRegistryUpdated);
    window.addEventListener('app:back_requested', onBack);

    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    return () => {
      cancelled = true;
      window.removeEventListener('app:bible_registry_updated', onRegistryUpdated);
      window.removeEventListener('app:back_requested', onBack);
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const handleRefreshCatalog = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetchBibleCatalog({ forceRefresh: true });
      if (res?.translations?.length) {
        onCatalogRefreshed?.(res.translations);
      }
      setCatalogStatus({
        verifiedOnline: Boolean(res?.verifiedOnline),
        offline: Boolean(res?.offline),
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDownloadOrUpdate = async (tr) => {
    const controller = new AbortController();
    abortControllersRef.current[tr.id] = controller;
    setErrorMap((prev) => {
      const copy = { ...prev };
      delete copy[tr.id];
      return copy;
    });
    setProgressMap((p) => ({ ...p, [tr.id]: 1 }));
    setStageMap((s) => ({ ...s, [tr.id]: 'downloading' }));

    try {
      const next = await downloadTranslationOffline(
        tr,
        (pct) => {
          setProgressMap((p) => ({ ...p, [tr.id]: pct }));
        },
        {
          signal: controller.signal,
          onStageChange: (stage) => setStageMap((s) => ({ ...s, [tr.id]: stage })),
        }
      );
      setInstalledMap({ ...next });
    } catch (err) {
      if (err?.name !== 'AbortError') {
        setErrorMap((prev) => ({
          ...prev,
          [tr.id]: err?.message || 'Download failed. Existing Bible untouched.',
        }));
      }
    } finally {
      delete abortControllersRef.current[tr.id];
      setProgressMap((p) => {
        const copy = { ...p };
        delete copy[tr.id];
        return copy;
      });
      setStageMap((s) => {
        const copy = { ...s };
        delete copy[tr.id];
        return copy;
      });
    }
  };

  const handleCancel = (trId) => {
    abortControllersRef.current[trId]?.abort();
  };

  const handleRemove = async (trId) => {
    const wasSelected =
      selectionTarget === 'secondary' ? secondaryTranslationId === trId : activeTranslationId === trId;
    const next = await removeTranslationOffline(trId);
    setInstalledMap({ ...next });
    if (wasSelected && trId !== 'nkjv') {
      onSelectTranslation?.('nkjv');
    }
  };

  const visibleTranslations = translations.filter((t) => t.isAvailable !== false || installedMap[t.id]);
  const installedList = visibleTranslations.filter((t) => Boolean(installedMap[t.id]));
  const availableList = visibleTranslations.filter((t) => !installedMap[t.id]);

  const renderTranslationCard = (tr, isInstalled) => {
    const entry = installedMap[tr.id];
    const isPrimaryBlocked = selectionTarget === 'secondary' && tr.id === activeTranslationId;
    const isSelected =
      selectionTarget === 'secondary'
        ? secondaryTranslationId === tr.id
        : activeTranslationId === tr.id;
    const dlPct = progressMap[tr.id];
    const stage = stageMap[tr.id];
    const errMsg = errorMap[tr.id];
    const updateReady = isInstalled && isUpdateAvailable(tr, entry);
    const compatible = isTranslationCompatible(tr);
    const dlMb = ((tr.downloadSizeBytes || tr.sizeBytes || 1500000) / 1024 / 1024).toFixed(1);
    const isBundledOnly = entry?.source === 'bundled';
    const hasDownloadedOverride = tr.id === 'nkjv' && entry?.source === 'downloaded';

    return (
      <div
        key={tr.id}
        className={`fc-card rounded-2xl p-3.5 space-y-2.5 ${
          isSelected ? 'ring-2 ring-[var(--accent-violet)]' : ''
        } ${isPrimaryBlocked ? 'opacity-60' : ''}`}
      >
        <div className="flex items-start justify-between gap-2.5">
          {isInstalled && !isPrimaryBlocked ? (
            <button
              type="button"
              onClick={() => {
                onSelectTranslation?.(tr.id);
                onClose?.();
              }}
              className="flex-1 text-left min-w-0"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full fc-accent-soft text-accent-violet">
                  {tr.shortName}
                </span>
                <span className="text-sm font-bold text-text-main truncate">{tr.name}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1">
                  <Globe size={11} />
                  {tr.language === 'te' ? 'Telugu' : 'English'}
                </span>
                <span>• Offline Ready</span>
              </div>
            </button>
          ) : (
            <div className="flex-1 text-left min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-extrabold px-2 py-0.5 rounded-full fc-accent-soft text-accent-violet">
                  {tr.shortName}
                </span>
                <span className="text-sm font-bold text-text-main truncate">{tr.name}</span>
              </div>

              <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-text-muted">
                <span className="inline-flex items-center gap-1">
                  <Globe size={11} />
                  {tr.language === 'te' ? 'Telugu' : 'English'}
                </span>
                <span>{isInstalled ? '• Currently reading' : `• ${dlMb} MB download`}</span>
              </div>
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0">
            {dlPct !== undefined ? (
              <button
                type="button"
                onClick={() => handleCancel(tr.id)}
                className="px-2.5 py-1 rounded-full bg-rose-500/12 text-rose-500 text-xs font-bold"
              >
                Cancel
              </button>
            ) : isInstalled ? (
              <>
                {isPrimaryBlocked ? (
                  <span className="px-2.5 py-1 rounded-full fc-card text-xs font-bold text-text-muted">
                    In Use
                  </span>
                ) : isSelected ? (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTranslation?.(tr.id);
                      onClose?.();
                    }}
                    className="px-1.5 py-1 text-xs font-bold text-accent-violet inline-flex items-center gap-1.5"
                  >
                    <span
                      aria-hidden="true"
                      className="w-3.5 h-3.5 rounded-full border-[1.5px] border-[var(--accent-violet)] flex items-center justify-center shrink-0"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-violet)]" />
                    </span>
                    <span>Selected</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      onSelectTranslation?.(tr.id);
                      onClose?.();
                    }}
                    className="px-3 py-1.5 rounded-full fc-accent-soft text-accent-violet text-xs font-bold active:scale-95 transition"
                  >
                    Select
                  </button>
                )}
                {(!isBundledOnly || hasDownloadedOverride) && (
                  <button
                    type="button"
                    onClick={() => handleRemove(tr.id)}
                    className="w-8 h-8 rounded-full text-rose-500 hover:bg-rose-500/10 flex items-center justify-center"
                    title={
                      hasDownloadedOverride
                        ? 'Remove downloaded update'
                        : 'Remove Offline Bible'
                    }
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </>
            ) : !compatible ? (
              <span className="text-xs font-semibold text-amber-600 px-2">Update App</span>
            ) : (
              <button
                type="button"
                onClick={() => handleDownloadOrUpdate(tr)}
                className="px-3 py-1.5 rounded-full fc-accent-soft text-accent-violet text-xs font-bold inline-flex items-center gap-1 active:scale-95"
                title={`Download ${tr.shortName} Offline`}
              >
                <Download size={13} /> Download
              </button>
            )}
          </div>
        </div>

        {/* Download / Validation Progress */}
        {dlPct !== undefined && (
          <div className="space-y-1">
            <div className="flex justify-between text-[11px] font-semibold text-text-muted">
              <span>{STAGE_LABELS[stage] || 'Preparing'}...</span>
              <span className="tabular-nums text-accent-violet">{dlPct}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[var(--surface-elevated)] overflow-hidden">
              <div
                className="h-full fc-accent-bg transition-all duration-200"
                style={{ width: `${dlPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Automatic Update Banner */}
        {updateReady && dlPct === undefined && (
          <div className="rounded-xl p-2.5 bg-amber-500/10 border border-amber-500/25 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-amber-600 flex items-center gap-1">
                <ArrowUpCircle size={13} />
                Update available · {dlMb} MB
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleDownloadOrUpdate(tr)}
              className="px-3 py-1.5 rounded-full fc-accent-bg text-xs font-bold shrink-0 active:scale-95"
            >
              Update Bible
            </button>
          </div>
        )}

        {/* Failure & Retry Banner */}
        {errMsg && (
          <div className="rounded-xl p-2.5 bg-rose-500/10 border border-rose-500/25 flex items-center justify-between gap-2">
            <p className="text-xs text-rose-500 font-medium flex items-center gap-1.5 min-w-0">
              <AlertCircle size={14} className="shrink-0" />
              <span className="truncate">{errMsg}</span>
            </p>
            <button
              type="button"
              onClick={() => handleDownloadOrUpdate(tr)}
              className="px-2.5 py-1 rounded-full bg-rose-500 text-white text-xs font-bold shrink-0"
            >
              Retry
            </button>
          </div>
        )}
      </div>
    );
  };

  const modalUi = (
    <div className="fixed inset-0 z-[1650] bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in overscroll-none">
      <div className="w-full max-w-md fc-canvas rounded-t-[28px] sm:rounded-[28px] max-h-[86vh] flex flex-col overflow-hidden overscroll-contain shadow-2xl border border-[var(--surface-border)]">
        <div className="fc-hero px-5 py-3.5 border-b border-[var(--surface-border)] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-[17px] font-extrabold tracking-tight leading-tight">
              {selectionTarget === 'secondary' ? 'Compare Bible' : 'Select Bible'}
            </h2>
            <p className="text-xs fc-hero-subtitle truncate mt-0.5">
              {installedList.length} {installedList.length === 1 ? 'Bible' : 'Bibles'} ready offline
              {catalogStatus.offline ? ' · No internet' : ''}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefreshCatalog}
              disabled={isRefreshing}
              aria-label="Refresh Bible catalog"
              title="Check for Bible updates"
              className="w-9 h-9 rounded-full fc-hero-control flex items-center justify-center active:scale-90 transition disabled:opacity-60"
            >
              <RefreshCw size={15} className={isRefreshing ? 'animate-spin' : ''} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Bible picker"
              className="w-9 h-9 rounded-full fc-hero-control flex items-center justify-center active:scale-90 transition"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto overscroll-contain">
          <section className="space-y-2">
            <p className="text-xs font-extrabold uppercase tracking-wider text-text-muted px-1">
              Installed Bibles
            </p>
            {installedList.map((tr) => renderTranslationCard(tr, true))}
          </section>

          {availableList.length > 0 && (
            <section className="space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-text-muted px-1">
                Available to Download
              </p>
              {availableList.map((tr) => renderTranslationCard(tr, false))}
            </section>
          )}

          <p className="text-xs text-center text-text-muted pt-1 pb-2">
            Read anytime, even without internet.
          </p>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalUi, document.body) : modalUi;
};

export default VersionPickerModal;
