import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save } from 'lucide-react';
import { addCustomSong, updateCustomSong } from '../services/customBooksStorage';
import Toast from '../components/Toast';
const PREDEFINED_LANGUAGES = ['English', 'Telugu', 'Hindi', 'Tamil', 'Malayalam', 'Marati'];

const AddEditCustomSong = ({ book, songToEdit, onBack, onSuccess }) => {
    const isEdit = !!songToEdit;
    
    const [title, setTitle] = useState(songToEdit ? songToEdit.title : '');
    const [language, setLanguage] = useState(songToEdit ? songToEdit.language : 'English');
    const [number, setNumber] = useState(songToEdit ? songToEdit.number : '');
    const [lyrics, setLyrics] = useState(songToEdit ? songToEdit.lyrics : '');
    const [toast, setToast] = useState(null);

    useEffect(() => {
        if (!isEdit) {
            import('../services/customBooksStorage').then(({ getSongsForBook }) => {
                getSongsForBook(book.id).then(songs => {
                    let nextNum = 1;
                    if (songs.length > 0) {
                        const numbers = songs.map(s => parseInt(s.number) || 0);
                        nextNum = Math.max(...numbers) + 1;
                    }
                    setNumber(nextNum);
                });
            });
        }
    }, [isEdit, book.id]);

    const handleSave = async () => {
        if (!title.trim() || !lyrics.trim()) {
            setToast({ message: "Title and Lyrics are required.", type: 'error' });
            return;
        }

        const songData = {
            title: title.trim(),
            language,
            lyrics: lyrics.trim(),
            ...(number.toString().trim() ? { number: number } : {})
        };

        try {
            if (isEdit) {
                await updateCustomSong(book.id, songToEdit.id, songData);
            } else {
                await addCustomSong(book.id, songData);
            }
            window.dispatchEvent(new Event('app:custom_songs_updated'));
            onSuccess();
        } catch (e) {
            setToast({ message: "Failed to save song.", type: 'error' });
        }
    };

    return (
        <div className="fixed inset-0 bg-[#0f1016] z-50 animate-fade-in flex flex-col h-screen">
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
            
            {/* Header */}
            <div className="px-5 py-6 flex items-center justify-between gap-4 relative z-10 border-b border-white/5 bg-[#0f1016]/80 backdrop-blur-md" style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}>
                <div className="flex items-center gap-4">
                    <button
                        onClick={onBack}
                        className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors"
                    >
                        <ArrowLeft size={20} className="text-white" />
                    </button>
                    <h1 className="text-lg font-bold text-white font-serif">
                        {isEdit ? 'Edit Song' : 'Add Song'}
                    </h1>
                </div>
                <button
                    onClick={handleSave}
                    className="px-4 py-2 bg-accent-violet hover:bg-accent-violet/90 text-text-on-accent font-bold rounded-full text-sm transition-colors flex items-center gap-2"
                >
                    <Save size={16} /> Save
                </button>
            </div>

            {/* Content Area */}
            <div 
                className="flex-1 overflow-y-auto px-5 py-6 custom-scrollbar"
                style={{ paddingBottom: 'calc(2rem + env(safe-area-inset-bottom, 0px))' }}
            >
                <div className="space-y-6">
                    <div>
                        <label className="block text-xs font-bold text-white/50 uppercase tracking-wider mb-2">Song Title *</label>
                        <input 
                            type="text"
                            value={title}
                            onChange={e => setTitle(e.target.value)}
                            placeholder="e.g. Amazing Grace"
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-accent-violet transition-colors"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-white/50 uppercase tracking-wider mb-2">Song Number</label>
                            <input 
                                type="text"
                                value={number}
                                readOnly
                                className="w-full bg-white/[0.02] border border-white/5 rounded-xl px-4 py-3 text-white/50 focus:outline-none transition-colors cursor-not-allowed"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-white/50 uppercase tracking-wider mb-2">Language</label>
                            <div className="relative">
                                <select
                                    value={language}
                                    onChange={e => setLanguage(e.target.value)}
                                    className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white appearance-none focus:outline-none focus:border-accent-violet transition-colors"
                                >
                                    {PREDEFINED_LANGUAGES.map(lang => (
                                        <option key={lang} value={lang} className="bg-[#151322]">{lang}</option>
                                    ))}
                                </select>
                                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-white/50">
                                    <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z"/></svg>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-bold text-white/50 uppercase tracking-wider">Lyrics *</label>
                        </div>
                        <textarea 
                            value={lyrics}
                            onChange={e => setLyrics(e.target.value)}
                            placeholder="Type or paste song lyrics here..."
                            rows={12}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/20 focus:outline-none focus:border-accent-violet transition-colors resize-none font-serif leading-relaxed"
                        />
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AddEditCustomSong;
