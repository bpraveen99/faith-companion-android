import React, { useState, useEffect } from 'react';
import { loginUser, logoutUser, getCurrentUser, publishMultipleStreams, getStreamsSermon } from '../services/firebase';
import { collection, addDoc, serverTimestamp, query, orderBy, limit, getDocs, doc, updateDoc, getDoc, setDoc, where, deleteDoc } from 'firebase/firestore';
import { db } from '../config/firebase';
import { PlayCircle, LogOut, Check, PauseCircle, SkipForward, Music, Layers, Trash2, Plus, Volume2, Save, X, Eye, Edit2, Upload, BookOpen, Sun, Download, Search, Lock, AlignCenter, Italic, ArrowLeft, Bookmark } from 'lucide-react';
import streamsEnBase from '../data/importedStreamsEn.json';
import streamsTeBase from '../data/importedStreamsTe.json';
import hymnsData from '../data/books/hymns.json';
import chorusesData from '../data/books/choruses.json';

import { getAllSongs } from '../utils/songStorage';

const Admin = ({ onBack }) => {
    const [user, setUser] = useState(null);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [activeTab, setActiveTab] = useState('song'); // 'song', 'sermon', 'streams', 'manage', 'editor', 'telugu', 'verify'
    const [message, setMessage] = useState('');
    const [isUploading, setIsUploading] = useState(false);

    // Song Form State
    const [songTitle, setSongTitle] = useState('');
    const [songNumber, setSongNumber] = useState('');
    const [songCategory, setSongCategory] = useState('');
    const [songLyrics, setSongLyrics] = useState('');
    const [englishLyrics, setEnglishLyrics] = useState('');
    const [teluguLyrics, setTeluguLyrics] = useState('');

    // Streams in the Desert State (Publish Mode)
    const [streamsDate, setStreamsDate] = useState(new Date().toISOString().split('T')[0]);
    const [streamsLang, setStreamsLang] = useState('en');
    const [streamsTitle, setStreamsTitle] = useState('');
    const [streamsContent, setStreamsContent] = useState('');

    // Streams Editor State (Manual Fix Mode)
    const [editorDate, setEditorDate] = useState(new Date().toISOString().split('T')[0]); // YYYY-MM-DD
    const [editorLang, setEditorLang] = useState('en');
    const [editorTitle, setEditorTitle] = useState('');
    const [editorContent, setEditorContent] = useState('');
    const [streamsDataEn, setStreamsDataEn] = useState(null);
    const [streamsDataTe, setStreamsDataTe] = useState(null);
    const [pendingEdits, setPendingEdits] = useState({});

    useEffect(() => {
        const stored = localStorage.getItem('church_admin_streams_pending');
        if (stored) {
            try {
                setPendingEdits(JSON.parse(stored));
            } catch (e) {}
        }
    }, []);

    // Tagger State
    const [taggerBook, setTaggerBook] = useState('hymns');
    const [taggerSongs, setTaggerSongs] = useState([]);
    const [taggerSelectedSong, setTaggerSelectedSong] = useState(null);
    const [taggerSearchQuery, setTaggerSearchQuery] = useState('');

    // Verify All State
    const [verifyLang, setVerifyLang] = useState('en');

    // Phase 7: Prayer Wall Moderation + OTA Audio Mix Publisher + Bible Catalog Publisher
    const [pendingPrayers, setPendingPrayers] = useState([]);
    const [mixTitle, setMixTitle] = useState('');
    const [mixSubtitle, setMixSubtitle] = useState('');
    const [mixTrackIds, setMixTrackIds] = useState('deva-gaanaalu-track-1, be-still-my-soul-acoustic');
    const [bibleCatalogJson, setBibleCatalogJson] = useState('');
    const [bibleR2UrlInput, setBibleR2UrlInput] = useState('');
    const [bibleCatalogLoading, setBibleCatalogLoading] = useState(false);

    // Plans Catalog OTA Publisher
    const [plansCatalogJson, setPlansCatalogJson] = useState('');
    const [plansR2UrlInput, setPlansR2UrlInput] = useState('');
    const [plansCatalogLoading, setPlansCatalogLoading] = useState(false);

    // Topics Catalog OTA Publisher
    const [topicsCatalogJson, setTopicsCatalogJson] = useState('');
    const [topicsR2UrlInput, setTopicsR2UrlInput] = useState('');
    const [topicsCatalogLoading, setTopicsCatalogLoading] = useState(false);

    // Books (Literature) Catalog OTA Publisher
    const [booksCatalogJson, setBooksCatalogJson] = useState('');
    const [booksR2UrlInput, setBooksR2UrlInput] = useState('');
    const [booksCatalogLoading, setBooksCatalogLoading] = useState(false);

    const loadCurrentBibleCatalog = async () => {
        setBibleCatalogLoading(true);
        try {
            const snap = await getDoc(doc(db, 'bibleConfig', 'catalog'));
            if (snap.exists()) {
                setBibleCatalogJson(JSON.stringify(snap.data(), null, 2));
                setMessage('Loaded existing bibleConfig/catalog from Firestore.');
            } else {
                setMessage('bibleConfig/catalog does not exist yet — load catalog-seed.json or paste below.');
            }
        } catch (err) {
            setMessage(`Error loading Bible catalog: ${err.message}`);
        } finally {
            setBibleCatalogLoading(false);
        }
    };

    const handleApplyR2BaseToCatalog = () => {
        const cleanBase = bibleR2UrlInput.trim().replace(/\/+$/, '');
        if (!cleanBase || !bibleCatalogJson.trim()) return;
        try {
            const parsed = JSON.parse(bibleCatalogJson);
            if (parsed?.translations && typeof parsed.translations === 'object') {
                Object.values(parsed.translations).forEach((tr) => {
                    if (tr?.downloadKey) {
                        tr.downloadUrl = `${cleanBase}/${tr.downloadKey.replace(/^\/+/, '')}`;
                    }
                });
                setBibleCatalogJson(JSON.stringify(parsed, null, 2));
                setMessage(`Applied ${cleanBase} to all Bible translations.`);
            }
        } catch (err) {
            setMessage(`Invalid JSON: ${err.message}`);
        }
    };

    const handlePublishBibleCatalog = async (e) => {
        e.preventDefault();
        if (!bibleCatalogJson.trim()) return;
        setBibleCatalogLoading(true);
        try {
            const parsed = JSON.parse(bibleCatalogJson);
            if (!parsed.translations || typeof parsed.translations !== 'object') {
                throw new Error('JSON must contain a "translations" object.');
            }
            await setDoc(doc(db, 'bibleConfig', 'catalog'), {
                ...parsed,
                catalogVersion: Number(parsed.catalogVersion || 1),
                updatedAt: serverTimestamp(),
            });
            setMessage('Published bibleConfig/catalog to Firestore!');
        } catch (err) {
            setMessage(`Publish failed: ${err.message}`);
        } finally {
            setBibleCatalogLoading(false);
        }
    };

    const loadCurrentPlansCatalog = async () => {
        setPlansCatalogLoading(true);
        try {
            const snap = await getDoc(doc(db, 'plansConfig', 'catalog'));
            if (snap.exists()) {
                setPlansCatalogJson(JSON.stringify(snap.data(), null, 2));
                setMessage('Loaded existing plansConfig/catalog from Firestore.');
            } else {
                setMessage('plansConfig/catalog does not exist yet — load plans-catalog-seed.json or paste below.');
            }
        } catch (err) {
            setMessage(`Error loading Plans catalog: ${err.message}`);
        } finally {
            setPlansCatalogLoading(false);
        }
    };

    const handleApplyR2BaseToPlansCatalog = () => {
        const cleanBase = plansR2UrlInput.trim().replace(/\/+$/, '');
        if (!cleanBase || !plansCatalogJson.trim()) return;
        try {
            const parsed = JSON.parse(plansCatalogJson);
            if (Array.isArray(parsed?.plans)) {
                parsed.plans.forEach((plan) => {
                    if (plan?.coverKey) {
                        plan.coverUrl = `${cleanBase}/${plan.coverKey.replace(/^\/+/, '')}`;
                    }
                    if (plan?.locales && typeof plan.locales === 'object') {
                        Object.values(plan.locales).forEach((loc) => {
                            if (loc?.downloadKey) {
                                loc.downloadUrl = `${cleanBase}/${loc.downloadKey.replace(/^\/+/, '')}`;
                            }
                        });
                    }
                });
                setPlansCatalogJson(JSON.stringify(parsed, null, 2));
                setMessage(`Applied ${cleanBase} to all Reading Plans & covers.`);
            }
        } catch (err) {
            setMessage(`Invalid JSON: ${err.message}`);
        }
    };

    const handlePublishPlansCatalog = async (e) => {
        e.preventDefault();
        if (!plansCatalogJson.trim()) return;
        setPlansCatalogLoading(true);
        try {
            const parsed = JSON.parse(plansCatalogJson);
            if (!Array.isArray(parsed.plans)) {
                throw new Error('JSON must contain a "plans" array.');
            }
            await setDoc(doc(db, 'plansConfig', 'catalog'), {
                ...parsed,
                catalogVersion: Number(parsed.catalogVersion || 1),
                updatedAt: serverTimestamp(),
            });
            setMessage('Published plansConfig/catalog to Firestore!');
        } catch (err) {
            setMessage(`Publish failed: ${err.message}`);
        } finally {
            setPlansCatalogLoading(false);
        }
    };

    const loadCurrentTopicsCatalog = async () => {
        setTopicsCatalogLoading(true);
        try {
            const snap = await getDoc(doc(db, 'topicsConfig', 'catalog'));
            if (snap.exists()) {
                setTopicsCatalogJson(JSON.stringify(snap.data(), null, 2));
                setMessage('Loaded existing topicsConfig/catalog from Firestore.');
            } else {
                setMessage('topicsConfig/catalog does not exist yet — import topics-catalog-seed.json below.');
            }
        } catch (err) {
            setMessage(`Error loading Topics catalog: ${err.message}`);
        } finally {
            setTopicsCatalogLoading(false);
        }
    };

    const handleApplyR2BaseToTopicsCatalog = () => {
        const cleanBase = topicsR2UrlInput.trim().replace(/\/+$/, '');
        if (!cleanBase || !topicsCatalogJson.trim()) return;
        try {
            const parsed = JSON.parse(topicsCatalogJson);
            if (Array.isArray(parsed?.topics)) {
                parsed.topics.forEach((topic) => {
                    if (topic?.coverKey) {
                        topic.coverUrl = `${cleanBase}/${topic.coverKey.replace(/^\/+/, '')}`;
                    }
                });
                setTopicsCatalogJson(JSON.stringify(parsed, null, 2));
                setMessage(`Applied ${cleanBase} to all Bible Topics covers.`);
            }
        } catch (err) {
            setMessage(`Invalid JSON: ${err.message}`);
        }
    };

    const handlePublishTopicsCatalog = async (e) => {
        e.preventDefault();
        if (!topicsCatalogJson.trim()) return;
        setTopicsCatalogLoading(true);
        try {
            const parsed = JSON.parse(topicsCatalogJson);
            if (!Array.isArray(parsed.topics)) {
                throw new Error('JSON must contain a "topics" array.');
            }
            await setDoc(doc(db, 'topicsConfig', 'catalog'), {
                ...parsed,
                catalogVersion: Number(parsed.catalogVersion || 1),
                updatedAt: serverTimestamp(),
            });
            setMessage('Published topicsConfig/catalog to Firestore!');
        } catch (err) {
            setMessage(`Publish failed: ${err.message}`);
        } finally {
            setTopicsCatalogLoading(false);
        }
    };

    const loadCurrentBooksCatalog = async () => {
        setBooksCatalogLoading(true);
        try {
            const snap = await getDoc(doc(db, 'booksConfig', 'catalog'));
            if (snap.exists()) {
                setBooksCatalogJson(JSON.stringify(snap.data(), null, 2));
                setMessage('Loaded existing booksConfig/catalog from Firestore.');
            } else {
                setMessage('booksConfig/catalog does not exist yet — import books-catalog-seed.json below.');
            }
        } catch (err) {
            setMessage(`Error loading Books catalog: ${err.message}`);
        } finally {
            setBooksCatalogLoading(false);
        }
    };

    const handleApplyR2BaseToBooksCatalog = () => {
        const cleanBase = booksR2UrlInput.trim().replace(/\/+$/, '');
        if (!cleanBase || !booksCatalogJson.trim()) return;
        try {
            const parsed = JSON.parse(booksCatalogJson);
            if (Array.isArray(parsed?.books)) {
                parsed.books.forEach((book) => {
                    if (book?.coverKey) book.coverUrl = `${cleanBase}/${book.coverKey.replace(/^\/+/, '')}`;
                    if (book?.thumbKey) book.thumbUrl = `${cleanBase}/${book.thumbKey.replace(/^\/+/, '')}`;
                    if (book?.manifestKey) book.manifestUrl = `${cleanBase}/${book.manifestKey.replace(/^\/+/, '')}`;
                    if (book?.downloadKey) book.downloadUrl = `${cleanBase}/${book.downloadKey.replace(/^\/+/, '')}`;
                });
                setBooksCatalogJson(JSON.stringify(parsed, null, 2));
                setMessage(`Applied ${cleanBase} to all Literature book assets.`);
            }
        } catch (err) {
            setMessage(`Invalid JSON: ${err.message}`);
        }
    };

    const handlePublishBooksCatalog = async (e) => {
        e.preventDefault();
        if (!booksCatalogJson.trim()) return;
        setBooksCatalogLoading(true);
        try {
            const parsed = JSON.parse(booksCatalogJson);
            if (!Array.isArray(parsed.books)) {
                throw new Error('JSON must contain a "books" array.');
            }
            await setDoc(doc(db, 'booksConfig', 'catalog'), {
                ...parsed,
                catalogVersion: Number(parsed.catalogVersion || 1),
                updatedAt: serverTimestamp(),
            });
            setMessage('Published booksConfig/catalog to Firestore!');
        } catch (err) {
            setMessage(`Publish failed: ${err.message}`);
        } finally {
            setBooksCatalogLoading(false);
        }
    };

    const loadPendingPrayers = async () => {
        try {
            const q = query(collection(db, 'prayer_requests'), where('status', '==', 'pending'), limit(50));
            const snap = await getDocs(q);
            setPendingPrayers(snap.docs.map(d => ({ id: d.id, ...d.data() })));
        } catch (err) {
            setMessage(`Error loading prayers: ${err.message}`);
        }
    };

    useEffect(() => {
        if (activeTab === 'prayer' && user) loadPendingPrayers();
    }, [activeTab, user]);



    useEffect(() => {
        const currentUser = getCurrentUser();
        if (currentUser) setUser(currentUser);
    }, []);

    useEffect(() => {
        if (activeTab === 'tagger') {
            setTaggerSongs(taggerBook === 'hymns' ? hymnsData : chorusesData);
            setTaggerSelectedSong(null);
        }
    }, [activeTab, taggerBook]);

    // Load Local JSONs for Editor and Verify
    useEffect(() => {
        if ((activeTab === 'editor' || activeTab === 'verify') && !streamsDataEn) {
            setStreamsDataEn(streamsEnBase);
            setStreamsDataTe(streamsTeBase);
        }
    }, [activeTab]);

    // Update Editor Inputs when Date/Lang changes
    useEffect(() => {
        if (activeTab === 'editor' && streamsDataEn && streamsDataTe) {
            const dateParts = editorDate.split('-'); // YYYY-MM-DD -> [0]YYYY, [1]MM, [2]DD
            const key = `${dateParts[1]}-${dateParts[2]}`; // MM-DD

            const data = editorLang === 'en' ? streamsDataEn : streamsDataTe;
            const entry = data[key];

            if (entry) {
                setEditorTitle(entry.title || '');
                setEditorContent(entry.content || '');
            } else {
                setEditorTitle('');
                setEditorContent('');
            }
        }
    }, [editorDate, editorLang, streamsDataEn, streamsDataTe, activeTab]);

    // Check for existing Streams Sermon when Date/Lang changes (Publish Mode)
    useEffect(() => {
        const checkExistingStreams = async () => {
            if (activeTab === 'streams' && streamsDate && streamsLang) {
                setMessage('Checking for existing devotional...');

                // 1. Try to load from Firestore (Override)
                const { getStreamsSermonFromFirestore, getStreamsSermon } = await import('../services/firebase');
                const remote = await getStreamsSermonFromFirestore(streamsDate, streamsLang);

                if (remote) {
                    setStreamsTitle(remote.title || '');
                    setStreamsContent(remote.content || '');
                    setMessage(`Loaded EXISTING OVERRIDE for ${streamsLang === 'en' ? 'English' : 'Telugu'} devotional from Cloud.`);
                } else {
                    // 2. Fallback to Local JSON (Base)
                    const local = await getStreamsSermon(streamsDate, streamsLang);

                    if (local) {
                        setStreamsTitle(local.title || '');
                        setStreamsContent(local.content || '');
                        setMessage(`Loaded LOCAL BASE for ${streamsLang === 'en' ? 'English' : 'Telugu'} devotional. Editing this will create an override.`);
                    } else {
                        setStreamsTitle('');
                        setStreamsContent('');
                        setMessage('No content found locally or in cloud.');
                    }
                }
            }
        };
        checkExistingStreams();
    }, [streamsDate, streamsLang, activeTab]);

    // ... (keep fetchRecentSongs, handleCategoryChange, handleLogin, handleLogout, handleDeleteSong, handleAddSong)

    const handleCategoryChange = (e) => {
        const newCategory = e.target.value;
        setSongCategory(newCategory);
        const allSongs = getAllSongs();
        const categorySongs = allSongs.filter(s =>
            s.category &&
            s.category.toLowerCase() === newCategory.toLowerCase() &&
            !isNaN(parseInt(s.number))
        );
        if (categorySongs.length > 0) {
            const maxNum = Math.max(...categorySongs.map(s => parseInt(s.number)));
            setSongNumber((maxNum + 1).toString());
        } else {
            setSongNumber('1');
        }
    };



    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            const userCredential = await loginUser(email, password);
            setUser(userCredential.user);
            setMessage('');
        } catch (error) {
            setMessage('Login failed: ' + error.message);
        }
    };

    const handleLogout = async () => {
        await logoutUser();
        setUser(null);
    };



    const handleAddSong = async (e) => {
        e.preventDefault();
        if (!songTitle || !songLyrics || !songCategory) { setMessage('Please fill in Title, Category, and Lyrics.'); return; }
        setIsUploading(true);
        try {
            const safeCategory = songCategory.replace(/\s+/g, '');
            const bookRef = doc(db, 'songbooks', safeCategory);
            const bookDoc = await getDoc(bookRef);
            let songs = bookDoc.exists() ? bookDoc.data().songs || [] : [];
            const safeId = `${safeCategory}-${songNumber}`;

            const newSong = {
                id: safeId,
                title: songTitle,
                number: songNumber,
                category: songCategory,
                lyrics: songLyrics,
                tags: [],
                createdAt: Date.now(),
                deleted: false
            };

            if (songCategory === 'Telugu' && englishLyrics.trim()) {
                newSong.englishLyrics = englishLyrics;
            }
            if (songCategory === 'Choruses' && teluguLyrics.trim()) {
                newSong.teluguLyrics = teluguLyrics;
            }

            songs = songs.filter(s => s.id !== safeId);
            songs.push(newSong);
            const nowTime = Date.now();
            await setDoc(bookRef, { category: songCategory, songs: songs, version: nowTime, updatedAt: serverTimestamp() });
            await setDoc(doc(db, 'system', 'metadata'), { bookVersions: { [safeCategory]: nowTime } }, { merge: true });
            setMessage(`Song "${songTitle}" added successfully!`);
            setSongTitle(''); setSongNumber(''); setSongCategory(''); setSongLyrics(''); setEnglishLyrics(''); setTeluguLyrics('');
        } catch (error) {
            setMessage('Error adding song: ' + error.message);
        } finally {
            setIsUploading(false);
        }
    };

    const handlePublishToCloud = async (e) => {
        if (e) e.preventDefault();
        
        let totalPending = 0;
        Object.keys(pendingEdits).forEach(lang => {
            totalPending += Object.keys(pendingEdits[lang]).length;
        });

        if (totalPending === 0) {
            setMessage('No pending changes to publish. Edit and click "Save Changes (Memory)" first.');
            return;
        }
        setIsUploading(true);
        try {
            await publishMultipleStreams(pendingEdits);
            
            setMessage(`Successfully published ${totalPending} Streams updates to Cloud!`);
            setPendingEdits({});
            localStorage.removeItem('church_admin_streams_pending');
        } catch (error) {
            setMessage('Error posting Streams sermon: ' + error.message);
        } finally {
            setIsUploading(false);
        }
    };

    // Editor Functions
    const handleSaveEditor = () => {
        if (!streamsDataEn || !streamsDataTe) return;

        const dateParts = editorDate.split('-');
        const key = `${dateParts[1]}-${dateParts[2]}`; // MM-DD

        const newData = editorLang === 'en' ? { ...streamsDataEn } : { ...streamsDataTe };

        const entry = {
            title: editorTitle,
            content: editorContent,
            language: editorLang,
            updatedAt: Date.now()
        };

        newData[key] = entry;

        if (editorLang === 'en') setStreamsDataEn(newData);
        else setStreamsDataTe(newData);

        // Save to pending edits
        const updatedPending = { ...pendingEdits };
        if (!updatedPending[editorLang]) updatedPending[editorLang] = {};
        updatedPending[editorLang][key] = entry;
        
        setPendingEdits(updatedPending);
        localStorage.setItem('church_admin_streams_pending', JSON.stringify(updatedPending));

        setMessage(`Saved ${editorLang.toUpperCase()} entry for ${key} to MEMORY.`);
    };

    const handleDownloadJSON = () => {
        const data = editorLang === 'en' ? streamsDataEn : streamsDataTe;
        const filename = editorLang === 'en' ? 'importedStreamsEn.json' : 'importedStreamsTe.json';

        if (!data) return;

        const jsonStr = JSON.stringify(data, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    };



    if (!user) {
        return (
            <div className="min-h-screen bg-bg-dark flex items-center justify-center p-6">
                <div className="card-glass w-full max-w-md p-8">
                    <div className="flex justify-center mb-6">
                        <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center">
                            <Lock className="text-accent-violet" size={32} />
                        </div>
                    </div>
                    <h2 className="text-2xl font-bold text-white text-center mb-6">Admin Access</h2>
                    <form onSubmit={handleLogin} className="space-y-4">
                        <div>
                            <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-violet transition-colors" />
                        </div>
                        <div>
                            <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-violet transition-colors" />
                        </div>
                        {message && <p className="text-red-400 text-sm text-center">{message}</p>}
                        <button type="submit" className="w-full bg-accent-violet hover:bg-accent-violet/90 text-white font-bold py-3 rounded-xl transition-colors">Login</button>
                    </form>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-bg-dark p-6 pb-24" style={{ paddingTop: 'calc(1.5rem + env(safe-area-inset-top, 0px))' }}>
            <header className="flex justify-between items-center mb-8">
                <div className="flex items-center gap-3">
                    {onBack && (
                        <button onClick={onBack} className="p-2 rounded-full bg-white/5 hover:bg-white/10 transition-colors">
                            <ArrowLeft size={20} className="text-white" />
                        </button>
                    )}
                    <h1 className="text-2xl font-bold text-white">Admin Dashboard</h1>
                </div>
                <button onClick={handleLogout} className="p-2 rounded-full bg-white/5 hover:bg-white/10">
                    <LogOut size={20} className="text-red-400" />
                </button>
            </header>

            {message && (
                <div className={`px-4 py-3 rounded-xl mb-6 text-center border ${message.includes('Error') ? 'bg-red-500/20 text-red-300 border-red-500/30' : 'bg-green-500/20 text-green-300 border-green-500/30'}`}>
                    {message}
                </div>
            )}



            {/* Toggle Tabs */}
            <div className="grid grid-cols-3 sm:grid-cols-9 gap-1 bg-white/5 p-1 rounded-xl mb-8">
                <button onClick={() => setActiveTab('song')} className={`py-2 rounded-lg font-medium text-[11px] flex flex-col items-center justify-center gap-1 transition-all ${activeTab === 'song' ? 'bg-accent-violet text-text-on-accent shadow-lg' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
                    <Music size={14} /> Song
                </button>
                <button onClick={() => setActiveTab('editor')} className={`py-2 rounded-lg font-medium text-[11px] flex flex-col items-center justify-center gap-1 transition-all ${activeTab === 'editor' ? 'bg-emerald-600 text-white shadow-lg' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
                    <BookOpen size={14} /> Editor
                </button>
                <button onClick={() => setActiveTab('tagger')} className={`py-2 rounded-lg font-medium text-[11px] flex flex-col items-center justify-center gap-1 transition-all ${activeTab === 'tagger' ? 'bg-fuchsia-600 text-white shadow-lg' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
                    <Bookmark size={14} /> Tagger
                </button>
                <button onClick={() => setActiveTab('prayer')} className={`py-2 rounded-lg font-medium text-[11px] flex flex-col items-center justify-center gap-1 transition-all ${activeTab === 'prayer' ? 'bg-amber-600 text-white shadow-lg' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
                    <Check size={14} /> Prayer
                </button>
                <button onClick={() => setActiveTab('ota')} className={`py-2 rounded-lg font-medium text-[11px] flex flex-col items-center justify-center gap-1 transition-all ${activeTab === 'ota' ? 'bg-sky-600 text-white shadow-lg' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
                    <Layers size={14} /> Mix OTA
                </button>
                <button onClick={() => setActiveTab('bibles')} className={`py-2 rounded-lg font-medium text-[11px] flex flex-col items-center justify-center gap-1 transition-all ${activeTab === 'bibles' ? 'bg-indigo-600 text-white shadow-lg' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
                    <BookOpen size={14} /> Bible OTA
                </button>
                <button onClick={() => setActiveTab('plans')} className={`py-2 rounded-lg font-medium text-[11px] flex flex-col items-center justify-center gap-1 transition-all ${activeTab === 'plans' ? 'bg-lime-700 text-white shadow-lg' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
                    <BookOpen size={14} /> Plans OTA
                </button>
                <button onClick={() => setActiveTab('topics')} className={`py-2 rounded-lg font-medium text-[11px] flex flex-col items-center justify-center gap-1 transition-all ${activeTab === 'topics' ? 'bg-purple-600 text-white shadow-lg' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
                    <Bookmark size={14} /> Topics OTA
                </button>
                <button onClick={() => setActiveTab('books')} className={`py-2 rounded-lg font-medium text-[11px] flex flex-col items-center justify-center gap-1 transition-all ${activeTab === 'books' ? 'bg-amber-700 text-white shadow-lg' : 'text-muted hover:bg-white/5 hover:text-white'}`}>
                    <BookOpen size={14} /> Books OTA
                </button>
            </div>

            {activeTab === 'song' && (
                <form onSubmit={handleAddSong} className="space-y-4">
                    <div className="grid grid-cols-3 gap-4">
                        <div className="col-span-2">
                            <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Title</label>
                            <input type="text" value={songTitle} onChange={(e) => setSongTitle(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-violet" placeholder="Song Title" />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">No.</label>
                            <input type="text" value={songNumber} onChange={(e) => setSongNumber(e.target.value)} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-violet" placeholder="#" />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Category</label>
                        <select value={songCategory} onChange={handleCategoryChange} className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-violet">
                            <option value="" disabled className="bg-bg-dark">Select Category</option>
                            <option value="Hymns" className="bg-bg-dark">Hymns</option>
                            <option value="Supplement" className="bg-bg-dark">Supplement</option>
                            <option value="Telugu" className="bg-bg-dark">Telugu</option>
                            <option value="Choruses" className="bg-bg-dark">Choruses</option>
                            <option value="Christmas Carols" className="bg-bg-dark">Christmas Carols</option>
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">
                            {songCategory === 'Telugu' ? 'Telugu Lyrics' : songCategory === 'Choruses' ? 'English Lyrics' : 'Lyrics'}
                        </label>
                        <textarea value={songLyrics} onChange={(e) => setSongLyrics(e.target.value)} className="w-full h-64 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-violet font-serif leading-relaxed" placeholder="Paste main lyrics here..." />
                    </div>
                    {songCategory === 'Telugu' && (
                        <div>
                            <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">English Lyrics</label>
                            <textarea value={englishLyrics} onChange={(e) => setEnglishLyrics(e.target.value)} className="w-full h-64 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-violet font-serif leading-relaxed" placeholder="Paste English lyrics here..." />
                        </div>
                    )}
                    {songCategory === 'Choruses' && (
                        <div>
                            <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Telugu Lyrics</label>
                            <textarea value={teluguLyrics} onChange={(e) => setTeluguLyrics(e.target.value)} className="w-full h-64 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent-violet font-serif leading-relaxed" placeholder="Paste Telugu lyrics here..." />
                        </div>
                    )}
                    <button
                        type="submit"
                        disabled={isUploading}
                        className={`w-full font-bold py-4 rounded-xl flex items-center justify-center gap-2 transition-all ${isUploading
                            ? 'bg-white/10 text-white/50 cursor-not-allowed'
                            : 'bg-accent-violet hover:bg-accent-violet/90 text-white shadow-lg shadow-accent-violet/20'
                            }`}
                    >
                        {isUploading ? (
                            <>
                                <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                                Uploading to Cloud...
                            </>
                        ) : (
                            <>
                                <Plus size={20} /> Add Song to Cloud
                            </>
                        )}
                    </button>
                </form>
            )}



            {activeTab === 'editor' && (
                <div className="space-y-4">
                    <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl mb-4">
                        <p className="text-sm text-emerald-300">
                            <strong>Manual Editor Mode</strong>: Use this to fix mistakes in the bulk content.
                            Changes are saved to memory until you click <strong>Download JSON</strong>.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Date (to Edit)</label>
                            <input
                                type="date"
                                value={editorDate}
                                onChange={(e) => setEditorDate(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-emerald-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Language</label>
                            <select
                                value={editorLang}
                                onChange={(e) => setEditorLang(e.target.value)}
                                className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-emerald-500"
                            >
                                <option value="en" className="bg-bg-dark">English</option>
                                <option value="te" className="bg-bg-dark">Telugu</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Title</label>
                        <input
                            type="text"
                            value={editorTitle}
                            onChange={(e) => setEditorTitle(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-emerald-500"
                            placeholder="Devotional Title"
                        />
                    </div>

                    <div className="flex flex-col gap-8">
                        {/* Editor Column */}
                        <div className="flex flex-col">
                            <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Editor (Markdown/HTML)</label>
                            <div className="flex gap-2 mb-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        const textarea = document.getElementById('streams-editor-content');
                                        if (!textarea) return;
                                        const start = textarea.selectionStart;
                                        const end = textarea.selectionEnd;
                                        if (start === end) return;

                                        const selectedText = editorContent.substring(start, end);
                                        const newText = editorContent.substring(0, start) + `<i>${selectedText}</i>` + editorContent.substring(end);
                                        setEditorContent(newText);
                                    }}
                                    className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold text-white transition-colors border border-white/10"
                                >
                                    <Italic size={14} className="inline mr-1" /> Italic
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        const textarea = document.getElementById('streams-editor-content');
                                        if (!textarea) return;
                                        const start = textarea.selectionStart;
                                        const end = textarea.selectionEnd;
                                        if (start === end) return;

                                        const selectedText = editorContent.substring(start, end);
                                        const newText = editorContent.substring(0, start) + `<center>${selectedText}</center>` + editorContent.substring(end);
                                        setEditorContent(newText);
                                    }}
                                    className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold text-white transition-colors border border-white/10"
                                >
                                    <AlignCenter size={14} className="inline mr-1" /> Center Selection
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (!window.confirm('Auto-format this text? This will join split lines and remove hyphens.')) return;

                                        let text = editorContent;
                                        text = text.replace(/\n\s*\n/g, '__PARAGRAPH__');
                                        text = text.replace(/-\s*\n\s*/g, '');
                                        text = text.replace(/\n/g, ' ');
                                        text = text.replace(/__PARAGRAPH__/g, '\n\n');
                                        text = text.replace(/  +/g, ' ');
                                        setEditorContent(text.trim());
                                    }}
                                    className="px-3 py-1 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-bold text-white transition-colors border border-white/10"
                                >
                                    <Sun size={14} className="inline mr-1" /> Clean PDF Text
                                </button>
                            </div>
                            <textarea
                                id="streams-editor-content"
                                value={editorContent}
                                onChange={(e) => setEditorContent(e.target.value)}
                                className="w-full h-96 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-emerald-500 font-serif leading-relaxed text-sm resize-y"
                                placeholder="Devotional Content..."
                            />
                        </div>

                        {/* Preview Column */}
                        <div className="flex flex-col">
                            <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Live Preview (How it looks in App)</label>
                            <div className="bg-[#1a1200] border border-white/10 rounded-xl p-6 shadow-inner min-h-[300px]">
                                <h2 className="text-2xl font-bold text-white mb-2 font-serif">{editorTitle || 'Title Preview'}</h2>
                                <p className="text-sm text-yellow-500 font-medium mb-6 uppercase tracking-wider">
                                    {new Date(editorDate).toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}
                                </p>
                                <div className="prose prose-invert prose-p:text-white/80 prose-headings:text-white">
                                    <div className="whitespace-pre-wrap break-words leading-relaxed font-serif text-lg text-white/90 text-justify hyphens-auto" lang={editorLang}>
                                        {editorContent ? (
                                            editorContent.split(/<center>(.*?)<\/center>/gs).map((part, index) => {
                                                const renderItalic = (text) => text.split(/<i>(.*?)<\/i>/gs).map((sub, i) => i % 2 === 1 ? <i key={i} className="text-white font-serif">{sub}</i> : sub);

                                                if (index % 2 === 1) {
                                                    let contentToRender = part.trim();
                                                    let extractedAuthor = null;

                                                    const standaloneMatch = contentToRender.match(/\n\s*([—\-]\s*[^<\n]+)(<\/i>)?\s*$/);
                                                    if (standaloneMatch) {
                                                        extractedAuthor = standaloneMatch[1];
                                                        contentToRender = contentToRender.substring(0, standaloneMatch.index) + (standaloneMatch[2] || '');
                                                    } else {
                                                        const inlineMatch = contentToRender.match(/([.!”?])\s+([—\-]\s*[^<\n]+)(<\/i>)?\s*$/);
                                                        if (inlineMatch) {
                                                            extractedAuthor = inlineMatch[2];
                                                            const replaceStart = inlineMatch.index + inlineMatch[1].length;
                                                            contentToRender = contentToRender.substring(0, replaceStart) + (inlineMatch[3] || '');
                                                        }
                                                    }

                                                    return (
                                                        <div key={index} className="my-2">
                                                            <div className="text-center italic text-white/90">
                                                                {renderItalic(contentToRender)}
                                                            </div>
                                                            {extractedAuthor && (
                                                                <div className="text-right italic font-medium mt-1 text-white/70">
                                                                    {renderItalic(extractedAuthor)}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                }
                                                return (
                                                    <span key={index}>
                                                        {part.trim().split('\n').map((line, lineIndex, arr) => {
                                                            const isAuthor = /^[\s]*[—\-]\s*(.+)$/.test(line);
                                                            if (isAuthor) {
                                                                return (
                                                                    <div key={lineIndex} className="text-right italic font-medium mt-2 text-yellow-500/80">
                                                                        {renderItalic(line)}
                                                                    </div>
                                                                );
                                                            }

                                                            const inlineMatch = line.match(/^(.*[.!”?])\s+([—\-]\s*(?:\S+\s*){1,6})$/);
                                                            if (inlineMatch) {
                                                                const [, mainText, authorText] = inlineMatch;
                                                                return (
                                                                    <span key={lineIndex}>
                                                                        {renderItalic(mainText)}
                                                                        <div className="text-right italic font-medium mt-1 text-yellow-500/80">
                                                                            {renderItalic(authorText)}
                                                                        </div>
                                                                    </span>
                                                                );
                                                            }

                                                            return (
                                                                <span key={lineIndex}>
                                                                    {renderItalic(line)}
                                                                    {lineIndex < arr.length - 1 ? '\n' : ''}
                                                                </span>
                                                            );
                                                        })}
                                                    </span>
                                                );
                                            })
                                        ) : (
                                            <span className="text-white/30 italic">Start typing to see preview...</span>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col gap-4">
                        <button
                            onClick={handlePublishToCloud}
                            disabled={isUploading}
                            className={`w-full font-bold py-4 rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all ${isUploading ? 'bg-white/10 text-white/50 cursor-not-allowed' : 'bg-accent-blue hover:bg-accent-blue/80 text-white shadow-accent-blue/20'}`}
                        >
                            {isUploading ? (
                                <>
                                    <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                                    Publishing to Cloud...
                                </>
                            ) : (
                                <>
                                    <Upload size={20} /> 
                                    Publish to Cloud ({Object.keys(pendingEdits).reduce((sum, lang) => sum + Object.keys(pendingEdits[lang]).length, 0)} Pending)
                                </>
                            )}
                        </button>
                        <div className="flex gap-4">
                            <button
                                onClick={handleSaveEditor}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-4 rounded-xl shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2"
                            >
                                <BookOpen size={20} /> Save Changes (Memory)
                            </button>
                            <button
                                onClick={handleDownloadJSON}
                                className="flex-1 bg-white/10 hover:bg-white/20 text-white font-bold py-4 rounded-xl border border-white/10 flex items-center justify-center gap-2"
                            >
                                <Sun size={20} /> Download JSON
                            </button>
                        </div>
                    </div>
                </div>
            )}



            {activeTab === 'tagger' && (
                <div className="space-y-4">
                    <div className="bg-fuchsia-500/10 border border-fuchsia-500/20 p-4 rounded-xl mb-4">
                        <p className="text-sm text-fuchsia-300">
                            <strong>Chorus Tagger Mode</strong>: Manually tag choruses in song books.
                            Click a stanza to toggle the [Chorus] tag. Click Download JSON to save.
                        </p>
                    </div>

                    <div className="flex gap-4 mb-4">
                        <select
                            value={taggerBook}
                            onChange={(e) => setTaggerBook(e.target.value)}
                            className="w-1/3 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-fuchsia-500"
                        >
                            <option value="hymns" className="bg-bg-dark">Hymns (hymns.json)</option>
                            <option value="choruses" className="bg-bg-dark">Choruses (choruses.json)</option>
                        </select>
                        <input
                            type="text"
                            placeholder="Search songs..."
                            value={taggerSearchQuery}
                            onChange={(e) => setTaggerSearchQuery(e.target.value)}
                            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-fuchsia-500"
                        />
                    </div>

                    <div className="grid grid-cols-3 gap-6">
                        {/* Song List */}
                        <div className="col-span-1 bg-white/5 border border-white/10 rounded-xl max-h-[60vh] overflow-y-auto custom-scrollbar flex flex-col">
                            {taggerSongs
                                .filter(s => (s.title + s.number).toLowerCase().includes(taggerSearchQuery.toLowerCase()))
                                .map(song => (
                                    <button
                                        key={song.songNumber || song.title}
                                        onClick={() => setTaggerSelectedSong(song)}
                                        className={`p-3 text-left border-b border-white/5 hover:bg-white/10 transition-colors ${taggerSelectedSong?.songNumber === song.songNumber ? 'bg-fuchsia-500/20 border-l-4 border-l-fuchsia-500' : ''}`}
                                    >
                                        <div className="font-bold text-white/90 text-sm">{song.songNumber}. {song.title}</div>
                                    </button>
                                ))
                            }
                        </div>

                        {/* Tagger Area */}
                        <div className="col-span-2 bg-[#1a1200] border border-white/10 rounded-xl p-6 shadow-inner max-h-[60vh] overflow-y-auto custom-scrollbar">
                            {!taggerSelectedSong ? (
                                <div className="text-white/30 italic flex items-center justify-center h-full">Select a song from the list to tag</div>
                            ) : (
                                <div>
                                    <h2 className="text-2xl font-bold text-white mb-6 font-serif">{taggerSelectedSong.title}</h2>
                                    <div className="space-y-4">
                                        {taggerSelectedSong.lyrics && typeof taggerSelectedSong.lyrics === 'string' && 
                                            taggerSelectedSong.lyrics.split(/\n\s*\n/).map((stanza, idx) => {
                                                let isChorus = stanza.trim().startsWith('[Chorus]');
                                                let displayStanza = stanza.trim();
                                                if (isChorus) displayStanza = displayStanza.replace(/^\[Chorus\]\n?/i, '').trim();

                                                return (
                                                    <div
                                                        key={idx}
                                                        onClick={() => {
                                                            const newSongs = [...taggerSongs];
                                                            const songIdx = newSongs.findIndex(s => s.songNumber === taggerSelectedSong.songNumber && s.title === taggerSelectedSong.title);
                                                            if (songIdx !== -1) {
                                                                const stanzas = newSongs[songIdx].lyrics.split(/\n\s*\n/);
                                                                let currentStanza = stanzas[idx].trim();
                                                                if (currentStanza.startsWith('[Chorus]')) {
                                                                    stanzas[idx] = currentStanza.replace(/^\[Chorus\]\n?/i, '').trim();
                                                                } else {
                                                                    stanzas[idx] = '[Chorus]\n' + currentStanza;
                                                                }
                                                                newSongs[songIdx].lyrics = stanzas.join('\n\n');
                                                                setTaggerSongs(newSongs);
                                                                setTaggerSelectedSong({...newSongs[songIdx]});
                                                            }
                                                        }}
                                                        className={`p-4 rounded-xl cursor-pointer transition-all border ${isChorus ? 'bg-fuchsia-500/10 border-fuchsia-500/30 pl-8' : 'bg-white/5 border-transparent hover:border-white/20'}`}
                                                    >
                                                        {isChorus && <div className="text-[10px] uppercase tracking-[0.2em] font-bold text-fuchsia-400 mb-2">Chorus</div>}
                                                        <div className={`whitespace-pre-wrap text-lg font-serif ${isChorus ? 'text-white italic' : 'text-white/80'}`}>
                                                            {displayStanza}
                                                        </div>
                                                    </div>
                                                );
                                            })
                                        }
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    <div className="flex justify-end gap-4 mt-4">
                        <button
                            onClick={() => {
                                const filename = taggerBook === 'hymns' ? 'hymns.json' : 'choruses.json';
                                const jsonStr = JSON.stringify(taggerSongs, null, 2);
                                const blob = new Blob([jsonStr], { type: 'application/json' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = filename;
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                                URL.revokeObjectURL(url);
                            }}
                            className="bg-fuchsia-600 hover:bg-fuchsia-700 text-white font-bold py-3 px-6 rounded-xl shadow-lg shadow-fuchsia-600/20 flex items-center gap-2"
                        >
                            <Download size={20} /> Download JSON
                        </button>
                    </div>
                </div>
            )}

            {activeTab === 'prayer' && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <h2 className="text-lg font-bold text-white">Pending Prayer Moderation</h2>
                        <button onClick={loadPendingPrayers} className="px-3 py-1.5 rounded-lg bg-white/10 text-xs text-white font-bold">
                            Refresh
                        </button>
                    </div>
                    {pendingPrayers.length === 0 ? (
                        <div className="bg-white/5 border border-white/10 rounded-xl p-6 text-center text-white/50 text-sm">
                            No pending prayer requests right now.
                        </div>
                    ) : (
                        pendingPrayers.map((p) => (
                            <div key={p.id} className="bg-white/5 border border-white/10 rounded-xl p-4 space-y-3">
                                <div className="flex items-center justify-between text-xs text-white/70">
                                    <span className="font-bold text-white">{p.authorName}</span>
                                    <span>{p.category}</span>
                                </div>
                                <p className="text-sm text-white/90">{p.requestText}</p>
                                <div className="flex gap-2">
                                    <button
                                        onClick={async () => {
                                            await updateDoc(doc(db, 'prayer_requests', p.id), { status: 'approved' });
                                            setPendingPrayers(prev => prev.filter(x => x.id !== p.id));
                                            setMessage('Prayer approved for community wall');
                                        }}
                                        className="flex-1 py-2 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                                    >
                                        Approve
                                    </button>
                                    <button
                                        onClick={async () => {
                                            await deleteDoc(doc(db, 'prayer_requests', p.id));
                                            setPendingPrayers(prev => prev.filter(x => x.id !== p.id));
                                            setMessage('Prayer removed');
                                        }}
                                        className="px-4 py-2 rounded-lg bg-rose-600/80 text-white text-xs font-bold"
                                    >
                                        Reject
                                    </button>
                                </div>
                            </div>
                        ))
                    )}
                </div>
            )}

            {activeTab === 'ota' && (
                <form
                    onSubmit={async (e) => {
                        e.preventDefault();
                        if (!mixTitle.trim()) return;
                        try {
                            const id = mixTitle.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-');
                            await setDoc(doc(db, 'audio_curated_playlists', id), {
                                id,
                                title: mixTitle.trim(),
                                subtitle: mixSubtitle.trim() || 'Curated OTA Mix',
                                kind: 'curated',
                                trackIds: mixTrackIds.split(',').map(s => s.trim()).filter(Boolean),
                                isPublic: true,
                                updatedAt: serverTimestamp(),
                            });
                            setMessage(`Published "${mixTitle.trim()}" OTA mix!`);
                            setMixTitle('');
                            setMixSubtitle('');
                        } catch (err) {
                            setMessage(`Error: ${err.message}`);
                        }
                    }}
                    className="space-y-4"
                >
                    <h2 className="text-lg font-bold text-white">Publish OTA Audio Mix</h2>
                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Mix Title</label>
                        <input
                            type="text"
                            value={mixTitle}
                            onChange={(e) => setMixTitle(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                            placeholder="Sunday Evening Worship"
                            required
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Subtitle</label>
                        <input
                            type="text"
                            value={mixSubtitle}
                            onChange={(e) => setMixSubtitle(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white"
                            placeholder="Quiet contemplation & hymns"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">Track IDs (comma separated)</label>
                        <input
                            type="text"
                            value={mixTrackIds}
                            onChange={(e) => setMixTrackIds(e.target.value)}
                            className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3 text-white font-mono text-xs"
                        />
                    </div>
                    <button type="submit" className="w-full py-3 rounded-xl bg-sky-600 text-white font-bold text-sm">
                        Publish Curated Mix OTA
                    </button>
                </form>
            )}

            {activeTab === 'bibles' && (
                <form onSubmit={handlePublishBibleCatalog} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-bold text-white">Bible Catalog (Firestore)</h2>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={loadCurrentBibleCatalog}
                                disabled={bibleCatalogLoading}
                                className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-bold text-white"
                            >
                                Load Existing
                            </button>
                            <label className="px-3 py-1.5 rounded-lg bg-indigo-600/30 border border-indigo-400/40 text-xs font-bold text-indigo-200 cursor-pointer">
                                Import Seed JSON
                                <input
                                    type="file"
                                    accept=".json,application/json"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        const reader = new FileReader();
                                        reader.onload = () => {
                                            setBibleCatalogJson(String(reader.result || ''));
                                            setMessage(`Loaded ${file.name} — verify R2 URLs & click Publish.`);
                                        };
                                        reader.readAsText(file);
                                    }}
                                />
                            </label>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <input
                            type="url"
                            value={bibleR2UrlInput}
                            onChange={(e) => setBibleR2UrlInput(e.target.value)}
                            placeholder="https://pub-xxxx.r2.dev"
                            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                        />
                        <button
                            type="button"
                            onClick={handleApplyR2BaseToCatalog}
                            className="px-3 py-2 rounded-xl bg-white/10 text-xs font-bold text-white shrink-0"
                        >
                            Apply R2 URL
                        </button>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">
                            bibleConfig/catalog JSON
                        </label>
                        <textarea
                            rows={12}
                            value={bibleCatalogJson}
                            onChange={(e) => setBibleCatalogJson(e.target.value)}
                            placeholder="Import ../BibleBuild/r2/catalog-seed.json or click Load Existing"
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white font-mono text-xs focus:outline-none focus:border-indigo-400"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={bibleCatalogLoading || !bibleCatalogJson.trim()}
                        className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold text-sm"
                    >
                        {bibleCatalogLoading ? 'Publishing...' : 'Publish bibleConfig/catalog'}
                    </button>
                </form>
            )}

            {activeTab === 'plans' && (
                <form onSubmit={handlePublishPlansCatalog} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-bold text-white">Reading Plans Catalog (Firestore)</h2>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={loadCurrentPlansCatalog}
                                disabled={plansCatalogLoading}
                                className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-bold text-white"
                            >
                                Load Existing
                            </button>
                            <label className="px-3 py-1.5 rounded-lg bg-lime-700/35 border border-lime-500/40 text-xs font-bold text-lime-200 cursor-pointer">
                                Import Seed JSON
                                <input
                                    type="file"
                                    accept=".json,application/json"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        const reader = new FileReader();
                                        reader.onload = () => {
                                            setPlansCatalogJson(String(reader.result || ''));
                                            setMessage(`Loaded ${file.name} — verify R2 URLs & click Publish.`);
                                        };
                                        reader.readAsText(file);
                                    }}
                                />
                            </label>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <input
                            type="url"
                            value={plansR2UrlInput}
                            onChange={(e) => setPlansR2UrlInput(e.target.value)}
                            placeholder="https://pub-xxxx.r2.dev"
                            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                        />
                        <button
                            type="button"
                            onClick={handleApplyR2BaseToPlansCatalog}
                            className="px-3 py-2 rounded-xl bg-white/10 text-xs font-bold text-white shrink-0"
                        >
                            Apply R2 URL
                        </button>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">
                            plansConfig/catalog JSON
                        </label>
                        <textarea
                            rows={12}
                            value={plansCatalogJson}
                            onChange={(e) => setPlansCatalogJson(e.target.value)}
                            placeholder="Import ../PlansBuild/r2/plans-catalog-seed.json or click Load Existing"
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white font-mono text-xs focus:outline-none focus:border-lime-400"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={plansCatalogLoading || !plansCatalogJson.trim()}
                        className="w-full py-3 rounded-xl bg-lime-700 hover:bg-lime-600 disabled:opacity-50 text-white font-bold text-sm"
                    >
                        {plansCatalogLoading ? 'Publishing...' : 'Publish plansConfig/catalog'}
                    </button>
                </form>
            )}

            {activeTab === 'topics' && (
                <form onSubmit={handlePublishTopicsCatalog} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-bold text-white">Bible Topics Catalog (Firestore)</h2>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={loadCurrentTopicsCatalog}
                                disabled={topicsCatalogLoading}
                                className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-bold text-white"
                            >
                                Load Existing
                            </button>
                            <label className="px-3 py-1.5 rounded-lg bg-purple-600/35 border border-purple-400/40 text-xs font-bold text-purple-200 cursor-pointer">
                                Import Seed JSON
                                <input
                                    type="file"
                                    accept=".json,application/json"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        const reader = new FileReader();
                                        reader.onload = () => {
                                            setTopicsCatalogJson(String(reader.result || ''));
                                            setMessage(`Loaded ${file.name} — verify R2 URLs & click Publish.`);
                                        };
                                        reader.readAsText(file);
                                    }}
                                />
                            </label>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <input
                            type="url"
                            value={topicsR2UrlInput}
                            onChange={(e) => setTopicsR2UrlInput(e.target.value)}
                            placeholder="https://pub-xxxx.r2.dev"
                            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                        />
                        <button
                            type="button"
                            onClick={handleApplyR2BaseToTopicsCatalog}
                            className="px-3 py-2 rounded-xl bg-white/10 text-xs font-bold text-white shrink-0"
                        >
                            Apply R2 URL
                        </button>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">
                            topicsConfig/catalog JSON
                        </label>
                        <textarea
                            rows={12}
                            value={topicsCatalogJson}
                            onChange={(e) => setTopicsCatalogJson(e.target.value)}
                            placeholder="Import ../TopicsBuild/r2/topics-catalog-seed.json or click Load Existing"
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white font-mono text-xs focus:outline-none focus:border-purple-400"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={topicsCatalogLoading || !topicsCatalogJson.trim()}
                        className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold text-sm"
                    >
                        {topicsCatalogLoading ? 'Publishing...' : 'Publish topicsConfig/catalog'}
                    </button>
                </form>
            )}

            {activeTab === 'books' && (
                <form onSubmit={handlePublishBooksCatalog} className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-lg font-bold text-white">Literature Books Catalog (Firestore)</h2>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={loadCurrentBooksCatalog}
                                disabled={booksCatalogLoading}
                                className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-bold text-white"
                            >
                                Load Existing
                            </button>
                            <label className="px-3 py-1.5 rounded-lg bg-amber-700/35 border border-amber-500/40 text-xs font-bold text-amber-200 cursor-pointer">
                                Import Seed JSON
                                <input
                                    type="file"
                                    accept=".json,application/json"
                                    className="hidden"
                                    onChange={(e) => {
                                        const file = e.target.files?.[0];
                                        if (!file) return;
                                        const reader = new FileReader();
                                        reader.onload = () => {
                                            setBooksCatalogJson(String(reader.result || ''));
                                            setMessage(`Loaded ${file.name} — verify R2 URLs & click Publish.`);
                                        };
                                        reader.readAsText(file);
                                    }}
                                />
                            </label>
                        </div>
                    </div>

                    <div className="flex gap-2">
                        <input
                            type="url"
                            value={booksR2UrlInput}
                            onChange={(e) => setBooksR2UrlInput(e.target.value)}
                            placeholder="https://pub-xxxx.r2.dev"
                            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white"
                        />
                        <button
                            type="button"
                            onClick={handleApplyR2BaseToBooksCatalog}
                            className="px-3 py-2 rounded-xl bg-white/10 text-xs font-bold text-white shrink-0"
                        >
                            Apply R2 URL
                        </button>
                    </div>

                    <div>
                        <label className="block text-xs font-bold text-muted uppercase tracking-wider mb-2">
                            booksConfig/catalog JSON
                        </label>
                        <textarea
                            rows={12}
                            value={booksCatalogJson}
                            onChange={(e) => setBooksCatalogJson(e.target.value)}
                            placeholder="Import ../LiteratureBuild/r2/books-catalog-seed.json or click Load Existing"
                            className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white font-mono text-xs focus:outline-none focus:border-amber-400"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={booksCatalogLoading || !booksCatalogJson.trim()}
                        className="w-full py-3 rounded-xl bg-amber-700 hover:bg-amber-600 disabled:opacity-50 text-white font-bold text-sm"
                    >
                        {booksCatalogLoading ? 'Publishing...' : 'Publish booksConfig/catalog'}
                    </button>
                </form>
            )}

        </div >
    );
};

export default Admin;
