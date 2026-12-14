import React, { useEffect, useRef, useState } from 'react';
import { Home, Compass, Music, BookOpen, User, ChevronLeft, ChevronRight, ChevronDown } from 'lucide-react';
import MiniPlayer from '../features/audio/components/MiniPlayer';

const NAV_ITEMS = [
    { id: 'home', icon: Home, label: 'Home' },
    { id: 'discover', icon: Compass, label: 'Discover' },
    { id: 'songs', icon: Music, label: 'Songs' },
    { id: 'bible', icon: BookOpen, label: 'Bible' },
    { id: 'me', icon: User, label: 'Me' },
];

/**
 * Unified Bottom Dock combining the optional compact MiniPlayer strip and 5 primary nav tabs
 * inside a single elevated container, plus a 2-slide Bible Controls <-> App Nav pager when scrolled
 * in the Bible reader.
 */
const BottomNav = ({
    activeTab,
    setActiveTab,
    hidden = false,
    immersiveHidden = false,
    bibleDockState = null,
    showMiniPlayer = true,
    onOpenFullPlayer,
}) => {
    const dockRef = useRef(null);
    const swipeTrackRef = useRef(null);
    const [dockPage, setDockPage] = useState(0);

    const isBibleSwipeActive = activeTab === 'bible' && Boolean(bibleDockState?.active);

    useEffect(() => {
        if (hidden) {
            document.documentElement.style.setProperty('--bottom-dock-height', '0px');
            return undefined;
        }

        const el = dockRef.current;
        if (!el) return undefined;

        const updateHeight = () => {
            const h = Math.ceil(el.getBoundingClientRect().height);
            document.documentElement.style.setProperty('--bottom-dock-height', `${h}px`);
        };

        updateHeight();
        if (typeof ResizeObserver !== 'undefined') {
            const ro = new ResizeObserver(updateHeight);
            ro.observe(el);
            return () => {
                ro.disconnect();
            };
        }
        return undefined;
    }, [hidden, showMiniPlayer, isBibleSwipeActive]);

    // Always default to Slide 1 (Bible Controls) whenever entering mid-chapter scrolled dock
    useEffect(() => {
        setDockPage(0);
        if (swipeTrackRef.current) {
            swipeTrackRef.current.scrollTo({ left: 0, behavior: 'instant' });
        }
    }, [isBibleSwipeActive]);

    const goToDockPage = (pageIdx) => {
        const clamped = pageIdx === 1 ? 1 : 0;
        setDockPage(clamped);
        if (swipeTrackRef.current) {
            swipeTrackRef.current.scrollTo({
                left: clamped * swipeTrackRef.current.clientWidth,
                behavior: 'smooth',
            });
        }
    };

    const handleTrackScroll = () => {
        const el = swipeTrackRef.current;
        if (!el || !el.clientWidth) return;
        const idx = Math.round(el.scrollLeft / el.clientWidth);
        if (idx !== dockPage) {
            setDockPage(idx);
        }
    };

    if (hidden) return null;

    const progressPct = Math.min(100, Math.max(0, Number(bibleDockState?.chapterProgress || 0)));

    const renderMainTabsNav = (inSwipeTrack = false) => (
        <nav
            aria-label="Primary navigation"
            className={`${
                inSwipeTrack ? 'w-full shrink-0 snap-start snap-always' : ''
            } h-12 px-1 flex items-center justify-around`}
        >
            {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;

                return (
                    <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                            if (inSwipeTrack && item.id === 'bible') goToDockPage(0);
                            else setActiveTab(item.id);
                        }}
                        className={`relative flex-1 h-11 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-[transform,background-color,color] duration-150 select-none outline-none active:scale-95 ${
                            isActive ? 'fc-accent-soft font-bold' : 'text-text-muted hover:text-text-main'
                        }`}
                    >
                        <Icon size={18} strokeWidth={isActive ? 2.4 : 1.9} />
                        <span className="text-[0.68rem] leading-none font-semibold">{item.label}</span>
                    </button>
                );
            })}
        </nav>
    );

    return (
        <div
            ref={dockRef}
            className={`fixed bottom-0 left-0 right-0 z-[110] pointer-events-none transition-[transform,opacity,padding] duration-300 ease-out ${
                immersiveHidden ? 'translate-y-[120%] opacity-0' : 'translate-y-0 opacity-100'
            }`}
            style={{ paddingBottom: 'max(0.35rem, env(safe-area-inset-bottom, 0px))' }}
        >
            <div className="max-w-md mx-auto px-3">
                <div className="relative">
                    {/* Top-border embedded swipe indicator notch (adds 0px to dock height) */}
                    {isBibleSwipeActive && (
                        <button
                            type="button"
                            onClick={() => goToDockPage(dockPage === 0 ? 1 : 0)}
                            aria-label="Switch between Bible controls and App navigation"
                            className={`fc-solid absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 z-20 px-2.5 py-[5px] rounded-full flex items-center justify-center gap-1.5 shadow-sm focus:outline-none active:scale-95 transition-transform ${
                                immersiveHidden ? 'pointer-events-none' : 'pointer-events-auto'
                            }`}
                        >
                            <span
                                className="h-[3px] rounded-full transition-all duration-200"
                                style={{
                                    width: dockPage === 0 ? '20px' : '7px',
                                    backgroundColor:
                                        dockPage === 0 ? 'var(--accent-ink, var(--accent-primary))' : 'var(--surface-border)',
                                }}
                            />
                            <span
                                className="h-[3px] rounded-full transition-all duration-200"
                                style={{
                                    width: dockPage === 1 ? '20px' : '7px',
                                    backgroundColor:
                                        dockPage === 1 ? 'var(--accent-ink, var(--accent-primary))' : 'var(--surface-border)',
                                }}
                            />
                        </button>
                    )}

                    <div
                        className={`fc-nav rounded-3xl px-1.5 py-1 space-y-0.5 shadow-2xl overflow-hidden ${
                            immersiveHidden ? 'pointer-events-none' : 'pointer-events-auto'
                        }`}
                    >
                        {showMiniPlayer && <MiniPlayer onOpenFullPlayer={onOpenFullPlayer} />}

                        {isBibleSwipeActive ? (
                            <div
                                ref={swipeTrackRef}
                                onScroll={handleTrackScroll}
                                className="flex overflow-x-auto snap-x snap-mandatory touch-pan-x [&::-webkit-scrollbar]:hidden"
                                style={{ scrollbarWidth: 'none' }}
                            >
                                {/* SLIDE 1 (PRIMARY): Bible Prev, Book + Progress, Next */}
                                <div className="w-full shrink-0 snap-start snap-always h-12 px-1.5 flex items-center justify-between gap-2">
                                    <button
                                        type="button"
                                        onClick={() => window.dispatchEvent(new CustomEvent('app:bible_prev_chapter'))}
                                        disabled={Boolean(bibleDockState?.hideSteppers) || !bibleDockState?.canPrev}
                                        aria-label="Previous chapter"
                                        className={`w-10 h-10 rounded-2xl flex items-center justify-center text-text-main hover:bg-[var(--surface-elevated)] active:scale-90 transition-all duration-200 shrink-0 ${
                                            bibleDockState?.hideSteppers
                                                ? 'opacity-0 scale-75 pointer-events-none'
                                                : 'opacity-100 scale-100 disabled:opacity-25'
                                        }`}
                                    >
                                        <ChevronLeft size={19} />
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => window.dispatchEvent(new CustomEvent('app:bible_open_book_picker'))}
                                        aria-label="Choose Bible book and chapter"
                                        className="flex-1 max-w-[240px] h-10 px-4 rounded-2xl fc-accent-soft flex flex-col items-center justify-center gap-1 active:scale-95 transition min-w-0"
                                    >
                                        <span className="text-[14px] font-extrabold tracking-tight truncate max-w-full inline-flex items-center gap-1 leading-none">
                                            <span className="truncate">{bibleDockState?.bookChapterLabel}</span>
                                            <ChevronDown size={13} className="opacity-70 shrink-0" />
                                        </span>
                                        <span
                                            className="w-24 h-[3px] rounded-full overflow-hidden block"
                                            style={{
                                                backgroundColor: 'color-mix(in srgb, currentColor 20%, transparent)',
                                            }}
                                        >
                                            <span
                                                className="block h-full rounded-full transition-[width] duration-100 ease-linear"
                                                style={{
                                                    width: `${progressPct}%`,
                                                    backgroundColor: 'currentColor',
                                                }}
                                            />
                                        </span>
                                    </button>

                                    <button
                                        type="button"
                                        onClick={() => window.dispatchEvent(new CustomEvent('app:bible_next_chapter'))}
                                        disabled={Boolean(bibleDockState?.hideSteppers) || !bibleDockState?.canNext}
                                        aria-label="Next chapter"
                                        className={`w-10 h-10 rounded-2xl flex items-center justify-center text-text-main hover:bg-[var(--surface-elevated)] active:scale-90 transition-all duration-200 shrink-0 ${
                                            bibleDockState?.hideSteppers
                                                ? 'opacity-0 scale-75 pointer-events-none'
                                                : 'opacity-100 scale-100 disabled:opacity-25'
                                        }`}
                                    >
                                        <ChevronRight size={19} />
                                    </button>
                                </div>

                                {/* SLIDE 2: Standard 5-Tab App Navigation */}
                                {renderMainTabsNav(true)}
                            </div>
                        ) : (
                            renderMainTabsNav(false)
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default BottomNav;
