import pptxgen from "pptxgenjs";
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { Capacitor } from '@capacitor/core';

import { CATEGORIES } from '../data/categories';

export const exportSongToPPTX = async (song) => {
    let pptx = new pptxgen();

    // 16:9 is standard for modern projectors
    pptx.layout = 'LAYOUT_16x9';

    // Resolve category name
    const categoryName = CATEGORIES.find(c => c.id.toLowerCase() === (song.category || '').toLowerCase())?.name || song.category || "Faith Companion";

    // Define a Master Slide with white background and a subtle footer
    pptx.defineSlideMaster({
        title: "SONG_SLIDE",
        background: { color: "FFFFFF" },
        objects: [
            { 
                text: { 
                    text: song.title, 
                    options: { x: 0.5, y: '90%', w: '90%', h: 0.5, fontSize: 16, color: "777777", align: "right" } 
                } 
            }
        ]
    });

    // --- Title Slide ---
    let titleSlide = pptx.addSlide();
    titleSlide.background = { color: "FFFFFF" };
    titleSlide.addText(song.title, { 
        x: 0.5, y: 0.5, w: '90%', h: '80%', 
        fontSize: 60, color: "000000", align: "center", valign: "middle", bold: true
    });

    // --- Lyric Slides ---
    let lyricsText = "";
    if (typeof song.lyrics === 'string') {
        lyricsText = song.lyrics;
    } else if (typeof song.lyrics === 'object' && song.lyrics !== null) {
        lyricsText = Object.entries(song.lyrics)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([verse, text]) => text)
            .join('\n\n');
    }

    // Split lyrics by double newlines to separate stanzas
    const stanzas = lyricsText.split(/\n\s*\n/).filter(s => s.trim().length > 0);
    
    stanzas.forEach(stanza => {
        let slide = pptx.addSlide({ masterName: "SONG_SLIDE" });
        
        slide.addText(stanza.trim(), {
            x: 0.5, y: 0.5, w: '90%', h: '85%',
            fontSize: 44, color: "000000", align: "center", valign: "middle", bold: true,
            lineSpacing: 56
        });
    });

    const baseTitle = song.romanizedTitle || song.title;
    const safeFileName = `${baseTitle.replace(/[\\/:*?"<>|]/g, '_')}.pptx`;
    if (Capacitor.isNativePlatform()) {
        try {
            // Generate as Base64 for Capacitor
            const base64Data = await pptx.write({ outputType: 'base64' });
            
            // Save to Cache directory
            const result = await Filesystem.writeFile({
                path: safeFileName,
                data: base64Data,
                directory: Directory.Cache
            });
            
            // Trigger native share sheet (allows saving to device, sharing via apps, etc.)
            await Share.share({
                title: 'Export PPTX',
                text: `Presentation for ${song.title}`,
                url: result.uri,
                dialogTitle: 'Export PPTX'
            });
        } catch (e) {
            console.error('Error saving PPTX natively:', e);
            throw e; // Bubble up so the UI can show an error toast
        }
    } else {
        // Standard browser download
        await pptx.writeFile({ fileName: safeFileName });
    }
};
