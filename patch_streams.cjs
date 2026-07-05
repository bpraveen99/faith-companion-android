const fs = require('fs');

// 1. Patch Admin.jsx
let adminStr = fs.readFileSync('src/pages/Admin.jsx', 'utf8');

// Add pendingEdits state
adminStr = adminStr.replace(
    /const \[streamsDataTe, setStreamsDataTe\] = useState\(null\);/,
    `const [streamsDataTe, setStreamsDataTe] = useState(null);
    const [pendingEdits, setPendingEdits] = useState({});

    useEffect(() => {
        const stored = localStorage.getItem('church_admin_streams_pending');
        if (stored) {
            try {
                setPendingEdits(JSON.parse(stored));
            } catch (e) {}
        }
    }, []);`
);

// Update publish logic
adminStr = adminStr.replace(
    /const handlePublishToCloud = async \(e\) => \{[\s\S]*?catch \(error\) \{[\s\S]*?setMessage\('Error posting Streams sermon: ' \+ error\.message\);\s*\}\s*\};/,
    `const handlePublishToCloud = async (e) => {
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
            
            setMessage(\`Successfully published \${totalPending} Streams updates to Cloud!\`);
            setPendingEdits({});
            localStorage.removeItem('church_admin_streams_pending');
        } catch (error) {
            setMessage('Error posting Streams sermon: ' + error.message);
        } finally {
            setIsUploading(false);
        }
    };`
);

// Update handleSaveEditor
adminStr = adminStr.replace(
    /newData\[key\] = \{\s*title: editorTitle,\s*content: editorContent,\s*language: editorLang,\s*updatedAt: Date\.now\(\)\s*\};[\s\S]*?if \(editorLang === 'en'\) setStreamsDataEn\(newData\);\s*else setStreamsDataTe\(newData\);\s*setMessage\(`Saved \$\{editorLang\.toUpperCase\(\)\} entry for \$\{key\} to MEMORY\.`\);\s*\};/,
    `const entry = {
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

        setMessage(\`Saved \${editorLang.toUpperCase()} entry for \${key} to MEMORY.\`);
    };`
);

// Update button UI
adminStr = adminStr.replace(
    /<button\s*onClick=\{handlePublishToCloud\}\s*className="w-full bg-accent-blue hover:bg-accent-blue\/80 text-white font-bold py-4 rounded-xl shadow-lg shadow-accent-blue\/20 flex items-center justify-center gap-2"\s*>\s*<Upload size=\{20\} \/> Publish to Cloud\s*<\/button>/,
    `<button
                            onClick={handlePublishToCloud}
                            disabled={isUploading}
                            className={\`w-full font-bold py-4 rounded-xl shadow-lg flex items-center justify-center gap-2 transition-all \${isUploading ? 'bg-white/10 text-white/50 cursor-not-allowed' : 'bg-accent-blue hover:bg-accent-blue/80 text-white shadow-accent-blue/20'}\`}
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
                        </button>`
);

fs.writeFileSync('src/pages/Admin.jsx', adminStr, 'utf8');

// 2. Patch firebase.js
let fbStr = fs.readFileSync('src/services/firebase.js', 'utf8');
fbStr = fbStr.replace(
    /export const getStreamsSermonFromFirestore = async \(dateStr, language = 'en'\) => \{[\s\S]*?return null;\s*\}\s*\};/,
    `export const getStreamsSermonFromFirestore = async (dateStr, language = 'en') => {
    try {
        const parts = dateStr.split('-');
        let mm_dd = dateStr;
        if (parts.length === 3) {
            mm_dd = \`\${parts[1]}-\${parts[2]}\`;
        }

        const docRef = doc(db, 'streams_in_the_desert', 'overrides');
        const docSnap = await getDoc(docRef);

        if (docSnap.exists()) {
            const data = docSnap.data();
            if (data[language] && data[language][mm_dd]) {
                return { id: \`\${mm_dd}_\${language}\`, ...data[language][mm_dd] };
            }
        }
        return null;
    } catch (error) {
        console.error("Error fetching Streams sermon:", error);
        return null;
    }
};`
);

fbStr = fbStr.replace(
    /export const addStreamsSermon = async \(data\) => \{[\s\S]*?throw error;\s*\}\s*\};/,
    `export const publishMultipleStreams = async (pendingEdits) => {
    try {
        const updates = { updatedAt: serverTimestamp() };
        
        for (const lang in pendingEdits) {
            for (const dateId in pendingEdits[lang]) {
                updates[\`\${lang}.\${dateId}\`] = pendingEdits[lang][dateId];
            }
        }
        
        await setDoc(doc(db, 'streams_in_the_desert', 'overrides'), updates, { merge: true });
        
        await setDoc(doc(db, 'system', 'metadata'), { 
            bookVersions: { streams_in_the_desert: Date.now() } 
        }, { merge: true });

        return { success: true };
    } catch (error) {
        console.error("Error publishing multiple streams:", error);
        throw error;
    }
};`
);
fs.writeFileSync('src/services/firebase.js', fbStr, 'utf8');

// 3. Patch sermonSync.js
let syncStr = fs.readFileSync('src/services/sermonSync.js', 'utf8');
syncStr = syncStr.replace(
    /import \{ collection, getDocs, query, where, Timestamp \} from 'firebase\/firestore';/,
    `import { doc, getDoc } from 'firebase/firestore';`
);

syncStr = syncStr.replace(
    /export const syncOfflineSermons = async \(\) => \{[\s\S]*?\}\s*\};/,
    `export const syncOfflineSermons = async () => {
    try {
        console.log("Starting Sermon Sync...");
        const docRef = doc(db, 'streams_in_the_desert', 'overrides');
        const docSnap = await getDoc(docRef);

        if (!docSnap.exists()) {
            console.log("No sermon overrides found in cloud.");
            return { success: true, count: 0 };
        }

        const data = docSnap.data();
        let count = 0;

        ['en', 'te'].forEach(lang => {
            if (data[lang]) {
                for (const [dateId, sermonData] of Object.entries(data[lang])) {
                    const storageKey = \`streams_\${dateId}_\${lang}\`;
                    localStorage.setItem(storageKey, JSON.stringify({
                        title: sermonData.title,
                        content: sermonData.content,
                        updatedAt: sermonData.updatedAt || Date.now()
                    }));
                    count++;
                }
            }
        });

        localStorage.setItem(SYNC_KEY, Date.now().toString());

        console.log(\`Synced \${count} sermon overrides.\`);
        return { success: true, count };
    } catch (error) {
        console.error("Sermon Sync Failed:", error);
        return { success: false, error: error.message };
    }
};`
);
fs.writeFileSync('src/services/sermonSync.js', syncStr, 'utf8');
console.log("Done");
