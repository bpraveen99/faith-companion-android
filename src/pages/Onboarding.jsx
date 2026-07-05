import React, { useState } from 'react';
import { ArrowRight, Music2, Search, BookOpen, Download, CheckCircle2, Youtube, Type, Settings, Heart, Library, BookPlus, FileText } from 'lucide-react';

const Onboarding = ({ onComplete }) => {
    const [step, setStep] = useState(0); // 0: Name, 1: Songs, 2: YouTube, 3: Font, 4: Custom Home, 5: Library, 6: Notes, 7: Inspiration, 8: Download
    const [name, setName] = useState('');

    const slides = [
        {
            title: "Welcome",
            description: "Step into your daily spiritual journey with Faith Companion. How should we address you?",
            icon: null,
            content: (
                <input
                    type="text"
                    placeholder="Enter your name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-2xl px-6 py-4 text-white placeholder-white/30 focus:outline-none focus:border-accent-violet transition-all text-center text-xl shadow-inner mb-2"
                    autoFocus
                />
            )
        },
        {
            title: "Song Libraries",
            description: "Access thousands of Christian songs from various books like Hymns, Choruses, and Aradhana Geethalu.",
            icon: <Music2 size={48} className="text-accent-violet mb-6 mx-auto" />,
            content: null
        },
        {
            title: "YouTube Integration",
            description: "Instantly find and listen to any song on YouTube directly from the song details page.",
            icon: <Youtube size={48} className="text-red-500 mb-6 mx-auto" />,
            content: null
        },
        {
            title: "Customizable View",
            description: "Adjust the font size or switch themes to make reading your favorite lyrics comfortable for your eyes.",
            icon: <Type size={48} className="text-indigo-400 mb-6 mx-auto" />,
            content: null
        },
        {
            title: "Your Home, Your Way",
            description: "Organize your home screen by reordering sections or toggling features like 'Continue Singing'.",
            icon: <Settings size={48} className="text-accent-blue mb-6 mx-auto" />,
            content: null
        },
        {
            title: "Custom Song Books",
            description: "Create your own collections for Sunday worship, youth groups, or personal favorites. Find the 'Add Custom Book' option in Settings!",
            icon: <BookPlus size={48} className="text-fuchsia-400 mb-6 mx-auto" />,
            content: null
        },
        {
            title: "Personal Library",
            description: "Keep your favorite songs close and organize them into custom playlists for any occasion.",
            icon: <div className="flex justify-center gap-4 mb-6">
                <Heart size={44} className="text-pink-500" />
                <Library size={44} className="text-accent-violet" />
            </div>,
            content: null
        },
        {
            title: "Personal Notes",
            description: "Capture your thoughts! Create multiple rich-text sticky notes for any song, automatically saved to your device.",
            icon: <FileText size={48} className="text-[#37c4d7] mb-6 mx-auto" />,
            content: null
        },
        {
            title: "Daily Inspiration",
            description: "Stay spiritually fed with 'Streams in the Desert' daily bread, available in both English and Telugu.",
            icon: <BookOpen size={48} className="text-emerald-400 mb-6 mx-auto" />,
            content: null
        },
        {
            title: "Direct Downloads",
            description: "Save any song as a beautiful, centered image directly to your Downloads folder for easy sharing.",
            icon: <Download size={48} className="text-amber-400 mb-6 mx-auto" />,
            content: null
        }
    ];

    const isLastStep = step === slides.length - 1;

    const handleNext = () => {
        if (step === 0 && !name.trim()) return;

        if (isLastStep) {
            onComplete(name.trim());
        } else {
            setStep(step + 1);
        }
    };

    const handleSkip = () => {
        onComplete(name.trim() || 'Worshipper');
    };

    const currentSlide = slides[step];

    return (
        <div className="min-h-screen bg-[#0f1016] flex flex-col justify-center items-center p-6 animate-fade-in relative overflow-hidden text-white font-sans">
            {/* Dynamic Background Gradients */}
            <div className={`absolute top-[-10%] left-[-10%] w-[60%] h-[60%] rounded-full opacity-25 blur-[120px] transition-all duration-1000 ${step === 0 ? 'bg-accent-violet' :
                step === 1 ? 'bg-accent-violet' :
                    step === 2 ? 'bg-red-600' :
                        step === 3 ? 'bg-indigo-600' :
                            step === 4 ? 'bg-accent-blue' :
                                step === 5 ? 'bg-fuchsia-600' :
                                    step === 6 ? 'bg-pink-600' :
                                        step === 7 ? 'bg-cyan-500' :
                                            step === 8 ? 'bg-emerald-500' : 'bg-amber-500'
                }`} />
            <div className={`absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] rounded-full opacity-15 blur-[120px] transition-all duration-1000 ${step === 0 ? 'bg-accent-blue' :
                step === 1 ? 'bg-accent-blue' :
                    step === 2 ? 'bg-rose-500' :
                        step === 3 ? 'bg-violet-600' :
                            step === 4 ? 'bg-indigo-600' :
                                step === 5 ? 'bg-fuchsia-500' :
                                    step === 6 ? 'bg-accent-violet' :
                                        step === 7 ? 'bg-cyan-700' :
                                            step === 8 ? 'bg-teal-500' : 'bg-orange-500'
                }`} />

            {/* Top Bar with Skip */}
            <div className="fixed top-0 left-0 right-0 z-20 flex justify-between items-center px-6" style={{ paddingTop: 'calc(1rem + env(safe-area-inset-top, 0px))', paddingBottom: '1rem' }}>
                <div className="flex items-center gap-2 opacity-50">
                    <Music2 size={16} />
                    <span className="text-[10px] font-bold tracking-[0.3em] uppercase">Faith Companion</span>
                </div>
                {!isLastStep && (
                    <button
                        onClick={handleSkip}
                        className="text-white/40 hover:text-white transition-colors text-sm font-bold tracking-wider uppercase border border-white/10 px-4 py-1.5 rounded-full backdrop-blur-md"
                    >
                        Skip
                    </button>
                )}
            </div>

            <div className="max-w-sm w-full z-10" style={{ paddingTop: 'calc(3rem + env(safe-area-inset-top, 0px))' }}>
                {/* Progress Dots */}
                <div className="flex justify-center gap-2 mb-10">
                    {slides.map((_, i) => (
                        <div
                            key={i}
                            className={`h-1.5 rounded-full transition-all duration-500 ${i === step ? 'w-8 bg-white' : 'w-2 bg-white/20'
                                }`}
                        />
                    ))}
                </div>

                <div className="glass-card p-10 rounded-[3rem] text-center relative overflow-hidden border border-white/10 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.5)] backdrop-blur-3xl animate-slide-up">
                    <div className="relative z-10 transition-all duration-500 transform">
                        <div className="min-h-[140px] flex items-center justify-center mb-4">
                            {currentSlide.icon ? (
                                <div className="animate-bounce-subtle drop-shadow-[0_0_15px_rgba(255,255,255,0.1)]">
                                    {currentSlide.icon}
                                </div>
                            ) : (
                                <div className="w-20 h-20 rounded-3xl bg-gradient-to-tr from-accent-violet to-accent-blue p-[2px] animate-pulse">
                                    <div className="w-full h-full rounded-[calc(1.5rem-2px)] bg-[#0f1016] flex items-center justify-center">
                                        <ArrowRight size={32} className="text-white opacity-20" />
                                    </div>
                                </div>
                            )}
                        </div>

                        <h1 className="text-3xl font-bold mb-4 font-serif leading-tight">{currentSlide.title}</h1>
                        <p className="text-white/60 text-lg leading-relaxed mb-10 min-h-[80px]">{currentSlide.description}</p>

                        <div className="transition-all duration-500">
                            {currentSlide.content}
                        </div>

                        <button
                            onClick={handleNext}
                            disabled={step === 0 && !name.trim()}
                            className={`
                                w-full py-4 rounded-2xl font-bold flex items-center justify-center gap-3 transition-all duration-300 active:scale-95 text-lg
                                ${step === 0 && !name.trim()
                                    ? 'bg-white/5 text-white/20 cursor-not-allowed border border-white/5'
                                    : 'bg-white text-[#0f1016] shadow-[0_8px_30px_rgb(255,255,255,0.2)] hover:shadow-[0_12px_40px_rgb(255,255,255,0.3)] hover:-translate-y-0.5'
                                }
                            `}
                        >
                            <span className="tracking-tight">{isLastStep ? "Let's Start" : "Next Step"}</span>
                            {isLastStep ? <CheckCircle2 size={22} /> : <ArrowRight size={22} />}
                        </button>
                    </div>

                    {/* Subtle Internal Glow */}
                    <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
                </div>
            </div>

            {/* Bottom Indicator */}
            <div className="mt-12 opacity-20 text-[10px] font-bold tracking-widest uppercase">
                v1.1.0
            </div>
        </div>
    );
};

export default Onboarding;
