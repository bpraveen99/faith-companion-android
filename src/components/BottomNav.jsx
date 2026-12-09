import React, { useEffect, useRef } from 'react';
import { Home, Compass, Music, BookOpen, User } from 'lucide-react';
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
 * inside a single elevated container, measuring its live height into --bottom-dock-height.
 */
const BottomNav = ({ activeTab, setActiveTab, hidden = false, showMiniPlayer = true, onOpenFullPlayer }) => {
    const dockRef = useRef(null);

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
    }, [hidden, showMiniPlayer]);

    if (hidden) return null;

    return (
        <div
            ref={dockRef}
            className="fixed bottom-0 left-0 right-0 z-[110] pointer-events-none"
            style={{ paddingBottom: 'calc(0.65rem + env(safe-area-inset-bottom, 0px))' }}
        >
            <div className="max-w-md mx-auto px-3">
                <div className="fc-nav rounded-3xl p-1.5 space-y-1 shadow-2xl pointer-events-auto">
                    {showMiniPlayer && <MiniPlayer onOpenFullPlayer={onOpenFullPlayer} />}

                    <nav
                        aria-label="Primary navigation"
                        className="h-14 px-1 flex items-center justify-around"
                    >
                        {NAV_ITEMS.map((item) => {
                            const Icon = item.icon;
                            const isActive = activeTab === item.id;

                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => setActiveTab(item.id)}
                                    className={`relative flex-1 h-12 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-[transform,background-color,color] duration-150 select-none outline-none active:scale-95 ${
                                        isActive ? 'fc-accent-soft font-bold' : 'text-text-muted hover:text-text-main'
                                    }`}
                                >
                                    <Icon size={20} strokeWidth={isActive ? 2.4 : 1.9} />
                                    <span className="text-[0.72rem] leading-none font-semibold">{item.label}</span>
                                </button>
                            );
                        })}
                    </nav>
                </div>
            </div>
        </div>
    );
};

export default BottomNav;
