import React, { useState } from 'react';
import { ChevronRight, ChevronLeft, BookOpen, Music, Star, Mic2, Sun, Calendar, X, MessageCircle, Globe, Search, SlidersHorizontal, ArrowLeft, Type, MoreVertical, Youtube, Heart, FileText, Music2, Download, SkipBack, SkipForward, Home, Plus, Flame, Zap, Shield, Mountain, Crown, Palette, BookPlus, Maximize, Presentation } from 'lucide-react';

const AppTutorial = () => {
    const [currentStep, setCurrentStep] = useState(0);

    const steps = [
        {
            title: "Song Books",
            description: "Browse through different collections like Hymns, Choruses, and regional worship songs.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-3 h-full relative overflow-hidden flex flex-col">
                    <h3 className="text-white font-bold text-sm mb-3 flex items-center gap-1">Song Books 📖</h3>
                    <div className="grid grid-cols-2 gap-2 flex-1">
                        {/* Hymns */}
                        <div className="bg-[#1a1b2e] rounded-xl p-3 flex flex-col border border-white/5 relative group">
                            <div className="bg-blue-500 w-8 h-8 rounded-lg flex items-center justify-center mb-3 shadow-lg shadow-blue-500/20">
                                <BookOpen size={16} className="text-white" />
                            </div>
                            <span className="text-white font-bold text-xs mt-auto">Hymns</span>
                            <div className="absolute inset-0 border-2 border-blue-400/50 rounded-xl animate-pulse opacity-50 transition-opacity"></div>
                        </div>
                        {/* Choruses */}
                        <div className="bg-[#1a1b2e] rounded-xl p-3 flex flex-col border border-white/5">
                            <div className="bg-fuchsia-500 w-8 h-8 rounded-lg flex items-center justify-center mb-3 shadow-lg shadow-fuchsia-500/20">
                                <Music size={16} className="text-white" />
                            </div>
                            <span className="text-white font-bold text-xs mt-auto">Choruses</span>
                        </div>
                        {/* Supplement */}
                        <div className="bg-[#1a1b2e] rounded-xl p-3 flex flex-col border border-white/5">
                            <div className="bg-orange-500 w-8 h-8 rounded-lg flex items-center justify-center mb-3 shadow-lg shadow-orange-500/20">
                                <Star size={16} className="text-white" />
                            </div>
                            <span className="text-white font-bold text-xs mt-auto">Supplement</span>
                        </div>
                        {/* Telugu */}
                        <div className="bg-[#1a1b2e] rounded-xl p-3 flex flex-col border border-white/5">
                            <div className="bg-emerald-500 w-8 h-8 rounded-lg flex items-center justify-center mb-3 shadow-lg shadow-emerald-500/20">
                                <Mic2 size={16} className="text-white" />
                            </div>
                            <span className="text-white font-bold text-xs mt-auto truncate">ఆరాధన గీతాలు</span>
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Daily Inspiration",
            description: "Start your day with the Word of the Day and Streams in the Desert devotionals.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-4 h-full relative overflow-hidden flex flex-col">
                    <h3 className="text-white font-bold text-sm mb-3 flex items-center gap-1 shrink-0">Daily Inspiration ✝️</h3>
                    <div className="space-y-3 flex-1 overflow-hidden">
                        {/* Word of the day */}
                        <div className="bg-[#1a1b2e] rounded-xl p-3 border border-white/5 relative overflow-hidden">
                            <div className="absolute right-[-10px] top-1/2 -translate-y-1/2 opacity-5 pointer-events-none">
                                <BookOpen size={64} />
                            </div>
                            <div className="text-blue-400 font-bold text-[9px] uppercase tracking-wider mb-1">WORD OF THE DAY</div>
                            <div className="text-white font-bold text-sm mb-1.5">The Giver of Perfect Peace</div>
                            <div className="text-white/70 text-[10px] leading-snug mb-2 line-clamp-2">"Peace I leave with you, my peace I give unto you: not as the world giveth..."</div>
                            <div className="text-blue-400 font-bold text-[10px] flex items-center">Read Devotional <ChevronRight size={12} className="ml-0.5" /></div>
                            <div className="absolute inset-0 border-2 border-blue-400/30 rounded-xl animate-pulse opacity-50 pointer-events-none"></div>
                        </div>
                        {/* Streams in the Desert */}
                        <div className="bg-[#1a1b2e] rounded-xl p-3 border border-white/5 relative overflow-hidden">
                            <div className="absolute right-[-10px] top-1/2 -translate-y-1/2 opacity-5 text-yellow-500 pointer-events-none">
                                <Sun size={64} />
                            </div>
                            <div className="text-yellow-500 font-bold text-[9px] uppercase tracking-wider mb-1">STREAMS IN THE DESERT</div>
                            <div className="text-white font-bold text-sm mb-1.5">Broken Bread</div>
                            <div className="text-white/70 text-[10px] leading-snug mb-2 line-clamp-2">Grain must be ground to make bread. (Isaiah 28:28) Many of us cannot be used...</div>
                            <div className="flex justify-between items-center mt-1">
                                <div className="text-yellow-500 font-bold text-[10px] flex items-center">Open <ChevronRight size={12} className="ml-0.5" /></div>
                                <div className="bg-yellow-500/20 text-yellow-500 text-[9px] font-bold px-2 py-0.5 rounded border border-yellow-500/30">ENGLISH</div>
                            </div>
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Share & Explore",
            description: "Share devotionals with friends via WhatsApp, and tap the calendar icon to view past Daily Bread readings.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-3 h-full relative overflow-hidden flex flex-col">
                    <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
                        <div className="flex items-center gap-1.5">
                            <BookOpen size={12} className="text-blue-400" />
                            <span className="text-white font-bold text-xs">Daily Bread</span>
                        </div>
                        <div className="flex items-center gap-2 text-white/50">
                            <div className="relative">
                                <div className="bg-blue-500 p-1.5 rounded-full z-10 relative shadow-lg shadow-blue-500/50">
                                    <Calendar size={14} className="text-white" />
                                </div>
                                <div className="absolute inset-0 bg-blue-500 rounded-full animate-ping opacity-50"></div>
                            </div>
                            <X size={12} />
                        </div>
                    </div>
                    
                    <div className="flex-1 overflow-hidden">
                        <div className="text-white font-bold text-sm mb-1">The Giver of Perfect Peace</div>
                        <div className="text-blue-400 text-[8px] font-bold uppercase mb-2">JUNE 19, 2026</div>
                        <div className="text-white/80 text-[9px] leading-relaxed line-clamp-4">
                            "Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you. Let not your heart be troubled, neither let it be afraid." (John 14:27)
                            <br/><br/>
                            There is no perfect peace anywhere except in Jesus Christ.
                        </div>
                    </div>
                    
                    <div className="flex gap-2 mt-2 pt-2 border-t border-white/10 relative">
                        <div className="flex-1 bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[10px] font-bold rounded-lg py-1.5 flex items-center justify-center gap-1.5 relative overflow-hidden">
                            <svg viewBox="0 0 24 24" width="12" height="12" fill="currentColor">
                                <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
                                <path d="M12 0C5.373 0 0 5.373 0 12c0 2.126.556 4.121 1.527 5.849L.057 23.535a.5.5 0 00.609.608l5.748-1.497A11.952 11.952 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 22c-1.885 0-3.647-.518-5.158-1.416l-.369-.217-3.821.995.985-3.739-.237-.386A9.958 9.958 0 012 12C2 6.477 6.477 2 12 2s10 4.477 10 10-4.477 10-10 10z" />
                            </svg>
                            WhatsApp
                            <div className="absolute inset-0 bg-blue-400/20 animate-pulse"></div>
                        </div>
                        <div className="flex-1 bg-white/10 text-white text-[10px] font-bold rounded-lg py-1.5 flex items-center justify-center">
                            Close
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Bilingual Devotionals",
            description: "Reading Streams in the Desert? Tap the globe icon to seamlessly switch between English and Telugu.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-3 h-full relative overflow-hidden flex flex-col">
                    <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
                        <div className="flex items-center gap-1.5">
                            <Sun size={12} className="text-yellow-500" />
                            <span className="text-white font-bold text-xs truncate max-w-[120px]">Streams in the Desert</span>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="relative">
                                <div className="bg-yellow-500/20 border border-yellow-500/40 px-2 py-1 rounded-lg flex items-center gap-1 relative z-10 shadow-lg shadow-yellow-500/20">
                                    <Globe size={10} className="text-yellow-400" />
                                    <span className="text-yellow-400 text-[9px] font-bold">తెలుగు</span>
                                </div>
                                <div className="absolute inset-0 bg-yellow-500/30 rounded-lg animate-ping opacity-50"></div>
                            </div>
                            <X size={12} className="text-white/50" />
                        </div>
                    </div>
                    
                    <div className="flex-1 overflow-hidden">
                        <div className="text-white font-bold text-sm mb-1">Broken Bread</div>
                        <div className="text-yellow-500 text-[8px] font-bold uppercase mb-2">JUNE 19, 2026</div>
                        <div className="text-white/80 text-[9px] leading-relaxed line-clamp-4">
                            Grain must be ground to make bread. (Isaiah 28:28)
                            <br/><br/>
                            Many of us cannot be used as food for the world's hunger, because we have yet to be broken. Christ took the bread and broke it, then gave it.
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Global Search",
            description: "Quickly find any song across all books by searching its name, number, or lyrics directly from the Home screen.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-3 h-full relative overflow-hidden flex flex-col">
                    <div className="flex items-center gap-3 mb-3">
                        <ArrowLeft size={16} className="text-white" />
                        <h2 className="text-white font-bold text-base font-serif">Search</h2>
                    </div>
                    
                    <div className="relative mb-4">
                        <div className="bg-[#1a1b2e] border border-blue-500/30 rounded-xl p-2.5 flex items-center relative z-10">
                            <div className="w-[1px] h-3.5 bg-white/70 mr-1.5 animate-pulse"></div>
                            <span className="text-white/40 text-[10px]">Search for songs, lyrics, artists...</span>
                        </div>
                        <div className="absolute inset-0 rounded-xl border-2 border-blue-500 animate-pulse opacity-50 z-20 pointer-events-none"></div>
                    </div>
                    
                    <div className="flex items-center gap-1.5 mb-2.5">
                        <Music size={12} className="text-blue-500" />
                        <h3 className="text-white font-bold text-xs">Browse Categories</h3>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2 flex-1 overflow-hidden">
                        {/* Hymns */}
                        <div className="bg-[#141c2c] border border-blue-500/20 rounded-lg p-2 flex items-center gap-2">
                            <div className="bg-blue-500/20 p-1.5 rounded-md">
                                <BookOpen size={10} className="text-blue-400" />
                            </div>
                            <span className="text-white font-bold text-[9px]">Hymns</span>
                        </div>
                        {/* Choruses */}
                        <div className="bg-[#1a1325] border border-purple-500/20 rounded-lg p-2 flex items-center gap-2">
                            <div className="bg-purple-500/20 p-1.5 rounded-md">
                                <Music size={10} className="text-purple-400" />
                            </div>
                            <span className="text-white font-bold text-[9px]">Choruses</span>
                        </div>
                        {/* Supplement */}
                        <div className="bg-[#1f1611] border border-orange-500/20 rounded-lg p-2 flex items-center gap-2">
                            <div className="bg-orange-500/20 p-1.5 rounded-md">
                                <Star size={10} className="text-orange-400" />
                            </div>
                            <span className="text-white font-bold text-[9px]">Supplement</span>
                        </div>
                        {/* Telugu */}
                        <div className="bg-[#0c1c1c] border border-emerald-500/20 rounded-lg p-2 flex items-center gap-2">
                            <div className="bg-emerald-500/20 p-1.5 rounded-md">
                                <Mic2 size={10} className="text-emerald-400" />
                            </div>
                            <span className="text-white font-bold text-[9px]">ఆరాధన గీతాలు</span>
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Book Search & Sorting",
            description: "Inside any book, use the dedicated search bar or tap the sort icon to organize songs alphabetically or numerically.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-4 h-full relative overflow-hidden flex flex-col">
                    <div className="flex items-center justify-between mb-4 mt-2">
                        <div className="flex items-center gap-2">
                            <ChevronLeft size={16} className="text-white/70" />
                            <span className="text-white font-bold text-base font-serif">Hymns</span>
                        </div>
                        <div className="flex gap-2">
                            <div className="relative">
                                <div className="bg-white/10 p-2 rounded-full relative z-10 shadow-lg">
                                    <Search size={14} className="text-white" />
                                </div>
                                <div className="absolute inset-0 bg-white/20 rounded-full animate-ping opacity-30"></div>
                            </div>
                            <div className="relative">
                                <div className="bg-white/10 p-2 rounded-full relative z-10 shadow-lg">
                                    <SlidersHorizontal size={14} className="text-white" />
                                </div>
                                <div className="absolute inset-0 bg-white/20 rounded-full animate-ping opacity-30 delay-150"></div>
                            </div>
                        </div>
                    </div>
                    
                    <div className="flex-1 overflow-hidden space-y-2 mt-2">
                        <div className="bg-white/5 p-3 rounded-xl flex items-center gap-3 border border-white/5">
                            <span className="text-purple-400 font-bold w-6 text-center text-xs">1</span>
                            <span className="text-white text-xs font-medium">A Mighty Fortress Is Our God</span>
                        </div>
                        <div className="bg-white/5 p-3 rounded-xl flex items-center gap-3 border border-white/5">
                            <span className="text-purple-400 font-bold w-6 text-center text-xs">2</span>
                            <span className="text-white text-xs font-medium">Abide With Me</span>
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Song Features",
            description: "Change font size, write notes, download lyrics as an image, save to playlists, watch on YouTube, or mark as a favorite!",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 h-full relative overflow-hidden flex flex-col justify-between">
                    {/* Mock Top Bar */}
                    <div className="flex justify-between items-center p-3 relative z-20">
                        <div className="w-8 h-8 rounded-full bg-black/20 border border-white/5 flex items-center justify-center">
                            <ArrowLeft size={16} className="text-white" />
                        </div>
                        <div className="flex gap-2">
                            <div className="relative">
                                <div className="w-8 h-8 rounded-full bg-black/20 border border-white/5 flex items-center justify-center relative z-10"><Type size={14} className="text-white" /></div>
                                <div className="absolute inset-0 bg-white/20 rounded-full animate-ping opacity-30"></div>
                            </div>
                            <div className="w-8 h-8 rounded-full bg-black/20 border border-white/5 flex items-center justify-center hidden sm:flex">
                                <Download size={14} className="text-white" />
                            </div>
                            <div className="relative">
                                <div className="w-8 h-8 rounded-full bg-white/10 border border-white/5 flex items-center justify-center relative z-10"><MoreVertical size={14} className="text-white" /></div>
                                <div className="absolute inset-0 bg-white/20 rounded-full animate-ping opacity-30 delay-100"></div>
                            </div>
                        </div>
                    </div>
                    
                    {/* Mock More Menu */}
                    <div className="absolute top-12 right-3 bg-[#1a1a1a]/95 rounded-xl border border-white/10 shadow-2xl p-1.5 w-40 z-30">
                        <div className="flex items-center gap-3 p-2.5 hover:bg-white/5 rounded-lg"><FileText size={14} className="text-purple-400"/><span className="text-white text-xs font-medium">Notes</span></div>
                        <div className="flex items-center gap-3 p-2.5 hover:bg-white/5 rounded-lg border-t border-white/5"><Music2 size={14} className="text-purple-400"/><span className="text-white text-xs font-medium">Add to Playlist</span></div>
                        <div className="flex items-center gap-3 p-2.5 hover:bg-white/5 rounded-lg border-t border-white/5 sm:hidden"><Download size={14} className="text-purple-400"/><span className="text-white text-xs font-medium">Download Image</span></div>
                    </div>

                    {/* Dummy Song Content */}
                    <div className="flex-1 flex flex-col items-center pt-2 px-4 relative z-0">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="text-[8px] font-bold px-2 py-0.5 rounded-full bg-purple-500 text-white tracking-widest uppercase">HYMNS</span>
                            <span className="text-[8px] font-bold text-white/50">#1</span>
                        </div>
                        <h2 className="text-lg font-bold text-white font-serif mb-4">All hail the power</h2>
                        <div className="w-16 h-[1px] bg-white/10 mb-4"></div>
                        <p className="text-white/80 text-[10px] text-center leading-relaxed font-medium">
                            1. All hail the power of Jesus' Name!<br/>
                            Let angels prostrate fall;<br/>
                            Bring forth the royal diadem,<br/>
                            And crown Him Lord of all.
                        </p>
                    </div>

                    {/* Mock Bottom Bar */}
                    <div className="bg-[#1a1b26]/90 backdrop-blur-md border-t border-white/10 p-2.5 flex justify-between items-center relative z-20">
                        <SkipBack size={16} className="text-white/20" />
                        <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-white/5 border border-white/10 flex items-center justify-center"><Search size={12} className="text-white/60"/></div>
                            <div className="flex items-center gap-1 bg-white/5 rounded-xl border border-white/10 px-2 py-1 h-8">
                                <div className="relative">
                                    <div className="relative z-10 px-1"><Youtube size={14} className="text-white/80" /></div>
                                    <div className="absolute inset-0 bg-red-500/50 rounded-full animate-pulse opacity-50 scale-150"></div>
                                </div>
                                <div className="w-[1px] h-4 bg-white/10 mx-1"></div>
                                <div className="relative">
                                    <div className="relative z-10 px-1"><Heart size={14} className="text-white/80" /></div>
                                    <div className="absolute inset-0 bg-red-500/50 rounded-full animate-pulse opacity-50 scale-150 delay-75"></div>
                                </div>
                            </div>
                            <div className="w-8 h-8 rounded-full bg-gradient-to-b from-purple-500/20 to-purple-500/10 border border-white/10 flex items-center justify-center"><Home size={12} className="text-white/90"/></div>
                        </div>
                        <SkipForward size={16} className="text-white/80" />
                    </div>
                </div>
            )
        },
        {
            title: "Bilingual Choruses",
            description: "Choruses are available in both English and Telugu! Tap the language switcher icon in the top right to instantly translate the lyrics.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 h-full relative overflow-hidden flex flex-col justify-start">
                    {/* Mock Top Bar */}
                    <div className="flex justify-between items-center p-3 relative z-20">
                        <div className="w-8 h-8 rounded-full bg-black/20 border border-white/5 flex items-center justify-center">
                            <ArrowLeft size={16} className="text-white" />
                        </div>
                        <div className="flex gap-2">
                            <div className="w-8 h-8 rounded-full bg-black/20 border border-white/5 flex items-center justify-center hidden sm:flex">
                                <Type size={14} className="text-white" />
                            </div>
                            <div className="relative">
                                <div className="h-8 px-3 rounded-full border border-white/20 bg-white/10 flex items-center justify-center gap-1.5 relative z-10 shadow-[0_0_15px_rgba(255,255,255,0.15)]">
                                    <Globe size={12} className="text-white" />
                                    <span className="text-white text-[10px] font-bold">En</span>
                                </div>
                                <div className="absolute inset-0 bg-white/20 rounded-full animate-ping opacity-50 delay-75"></div>
                            </div>
                            <div className="w-8 h-8 rounded-full bg-black/20 border border-white/5 flex items-center justify-center">
                                <MoreVertical size={14} className="text-white" />
                            </div>
                        </div>
                    </div>

                    {/* Dummy Song Content */}
                    <div className="flex-1 flex flex-col items-center pt-8 px-4 relative z-0">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="text-[8px] font-bold px-3 py-1 rounded-full bg-[#8B5CF6] text-white tracking-widest uppercase shadow-lg shadow-[#8B5CF6]/20">CHORUSES</span>
                            <span className="text-[8px] font-bold text-white/50">#1</span>
                        </div>
                        <h2 className="text-xl font-bold text-white font-serif mb-6">Abba, Father, let me be</h2>
                        <div className="w-16 h-[1px] bg-white/10 mb-6"></div>
                        <p className="text-white/80 text-xs text-center leading-[2] font-medium font-sans">
                            అబ్బా తండ్రీ నీ వాడన్,<br/>
                            నేను నీ వాడనే<br/>
                            నాదు చిత్తమెపుడు<br/>
                            నీకు స్వంతము
                        </p>
                    </div>
                </div>
            )
        },
        {
            title: "Your Library",
            description: "Access all your favorite songs and custom playlists in one convenient place using the Library tab.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-5 h-full relative overflow-hidden flex flex-col">
                    <h2 className="text-white font-bold text-xl font-serif mb-6">Library</h2>
                    
                    {/* Segmented Control */}
                    <div className="bg-[#1f1b2e] p-1 rounded-xl flex mb-8 border border-white/5 shadow-inner">
                        <div className="flex-1 bg-[#8B5CF6] text-white text-xs font-bold py-2.5 rounded-lg text-center shadow-md relative overflow-hidden z-10">
                            Favourites
                            <div className="absolute inset-0 bg-white/20 animate-pulse opacity-50"></div>
                        </div>
                        <div className="flex-1 text-white/60 text-xs font-bold py-2.5 rounded-lg text-center flex items-center justify-center hover:text-white transition-colors cursor-pointer">
                            Playlists
                        </div>
                    </div>
                    
                    {/* Empty State */}
                    <div className="flex flex-col items-center justify-center flex-1">
                        <Heart size={40} className="text-white/10 mb-4 stroke-[1.5]" />
                        <h3 className="text-white font-bold text-sm mb-2 tracking-wide">No favourites yet</h3>
                        <p className="text-white/50 text-[10px] text-center mb-6 max-w-[80%] font-medium">
                            Mark songs with the heart icon to save them here.
                        </p>
                        <div className="relative">
                            <div className="bg-[#8B5CF6] text-white px-5 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-[#8B5CF6]/20 relative z-10 hover:bg-[#7c3aed] cursor-pointer transition-colors">
                                <Plus size={14} />
                                Add Favourites
                            </div>
                            <div className="absolute inset-0 bg-[#8B5CF6]/30 rounded-xl animate-ping opacity-40 delay-100"></div>
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Streaks & Milestones",
            description: "Stay consistent! Tap the lightning bolt icon on the Home screen to view your daily streak and milestones.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 h-full relative overflow-hidden flex flex-col justify-between">
                    {/* Mock Home Header with Streak Widget */}
                    <div className="p-4 flex justify-between items-center relative z-0">
                        <div>
                            <h1 className="text-sm font-bold text-white opacity-90">Good Morning,</h1>
                            <p className="text-white/50 text-[10px]">Ready to worship?</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="relative">
                                <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/5 border border-white/10 relative z-10 shadow-[0_0_15px_rgba(139,92,246,0.3)]">
                                    <Zap size={14} className="text-purple-500 fill-purple-500" />
                                    <span className="font-bold text-[11px] text-white">1</span>
                                </div>
                                <div className="absolute inset-0 bg-purple-500/30 rounded-full animate-ping opacity-50 scale-[1.2]"></div>
                            </div>
                            <div className="w-8 h-8 rounded-full bg-white/10 border border-white/10"></div>
                        </div>
                    </div>

                    {/* Mock Streak Modal */}
                    <div className="bg-[#151520] w-full rounded-t-3xl border-t border-white/10 p-5 mt-auto relative z-10 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
                        <div className="w-8 h-1 bg-white/10 rounded-full mx-auto mb-4" />

                        {/* Header */}
                        <div className="text-center mb-6">
                            <h2 className="text-[13px] font-bold text-white tracking-wide mb-3 leading-tight">
                                Streaks help you build your<br/>daily spiritual habit.
                            </h2>
                            <p className="text-[9px] text-blue-400 font-medium bg-blue-500/10 py-1.5 px-3 rounded-xl inline-flex items-center gap-1.5 border border-blue-500/20">
                                <BookOpen size={10} />
                                Read a devotional each day to grow your streak!
                            </p>
                        </div>

                        {/* Stats Grid */}
                        <div className="flex items-center justify-around mb-8 relative">
                            <div className="absolute inset-y-1 left-1/2 w-px bg-white/10 transform -translate-x-1/2" />
                            
                            <div className="flex flex-col items-center justify-center w-1/2">
                                <div className="flex items-center gap-1 text-purple-500 mb-0.5">
                                    <Zap size={20} fill="currentColor" />
                                    <span className="text-2xl font-bold">1</span>
                                </div>
                                <span className="text-[8px] font-medium text-white/50 uppercase tracking-wider mb-1">App Streak</span>
                                <div className="flex items-center text-[7px] text-white/40 font-medium">
                                    <Zap size={8} className="mr-0.5" /> 7 Best
                                </div>
                            </div>

                            <div className="flex flex-col items-center justify-center w-1/2">
                                <div className="flex items-center gap-1 mb-0.5 text-white/20">
                                    <Shield size={20} fill="none" />
                                    <span className="text-2xl font-bold text-white">0</span>
                                </div>
                                <span className="text-[8px] font-medium text-white/50 uppercase tracking-wider mb-1">Streak Freeze</span>
                                <div className="flex items-center text-[7px] text-white/40 font-medium">
                                    <Shield size={8} className="mr-0.5" /> Earned at 7 days
                                </div>
                            </div>
                        </div>

                        {/* Weekly Calendar */}
                        <div className="flex justify-between items-center px-2">
                            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, idx) => (
                                <div key={idx} className="flex flex-col items-center gap-2">
                                    <span className={`text-[8px] font-bold ${idx === 5 ? 'text-white' : 'text-white/50'}`}>
                                        {day}
                                    </span>
                                    
                                    <div className="relative flex flex-col items-center">
                                        <div className="relative flex items-center justify-center w-5 h-5">
                                            {idx < 5 && <Flame size={14} className="text-white/20 absolute" />}
                                            {idx === 5 && <Flame size={14} className="text-orange-500 fill-orange-500 absolute drop-shadow-[0_0_4px_rgba(249,115,22,0.5)]" />}
                                            {idx > 5 && <Flame size={14} className="text-white absolute" />}
                                            
                                            {idx === 5 && (
                                                <div className="absolute inset-0 rounded-full border border-white/20 flex items-center justify-center" />
                                            )}
                                        </div>
                                        
                                        <span className={`text-[7px] font-medium mt-1 ${idx === 5 ? 'text-white' : 'text-white/30'}`}>
                                            {14 + idx}
                                        </span>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Custom Themes",
            description: "Personalize your reading experience! Head over to Settings to choose from a variety of beautiful, curated themes.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-5 h-full relative overflow-hidden flex flex-col justify-start">
                    <div className="flex justify-between items-center mb-6">
                        <div className="flex items-center gap-3">
                            <ChevronLeft size={20} className="text-white" />
                            <h2 className="text-white font-bold text-xl font-serif">Theme</h2>
                        </div>
                    </div>

                    <p className="text-white/50 text-xs mb-4">Choose your preferred color theme</p>

                    <div className="grid grid-cols-4 gap-y-6 gap-x-3 mt-4">
                        {/* Theme 1 - Active (Divine Deep) */}
                        <div className="flex flex-col items-center gap-2 relative">
                            <div className="w-12 h-12 rounded-full bg-[#8B5CF6] flex items-center justify-center relative z-10 scale-110 shadow-[0_0_0_2px_#0f0c1a,0_0_0_4px_#8B5CF6]">
                                <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-white flex items-center justify-center">
                                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#8B5CF6" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                                </div>
                            </div>
                            <div className="absolute inset-0 bg-[#8B5CF6]/30 rounded-full animate-ping opacity-50 z-0"></div>
                            <span className="text-[9px] text-white font-bold text-center leading-tight">Divine<br/>Deep</span>
                        </div>

                        {/* Theme 2 (Royal Gold) */}
                        <div className="flex flex-col items-center gap-2">
                            <div className="w-12 h-12 rounded-full bg-[#F59E0B] opacity-80"></div>
                            <span className="text-[9px] text-white/50 font-medium text-center leading-tight">Royal<br/>Gold</span>
                        </div>

                        {/* Theme 3 (Sacred Crimson) */}
                        <div className="flex flex-col items-center gap-2">
                            <div className="w-12 h-12 rounded-full bg-[#E11D48] opacity-80"></div>
                            <span className="text-[9px] text-white/50 font-medium text-center leading-tight">Sacred<br/>Crimson</span>
                        </div>

                        {/* Theme 4 (Holy Azure) */}
                        <div className="flex flex-col items-center gap-2">
                            <div className="w-12 h-12 rounded-full bg-[#3B82F6] opacity-80"></div>
                            <span className="text-[9px] text-white/50 font-medium text-center leading-tight">Holy<br/>Azure</span>
                        </div>

                        {/* Theme 5 (Forest Altar) */}
                        <div className="flex flex-col items-center gap-2">
                            <div className="w-12 h-12 rounded-full bg-[#10B981] opacity-80"></div>
                            <span className="text-[9px] text-white/50 font-medium text-center leading-tight">Forest<br/>Altar</span>
                        </div>

                        {/* Theme 6 (Midnight Rose) */}
                        <div className="flex flex-col items-center gap-2">
                            <div className="w-12 h-12 rounded-full bg-[#EC4899] opacity-80"></div>
                            <span className="text-[9px] text-white/50 font-medium text-center leading-tight">Midnight<br/>Rose</span>
                        </div>
                        
                        {/* Theme 7 (Ocean Depths) */}
                        <div className="flex flex-col items-center gap-2">
                            <div className="w-12 h-12 rounded-full bg-[#06B6D4] opacity-80"></div>
                            <span className="text-[9px] text-white/50 font-medium text-center leading-tight">Ocean<br/>Depths</span>
                        </div>

                        {/* Theme 8 (Pure Amoled) */}
                        <div className="flex flex-col items-center gap-2">
                            <div className="w-12 h-12 rounded-full bg-[#333333] opacity-80 border border-white/10"></div>
                            <span className="text-[9px] text-white/50 font-medium text-center leading-tight">Pure<br/>Amoled</span>
                        </div>
                    </div>

                    <div className="mt-auto">
                        <div className="bg-[#1a1b2e]/60 p-4 rounded-xl flex gap-3 items-start border border-white/5 mb-4">
                            <Palette size={16} className="text-white/50 shrink-0 mt-0.5" />
                            <p className="text-[10px] text-white/70 leading-relaxed font-medium">Themes change the look and feel of the app including backgrounds, accents and highlights.</p>
                        </div>
                        <button className="w-full py-3.5 rounded-xl text-white font-bold text-sm bg-[#8B5CF6] shadow-lg shadow-[#8B5CF6]/20 relative overflow-hidden">
                            <span className="relative z-10">Apply Theme</span>
                            <div className="absolute inset-0 bg-white/20 w-1/2 -skew-x-12 -translate-x-full animate-[shimmer_2s_infinite]"></div>
                        </button>
                    </div>
                    
                    <style>
                    {`
                        @keyframes shimmer {
                            100% { transform: translateX(250%); }
                        }
                    `}
                    </style>
                </div>
            )
        },
        {
            title: "Advanced Features",
            description: "Use Deep Search for typo-tolerant matching, Immersive Reading for a distraction-free view, and export any song to PowerPoint!",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-4 h-full relative overflow-hidden flex flex-col justify-center gap-4">
                    {/* Deep Search */}
                    <div className="bg-[#1f1b2e]/40 border border-purple-500/30 p-4 flex items-center gap-4 rounded-2xl relative overflow-hidden shadow-[0_0_15px_rgba(168,85,247,0.1)]">
                        <div className="w-12 h-12 rounded-full flex items-center justify-center bg-purple-500/20 text-purple-400 shrink-0">
                            <Zap size={20} />
                        </div>
                        <div className="flex-1">
                            <h3 className="text-white font-bold text-sm mb-1">Deep Search</h3>
                            <p className="text-[10px] text-white/60">Fuzzy matching with typos</p>
                        </div>
                    </div>

                    {/* Immersive Reading */}
                    <div className="bg-[#1f1b2e]/40 border border-teal-500/30 p-4 flex items-center gap-4 rounded-2xl relative overflow-hidden shadow-[0_0_15px_rgba(20,184,166,0.1)]">
                        <div className="w-12 h-12 rounded-full flex items-center justify-center bg-teal-500/20 text-teal-400 shrink-0">
                            <Maximize size={20} />
                        </div>
                        <div className="flex-1">
                            <h3 className="text-white font-bold text-sm mb-1">Immersive Reading</h3>
                            <p className="text-[10px] text-white/60">Auto-hide navigation bars</p>
                        </div>
                    </div>

                    {/* PowerPoint */}
                    <div className="bg-[#1f1b2e]/40 border border-orange-500/30 p-4 flex items-center gap-4 rounded-2xl relative overflow-hidden shadow-[0_0_15px_rgba(249,115,22,0.1)]">
                        <div className="w-12 h-12 rounded-full flex items-center justify-center bg-orange-500/20 text-orange-400 shrink-0">
                            <Presentation size={20} />
                        </div>
                        <div className="flex-1">
                            <h3 className="text-white font-bold text-sm mb-1">PowerPoint Export</h3>
                            <p className="text-[10px] text-white/60">Generate .pptx with one click</p>
                        </div>
                    </div>
                </div>
            )
        },
        {
            title: "Custom Song Books",
            description: "Want to sing songs not in our library? Create your own custom song books or import collections shared by your friends directly from the Settings menu.",
            renderMock: () => (
                <div className="bg-[#0f0c1a] rounded-xl border border-white/10 p-5 h-full relative overflow-hidden flex flex-col justify-center gap-5">
                    <div className="bg-[#1f1b2e]/40 border border-white/5 p-5 flex items-center gap-4 rounded-3xl relative overflow-hidden">
                        <div className="w-12 h-12 rounded-full flex items-center justify-center bg-blue-500/20 text-blue-400 shrink-0">
                            <BookPlus size={24} />
                        </div>
                        <div className="flex-1">
                            <h3 className="text-white font-bold text-sm mb-1">Create Custom Song Book</h3>
                            <p className="text-[11px] text-white/50">Add your own collections</p>
                        </div>
                        <ChevronRight size={16} className="text-white/30 shrink-0" />
                    </div>

                    <div className="bg-[#1f1b2e]/40 border border-white/50 p-5 flex items-center gap-4 rounded-3xl relative overflow-hidden shadow-[0_0_20px_rgba(255,255,255,0.1)]">
                        <div className="absolute inset-0 bg-white/5 rounded-3xl animate-pulse opacity-50 pointer-events-none"></div>
                        <div className="w-12 h-12 rounded-full flex items-center justify-center bg-emerald-500/20 text-emerald-400 shrink-0 relative z-10">
                            <Download size={24} />
                        </div>
                        <div className="flex-1 relative z-10">
                            <h3 className="text-white font-bold text-sm mb-1">Import Custom Song Book</h3>
                            <p className="text-[11px] text-white/50">Load a shared .json book file</p>
                        </div>
                        <ChevronRight size={16} className="text-white/30 shrink-0 relative z-10" />
                    </div>
                </div>
            )
        }
    ];

    const handleNext = () => {
        if (currentStep < steps.length - 1) {
            setCurrentStep(currentStep + 1);
        }
    };

    const handlePrev = () => {
        if (currentStep > 0) {
            setCurrentStep(currentStep - 1);
        }
    };

    return (
        <div className="rounded-2xl overflow-hidden flex flex-col bg-black/20 border border-white/5">
            <style>
                {`
                @keyframes pulse-glow {
                    0%, 100% { opacity: 0; transform: scale(1); }
                    50% { opacity: 0.6; transform: scale(1.5); }
                }
                `}
            </style>
            
            {/* Carousel Content */}
            <div className="relative p-6 h-[380px] w-full">
                {steps.map((step, index) => (
                    <div 
                        key={index} 
                        className={`absolute inset-0 p-6 transition-all duration-500 flex items-center justify-center
                            ${index === currentStep ? 'opacity-100 translate-x-0' : 
                              index < currentStep ? 'opacity-0 -translate-x-8 pointer-events-none' : 
                              'opacity-0 translate-x-8 pointer-events-none'}`}
                    >
                        <div className="w-full h-full max-w-sm">
                            {step.renderMock()}
                        </div>
                    </div>
                ))}
            </div>

            {/* Description & Controls */}
            <div className="p-6 bg-white/5 border-t border-white/5 flex flex-col">
                <div className="h-24 mb-4">
                    <h3 className="text-lg font-bold text-white mb-2">{steps[currentStep].title}</h3>
                    <p className="text-sm text-white/70 leading-relaxed">{steps[currentStep].description}</p>
                </div>
                
                <div className="flex items-center justify-between">
                    <div className="flex gap-2">
                        {steps.map((_, index) => (
                            <div 
                                key={index} 
                                onClick={() => setCurrentStep(index)}
                                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                    index === currentStep ? 'w-6 bg-accent-violet' : 'w-1.5 bg-white/20 hover:bg-white/40'
                                }`}
                            ></div>
                        ))}
                    </div>
                    
                    <div className="flex gap-2">
                        <button 
                            onClick={handlePrev}
                            disabled={currentStep === 0}
                            className={`p-2 rounded-full transition-all ${
                                currentStep === 0 ? 'text-white/10 cursor-not-allowed' : 'text-white/70 hover:bg-white/10 hover:text-white bg-white/5'
                            }`}
                        >
                            <ChevronLeft size={20} />
                        </button>
                        <button 
                            onClick={handleNext}
                            disabled={currentStep === steps.length - 1}
                            className={`p-2 rounded-full transition-all ${
                                currentStep === steps.length - 1 ? 'text-white/10 cursor-not-allowed' : 'text-text-on-accent hover:bg-accent-violet/80 bg-accent-violet'
                            }`}
                        >
                            <ChevronRight size={20} />
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default AppTutorial;
