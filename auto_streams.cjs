const fs = require('fs');

// 1. Patch Home.jsx to remove Streams update badge
let homeStr = fs.readFileSync('src/pages/Home.jsx', 'utf8');
homeStr = homeStr.replace(
    /\{bookUpdates\['streams_in_the_desert'\] && \([\s\S]*?<Download size=\{10\} \/> Update\s*<\/div>\s*\)\}/,
    ''
);
fs.writeFileSync('src/pages/Home.jsx', homeStr, 'utf8');

// 2. Patch sync.js to automatically sync Streams updates
let syncStr = fs.readFileSync('src/services/sync.js', 'utf8');

// The original loop in sync.js:
/*
        // Compare cloud versions with local versions
        Object.keys(metadata.bookVersions).forEach(bookId => {
            const cloudVersion = metadata.bookVersions[bookId];
            const localVer = localVersions[bookId] || 0;
            if (cloudVersion > localVer) {
                if (!updateFlags[bookId]) {
                    updateFlags[bookId] = true;
                    changed = true;
                }
            }
        });
*/

const newLoop = `        // Compare cloud versions with local versions
        for (const bookId of Object.keys(metadata.bookVersions)) {
            const cloudVersion = metadata.bookVersions[bookId];
            const localVer = localVersions[bookId] || 0;
            if (cloudVersion > localVer) {
                if (bookId === 'streams_in_the_desert') {
                    // Auto-sync in background without bothering the user
                    await syncStreamsUpdate();
                } else {
                    if (!updateFlags[bookId]) {
                        updateFlags[bookId] = true;
                        changed = true;
                    }
                }
            }
        }`;

syncStr = syncStr.replace(
    /\/\/ Compare cloud versions with local versions\s*Object\.keys\(metadata\.bookVersions\)\.forEach\(bookId => \{[\s\S]*?if \(!updateFlags\[bookId\]\) \{[\s\S]*?changed = true;\s*\}\s*\}\s*\}\);/,
    newLoop
);

fs.writeFileSync('src/services/sync.js', syncStr, 'utf8');
console.log("Auto update enabled");
