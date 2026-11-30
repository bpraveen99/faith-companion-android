import React, { useState } from 'react';
import { ArrowLeft, Save, Trash2, Check, RefreshCw, Globe, X, Loader2 } from 'lucide-react';
import { saveSong, getLocalSongs, deleteLocalSong, saveBulkSongs } from '../utils/songStorage';
import { searchLyricsWeb, extractLyricsFromUrl } from '../utils/webScraper';
import { CATEGORIES } from '../data/categories';

const AddSong = ({ onBack }) => {
    const [formData, setFormData] = useState({
        number: '',
        title: '',
        category: 'Hymns',
        lyrics: '',
        lyrics_en_transliteration: ''
    });

    const [status, setStatus] = useState(''); // 'saving', 'success', 'error'
    const [localSongs, setLocalSongs] = useState(getLocalSongs());

    // Scraper State
    const [showScraperModal, setShowScraperModal] = useState(false);
    const [scraperQuery, setScraperQuery] = useState('');
    const [scraperResults, setScraperResults] = useState([]);
    const [isScraping, setIsScraping] = useState(false);
    const [scraperError, setScraperError] = useState('');

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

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
            const lyrics = await extractLyricsFromUrl(url);
            setFormData(prev => ({ ...prev, lyrics }));
            setShowScraperModal(false);
            setScraperResults([]);
            setScraperQuery('');
        } catch (error) {
            setScraperError(error.message);
        } finally {
            setIsScraping(false);
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setStatus('saving');

        if (!formData.title || !formData.lyrics) {
            setStatus('error');
            setTimeout(() => setStatus(''), 2000);
            return;
        }

        const newSong = {
            ...formData,
            // Convert number to int if present, otherwise null
            number: formData.number ? parseInt(formData.number) : null
        };

        try {
            saveSong(newSong);
            setStatus('success');
            // Reset form partly
            setFormData(prev => ({ ...prev, number: '', title: '', lyrics: '', lyrics_en_transliteration: '' }));
            setLocalSongs(getLocalSongs());
            setTimeout(() => setStatus(''), 2000);
        } catch (err) {
            console.error(err);
            setStatus('error');
        }
    };

    const handleDelete = (id) => {
        if (window.confirm('Delete this song?')) {
            deleteLocalSong(id);
            setLocalSongs(getLocalSongs());
        }
    };

    return (
        <div className="min-h-screen bg-bg-dark animate-fade-in flex flex-col">
            {/* Header */}
            <div className="bg-bg-dark/80 backdrop-blur-md pt-6 pb-4 px-4 flex items-center justify-between sticky top-0 z-20 border-b border-white/5">
                <div className="flex items-center gap-3">
                    <button onClick={onBack} className="p-2 -ml-2 rounded-full hover:bg-white/10 text-white">
                        <ArrowLeft size={24} />
                    </button>
                    <h1 className="text-xl font-bold text-white">Add Song</h1>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => {
                            if (localSongs.length === 0) {
                                alert("No songs to export!");
                                return;
                            }

                            // helper to convert song object to XML
                            const toXml = (songs) => {
                                return songs.map(s => {
                                    return `    <song>
        <id>${s.id}</id>
        <number>${s.number || ''}</number>
        <title>${s.title}</title>
        <category>${s.category}</category>
        <lyrics>${s.lyrics}</lyrics>
    </song>`;
                                }).join('\n');
                            };

                            // Group by category
                            const grouped = {};
                            localSongs.forEach(s => {
                                const cat = s.category || 'Unknown';
                                if (!grouped[cat]) grouped[cat] = [];
                                grouped[cat].push(s);
                            });

                            let finalOutput = '';

                            Object.keys(grouped).forEach(cat => {
                                const songs = grouped[cat];
                                const xmlContent = toXml(songs);
                                // Map category ID to filename hint
                                let filename = 'unknown.xml';
                                if (cat.toLowerCase() === 'hymns') filename = 'hymns.xml';
                                else if (cat.toLowerCase() === 'choruses') filename = 'choruses.xml';
                                else if (cat.toLowerCase() === 'supplement') filename = 'supplement.xml';
                                else if (cat.toLowerCase().includes('christmas') || cat.toLowerCase().includes('carol')) filename = 'christmasCarols.json';
                                else if (cat.toLowerCase().includes('aradhana')) filename = 'aradhana.xml';

                                finalOutput += `\n<!-- ============================================ -->\n`;
                                finalOutput += `<!--      PASTE BELOW INTO:  src/data/books/${filename}      -->\n`;
                                finalOutput += `<!-- ============================================ -->\n`;
                                finalOutput += `<songs>\n${xmlContent}\n</songs>\n\n`;
                            });

                            navigator.clipboard.writeText(finalOutput);
                            alert("Copied songs to clipboard!\n\nI've grouped them by category with clear headers so you know exactly which file to paste them into.");
                        }}
                        className="text-xs font-bold bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded transition-colors"
                    >
                        EXPORT XML
                    </button>
                    <span className="text-xs font-mono text-accent-pink bg-accent-pink/10 px-2 py-1 rounded">DEV MODE</span>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto px-4 pb-10">

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-6 mt-6">

                    {/* Category Selection */}
                    <div className="space-y-2">
                        <label className="text-sm text-white/60 font-medium">Book Category</label>
                        <div className="grid grid-cols-2 gap-2">
                            {CATEGORIES.map(cat => (
                                <button
                                    key={cat.id}
                                    type="button"
                                    onClick={() => setFormData(prev => ({ ...prev, category: cat.id }))}
                                    className={`p-3 rounded-xl border text-sm font-medium transition-all ${formData.category === cat.id
                                        ? 'bg-accent-violet/20 border-accent-violet text-accent-violet shadow-[0_0_10px_rgba(139,92,246,0.3)]'
                                        : 'bg-white/5 border-white/10 text-white/60 hover:bg-white/10'
                                        }`}
                                >
                                    {cat.name}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-4 gap-4">
                        <div className="col-span-1 space-y-2">
                            <label className="text-sm text-white/60 font-medium">No.</label>
                            <input
                                type="number"
                                name="number"
                                value={formData.number}
                                onChange={handleChange}
                                placeholder="#"
                                className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:border-accent-violet focus:outline-none"
                            />
                        </div>
                        <div className="col-span-3 space-y-2">
                            <label className="text-sm text-white/60 font-medium">Title</label>
                            <input
                                type="text"
                                name="title"
                                value={formData.title}
                                onChange={handleChange}
                                placeholder="Song Title"
                                className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white focus:border-accent-violet focus:outline-none"
                            />
                        </div>
                    </div>

                    <div className="space-y-2">
                        <div className="flex justify-between items-center">
                            <label className="text-sm text-white/60 font-medium">Lyrics (Original)</label>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowScraperModal(true)}
                                    className="px-3 py-1.5 rounded-lg bg-accent-violet/20 text-accent-violet text-xs font-bold flex items-center gap-1.5 hover:bg-accent-violet/30 transition-colors"
                                >
                                    <Globe size={14} />
                                    Web Search
                                </button>
                                <div className="w-[1px] h-4 bg-white/10 mx-1"></div>
                                <div className="flex bg-white/5 rounded-lg p-0.5">
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, textAlign: 'left' }))}
                                        className={`px-2 py-1 rounded text-xs font-medium transition-all ${!formData.textAlign || formData.textAlign === 'left' ? 'bg-white/20 text-white' : 'text-white/40 hover:text-white'}`}
                                    >
                                        Left
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setFormData(prev => ({ ...prev, textAlign: 'center' }))}
                                        className={`px-2 py-1 rounded text-xs font-medium transition-all ${formData.textAlign === 'center' ? 'bg-white/20 text-white' : 'text-white/40 hover:text-white'}`}
                                    >
                                        Center
                                    </button>
                                </div>
                            </div>
                        </div>

                        <textarea
                            name="lyrics"
                            value={formData.lyrics}
                            onChange={handleChange}
                            rows={8}
                            placeholder="Paste lyrics here..."
                            className={`w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white font-serif leading-relaxed focus:border-accent-violet focus:outline-none resize-y ${formData.textAlign === 'center' ? 'text-center' : 'text-left'}`}
                        />
                    </div>

                    <div className="space-y-2">
                        <label className="text-sm text-white/60 font-medium">Lyrics (Transliteration) <span className="text-white/20">- Optional</span></label>
                        <textarea
                            name="lyrics_en_transliteration"
                            value={formData.lyrics_en_transliteration}
                            onChange={handleChange}
                            rows={5}
                            placeholder="Paste English transliteration here..."
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white font-serif leading-relaxed focus:border-accent-violet focus:outline-none resize-y"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={status === 'saving'}
                        className={`w-full py-4 rounded-xl font-bold text-lg flex items-center justify-center gap-3 transition-all ${status === 'success' ? 'bg-green-500 text-white shadow-lg' : 'bg-accent-violet text-text-on-accent shadow-[0_0_20px_rgba(139,92,246,0.4)] hover:scale-[1.02] active:scale-[0.98]'
                            }`}
                    >
                        {status === 'saving' ? <RefreshCw className="animate-spin" /> : status === 'success' ? <Check /> : <Save />}
                        {status === 'saving' ? 'Saving...' : status === 'success' ? 'Saved!' : 'Save Song'}
                    </button>

                </form>

                {/* Local Songs List */}
                <div className="mt-12 border-t border-white/10 pt-8">
                    <h2 className="text-white font-bold mb-4 flex items-center justify-between">
                        <span>Your Added Songs</span>
                        <span className="text-sm text-white/40 font-normal">{localSongs.length} songs</span>
                    </h2>
                    <div className="space-y-3">
                        {localSongs.map(song => (
                            <div key={song.id} className="bg-white/5 border border-white/5 p-3 rounded-lg flex items-center justify-between">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold bg-white/10 px-1.5 py-0.5 rounded text-white/70">{song.number || '-'}</span>
                                        <h4 className="text-white font-medium">{song.title}</h4>
                                    </div>
                                    <p className="text-xs text-white/40 mt-1">{CATEGORIES.find(c => c.id === song.category)?.name || song.category}</p>
                                </div>
                                <button onClick={() => handleDelete(song.id)} className="p-2 text-red-400 hover:bg-red-400/10 rounded-full transition-colors">
                                    <Trash2 size={18} />
                                </button>
                            </div>
                        ))}
                    </div>
                </div>

            </div>
            
            {/* Scraper Modal */}
            {showScraperModal && (
                <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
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

export default AddSong;
