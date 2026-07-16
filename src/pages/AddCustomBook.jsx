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

            if (bookToEdit) {
                await updateCustomBook(bookToEdit.id, capitalizedName, selectedIcon);
            } else {
                await createCustomBook(capitalizedName, selectedIcon);
            }
            window.dispatchEvent(new Event('app:custom_books_updated'));
            onSuccess(capitalizedName, selectedIcon);
        } catch (e) {
            setToast({ message: "Failed to save book.", type: 'error' });
        }
    };

    return (
        <div className="fixed inset-0 bg-[#0f1016] z-50 animate-fade-in flex flex-col h-screen">
            {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
            
            <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-accent-violet/10 rounded-full blur-[100px] pointer-events-none" />

            <div className="px-5 py-6 flex items-center gap-4 relative z-10" style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}>
                <button
                    onClick={onBack}
                    className="w-10 h-10 rounded-full bg-white/5 hover:bg-white/10 flex items-center justify-center transition-colors border border-white/10"
                >
                    <ArrowLeft size={20} className="text-white" />
                </button>
                <h1 className="text-xl font-bold text-white tracking-wide font-serif">
                    {bookToEdit ? 'Edit Song Book' : 'New Song Book'}
                </h1>
            </div>

            <div className="flex-1 px-5 pt-8 relative z-10 overflow-y-auto pb-32">
                <div className="card-glass p-6">
                    <div className="w-16 h-16 bg-accent-violet/10 rounded-full flex items-center justify-center mb-6 mx-auto border border-accent-violet/20 shadow-[0_0_15px_rgba(139,92,246,0.2)]">
                        {(() => {
                            const IconComponent = PRESET_ICONS.find(i => i.id === selectedIcon)?.icon || BookPlus;
                            return <IconComponent size={32} className="text-accent-violet" />;
                        })()}
                    </div>
                    
                    <label className="block text-sm font-medium text-white/70 mb-2">Book Name</label>
                    <input 
                        type="text" 
                        autoFocus
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="e.g. Sunday Worship, Youth Retreat"
                        className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder-white/30 focus:outline-none focus:border-accent-violet transition-colors mb-6"
                    />

                    <label className="block text-sm font-medium text-white/70 mb-3">Choose an Icon</label>
                    <div className="grid grid-cols-4 gap-3 mb-8">
                        {PRESET_ICONS.map((preset) => {
                            const isSelected = selectedIcon === preset.id;
                            return (
                                <button
                                    key={preset.id}
                                    onClick={() => setSelectedIcon(preset.id)}
                                    className={`relative flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all duration-300 ${
                                        isSelected 
                                            ? 'bg-accent-violet/20 border-accent-violet shadow-[0_0_15px_rgba(139,92,246,0.2)]' 
                                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                                    }`}
                                >
                                    <preset.icon size={20} className={isSelected ? 'text-accent-pink' : 'text-white/60'} />
                                    <span className={`text-[10px] font-medium ${isSelected ? 'text-white' : 'text-white/40'}`}>
                                        {preset.label}
                                    </span>
                                    {isSelected && (
                                        <div className="absolute -top-1.5 -right-1.5 w-4 h-4 bg-accent-violet rounded-full flex items-center justify-center border border-[#0f1016]">
                                            <Check size={10} className="text-white" />
                                        </div>
                                    )}
                                </button>
                            );
                        })}
                    </div>

                    <button 
                        onClick={handleCreate}
                        className="w-full bg-accent-violet hover:bg-accent-violet/90 text-text-on-accent font-bold py-3 rounded-xl transition-all shadow-lg shadow-accent-violet/20"
                    >
                        {bookToEdit ? 'Save Changes' : 'Create Book'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default AddCustomBook;
