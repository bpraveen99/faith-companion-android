import React, { useState } from 'react';
import { ArrowLeft, BookPlus, BookOpen, Guitar, Flame, Users, Sun, Sparkles, Tent, Heart, Check } from 'lucide-react';
import { createCustomBook, getCustomBooks, updateCustomBook } from '../services/customBooksStorage';
import Toast from '../components/Toast';

const PRESET_ICONS = [
    { id: 'book', icon: BookOpen, label: 'Standard' },
    { id: 'guitar', icon: Guitar, label: 'Band' },
    { id: 'flame', icon: Flame, label: 'Youth' },
    { id: 'users', icon: Users, label: 'Choir' },
    { id: 'sun', icon: Sun, label: 'Morning' },
    { id: 'sparkles', icon: Sparkles, label: 'Special' },
    { id: 'tent', icon: Tent, label: 'Retreat' },
    { id: 'heart', icon: Heart, label: 'Favorite' },
];

const AddCustomBook = ({ onBack, onSuccess, bookToEdit = null }) => {
    const [name, setName] = useState(bookToEdit ? bookToEdit.name : '');
    const [selectedIcon, setSelectedIcon] = useState(bookToEdit ? bookToEdit.icon : 'book');
    const [toast, setToast] = useState(null);

    const handleCreate = async () => {
        if (!name.trim()) {
            setToast({ message: "Please enter a book name.", type: 'error' });
            return;
        }

        // Auto-capitalize each word
        const capitalizedName = name.trim().split(/\s+/).map(word => 
            word.charAt(0).toUpperCase() + word.slice(1).toLowerCase()
        ).join(' ');

        try {
            const existingBooks = await getCustomBooks();
            const isDuplicate = existingBooks.some(book => 
                book.name.toLowerCase() === capitalizedName.toLowerCase() && 
                (!bookToEdit || book.id !== bookToEdit.id)
            );
            
            if (isDuplicate) {
                setToast({ message: "A book with this name already exists.", type: 'error' });
                return;
            }

            let savedBook = null;
            if (bookToEdit) {
                savedBook = await updateCustomBook(bookToEdit.id, capitalizedName, selectedIcon);
            } else {
                savedBook = await createCustomBook(capitalizedName, selectedIcon);
            }
            window.dispatchEvent(new Event('app:custom_books_updated'));
            onSuccess(capitalizedName, selectedIcon, savedBook);
        } catch (e) {
            setToast({ message: "Failed to save book.", type: 'error' });
        }
    };

    return (
        <div className="fixed inset-0 fc-canvas z-50 animate-fade-in flex flex-col h-screen">
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
            
            <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-accent-violet/10 rounded-full blur-[100px] pointer-events-none" />

            <div className="px-5 py-6 flex items-center gap-4 relative z-10" style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}>
                <button
                    onClick={onBack}
                    className="w-10 h-10 rounded-full fc-card hover:bg-[var(--surface-elevated)] flex items-center justify-center transition-colors text-text-main"
                    aria-label="Back"
                >
                    <ArrowLeft size={20} />
                </button>
                <h1 className="text-xl font-bold text-text-main tracking-wide font-serif">
                    {bookToEdit ? 'Edit Song Book' : 'New Song Book'}
                </h1>
            </div>

            <div className="flex-1 px-5 pt-4 relative z-10 overflow-y-auto pb-32">
                <div className="fc-card rounded-3xl p-6 shadow-sm">
                    <div className="w-16 h-16 fc-accent-soft rounded-full flex items-center justify-center mb-6 mx-auto border border-[var(--accent-primary)]/25 shadow-sm">
                        {(() => {
                            const IconComponent = PRESET_ICONS.find(i => i.id === selectedIcon)?.icon || BookPlus;
                            return <IconComponent size={32} className="text-accent-violet" />;
                        })()}
                    </div>
                    
                    <label className="block text-sm font-semibold text-text-main mb-2">Book Name</label>
                    <input 
                        type="text" 
                        autoFocus
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="e.g. Sunday Worship, Youth Retreat"
                        className="w-full bg-[var(--surface-elevated)] border border-[var(--surface-border)] rounded-xl px-4 py-3 text-text-main placeholder:text-text-muted focus:outline-none focus:border-accent-violet transition-colors mb-6"
                    />

                    <label className="block text-sm font-semibold text-text-main mb-3">Choose an Icon</label>
                    <div className="grid grid-cols-4 gap-2.5 mb-8">
                        {PRESET_ICONS.map((preset) => {
                            const isSelected = selectedIcon === preset.id;
                            return (
                                <button
                                    key={preset.id}
                                    type="button"
                                    onClick={() => setSelectedIcon(preset.id)}
                                    className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all duration-200 active:scale-95 ${
                                        isSelected 
                                            ? 'fc-accent-soft border-accent-violet shadow-sm' 
                                            : 'bg-[var(--surface-elevated)] border-[var(--surface-border)] hover:opacity-90'
                                    }`}
                                >
                                    <preset.icon size={20} className={isSelected ? 'text-accent-violet' : 'text-text-muted'} />
                                    <span className={`text-xs font-semibold truncate max-w-full ${isSelected ? 'text-text-main font-bold' : 'text-text-muted'}`}>
                                        {preset.label}
                                    </span>
                                    {isSelected && (
                                        <div className="absolute -top-1.5 -right-1.5 w-5 h-5 fc-accent-bg rounded-full flex items-center justify-center shadow">
                                            <Check size={11} strokeWidth={3} />
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <button 
                        type="button"
                        onClick={handleCreate}
                        className="w-full fc-accent-bg font-bold py-3.5 rounded-xl transition-all shadow-lg active:scale-[0.99]"
                    >
                        {bookToEdit ? 'Save Changes' : 'Create Book'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AddCustomBook;
