import React, { useState, useEffect, useRef } from 'react';
import { X, Plus, Search, Bold, Italic, Trash2 } from 'lucide-react';

const StickyNote = ({ note, onUpdate, onDelete }) => {
    const contentRef = useRef(null);
    const [isBold, setIsBold] = useState(false);
    const [isItalic, setIsItalic] = useState(false);

    // Initial content load
    useEffect(() => {
        if (contentRef.current && contentRef.current.innerHTML !== note.content) {
            contentRef.current.innerHTML = note.content || '';
        }
    }, [note.id]);

    const syncFormatState = () => {
        const el = contentRef.current;
        if (!el || document.activeElement !== el) {
            setIsBold(false);
            setIsItalic(false);
            return;
        }
        try {
            setIsBold(document.queryCommandState('bold'));
            setIsItalic(document.queryCommandState('italic'));
        } catch {
            setIsBold(false);
            setIsItalic(false);
        }
    };

    useEffect(() => {
        const handleSelectionChange = () => syncFormatState();
        document.addEventListener('selectionchange', handleSelectionChange);
        return () => document.removeEventListener('selectionchange', handleSelectionChange);
    }, []);

    const handleInput = () => {
        if (contentRef.current) {
            onUpdate(note.id, contentRef.current.innerHTML);
        }
        syncFormatState();
    };

    const formatText = (command) => {
        if (contentRef.current && document.activeElement !== contentRef.current) {
            contentRef.current.focus();
        }
        document.execCommand(command, false, null);
        handleInput();
        syncFormatState();
    };

    return (
        <div className="fc-card p-5 rounded-[20px] mb-4 flex flex-col relative group animate-fade-in overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 fc-accent-bg opacity-85" />
            
            <div className="flex justify-between items-center mb-4">
                <div className="flex gap-1.5">
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => formatText('bold')}
                        aria-pressed={isBold}
                        className={`p-2 rounded-xl border transition-all active:scale-95 ${
                            isBold
                                ? 'fc-accent-bg border-transparent shadow-sm'
                                : 'bg-[var(--surface-elevated)] border-[var(--surface-border)] text-text-muted hover:text-text-main'
                        }`}
                        title="Bold"
                    >
                        <Bold size={16} strokeWidth={isBold ? 2.75 : 2} />
                    </button>
                    <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => formatText('italic')}
                        aria-pressed={isItalic}
                        className={`p-2 rounded-xl border transition-all active:scale-95 ${
                            isItalic
                                ? 'fc-accent-bg border-transparent shadow-sm'
                                : 'bg-[var(--surface-elevated)] border-[var(--surface-border)] text-text-muted hover:text-text-main'
                        }`}
                        title="Italic"
                    >
                        <Italic size={16} strokeWidth={isItalic ? 2.75 : 2} />
                    </button>
                    <button
                        type="button"
                        onClick={() => onDelete(note.id)}
                        className="p-2 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-500 hover:bg-rose-500/20 active:scale-95 transition-all ml-1"
                        title="Delete"
                    >
                        <Trash2 size={16} />
                    </button>
                </div>
                <div className="text-[11px] text-accent-violet font-semibold tracking-wide uppercase px-2 py-1 fc-accent-soft rounded-md">
                    {note.timestamp}
                </div>
            </div>

            <div
                ref={contentRef}
                contentEditable
                onInput={handleInput}
                onKeyUp={syncFormatState}
                onMouseUp={syncFormatState}
                onFocus={syncFormatState}
                onBlur={() => {
                    setIsBold(false);
                    setIsItalic(false);
                }}
                suppressContentEditableWarning={true}
                className="w-full text-text-main text-[15px] leading-relaxed focus:outline-none min-h-[100px] sticky-note-editor"
                style={{ wordBreak: 'break-word' }}
                data-placeholder="Start typing your note..."
            />
            
            <style>{`
                .sticky-note-editor b, .sticky-note-editor strong {
                    font-weight: 700;
                }
                .sticky-note-editor i, .sticky-note-editor em {
                    font-style: italic;
                }
                .sticky-note-editor:empty:before {
                    content: attr(data-placeholder);
                    color: var(--text-muted);
                    opacity: 0.7;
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
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-md animate-fade-in sm:p-4">
            <div className="fc-canvas sm:border border-[var(--surface-border)] w-full sm:max-w-md h-full sm:h-[85vh] flex flex-col shadow-2xl sm:rounded-[24px] overflow-hidden animate-slide-up relative">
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
                            className="w-10 h-10 rounded-full fc-card hover:bg-[var(--surface-elevated)] flex items-center justify-center transition-colors text-text-main"
                            aria-label="Close Notes"
                        >
                            <X size={20} />
                        </button>
                        <h1 className="text-xl font-bold text-text-main tracking-wide font-serif">Notes</h1>
                    </div>
                    <button 
                        onClick={addNote} 
                        className="w-10 h-10 rounded-full fc-accent-bg flex items-center justify-center transition-transform active:scale-95 shadow-md" 
                        title="Add Note"
                    >
                        <Plus size={20} />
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
                            className="w-full fc-card rounded-[16px] px-4 py-3.5 pl-11 text-text-main placeholder:text-text-muted focus:outline-none focus:border-accent-violet transition-colors"
                        />
                        <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted" />
                    </div>
                </div>

                {/* Notes List */}
                <div className="flex-1 overflow-y-auto px-5 pb-10 custom-scrollbar relative z-10">
                    {filteredNotes.length === 0 ? (
                        <div className="h-full flex flex-col items-center justify-center text-text-muted text-sm pb-20">
                            <div className="w-16 h-16 fc-card rounded-full flex items-center justify-center mb-4">
                                <Plus size={24} className="text-text-muted" />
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
