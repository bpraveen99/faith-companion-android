import React from 'react';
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
 * 2.0.0 Option 1 Floating Glass Pill Dock with stacked Audio Mini-Player slot.
 */
const BottomNav = ({ activeTab, setActiveTab, hidden = false, showMiniPlayer = true, onOpenFullPlayer }) => {
    if (hidden) return null;

    return (
        <div
            className="fixed bottom-0 left-0 right-0 z-[110] pointer-events-none"
            style={{ paddingBottom: 'calc(0.75rem + env(safe-area-inset-bottom, 0px))' }}
        >
            {showMiniPlayer && <MiniPlayer onOpenFullPlayer={onOpenFullPlayer} />}

            <div className="max-w-md mx-auto px-3">
                <nav
                    aria-label="Primary navigation"
                    className="fc-nav rounded-3xl h-16 px-1.5 flex items-center justify-around shadow-2xl pointer-events-auto"
                >
                    {NAV_ITEMS.map((item) => {
                        const Icon = item.icon;
                        const isActive = activeTab === item.id;

                        return (
                            <button
                                key={item.id}
                                type="button"
                                onClick={() => setActiveTab(item.id)}
                                className={`relative flex-1 h-12 rounded-2xl flex flex-col items-center justify-center gap-0.5 transition-all duration-200 select-none focus:outline-none focus-visible:outline-none active:scale-95 ${
                                    isActive ? 'fc-accent-soft font-bold' : 'text-text-muted hover:text-text-main'
                                }`}
                            >
                                <Icon size={19} strokeWidth={isActive ? 2.4 : 1.9} />
                                <span className="text-[11px] leading-none">{item.label}</span>
                            </button>
                        );
                    })}
                </nav>
            </div>
        </div>
    );
};

export default BottomNav;
