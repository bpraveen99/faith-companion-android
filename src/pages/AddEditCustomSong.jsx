import React, { useState, useEffect } from 'react';
import { ArrowLeft, Save, Globe, X, Loader2, AlertCircle } from 'lucide-react';
import { addCustomSong, updateCustomSong } from '../services/customBooksStorage';
import Toast from '../components/Toast';
import { searchLyricsWeb, extractLyricsFromUrl } from '../utils/webScraper';
const PREDEFINED_LANGUAGES = ['English', 'Telugu', 'Hindi', 'Tamil', 'Malayalam', 'Marati'];

const AddEditCustomSong = ({ book, songToEdit, onBack, onSuccess }) => {
    const isEdit = !!songToEdit;
    
    const [title, setTitle] = useState(songToEdit ? songToEdit.title : '');
    const [language, setLanguage] = useState(songToEdit ? songToEdit.language : 'English');
    const [number, setNumber] = useState(songToEdit ? songToEdit.number : '');
    const [lyrics, setLyrics] = useState(songToEdit ? songToEdit.lyrics : '');
    const [toast, setToast] = useState(null);

    // Scraper State
    const [showScraperModal, setShowScraperModal] = useState(false);
    const [scraperQuery, setScraperQuery] = useState('');
    const [scraperResults, setScraperResults] = useState([]);
    const [isScraping, setIsScraping] = useState(false);
    const [scraperError, setScraperError] = useState('');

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

    const handleWebSearch = async (e) => {
        e.preventDefault();
        if (!scraperQuery.trim()) return;
        
        setIsScraping(true);
        setScraperError('');
        setScraperResults([]);
        
        try {
            const results = await searchLyricsWeb(scraperQuery);
            if (results.length === 0) {
                setScraperError("No results found. Try a different search.");
            } else {
                setScraperResults(results);
            }
        } catch (error) {
            setScraperError(error.message);
        } finally {
            setIsScraping(false);
        }
    };

    const handleExtractLyrics = async (url) => {
        setIsScraping(true);
        setScraperError('');
        
        try {
            const lyricsData = await extractLyricsFromUrl(url);
            setLyrics(lyricsData);
            setShowScraperModal(false);
            setScraperResults([]);
            setScraperQuery('');
        } catch (error) {
            setScraperError(error.message);
        } finally {
            setIsScraping(false);
        }
    };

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
                            <button
                                type="button"
                                onClick={() => setShowScraperModal(true)}
                                className="px-3 py-1.5 rounded-lg bg-accent-violet/20 text-accent-violet text-xs font-bold flex items-center gap-1.5 hover:bg-accent-violet/30 transition-colors"
                            >
                                <Globe size={14} />
                                Web Search
                            </button>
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

            {/* Scraper Modal */}
            {showScraperModal && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-fade-in">
                    <div className="bg-[#1a1a2e] border border-white/10 rounded-2xl w-full max-w-lg max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
                        
                        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-white/5">
                            <h3 className="text-lg font-bold text-white flex items-center gap-2">
                                <Globe size={18} className="text-accent-violet" />
                                Web Search
                            </h3>
                            <button 
                                onClick={() => { setShowScraperModal(false); setScraperError(''); }}
                                className="p-2 hover:bg-white/10 rounded-full transition-colors text-white/60 hover:text-white"
                            >
                                <X size={20} />
                            </button>
                        </div>
                        
                        <div className="p-4 flex flex-col gap-4 flex-1 overflow-hidden">
                            <form onSubmit={handleWebSearch} className="flex gap-2 relative">
                                <input 
                                    type="text"
                                    placeholder="Search song title and artist..."
                                    value={scraperQuery}
                                    onChange={(e) => setScraperQuery(e.target.value)}
                                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/40 focus:outline-none focus:border-accent-violet transition-colors"
                                    autoFocus
                                />
                                <button 
                                    type="submit"
                                    disabled={isScraping || !scraperQuery.trim()}
                                    className="bg-accent-violet text-text-on-accent px-6 rounded-xl font-bold hover:bg-accent-violet/80 transition-colors disabled:opacity-50 flex items-center justify-center"
                                >
                                    {isScraping && scraperResults.length === 0 ? <Loader2 size={18} className="animate-spin" /> : 'Search'}
                                </button>
                            </form>

                            <div className="bg-accent-violet/10 border border-accent-violet/20 rounded-xl p-3 flex items-start gap-3">
                                <AlertCircle size={16} className="text-accent-violet shrink-0 mt-0.5" />
                                <p className="text-xs text-white/70 leading-relaxed">
                                    <strong className="text-white/90">Note:</strong> Lyrics are extracted automatically and may contain extra content like titles, ads, or links. Please review and remove any unwanted text after importing.
                                </p>
                            </div>
                            
                            {scraperError && (
                                <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-xl text-sm">
                                    {scraperError}
                                </div>
                            )}

                            <div className="flex-1 overflow-y-auto min-h-[300px] space-y-2 pb-4 custom-scrollbar pr-2">
                                {isScraping && scraperResults.length > 0 && (
                                    <div className="flex items-center justify-center p-8 text-white/50 gap-2">
                                        <Loader2 size={20} className="animate-spin text-accent-violet" />
                                        <span>Extracting lyrics...</span>
                                    </div>
                                )}
                                
                                {!isScraping && scraperResults.length === 0 && !scraperError && (
                                    <div className="flex flex-col items-center justify-center p-12 text-center text-white/30 h-full">
                                        <Globe size={48} className="mb-4 opacity-50" />
                                        <p>Search for a song above to automatically find and import its lyrics.</p>
                                    </div>
                                )}
                                
                                {!isScraping && scraperResults.map((result, idx) => (
                                    <div 
                                        key={idx}
                                        onClick={() => handleExtractLyrics(result.url)}
                                        className="p-4 rounded-xl bg-white/5 border border-white/5 hover:border-accent-violet/50 hover:bg-white/10 transition-all cursor-pointer group"
                                    >
                                        <h4 className="text-white font-medium text-sm group-hover:text-accent-violet transition-colors line-clamp-1">{result.title}</h4>
                                        <p className="text-xs text-white/40 mt-1 truncate">{new URL(result.url).hostname}</p>
                                        {result.snippet && (
                                            <p className="text-xs text-white/50 mt-2 line-clamp-2 leading-relaxed">{result.snippet}</p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AddEditCustomSong;
