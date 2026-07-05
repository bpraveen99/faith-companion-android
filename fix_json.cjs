const fs = require('fs');
const path = require('path');

const files = ['importedStreamsEn.json', 'importedStreamsTe.json'];
const dataPath = path.join(__dirname, 'src', 'data');

files.forEach(file => {
    const filePath = path.join(dataPath, file);
    const backupPath = path.join(dataPath, file + '.bak');
    
    // Backup
    if (!fs.existsSync(backupPath)) {
        fs.copyFileSync(filePath, backupPath);
    }
    
    let data = require(filePath);
    let changed = false;
    
    for (let key in data) {
        let content = data[key].content;
        if (!content) continue;
        
        let newContent = content;
        
        // Remove extra spaces/newlines before and after center tags
        newContent = newContent.replace(/\s*<center>/g, '\n<center>');
        newContent = newContent.replace(/<\/center>\s*/g, '</center>\n');
        
        // Extract author from inside <center>
        newContent = newContent.replace(/<center>(.*?)<\/center>/gs, (match, inner) => {
            let extractedAuthor = null;
            let innerTrimmed = inner.trim();
            
            const standaloneMatch = innerTrimmed.match(/\n\s*([—\-]\s*[^<\n]+)(<\/i>)?\s*$/);
            if (standaloneMatch) {
                extractedAuthor = standaloneMatch[1];
                innerTrimmed = innerTrimmed.substring(0, standaloneMatch.index) + (standaloneMatch[2] || '');
            } else {
                const inlineMatch = innerTrimmed.match(/([.!”?])\s+([—\-]\s*[^<\n]+)(<\/i>)?\s*$/);
                if (inlineMatch) {
                    extractedAuthor = inlineMatch[2];
                    const replaceStart = inlineMatch.index + inlineMatch[1].length;
                    innerTrimmed = innerTrimmed.substring(0, replaceStart) + (inlineMatch[3] || '');
                }
            }
            
            if (extractedAuthor) {
                return '<center>' + innerTrimmed + '</center>\n' + extractedAuthor;
            }
            return match;
        });
        
        // Clean up multiple newlines again
        newContent = newContent.replace(/\n{3,}/g, '\n\n');
        newContent = newContent.trim();
        
        if (content !== newContent) {
            data[key].content = newContent;
            changed = true;
        }
    }
    
    if (changed) {
        fs.writeFileSync(filePath, JSON.stringify(data, null, 4));
        console.log('Fixed', file);
    } else {
        console.log('No changes needed for', file);
    }
});
