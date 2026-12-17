import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

/**
 * Generates a safe PNG filename slug for a Bible verse reference.
 */
export const buildVerseCardFileName = (verseRef = '') => {
  const slug = String(verseRef || 'verse')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `faith-companion-${slug || 'verse'}.png`;
};

const triggerBrowserDownload = (dataUrl, fileName) => {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = fileName;
  a.click();
};

const dataUrlToBlob = (dataUrl) => {
  const [header, base64] = String(dataUrl || '').split(',');
  const mimeMatch = header?.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64 || '');
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
};

/**
 * Saves a PNG data URL to Documents on native or downloads in browser.
 */
export const savePngDataUrl = async ({ dataUrl, fileName }) => {
  if (Capacitor.isNativePlatform()) {
    try {
      await Filesystem.writeFile({
        path: fileName,
        data: dataUrl.split(',')[1],
        directory: Directory.Documents,
      });
      return 'Saved to Documents!';
    } catch {
      // Fallback to browser download below
    }
  }
  triggerBrowserDownload(dataUrl, fileName);
  return 'Image downloaded!';
};

/**
 * Shares a PNG card image natively via Capacitor Share, Web Share Level 2, or PNG download fallback.
 */
export const sharePngDataUrl = async ({ dataUrl, fileName, title = 'Verse Card', text = '' }) => {
  if (Capacitor.isNativePlatform()) {
    try {
      const res = await Filesystem.writeFile({
        path: fileName,
        data: dataUrl.split(',')[1],
        directory: Directory.Cache,
      });
      await Share.share({
        title,
        text,
        url: res.uri,
        dialogTitle: 'Share Verse Image',
      });
      return 'shared';
    } catch (err) {
      if (err?.name === 'AbortError' || err?.message === 'Share canceled') {
        return 'canceled';
      }
      throw err;
    }
  }

  try {
    const blob = dataUrlToBlob(dataUrl);
    const file = new File([blob], fileName, { type: 'image/png' });
    if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
      await navigator.share({
        files: [file],
        title,
        text,
      });
      return 'shared';
    }
  } catch (err) {
    if (err?.name === 'AbortError' || err?.message === 'Share canceled') {
      return 'canceled';
    }
  }

  triggerBrowserDownload(dataUrl, fileName);
  return 'downloaded';
};

const loadImageElement = (src) =>
  new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });

const wrapCanvasLines = (ctx, text, maxWidth) => {
  const paragraphs = String(text || '').split(/\r?\n/);
  const lines = [];
  for (const para of paragraphs) {
    const words = para.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
};

const drawRoundedRectPath = (ctx, x, y, w, h, r) => {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
};

/**
 * Renders the Home Verse of the Day scenic card cleanly onto an editorial PNG (no interactive buttons).
 */
export const renderVotdCardDataUrl = async ({
  backdrop,
  verseText = '',
  verseRef = '',
  translationShort = '',
  language = 'en',
}) => {
  const W = 1080;
  const H = 1240;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Base deep gradient fallback
  const baseGrad = ctx.createLinearGradient(0, 0, W * 0.4, H);
  baseGrad.addColorStop(0, '#10242c');
  baseGrad.addColorStop(0.55, '#163339');
  baseGrad.addColorStop(1, '#091317');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, W, H);

  // Scenic backdrop cover crop
  const img = await loadImageElement(backdrop?.imageUrl);
  if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const dx = (W - drawW) / 2;
    const dy = (H - drawH) / 2;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }

  // Tint + readability scrim matched to backdrop brightness
  if (backdrop?.tintColor) {
    ctx.fillStyle = backdrop.tintColor;
    ctx.fillRect(0, 0, W, H);
  }

  const brightness = backdrop?.brightness || 'balanced';
  const stops =
    brightness === 'bright'
      ? ['rgba(11,24,38,0.48)', 'rgba(13,28,40,0.64)', 'rgba(8,18,28,0.88)']
      : brightness === 'dark'
        ? ['rgba(8,13,26,0.24)', 'rgba(10,18,34,0.42)', 'rgba(7,12,24,0.80)']
        : ['rgba(12,24,22,0.34)', 'rgba(14,28,25,0.52)', 'rgba(9,18,16,0.84)'];

  const scrim = ctx.createLinearGradient(0, 0, 0, H);
  scrim.addColorStop(0, stops[0]);
  scrim.addColorStop(0.5, stops[1]);
  scrim.addColorStop(1, stops[2]);
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, W, H);

  const padX = 88;
  const maxTextW = W - padX * 2;
  const gold = backdrop?.goldAccent || '#E2BF80';
  const ink = backdrop?.heroInk || '#FFFFFF';

  // Top Header Row: VERSE OF THE DAY + Translation Pill
  ctx.save();
  ctx.font = '700 23px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(255, 249, 238, 0.88)';
  ctx.textBaseline = 'middle';
  ctx.fillText('VERSE OF THE DAY', padX, 108);

  if (translationShort) {
    ctx.font = '700 24px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
    const labelW = ctx.measureText(translationShort).width;
    const pillW = Math.min(340, labelW + 46);
    const pillH = 52;
    const pillX = W - padX - pillW;
    const pillY = 108 - pillH / 2;

    drawRoundedRectPath(ctx, pillX, pillY, pillW, pillH, pillH / 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.fillText(translationShort, pillX + pillW / 2, 109, pillW - 28);
    ctx.textAlign = 'left';
  }
  ctx.restore();

  // Verse Typography Sizing
  const isNonLatin = language && language !== 'en';
  const cleanText = String(verseText || '').trim();
  const len = cleanText.length;
  let fontSize = isNonLatin ? 44 : 52;
  if (len > 140) fontSize = isNonLatin ? 38 : 44;
  if (len > 220) fontSize = isNonLatin ? 34 : 39;
  const lineHeight = Math.round(fontSize * (isNonLatin ? 1.56 : 1.44));

  const fontFamily = isNonLatin
    ? 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    : 'Georgia, "Times New Roman", serif';

  ctx.font = `500 ${fontSize}px ${fontFamily}`;
  const lines = wrapCanvasLines(ctx, cleanText, maxTextW);

  // Vertically center the quote + verse + reference block inside middle canvas zone
  const quoteMarkH = 66;
  const verseBlockH = lines.length * lineHeight;
  const refBlockH = 74;
  const totalContentH = quoteMarkH + verseBlockH + 40 + refBlockH;
  const zoneTop = 185;
  const zoneBottom = H - 170;
  let y = Math.max(zoneTop, zoneTop + (zoneBottom - zoneTop - totalContentH) / 2);

  // Gold quote mark
  ctx.save();
  ctx.font = '700 84px Georgia, "Times New Roman", serif';
  ctx.fillStyle = gold;
  ctx.textBaseline = 'top';
  ctx.fillText('“', padX - 2, y);
  ctx.restore();
  y += quoteMarkH;

  // Verse lines
  ctx.save();
  ctx.font = `500 ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = ink;
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 3;
  for (const line of lines) {
    ctx.fillText(line, padX, y);
    y += lineHeight;
  }
  ctx.restore();

  y += 28;

  // Gold accent bar
  drawRoundedRectPath(ctx, padX, y, 72, 5, 3);
  ctx.fillStyle = gold;
  ctx.fill();
  y += 28;

  // Reference line
  ctx.save();
  const refLabel = isNonLatin ? String(verseRef || '') : String(verseRef || '').toUpperCase();
  ctx.font = `700 25px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  ctx.fillStyle = ink;
  ctx.textBaseline = 'top';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.55)';
  ctx.shadowBlur = 10;
  ctx.fillText(refLabel, padX, y, maxTextW);
  ctx.restore();

  // Bottom editorial divider & Faith Companion footer
  const footerY = H - 94;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(padX, footerY - 38);
  ctx.lineTo(W - padX, footerY - 38);
  ctx.stroke();

  ctx.save();
  ctx.font = '700 24px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = gold;
  ctx.textBaseline = 'middle';
  ctx.fillText('Faith Companion', padX, footerY);

  ctx.font = '600 21px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
  ctx.fillStyle = 'rgba(255, 249, 238, 0.68)';
  ctx.textAlign = 'right';
  ctx.fillText('Daily Scripture', W - padX, footerY);
  ctx.restore();

  return canvas.toDataURL('image/png');
};
