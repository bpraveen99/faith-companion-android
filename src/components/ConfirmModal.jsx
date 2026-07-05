import React, { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

const ConfirmModal = ({ isOpen, title, message, onConfirm, onCancel, confirmText = "Delete", cancelText = "Cancel", isDestructive = true }) => {
    useEffect(() => {
        const handleBackRequested = (e) => {
            if (isOpen) {
                e.preventDefault();
                onCancel();
            }
        };

        if (isOpen) {
            document.body.style.overflow = 'hidden';
            window.addEventListener('app:back_requested', handleBackRequested);
        } else {
            document.body.style.overflow = 'unset';
            window.removeEventListener('app:back_requested', handleBackRequested);
        }
        return () => { 
            document.body.style.overflow = 'unset'; 
            window.removeEventListener('app:back_requested', handleBackRequested);
        };
    }, [isOpen, onCancel]);

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-[2000] flex items-center justify-center p-4">
            <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-fade-in" onClick={onCancel} />
            <div className="relative w-full max-w-sm bg-[#151322] border border-white/10 rounded-3xl shadow-2xl overflow-hidden animate-slide-up">
                
                {/* Header Graphic */}
                <div className={`h-24 ${isDestructive ? 'bg-red-500/10' : 'bg-accent-blue/10'} flex items-center justify-center relative overflow-hidden`}>
                    <div className="absolute inset-0 flex items-center justify-center opacity-20">
                        <AlertTriangle size={100} className={isDestructive ? 'text-red-500' : 'text-accent-blue'} />
                    </div>
                    <div className={`w-14 h-14 rounded-full ${isDestructive ? 'bg-red-500/20 text-red-500' : 'bg-accent-blue/20 text-accent-blue'} flex items-center justify-center relative z-10 border ${isDestructive ? 'border-red-500/30' : 'border-accent-blue/30'} backdrop-blur-md`}>
                        <AlertTriangle size={28} />
                    </div>
                    <button 
                        onClick={onCancel}
                        className="absolute top-4 right-4 w-8 h-8 rounded-full bg-black/20 hover:bg-black/40 flex items-center justify-center text-white/70 transition-colors z-20"
                    >
                        <X size={16} />
                    </button>
                </div>

                {/* Content */}
                <div className="p-6 text-center">
                    <h3 className="text-xl font-serif font-bold text-white mb-2">{title}</h3>
                    <p className="text-sm text-white/70 leading-relaxed mb-8">
                        {message}
                    </p>

                    {/* Actions */}
                    <div className="flex gap-3">
                        <button
                            onClick={onCancel}
                            className="flex-1 py-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-white font-medium transition-colors"
                        >
                            {cancelText}
                        </button>
                        <button
                            onClick={() => {
                                onConfirm();
                                onCancel();
                            }}
                            className={`flex-1 py-3.5 rounded-xl text-white font-bold transition-all shadow-lg active:scale-95 ${
                                isDestructive 
                                    ? 'bg-red-500 hover:bg-red-600 shadow-red-500/20' 
                                    : 'bg-accent-blue hover:bg-accent-blue/90 shadow-accent-blue/20'
                            }`}
                        >
                            {confirmText}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default ConfirmModal;
