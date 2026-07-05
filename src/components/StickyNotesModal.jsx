import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Search, Bold, Italic, Trash2 } from 'lucide-react';

const StickyNote = ({ note, onUpdate, onDelete }) => {
    const contentRef = useRef(null);

    // Initial content load
    useEffect(() => {
        if (contentRef.current && contentRef.current.innerHTML !== note.content) {
            contentRef.current.innerHTML = note.content || '';
        }
    }, [note.id]);

    const handleInput = () => {
        if (contentRef.current) {
            onUpdate(note.id, contentRef.current.innerHTML);
        }
    };

    const formatText = (command) => {
        document.execCommand(command, false, null);
        if (contentRef.current) {
            contentRef.current.focus();
        }
        handleInput();
    };

    return (
        <div className="card-glass p-5 rounded-[20px] mb-4 flex flex-col relative border border-white/10 group animate-fade-in" style={{ backgroundColor: 'rgba(26, 27, 46, 0.4)' }}>
            <div className="absolute top-0 left-0 right-0 h-1 bg-accent-violet rounded-t-[20px] opacity-70" />
            
            <div className="flex justify-between items-center mb-4">
                <div className="flex gap-1.5">
                    <button onClick={() => formatText('bold')} className="p-2 hover:bg-white/10 rounded-xl text-white/50 hover:text-white transition-colors" title="Bold">
                        <Bold size={16} />
                    </button>
                    <button onClick={() => formatText('italic')} className="p-2 hover:bg-white/10 rounded-xl text-white/50 hover:text-white transition-colors" title="Italic">
                        <Italic size={16} />
                    </button>
                    <button onClick={() => onDelete(note.id)} className="p-2 hover:bg-red-500/20 rounded-xl text-white/50 hover:text-red-400 transition-colors ml-1" title="Delete">
                        <Trash2 size={16} />
                    </button>
                </div>
                <div className="text-[11px] text-accent-violet/80 font-medium tracking-wide uppercase px-2 py-1 bg-accent-violet/10 rounded-md">
                    {note.timestamp}
                </div>
            </div>

            <div
                ref={contentRef}
                contentEditable
                onInput={handleInput}
                suppressContentEditableWarning={true}
                className="w-full text-white/90 text-[15px] leading-relaxed focus:outline-none min-h-[100px] sticky-note-editor"
                style={{ wordBreak: 'break-word' }}
                data-placeholder="Start typing your note..."
            />
            
            <style>{`
                .sticky-note-editor:empty:before {
                    content: attr(data-placeholder);
                    color: rgba(255,255,255,0.3);
                    cursor: text;
                    font-style: italic;
                }
            `}</style>
        </div>
    );
};

const StickyNotesModal = ({ songId, onClose }) => {
    const [notes, setNotes] = useState([]);
    const [searchQuery, setSearchQuery] = useState("");

    // Handle Android hardware back button
    useEffect(() => {
        const handleBack = (e) => {
            e.preventDefault();
            onClose();
        };
        window.addEventListener('app:back_requested', handleBack);
        return () => window.removeEventListener('app:back_requested', handleBack);
    }, [onClose]);

    useEffect(() => {
        const allData = JSON.parse(localStorage.getItem('song_sticky_notes') || '{}');
        setNotes(allData[songId] || []);
    }, [songId]);

    const saveNotes = (updatedNotes) => {
        setNotes(updatedNotes);
        const allData = JSON.parse(localStorage.getItem('song_sticky_notes') || '{}');
        if (updatedNotes.length > 0) {
            allData[songId] = updatedNotes;
        } else {
            delete allData[songId];
        }
        localStorage.setItem('song_sticky_notes', JSON.stringify(allData));
    };

    const addNote = () => {
        const now = new Date();
        const timestamp = now.toLocaleDateString('en-GB') === new Date().toLocaleDateString('en-GB') 
            ? now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) 
            : now.toLocaleDateString('en-GB').replace(/\//g, '-');

        const newNote = {
            id: Date.now().toString(),
            content: '',
            timestamp: timestamp
        };
        saveNotes([newNote, ...notes]);
    };

    const updateNote = (id, content) => {
        const updated = notes.map(n => n.id === id ? { ...n, content } : n);
        saveNotes(updated);
    };

    const deleteNote = (id) => {
        const updated = notes.filter(n => n.id !== id);
        saveNotes(updated);
    };

    const filteredNotes = notes.filter(n => 
        n.content.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md animate-fade-in sm:p-4">
            <div className="bg-bg-dark sm:border border-white/10 w-full sm:max-w-md h-full sm:h-[85vh] flex flex-col shadow-2xl sm:rounded-[24px] overflow-hidden animate-slide-up relative">
                {/* Background Glows */}
                <div className="absolute top-[-10%] right-[-5%] w-[300px] h-[300px] bg-accent-violet/10 rounded-full blur-[80px] pointer-events-none" />
                
                {/* Header */}
                <div 
                    className="px-5 py-6 flex items-center justify-between relative z-10"
                    style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}
                >
                    <div className="flex items-center gap-4">
                        <button 
                            onClick={onClose}
                            className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors border border-white/10"
                        >
                            <X size={20} className="text-white" />
                        </button>
                        <h1 className="text-xl font-bold text-white tracking-wide font-serif">Notes</h1>
                    </div>
                    <button 
                        onClick={addNote} 
                        className="w-10 h-10 rounded-full bg-accent-violet/20 hover:bg-accent-violet/30 flex items-center justify-center transition-colors border border-accent-violet/30" 
                        title="Add Note"
                    >
                        <Plus size={20} className="text-accent-violet" />
                    </button>
                </div>

                {/* Search Bar */}
                <div className="px-5 pb-6 relative z-10">
                    <div className="relative">
                        <input
                            type="text"
                            placeholder="Search notes..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full bg-black/20 border border-white/10 rounded-[16px] px-4 py-3.5 pl-11 text-white placeholder-white/30 focus:outline-none focus:border-accent-violet transition-colors shadow-inner"
                        />
                        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                    </div>
                </div>

                {/* Notes List */}
                <div className="flex-1 overflow-y-auto px-5 pb-10 custom-scrollbar relative z-10">
                    {filteredNotes.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-white/30 text-sm pb-20">
                            <div className="w-16 h-16 bg-white/5 rounded-full flex items-center justify-center mb-4 border border-white/10">
                                <Plus size={24} className="text-white/20" />
                            </div>
                            {searchQuery ? "No matching notes found." : "Tap the + button to add a note."}
                        </div>
                    ) : (
                        filteredNotes.map(note => (
                            <StickyNote 
                                key={note.id} 
                                note={note} 
                                onUpdate={updateNote} 
                                onDelete={deleteNote}
                            />
                        ))
                    )}
                </div>
            </div>
        </div>
    );
};

export default StickyNotesModal;
