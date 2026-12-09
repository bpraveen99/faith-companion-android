import React, { useEffect, useState } from 'react';
import { Zap, X, Shield, Flame } from 'lucide-react';
import { getStreakData, getWeeklyHistory } from '../utils/streakStorage';

const StreakModal = ({ onClose }) => {
    const [streakData, setStreakData] = useState(null);
    const [weeklyHistory, setWeeklyHistory] = useState([]);

    useEffect(() => {
        setStreakData(getStreakData());
        setWeeklyHistory(getWeeklyHistory());
        
        // Prevent background scrolling
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = ''; };
    }, []);

    useEffect(() => {
        const handleBack = (e) => {
            e.preventDefault();
            onClose();
        };
        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [onClose]);

    if (!streakData) return null;

    return (
        <div className="fixed inset-0 z-[200] flex flex-col justify-end">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onClose} />
            <div className="relative fc-solid w-full rounded-t-3xl border-t border-[var(--surface-border)] p-6 animate-slide-up shadow-2xl" style={{ paddingBottom: 'calc(2.5rem + env(safe-area-inset-bottom, 0px))' }}>
                <div className="w-12 h-1.5 bg-[var(--surface-border)] rounded-full mx-auto mb-6" />

                {/* Header */}
                <div className="flex justify-between items-start mb-8 text-center relative">
                    <div className="w-full">
                        <h2 className="text-xl font-bold text-text-main tracking-wide mb-3">
                            Streaks help you build your<br/>daily spiritual habit.
                        </h2>
                        <p className="text-[13px] text-accent-violet font-semibold fc-accent-soft py-2 px-4 rounded-xl inline-flex items-center gap-2 border border-[var(--surface-border)]">
                            <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                            </svg>
                            Read a devotional each day to grow your streak!
                        </p>
                    </div>
                    <button onClick={onClose} className="absolute -top-2 right-0 p-2 fc-card rounded-full transition-colors shrink-0">
                        <X size={20} className="text-text-main" />
                    </button>
                </div>

                {/* Stats Grid */}
                <div className="flex items-center justify-around mb-12 relative px-4">
                    <div className="absolute inset-y-2 left-1/2 w-px bg-[var(--surface-border)] transform -translate-x-1/2" />
                    
                    <div className="flex flex-col items-center justify-center">
                        <div className="flex items-center gap-1.5 text-accent-violet mb-1">
                            <Zap size={24} fill="currentColor" />
                            <span className="text-4xl font-bold">{streakData.currentStreak}</span>
                        </div>
                        <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-2">App Streak</span>
                        <div className="flex items-center text-[10px] text-text-muted font-medium">
                            <Zap size={10} className="mr-1" /> {streakData.bestStreak} Best
                        </div>
                    </div>

                    <div className="flex flex-col items-center justify-center">
                        <div className={`flex items-center gap-1.5 mb-1 ${streakData.freezesAvailable > 0 ? 'text-blue-500' : 'text-text-muted opacity-50'}`}>
                            <Shield size={24} fill={streakData.freezesAvailable > 0 ? "currentColor" : "none"} />
                            <span className="text-4xl font-bold text-text-main opacity-100">{streakData.freezesAvailable}</span>
                        </div>
                        <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider mb-2">Streak Freeze</span>
                        <div className="flex items-center text-[10px] text-text-muted font-medium">
                            <Shield size={10} className="mr-1" /> Earned at 7 days
                        </div>
                    </div>
                </div>

                {/* Weekly Calendar */}
                <div className="mt-8 flex justify-between items-center px-4">
                    {weeklyHistory.map((day, idx) => {
                        const isToday = day.state === 'today' || day.state === 'today-completed';
                        return (
                            <div key={idx} className="flex flex-col items-center gap-4">
                                <span className={`text-[11px] font-bold ${isToday ? 'text-text-main' : 'text-text-muted'}`}>
                                    {day.dayName}
                                </span>
                                
                                <div className="relative flex flex-col items-center">
                                    <div className="relative flex items-center justify-center w-8 h-8">
                                        {/* Flame indicators */}
                                        {day.state === 'missed' && <Flame size={20} className="text-text-muted opacity-30 absolute" />}
                                        {(day.state === 'completed' || day.state === 'today-completed') && <Flame size={20} className="text-orange-500 fill-orange-500 absolute drop-shadow-[0_0_6px_rgba(249,115,22,0.5)]" />}
                                        {(day.state === 'today' || day.state === 'future') && <Flame size={20} className="text-text-main absolute" />}
                                        
                                        {/* Current day circle */}
                                        {isToday && (
                                            <div className="absolute inset-0 rounded-full border-2 border-[var(--accent-primary)] flex items-center justify-center" />
                                        )}
                                    </div>
                                    
                                    {/* Date number below */}
                                    <span className={`text-[10px] font-bold mt-1 ${isToday ? 'text-text-main' : 'text-text-muted opacity-70'}`}>
                                        {day.date}
                                    </span>
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default StreakModal;
