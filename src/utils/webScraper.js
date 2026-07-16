// Client-side web scraper using CapacitorHttp natively and custom Vite proxy for web fallback
import { CapacitorHttp, Capacitor } from '@capacitor/core';

// Use our custom Vite proxy (defined in vite.config.js) for local development
const WEB_CORS_PROXY = '/dev-proxy?url=';

async function fetchHtml(url) {
    if (Capacitor.isNativePlatform()) {
        const response = await CapacitorHttp.get({ 
            url,
            headers: {
                'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
                'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8'
            }
        });
        return response.data;
    } else {
        // Fallback for local web development
        const response = await fetch(WEB_CORS_PROXY + encodeURIComponent(url));
        return await response.text();
    }
}

export async function searchLyricsWeb(query) {
    try {
        const targetUrl = `https://html.duckduckgo.com/html/?q=${encodeURIComponent(query + ' lyrics')}`;
        const html = await fetchHtml(targetUrl);
        
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        
        const items = [];
        doc.querySelectorAll('.result').forEach(el => {
            const titleEl = el.querySelector('.result__title a');
            const snippetEl = el.querySelector('.result__snippet');
            
            if (titleEl) {
                items.push({
                    title: titleEl.textContent.trim(),
                    url: titleEl.href.replace(window.location.origin, 'https://html.duckduckgo.com'),
                    snippet: snippetEl ? snippetEl.textContent.trim() : ''
                });
            }
        });
        
        // Sometimes DDG formats links weirdly via proxy
        const processedItems = items.map(item => {
            if (item.url.includes('uddg=')) {
                try {
                    const urlParams = new URLSearchParams(item.url.split('?')[1]);
                    item.url = decodeURIComponent(urlParams.get('uddg'));
                } catch(e) {}
            }
            // Some links are absolute from duckduckgo.com but missed the domain mapping
            if (item.url.startsWith('/')) {
                item.url = 'https://duckduckgo.com' + item.url;
            }
            return item;
        });

        return processedItems.slice(0, 15);
    } catch (e) {
        console.error("Web Search Error:", e);
        throw new Error("Failed to search web. Please try again.");
    }
}

export async function extractLyricsFromUrl(url) {
    try {
        const html = await fetchHtml(url);
        
        const parser = new DOMParser();
        const doc = parser.parseFromString(html, 'text/html');
        
        // 1. Clean DOM of obvious non-lyric elements
        const removables = ['script', 'style', 'nav', 'header', 'footer', 'iframe', 'img', 'svg', 'button', 'form', 'aside', '.ads', '[role="navigation"]', 'meta', 'link'];
        removables.forEach(selector => {
            doc.querySelectorAll(selector).forEach(el => el.remove());
        });

        let container = null;

        // 2. Try Exact Known Selectors (Genius, AZLyrics, etc)
        const exactSelectors = [
            '[data-lyrics-container="true"]',
            '.lyrics',
            '.lyricbox',
            '.lyrics-body',
            '#lyric-body-text',
            '.ringtone', // Often precedes lyrics on some sites
            '.entry-content', // Common for WordPress lyrics sites like christianlyricz
            '.post-content'
        ];

        for (let selector of exactSelectors) {
            const el = doc.querySelector(selector);
            if (el) {
                if (selector === '[data-lyrics-container="true"]') {
                    const containers = doc.querySelectorAll(selector);
                    const wrapper = doc.createElement('div');
                    containers.forEach(c => {
                        wrapper.innerHTML += c.innerHTML + '<br><br>';
                    });
                    container = wrapper;
                } else {
                    container = el;
                }
                break;
            }
        }

        // 3. Fallback: Smart Heuristic (<br> density)
        if (!container || (container.textContent.trim().length < 50)) {
            let bestElement = null;
            let maxScore = -1;

            doc.querySelectorAll('div, p, article, section, td').forEach(el => {
                const brCount = el.querySelectorAll('br').length;
                if (brCount > 3) {
                    const linkTextLength = Array.from(el.querySelectorAll('a')).reduce((acc, a) => acc + (a.textContent || '').length, 0);
                    const totalTextLength = el.textContent.length || 1;
                    const linkRatio = linkTextLength / totalTextLength;
                    
                    if (linkRatio > 0.4) return; // likely a menu

                    let hasChildWithManyBrs = false;
                    el.querySelectorAll('div, section, article').forEach(child => {
                        if (child.querySelectorAll('br').length >= (brCount * 0.8)) {
                            hasChildWithManyBrs = true;
                        }
                    });

                    if (!hasChildWithManyBrs) {
                        const score = brCount * (1 - linkRatio);
                        if (score > maxScore) {
                            maxScore = score;
                            bestElement = el;
                        }
                    }
                }
            });

            if (bestElement) {
                container = bestElement;
                container.querySelectorAll('a').forEach(a => {
                    const textNode = doc.createTextNode(a.textContent);
                    a.parentNode.replaceChild(textNode, a);
                });
            }
        }

        if (!container) {
            container = doc.body; 
        }

        // 4. Extract Text while preserving newlines
        // Replace <br>, <p>, and <div> boundaries with temporary markers, then extract textContent
        container.querySelectorAll('br').forEach(br => {
            br.replaceWith(doc.createTextNode('__BR__'));
        });
        
        container.querySelectorAll('p').forEach(p => {
            p.appendChild(doc.createTextNode('__BR____BR__'));
        });
        
        container.querySelectorAll('div').forEach(div => {
            div.appendChild(doc.createTextNode('__BR__'));
        });

        const rawText = container.textContent || '';
        let extractedText = rawText
            .replace(/\n/g, ' ') // Remove literal HTML formatting newlines
            .replace(/\s+/g, ' ') // Collapse multiple spaces (like &nbsp;) into one
            .replace(/__BR__/g, '\n'); // Restore our intended newlines

        // Normalize Text
        return extractedText
            .split('\n')
            .map(l => l.trim())
            .reduce((acc, line) => {
                const last = acc[acc.length - 1];
                if (!line || line.length === 0) {
                    if (acc.length > 0 && last !== '') acc.push('');
                } else {
                    acc.push(line);
                }
                return acc;
            }, [])
            .join('\n')
            .substring(0, 10000);

    } catch (e) {
        console.error("Extract Error:", e);
        throw new Error("Failed to extract lyrics from that site.");
    }
}
