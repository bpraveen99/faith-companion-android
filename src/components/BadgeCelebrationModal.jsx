import React, { useEffect, useState } from 'react';
import { Star, Shield, Mountain, Crown, X } from 'lucide-react';

// Custom CSS for animations
const animationStyles = `
  @keyframes float-orb {
    0% { transform: translateY(0) scale(1); opacity: 0; }
    50% { opacity: 0.5; }
    100% { transform: translateY(-100px) scale(1.5); opacity: 0; }
  }
  @keyframes sparkle-fade {
    0% { transform: scale(0) rotate(0deg); opacity: 0; }
    50% { opacity: 1; transform: scale(1) rotate(180deg); }
    100% { transform: scale(0) rotate(360deg); opacity: 0; }
  }
  @keyframes confetti-fall {
    0% { transform: translateY(-100%) rotate(0deg); opacity: 1; }
    100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
  }
  @keyframes sunburst-spin {
    from { transform: rotate(0deg); }
    to { transform: rotate(360deg); }
  }
  .sunburst-ray {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 200%;
    height: 20px;
    background: linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent);
    transform-origin: center left;
  }
`;

const BadgeCelebrationModal = ({ badge, onClose }) => {
    const [particles, setParticles] = useState([]);

    useEffect(() => {
        // Generate particles based on animation type
        const newParticles = [];
        const count = badge.animation === 'confetti' ? 50 : 20;
        
        for (let i = 0; i < count; i++) {
            newParticles.push({
                id: i,
                left: `${Math.random() * 100}%`,
                top: `${Math.random() * 100}%`,
                delay: `${Math.random() * 2}s`,
                duration: `${1 + Math.random() * 3}s`,
                size: `${4 + Math.random() * 8}px`,
                color: ['#fbbf24', '#f59e0b', '#38bdf8', '#34d399', '#a78bfa'][Math.floor(Math.random() * 5)]
            });
        }
        setParticles(newParticles);

        // Prevent background scrolling
        document.body.style.overflow = 'hidden';
        return () => { document.body.style.overflow = ''; };
    }, [badge.animation]);

    useEffect(() => {
        const handleBack = (e) => {
            e.preventDefault();
            onClose();
        };
        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [onClose]);

    const renderAnimationBackground = () => {
        switch (badge.animation) {
            case 'sparkles':
                return particles.map(p => (
                    <div 
                        key={p.id} 
                        className="absolute bg-white rounded-full shadow-[0_0_8px_rgba(255,255,255,0.8)]"
                        style={{
                            left: p.left, top: p.top, width: p.size, height: p.size,
                            animation: `sparkle-fade ${p.duration} ease-in-out infinite ${p.delay}`
                        }}
                    />
                ));
            case 'orbs':
                return particles.map(p => (
                    <div 
                        key={p.id} 
                        className="absolute rounded-full blur-xl"
                        style={{
                            left: p.left, top: '100%', width: `${parseInt(p.size)*5}px`, height: `${parseInt(p.size)*5}px`,
                            backgroundColor: p.color,
                            animation: `float-orb ${p.duration} linear infinite ${p.delay}`
                        }}
                    />
                ));
            case 'confetti':
                return particles.map(p => (
                    <div 
                        key={p.id} 
                        className="absolute"
                        style={{
                            left: p.left, top: '-10%', width: '8px', height: '16px',
                            backgroundColor: p.color,
                            animation: `confetti-fall ${p.duration} linear infinite ${p.delay}`
                        }}
                    />
                ));
            case 'sunburst':
                return (
                    <div className="absolute inset-0 overflow-hidden flex items-center justify-center opacity-30" style={{ animation: 'sunburst-spin 20s linear infinite' }}>
                        {[...Array(12)].map((_, i) => (
                            <div key={i} className="sunburst-ray" style={{ transform: `rotate(${i * 30}deg) translateX(-50%)` }} />
                        ))}
                    </div>
                );
            default:
                return null;
        }
    };

    const renderIcon = () => {
        const props = { size: 64, className: `${badge.color} fill-current drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]` };
        if (badge.icon === 'Mountain') props.className = `${badge.color} drop-shadow-[0_0_15px_rgba(255,255,255,0.3)]`; // No fill for mountain
        
        switch (badge.icon) {
            case 'Star': return <Star {...props} />;
            case 'Shield': return <Shield {...props} />;
            case 'Mountain': return <Mountain {...props} />;
            case 'Crown': return <Crown {...props} />;
            default: return <Star {...props} />;
        }
    };

    return (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in overflow-hidden">
            <style>{animationStyles}</style>
            
            {/* Background Animations */}
            <div className="absolute inset-0 z-0 pointer-events-none">
                {renderAnimationBackground()}
            </div>

            <div className="bg-[#151322]/90 border border-white/10 w-[90%] max-w-sm rounded-3xl overflow-hidden shadow-2xl relative z-10 animate-slide-up backdrop-blur-xl">
                <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-white/5 hover:bg-white/10 rounded-full transition-colors z-20">
                    <X size={20} className="text-white/70" />
                </button>

                <div className="p-8 flex flex-col items-center text-center relative overflow-hidden">
                    {/* Glowing Aura behind the badge */}
                    <div className={`absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 rounded-full ${badge.bg} blur-2xl opacity-60`} />
                    
                    <div className={`relative w-24 h-24 rounded-full ${badge.bg} border-2 ${badge.border} flex items-center justify-center mb-6 shadow-xl`}>
                        {renderIcon()}
                    </div>

                    <span className={`text-[11px] font-bold uppercase tracking-widest ${badge.color} mb-2`}>
                        Milestone Reached
                    </span>
                    
                    <h3 className="font-serif font-bold text-2xl text-white mb-6">
                        {badge.name}
                    </h3>
                    
                    <div className="bg-black/30 border border-white/5 p-4 rounded-2xl mb-8 relative">
                        <div className="absolute -top-3 left-4 text-3xl opacity-20 font-serif">"</div>
                        <p className="text-white/80 font-serif leading-relaxed italic text-sm relative z-10">
                            {badge.verse}
                        </p>
                    </div>

                    <button
                        onClick={onClose}
                        className={`w-full py-3 rounded-xl font-bold transition-colors shadow-lg ${badge.bg} ${badge.color} border border-white/10 hover:brightness-110`}
                    >
                        Continue Journey
                    </button>
                </div>
            </div>
        </div>
    );
};

export default BadgeCelebrationModal;
