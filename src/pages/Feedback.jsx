import React, { useState } from 'react';
import { ArrowLeft, Send, AlertCircle, CheckCircle, ExternalLink } from 'lucide-react';
import { submitFeedback, OPEN_FORM_URL } from '../services/GoogleFormService';
import { Browser } from '@capacitor/browser';

const Feedback = ({ onBack }) => {
    const [formData, setFormData] = useState({
        email: '',
        issueType: 'Feature Request', // Default
        description: ''
    });
    const [status, setStatus] = useState('idle'); // idle, submitting, success, error

    const handleChange = (e) => {
        const { name, value } = e.target;
        setFormData(prev => ({ ...prev, [name]: value }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!formData.description.trim()) return;

        setStatus('submitting');
        const result = await submitFeedback(formData);

        if (result.success) {
            setStatus('success');
            // Reset form after delay or keep success state? 
            // Better to show success state clearly.
        } else {
            setStatus('error');
        }
    };

    const handleOpenExternal = async () => {
        await Browser.open({ url: OPEN_FORM_URL });
    };

    if (status === 'success') {
        return (
            <div className="animate-fade-in flex flex-col items-center justify-center text-center mt-20">
                <div className="w-16 h-16 bg-green-500/20 rounded-full flex items-center justify-center mb-6 text-green-400">
                    <CheckCircle size={32} />
                </div>
                <h2 className="text-2xl font-bold text-white mb-2">Thank You!</h2>
                <p className="text-white/60 mb-8 max-w-xs">
                    Your feedback has been sent successfully. We appreciate your help in making Faith Companion better.
                </p>
                <button
                    onClick={onBack}
                    className="bg-white/10 hover:bg-white/20 text-white px-8 py-3 rounded-xl font-medium transition-colors"
                >
                    Return to Settings
                </button>
            </div>
        );
    }

    return (
        <div className="animate-fade-in w-full">
            <header className="flex items-center gap-4 mb-8">
                <button
                    onClick={onBack}
                    className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center text-white hover:bg-white/10 transition-colors"
                >
                    <ArrowLeft size={20} />
                </button>
                <h1 className="text-2xl font-bold text-white opacity-90">Feedback</h1>
            </header>

            <form onSubmit={handleSubmit} className="space-y-6 max-w-lg mx-auto">
                <div className="card-glass p-6 space-y-4">
                    {/* Issue Type */}
                    <div>
                        <label className="text-sm text-muted mb-2 block">Feedback Type</label>
                        <div className="flex gap-2">
                            {['Bug Report', 'Feature Request'].map(type => (
                                <button
                                    key={type}
                                    type="button"
                                    onClick={() => setFormData(prev => ({ ...prev, issueType: type }))}
                                    className={`flex-1 py-3 px-4 rounded-xl text-sm font-medium transition-all ${formData.issueType === type
                                        ? 'bg-accent-violet text-text-on-accent shadow-lg shadow-accent-violet/20'
                                        : 'bg-white/5 text-white/60 hover:bg-white/10'
                                        }`}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Description */}
                    <div>
                        <label className="text-sm text-muted mb-2 block">
                            Description <span className="text-red-400">*</span>
                        </label>
                        <textarea
                            name="description"
                            value={formData.description}
                            onChange={handleChange}
                            placeholder={formData.issueType === 'Bug Report'
                                ? "Describe the bug and how to reproduce it..."
                                : "Describe your idea for a new feature..."}
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 focus:outline-none focus:border-accent-violet min-h-[150px] resize-none"
                            required
                        />
                    </div>

                    {/* Email (Optional) */}
                    <div>
                        <label className="text-sm text-muted mb-2 block">Email (Optional)</label>
                        <input
                            type="email"
                            name="email"
                            value={formData.email}
                            onChange={handleChange}
                            placeholder="To update you on this request"
                            className="w-full bg-black/20 border border-white/10 rounded-xl px-4 py-3 text-white placeholder:text-white/20 focus:outline-none focus:border-accent-violet"
                        />
                    </div>
                </div>

                {/* Submit Button */}
                <button
                    type="submit"
                    disabled={status === 'submitting' || !formData.description.trim()}
                    className="w-full bg-accent-violet disabled:opacity-50 hover:bg-accent-violet/90 text-text-on-accent font-bold py-4 rounded-xl shadow-lg shadow-accent-violet/25 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
                >
                    {status === 'submitting' ? (
                        <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                        <>
                            <Send size={20} />
                            Submit Feedback
                        </>
                    )}
                </button>


            </form>
        </div>
    );
};

export default Feedback;
