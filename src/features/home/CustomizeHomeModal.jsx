import React, { useEffect } from 'react';
import { ArrowLeft, ArrowUp, ArrowDown, RefreshCw } from 'lucide-react';
import { DEFAULT_HOME_WIDGETS } from './homeWidgetsConfig';

/**
 * Full-screen Customize Home widget reorder & visibility manager.
 */
const CustomizeHomeModal = ({ widgets, onChange, onClose, onSavedToast }) => {
    useEffect(() => {
        const handleBack = (e) => {
            onClose();
            e.preventDefault();
        };
        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [onClose]);

    const moveWidget = (idx, dir) => {
        const target = idx + dir;
        if (target < 0 || target >= widgets.length) return;
        const copy = [...widgets];
        const [item] = copy.splice(idx, 1);
        copy.splice(target, 0, item);
        onChange(copy);
    };

    const toggleWidget = (idx) => {
        const copy = widgets.map((w, i) => (i === idx ? { ...w, enabled: !w.enabled } : w));
        onChange(copy);
    };

    const handleReset = () => {
        onChange(DEFAULT_HOME_WIDGETS.map((w) => ({ ...w })));
    };

    const activeCount = widgets.filter((w) => w.enabled).length;

    return (
        <div className="fixed inset-0 z-[1500] fc-canvas flex flex-col max-w-md mx-auto animate-fade-in">
            <div className="fc-hero pb-6" style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))' }}>
                <div className="flex items-center justify-between px-5 pb-2 text-xs text-white/75">
                    <span className="font-semibold">Layout Settings</span>
                    <span>{activeCount} of {widgets.length} active</span>
                </div>
                <div className="px-5 pt-1 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <button
                            type="button"
                            onClick={onClose}
                            aria-label="Back to Home"
                            className="w-8 h-8 rounded-full bg-white/15 border border-white/20 flex items-center justify-center text-white focus:outline-none"
                        >
                            <ArrowLeft size={15} />
                        </button>
                        <div className="min-w-0">
                            <h1 className="text-base font-extrabold leading-tight truncate">Customize Home</h1>
                            <p className="text-xs text-white/75">Show, hide &amp; reorder widgets</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={handleReset}
                        className="px-2.5 py-1 rounded-full bg-white/15 border border-white/20 text-xs font-semibold text-white inline-flex items-center gap-1 focus:outline-none"
                    >
                        <RefreshCw size={12} />
                        <span>Reset</span>
                    </button>
                </div>
            </div>

            <div className="fc-canvas rounded-t-[26px] -mt-3 pt-4 px-4 pb-8 flex-1 space-y-2.5 overflow-y-auto">
                {widgets.map((w, idx) => (
                    <div
                        key={w.id}
                        className={`fc-card rounded-2xl p-3 flex items-center justify-between gap-2.5 transition-opacity ${
                            w.enabled ? '' : 'opacity-65'
                        }`}
                    >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <div className="flex flex-col gap-0.5 shrink-0">
                                <button
                                    type="button"
                                    onClick={() => moveWidget(idx, -1)}
                                    disabled={idx === 0}
                                    aria-label={`Move ${w.label} up`}
                                    className={`w-6 h-5 rounded fc-card flex items-center justify-center focus:outline-none ${
                                        idx === 0 ? 'opacity-30' : 'text-text-muted'
                                    }`}
                                >
                                    <ArrowUp size={12} />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => moveWidget(idx, 1)}
                                    disabled={idx === widgets.length - 1}
                                    aria-label={`Move ${w.label} down`}
                                    className={`w-6 h-5 rounded fc-card flex items-center justify-center focus:outline-none ${
                                        idx === widgets.length - 1 ? 'opacity-30' : 'text-text-muted'
                                    }`}
                                >
                                    <ArrowDown size={12} />
                                </button>
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-extrabold text-text-main truncate">{w.label}</div>
                                <div className="text-[11px] text-text-muted truncate">{w.desc}</div>
                            </div>
                        </div>

                        <button
                            type="button"
                            role="switch"
                            aria-checked={w.enabled}
                            onClick={() => toggleWidget(idx)}
                            className={`w-11 h-6 rounded-full p-0.5 transition flex items-center shrink-0 focus:outline-none ${
                                w.enabled ? 'fc-accent-bg justify-end' : 'bg-zinc-500/35 justify-start'
                            }`}
                        >
                            <span className="w-5 h-5 rounded-full bg-white shadow" />
                        </button>
                    </div>
                ))}

                <button
                    type="button"
                    onClick={() => {
                        if (onSavedToast) onSavedToast('Home layout saved');
                        onClose();
                    }}
                    className="w-full py-3 rounded-full fc-accent-bg text-xs font-bold shadow-lg mt-2 focus:outline-none active:scale-[0.99]"
                >
                    Done · Preview Home →
                </button>
            </div>
        </div>
    );
};

export default CustomizeHomeModal;
