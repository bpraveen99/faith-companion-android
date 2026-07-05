import React from 'react';
import { Home, Search, Book, User } from 'lucide-react';

const BottomNav = ({ activeTab, setActiveTab }) => {
    const navItems = [
        { id: 'home', icon: Home, label: 'Home' },
        { id: 'search', icon: Search, label: 'Search' },
        { id: 'library', icon: Book, label: 'Library' },
        { id: 'profile', icon: User, label: 'Settings' },
    ];

    return (
        <div className="fixed bottom-0 left-0 right-0 z-[110] pointer-events-none" style={{ padding: '1rem', paddingBottom: 'calc(1rem + env(safe-area-inset-bottom, 0px))' }}>
            <nav className="card-glass flex justify-around items-center h-16 px-2 pointer-events-auto">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;

                    return (
                        <button
                            key={item.id}
                            onClick={() => setActiveTab(item.id)}
                            className={`flex flex-col items-center justify-center w-16 h-full transition-all duration-300 ${isActive ? 'text-accent-glow transform -translate-y-1' : 'text-muted'
                                }`}
                        >
                            <Icon size={isActive ? 24 : 20} strokeWidth={isActive ? 2.5 : 2} />
                            <span className={`text-[10px] mt-1 font-medium ${isActive ? 'opacity-100' : 'opacity-75'}`}>
                                {item.label}
                            </span>

                            {/* Active Indicator Dot */}
                            {isActive && (
                                <div className="absolute bottom-1 w-1 h-1 bg-accent-glow rounded-full shadow-[0_0_8px_var(--accent-glow)]"></div>
                            )}
                        </button>
                    );
                })}
            </nav>
        </div>
    );
};

export default BottomNav;
