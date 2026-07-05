import html2canvas from 'html2canvas';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { requestStoragePermission } from './permissions';

/**
 * Exports a DOM element as a PNG image by creating a clean HTML structure.
 * @param {HTMLElement} element - The element to capture.
 * @param {string} filename - The name of the file (without extension).
 * @param {boolean} share - Whether to trigger native share instead of download.
 */
export const exportAsImage = async (element, filename = 'song', share = false) => {
    try {
        // Request storage permission on Android
        if (Capacitor.isNativePlatform()) {
            const hasPermission = await requestStoragePermission();
            if (!hasPermission) {
                alert('Storage permission is required to download images. Please allow permissions in your device settings.');
                return;
            }
        }

        // Extract song data from the element
        const titleElement = element.querySelector('h2');
        const categoryElement = element.querySelector('.text-accent-violet');
        const numberElement = element.querySelector('.font-mono');
        const lyricsElement = element.querySelector('.lyrics-container');

        const title = titleElement ? titleElement.textContent.trim() : 'Song';
        const category = categoryElement ? categoryElement.textContent.trim() : '';
        const number = numberElement ? numberElement.textContent.trim() : '';
        const lyrics = lyricsElement ? lyricsElement.innerText.trim() : '';

        // Create a clean HTML structure from scratch
        const container = document.createElement('div');
        
        // --- PREMIUM HYMN LAYOUT ---
        container.style.cssText = `
            background-color: #FDFBF7;
            color: #171717;
            padding: 80px 60px;
            width: 900px;
            font-family: Georgia, serif;
            position: absolute;
            left: -9999px;
            top: 0;
            overflow: hidden;
            box-sizing: border-box;
        `;

        // Outer Rounded Border
        const borderHTML = `
            <div style="position: absolute; top: 15px; left: 15px; right: 15px; bottom: 15px; border: 1.5px solid rgba(212, 175, 55, 0.4); border-radius: 32px; pointer-events: none;"></div>
        `;

        // Corner Ornaments
        const cornerSvg = `<svg width="50" height="50" viewBox="0 0 50 50" fill="none" stroke="#D4AF37" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">
            <path d="M 10 40 L 10 20 Q 10 10 20 10 L 40 10" />
            <path d="M 20 30 L 20 20 L 30 20" />
            <circle cx="10" cy="10" r="2" fill="#D4AF37"/>
        </svg>`;

        const ornamentsHTML = `
            <div style="position: absolute; top: 25px; left: 25px; transform: rotate(0deg); opacity: 0.8;">${cornerSvg}</div>
            <div style="position: absolute; top: 25px; right: 25px; transform: rotate(90deg); opacity: 0.8;">${cornerSvg}</div>
            <div style="position: absolute; bottom: 25px; left: 25px; transform: rotate(-90deg); opacity: 0.8;">${cornerSvg}</div>
            <div style="position: absolute; bottom: 25px; right: 25px; transform: rotate(180deg); opacity: 0.8;">${cornerSvg}</div>
        `;

        // Header Section
        const headerHTML = `
            <div style="text-align: center; margin-bottom: 50px;">
                ${(category || number) ? `
                <div style="display: flex; justify-content: center; align-items: center; gap: 16px; color: #D4AF37; margin-bottom: 16px;">
                    <svg width="40" height="12" viewBox="0 0 40 12" fill="none" stroke="#D4AF37" stroke-width="1.5">
                        <path d="M 0 6 Q 20 -6 40 6" />
                        <path d="M 10 6 Q 20 12 30 6" />
                    </svg>
                    <span style="font-size: 20px; font-weight: 600; color: #B45309; letter-spacing: 0.1em; font-family: Georgia, serif;">
                        ${category ? category.toUpperCase() : ''} ${number ? `#${number}` : ''}
                    </span>
                    <svg width="40" height="12" viewBox="0 0 40 12" fill="none" stroke="#D4AF37" stroke-width="1.5">
                        <path d="M 0 6 Q 20 18 40 6" />
                        <path d="M 10 6 Q 20 0 30 6" />
                    </svg>
                </div>
                ` : ''}
                <div style="font-size: 40px; font-weight: 800; color: #171717; font-family: Georgia, serif; line-height: 1.3; text-transform: uppercase; letter-spacing: 2px; word-wrap: break-word; overflow-wrap: break-word; padding: 0 20px;">
                    ${title}
                </div>
            </div>
        `;

        // Lyrics Section
        const paragraphs = [];
        const stanzaElements = lyricsElement ? Array.from(lyricsElement.children) : [];
        
        if (stanzaElements.length > 0) {
            stanzaElements.forEach(stanzaEl => {
                const lines = stanzaEl.innerText.trim().split('\n').map(l => l.trim()).filter(l => l !== '');
                if (lines.length > 0) {
                    const isChorus = stanzaEl.classList.contains('italic');
                    paragraphs.push({ lines, isChorus });
                }
            });
        } else if (lyrics) {
            // Fallback for simple string format without proper DOM structure
            const lines = lyrics.split('\n');
            let currentParagraph = [];
            let isChorus = false;
            
            lines.forEach(line => {
                let trimmed = line.trim();
                if (trimmed.toLowerCase().startsWith('[chorus]')) {
                    isChorus = true;
                    trimmed = trimmed.replace(/^\[Chorus\]\n?/i, '').trim();
                }
                
                if (trimmed === '') {
                    if (currentParagraph.length > 0) {
                        paragraphs.push({ lines: currentParagraph, isChorus });
                        currentParagraph = [];
                        isChorus = false;
                    }
                } else {
                    if (trimmed !== '') currentParagraph.push(trimmed);
                }
            });
            if (currentParagraph.length > 0) paragraphs.push({ lines: currentParagraph, isChorus });
        }

        const buildParagraphHTML = (p, isCentered = false) => {
            const align = isCentered ? 'center' : 'left';
            const baseStyle = `margin-bottom: 32px; text-align: ${align}; break-inside: avoid; font-family: Georgia, serif; font-size: 21px; line-height: 1.8; color: #334155;`;
            const chorusStyle = p.isChorus 
                ? `background-color: rgba(212, 175, 55, 0.08); padding: 16px 24px; border-radius: 16px; font-style: italic; display: ${isCentered ? 'inline-block' : 'block'}; box-sizing: border-box;`
                : '';
                
            return `<div style="${baseStyle} ${chorusStyle}">
                ${p.lines.map(l => `<div style="margin-bottom: 4px;">${l}</div>`).join('')}
            </div>`;
        };

        const totalLines = paragraphs.reduce((sum, p) => sum + p.lines.length, 0);
        let columnsHTML = '';
        
        if (paragraphs.length >= 3 || totalLines >= 16) {
            // Split into two columns
            const midPoint = Math.ceil(paragraphs.length / 2);
            const col1 = paragraphs.slice(0, midPoint);
            const col2 = paragraphs.slice(midPoint);
            
            columnsHTML = `
                <div style="display: flex; gap: 80px; position: relative; padding: 0 20px;">
                    <div style="position: absolute; left: 50%; top: 0; bottom: 0; width: 1px; background: linear-gradient(to bottom, transparent, #E2E8F0, #E2E8F0, transparent);"></div>
                    <div style="flex: 1; min-width: 0;">
                        ${col1.map(p => buildParagraphHTML(p, false)).join('')}
                    </div>
                    <div style="flex: 1; min-width: 0;">
                        ${col2.map(p => buildParagraphHTML(p, false)).join('')}
                    </div>
                </div>
            `;
        } else {
            // One column
            columnsHTML = `
                <div style="max-width: 600px; margin: 0 auto; text-align: center; display: flex; flex-direction: column; align-items: center;">
                    ${paragraphs.map(p => buildParagraphHTML(p, true)).join('')}
                </div>
            `;
        }

        // Add footer
        const footerHTML = `
            <div style="text-align: center; margin-top: 50px; padding-top: 30px; display: flex; flex-direction: column; align-items: center; position: relative;">
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#D4AF37" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 16px;">
                    <path d="M2 20L4 7L8 14L12 4L16 14L20 7L22 20H2Z"/>
                </svg>
                <div style="font-family: Georgia, serif; font-style: italic; font-size: 17px; color: #475569; margin-bottom: 6px;">
                    "Let everything that has breath praise the Lord."
                </div>
                <div style="font-family: Georgia, serif; font-weight: 700; font-size: 15px; color: #171717; margin-bottom: 20px;">
                    Psalm 150:6
                </div>
                <div style="font-size: 13px; color: #94A3B8; letter-spacing: 1px; text-transform: uppercase;">
                    © Faith Companion
                </div>
            </div>
        `;

        container.innerHTML = borderHTML + ornamentsHTML + headerHTML + columnsHTML + footerHTML;

        // Append to body off-screen to capture
        document.body.appendChild(container);

        const canvas = await html2canvas(container, {
            scale: 3, // High resolution for crisp text
            useCORS: true,
            backgroundColor: '#FDFBF7'
        });

        // Cleanup
        document.body.removeChild(container);

        const fileNameWithExt = `${filename.replace(/[<>:"/\\|?*]/g, '_')}.png`;

        if (Capacitor.isNativePlatform()) {
            // --- NATIVE (Android/iOS) ---
            // Direct download to Downloads folder
            const imageBase64 = canvas.toDataURL('image/png').split(',')[1];

            try {
                // Save directly to Documents directory (Downloads folder on Android)
                const result = await Filesystem.writeFile({
                    path: fileNameWithExt,
                    data: imageBase64,
                    directory: Directory.Documents
                });

                if (share) {
                    await Share.share({
                        title: filename,
                        text: 'Check out this song!',
                        url: result.uri,
                        dialogTitle: 'Share Song Image'
                    });
                    return {
                        success: true,
                        message: 'Image shared successfully!',
                        path: result.uri,
                        filename: fileNameWithExt
                    };
                }

                console.log('Image saved to Downloads:', result.uri);
                return {
                    success: true,
                    message: 'Image saved to Downloads!',
                    path: result.uri,
                    filename: fileNameWithExt
                };

            } catch (error) {
                console.error('Download failed:', error);

                // Check if it's a permission issue
                if (error && error.message && (error.message.includes('permission') || error.message.includes('denied'))) {
                    return {
                        success: false,
                        message: 'Storage permission denied. Please allow permissions in settings.'
                    };
                } else {
                    return {
                        success: false,
                        message: 'Could not save image: ' + (error.message || 'Unknown error')
                    };
                }
            }

        } else {
            // --- WEB ---
            canvas.toBlob((blob) => {
                if (share && navigator.share) {
                    const file = new File([blob], fileNameWithExt, { type: 'image/png' });

                    if (navigator.canShare && navigator.canShare({ files: [file] })) {
                        navigator.share({
                            files: [file],
                            title: filename,
                            text: 'Check out this song!'
                        });
                    } else {
                        // Fallback to download
                        downloadBlob(blob, fileNameWithExt);
                    }
                } else {
                    // Direct download
                    downloadBlob(blob, fileNameWithExt);
                }
            }, 'image/png');
        }
    } catch (error) {
        console.error('Image export failed:', error);
        alert('Could not generate image. Please try again.');
    }
};

/**
 * Helper function to download a blob as a file
 */
const downloadBlob = (blob, filename) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
};
