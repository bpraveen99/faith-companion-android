const fs = require('fs');
const https = require('https');

const getYoutubeId = (query) => {
    return new Promise((resolve, reject) => {
        const url = `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
        const req = https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } }, (res) => {
            let data = '';
            res.on('data', chunk => data += chunk);
            res.on('end', () => {
                const match = data.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
                if (match && match[1]) {
                    resolve(match[1]);
                } else {
                    const altMatch = data.match(/watch\?v=([a-zA-Z0-9_-]{11})/);
                    if (altMatch && altMatch[1]) {
                        resolve(altMatch[1]);
                    } else {
                        resolve(null);
                    }
                }
            });
        }).on('error', reject);
    });
};

(async () => {
    try {
        const rawData = fs.readFileSync('../src/data/books/aradhana.json', 'utf8');
        const books = JSON.parse(rawData);
        
        console.log(`Loaded ${books.length} songs.`);
        
        let updated = 0;
        let limit = 20; // try to get 20
        for (let i = 0; i < books.length && limit > 0; i++) {
            if (!books[i].youtube || books[i].youtube === "") {
                const query = `${books[i].romanizedTitle} telugu christian song`;
                console.log(`Searching for: ${query}`);
                const videoId = await getYoutubeId(query);
                if (videoId) {
                    console.log(`Found: https://www.youtube.com/watch?v=${videoId}`);
                    books[i].youtube = `https://www.youtube.com/watch?v=${videoId}`;
                    updated++;
                } else {
                    console.log(`Not found.`);
                }
                
                limit--;
                // Sleep to avoid rate limiting
                await new Promise(r => setTimeout(r, 1500));
            }
        }
        
        if (updated > 0) {
            fs.writeFileSync('../src/data/books/aradhana.json', JSON.stringify(books, null, 2), 'utf8');
            console.log(`Successfully updated ${updated} songs.`);
        } else {
            console.log('No updates made.');
        }
    } catch (e) {
        console.error(e);
    }
})();
