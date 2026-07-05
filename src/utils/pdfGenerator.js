import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Generates a PDF from a DOM element.
 * @param {HTMLElement} element - The element to capture.
 * @param {string} filename - The name of the file (without .pdf).
 * @param {boolean} share - Whether to trigger native share instead of download.
 */
export const exportToPDF = async (element, filename = 'song', share = false) => {
    try {
        // Clone the element to manipulate styles without affecting the UI
        const clone = element.cloneNode(true);

        // Remove 'hidden' class if present (just in case) and ensure it's visible for capture
        // Apply Print Styles (White Background, Black Text, Compact Layout)
        clone.style.cssText = `
            display: block !important;
            background-color: #ffffff !important;
            color: #000000 !important;
            padding: 40px !important;
            width: 800px !important;
            height: auto !important;
            min-height: 0 !important;
            box-sizing: border-box !important;
            text-align: center !important;
            font-family: serif !important;
            position: absolute !important;
            left: -9999px !important;
            top: 0 !important;
            margin: 0 auto !important;
        `;

        // Force all children to be black text with !important
        const allChildren = clone.querySelectorAll('*');
        allChildren.forEach(child => {
            // We use inline styles with !important to override tailwind classes
            child.style.setProperty('color', '#000000', 'important');
            child.style.setProperty('opacity', '1', 'important');
            child.style.setProperty('text-shadow', 'none', 'important');
            child.style.setProperty('box-shadow', 'none', 'important');

            // Force text centering
            child.style.setProperty('text-align', 'center', 'important');

            // Reset Layout for PDF
            child.style.setProperty('background-color', 'transparent', 'important');
            child.style.setProperty('background', 'transparent', 'important');
            child.style.setProperty('border', 'none', 'important');

            // Reset Height constraints to prevent capturing full-screen height
            child.style.setProperty('height', 'auto', 'important');
            child.style.setProperty('min-height', '0', 'important');
            child.style.setProperty('max-height', 'none', 'important');

            // Force compact, symmetric spacing to ensure visual center = geometric center
            // This overrides unbalanced margins like mt-20 (footer) or pt-28 (header)
            child.style.setProperty('margin-top', '0', 'important');
            child.style.setProperty('margin-bottom', '15px', 'important');
            child.style.setProperty('margin-left', 'auto', 'important');
            child.style.setProperty('margin-right', 'auto', 'important');

            // Remove paddings that might shift content
            child.style.setProperty('padding', '0', 'important');

            child.style.setProperty('width', '100%', 'important'); // Force full width so text-align center works
            child.style.setProperty('max-width', '100%', 'important');

            // Reset flex/grid on children to avoid conflicts
            child.style.setProperty('display', 'block', 'important');
        });

        // Make Title (and other headings) Extrabold and Totally Black
        const titles = clone.querySelectorAll('h1, h2, h3, h4, h5, h6');
        titles.forEach(title => {
            title.style.setProperty('font-weight', '900', 'important');
            title.style.setProperty('color', '#000000', 'important');
            title.style.setProperty('font-family', 'serif', 'important');
            title.style.setProperty('margin-bottom', '20px', 'important');
            title.style.setProperty('display', 'block', 'important'); // Ensure block for headers
        });

        // Append to body but off-screen to capture
        document.body.appendChild(clone);

        const canvas = await html2canvas(clone, {
            scale: 4, // Ultra high res for crisp text (prevents pixelation)
            useCORS: true,
            backgroundColor: '#ffffff',
            width: 800, // Match clone width
            windowWidth: 1000,
        });

        // Cleanup clone
        document.body.removeChild(clone);

        const imgData = canvas.toDataURL('image/png');
        const pdf = new jsPDF('p', 'mm', 'a4');

        const pdfWidth = pdf.internal.pageSize.getWidth();
        const pdfHeight = pdf.internal.pageSize.getHeight();

        const imgProps = pdf.getImageProperties(imgData);
        // Initial height calc based on width fit
        let imgHeight = (imgProps.height * pdfWidth) / imgProps.width;

        // "Fit to One Page" Logic
        let renderWidth = pdfWidth;
        let renderHeight = imgHeight;

        // If content is taller than the page, scale it down to fit height
        if (imgHeight > pdfHeight) {
            const scaleFactor = pdfHeight / imgHeight;
            renderWidth = pdfWidth * scaleFactor;
            renderHeight = pdfHeight;

            // Center horizontally if scaled down width-wise
            const xOffset = (pdfWidth - renderWidth) / 2;
            pdf.addImage(imgData, 'PNG', xOffset, 0, renderWidth, renderHeight);
        } else {
            // Fits naturally - Center Vertically AND Horizontally
            const yOffset = (pdfHeight - renderHeight) / 2;
            const xOffset = (pdfWidth - renderWidth) / 2;
            pdf.addImage(imgData, 'PNG', xOffset, yOffset, renderWidth, renderHeight);
        }

        const fileNameWithExt = `${filename.replace(/[^a-z0-9]/gi, '_')}.pdf`;

        if (Capacitor.isNativePlatform()) {
            // --- NATIVE (Android/iOS) ---
            const pdfBase64 = pdf.output('datauristring').split(',')[1];

            try {
                const result = await Filesystem.writeFile({
                    path: fileNameWithExt,
                    data: pdfBase64,
                    directory: Directory.Cache
                });

                await Share.share({
                    title: filename,
                    text: share ? `Check out this song: ${filename}` : `Saved PDF: ${filename}`,
                    url: result.uri,
                    dialogTitle: share ? 'Share PDF' : 'Save PDF'
                });

            } catch (fsError) {
                console.error('File write failed', fsError);
                alert('Storage access failed. Please allow permissions.');
            }

        } else {
            // --- WEB ---
            if (share && navigator.share) {
                const pdfBlob = pdf.output('blob');
                const file = new File([pdfBlob], fileNameWithExt, { type: 'application/pdf' });

                if (navigator.canShare && navigator.canShare({ files: [file] })) {
                    await navigator.share({
                        files: [file],
                        title: filename,
                        text: 'Check out this song!'
                    });
                } else {
                    pdf.save(fileNameWithExt);
                }
            } else {
                pdf.save(fileNameWithExt);
            }
        }
    } catch (error) {
        console.error('PDF Generation failed:', error);
        alert('Could not generate PDF. Please try again.');
    }
};
