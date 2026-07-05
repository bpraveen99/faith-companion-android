import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom';
import { CheckCircle, XCircle, Info, X } from 'lucide-react';

const Toast = ({ message, type = 'info', onClose, duration = 3000 }) => {
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        return () => setMounted(false);
    }, []);

    useEffect(() => {
        if (duration) {
            const timer = setTimeout(() => {
                onClose();
            }, duration);
            return () => clearTimeout(timer);
        }
    }, [duration, onClose]);

    const getIcon = () => {
        switch (type) {
            case 'success': return <CheckCircle size={20} className="text-green-400" />;
            case 'error': return <XCircle size={20} className="text-red-400" />;
            default: return <Info size={20} className="text-blue-400" />;
        }
    };

    const getBgColor = () => {
        switch (type) {
            case 'success': return 'bg-[#1a1c2e] border-green-500/50 shadow-green-500/10 shadow-lg';
            case 'error': return 'bg-[#2a1a1a] border-red-500/50 shadow-red-500/10 shadow-lg';
            default: return 'bg-[#1a1c2e] border-blue-500/50 shadow-blue-500/10 shadow-lg';
        }
    };

    const toastContent = (
        <div className={`fixed top-24 left-1/2 transform -translate-x-1/2 z-[9999] flex items-center gap-3 px-4 py-3 rounded-xl border animate-slide-down min-w-[320px] max-w-[90%] backdrop-blur-md ${getBgColor()}`}>
            {getIcon()}
            <p className="flex-1 text-sm font-medium text-white whitespace-pre-line">{message}</p>
            <button onClick={onClose} className="p-1 hover:bg-white/10 rounded-full transition-colors flex-shrink-0">
                <X size={16} className="text-white/70" />
            </button>
        </div>
    );

    // Use Portal to render outside of parent stacking context (which might have transforms)
    return mounted ? ReactDOM.createPortal(toastContent, document.body) : null;
};

export default Toast;
