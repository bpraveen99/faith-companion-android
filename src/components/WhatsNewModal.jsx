import React, { useEffect, useState, useRef } from 'react';
import { Sparkles, LayoutDashboard, Palette, BookPlus, Presentation, Zap, Maximize, Youtube } from 'lucide-react';

const FEATURES = [
    {
        title: "PowerPoint Export",
        description: "You can now export any song directly to a beautiful, ready-to-present PowerPoint (.pptx) file with a single click!",
        icon: Presentation,
        iconBg: "bg-orange-500/10 border-orange-500/20",
        iconColor: "text-orange-400"
    },
    {
        title: "Deep Search",
        description: "Find songs even with typos! Tap the lightning bolt icon in the search bar to enable deep search. It uses advanced fuzzy matching to find exactly what you're looking for.",
        customVisual: () => (
            <div className="w-full px-8 mb-6 mt-2">
                <div className="relative w-full h-12 bg-white/5 rounded-2xl border border-white/10 flex items-center px-4 shadow-[0_0_15px_rgba(0,0,0,0.3)]">
                    <div className="text-white/30 flex-1 text-sm font-medium text-left">Search...</div>
                    <div className="w-8 h-8 rounded-full bg-accent-violet/20 flex items-center justify-center">
                        <Zap size={16} className="text-accent-violet fill-accent-violet drop-shadow-[0_0_8px_rgba(139,92,246,0.8)]" />
                    </div>
                </div>
            </div>
        )
    },
    {
        title: "Immersive Reading",
        description: "Navigation bars will now auto-hide after a few seconds of inactivity, giving you a full-screen, distraction-free reading experience. Tap anywhere to bring them back!",
        icon: Maximize,
        iconBg: "bg-teal-500/10 border-teal-500/20",
        iconColor: "text-teal-400"
    },
    {
        title: "In-App Music Player",
        description: "Learn new songs easily! Selected songs now feature a built-in YouTube player so you can listen to the tune while reading the lyrics, right inside the app.",
        icon: Youtube,
        iconBg: "bg-red-500/10 border-red-500/20",
        iconColor: "text-red-500"
    }
];

const WhatsNewModal = ({ version, onClose }) => {
    const [currentSlide, setCurrentSlide] = useState(0);
    const touchStartX = useRef(null);

    // Handle Android hardware back button
    useEffect(() => {
        const handleBack = (e) => {
            e.preventDefault(); // Stop App.jsx from exiting the app
            if (currentSlide > 0) {
                setCurrentSlide(prev => prev - 1);
            } else {
                onClose(); // Dismiss the modal
            }
        };
        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [onClose, currentSlide]);

    const handleTouchStart = (e) => {
        touchStartX.current = e.touches[0].clientX;
    };

    const handleTouchEnd = (e) => {
        if (touchStartX.current === null) return;
        const touchEndX = e.changedTouches[0].clientX;
        const diff = touchStartX.current - touchEndX;

        if (diff > 50 && currentSlide < FEATURES.length - 1) {
            // Swipe left -> Next
            setCurrentSlide(prev => prev + 1);
        } else if (diff < -50 && currentSlide > 0) {
            // Swipe right -> Prev
            setCurrentSlide(prev => prev - 1);
        }
        touchStartX.current = null;
    };

    const handleNext = () => {
        if (currentSlide < FEATURES.length - 1) {
            setCurrentSlide(prev => prev + 1);
        } else {
            onClose();
        }
    };

    return (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-md animate-fade-in p-4 overflow-hidden">
            <div className="bg-bg-card border border-white/10 w-[90%] max-w-sm rounded-3xl overflow-hidden shadow-2xl relative">
                
                {/* Background glow effect */}
                <div className="absolute top-0 left-0 right-0 h-32 bg-gradient-to-b from-accent-violet/20 to-transparent pointer-events-none" />

                <div className="p-8 relative z-10 animate-slide-up flex flex-col min-h-[520px]">
                    <div className="flex justify-center mb-6 shrink-0">
                        <div className="w-16 h-16 bg-accent-violet/10 rounded-full flex items-center justify-center border border-accent-violet/20 shadow-[0_0_15px_rgba(139,92,246,0.3)]">
                            <Sparkles size={32} className="text-accent-violet" />
                        </div>
                    </div>

                    <h3 className="font-serif font-bold text-2xl text-center text-text-main mb-2 shrink-0">What's New</h3>
                    <p className="text-text-muted text-sm text-center mb-8 shrink-0">We've added some highly requested features to improve your experience!</p>

                    {/* Carousel Container */}
                    <div 
                        className="relative overflow-hidden w-full flex-1 touch-pan-y"
                        onTouchStart={handleTouchStart}
                        onTouchEnd={handleTouchEnd}
                    >
                        <div 
                            className="flex transition-transform duration-500 ease-in-out h-full"
                            style={{ transform: `translateX(-${currentSlide * 100}%)` }}
                        >
                            {FEATURES.map((feature, idx) => (
                                <div key={idx} className="w-full flex-shrink-0 flex flex-col items-center justify-start pt-2 pb-4">
                                    {feature.customVisual ? (
                                        feature.customVisual()
                                    ) : (
                                        <div className={`w-16 h-16 rounded-2xl ${feature.iconBg} flex items-center justify-center border mb-6`}>
                                            <feature.icon size={32} className={feature.iconColor} />
                                        </div>
                                    )}
                                    <h4 className="text-text-main font-bold text-lg mb-3 text-center">{feature.title}</h4>
                                    <p className="text-text-muted text-sm text-center leading-relaxed px-2">{feature.description}</p>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Indicators */}
                    <div className="flex justify-center gap-2 mb-8 shrink-0">
                        {FEATURES.map((_, idx) => (
                            <div 
                                key={idx} 
                                className={`h-2 rounded-full transition-all duration-300 ${currentSlide === idx ? 'w-6 bg-accent-violet' : 'w-2 bg-white/20'}`} 
                            />
                        ))}
                    </div>

                    {/* Buttons */}
                    <div className="flex gap-3 shrink-0">
                        {currentSlide > 0 && (
                            <button
                                onClick={() => setCurrentSlide(prev => prev - 1)}
                                className="px-6 py-3 rounded-xl bg-white/5 hover:bg-white/10 text-text-main font-bold transition-all border border-white/5"
                            >
                                Back
                            </button>
                        )}
                        <button
                            onClick={handleNext}
                            className="flex-1 py-3 rounded-xl bg-accent-violet hover:bg-accent-violet/90 text-text-on-accent font-bold transition-all shadow-lg shadow-accent-violet/20"
                        >
                            {currentSlide === FEATURES.length - 1 ? 'Got it!' : 'Next'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default WhatsNewModal;
