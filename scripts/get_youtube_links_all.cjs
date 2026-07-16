const fs = require('fs');
const yts = require('yt-search');

(async () => {
    try {
        const rawData = fs.readFileSync('../src/data/books/aradhana.json', 'utf8');
        const books = JSON.parse(rawData);
        
        console.log(`Loaded ${books.length} songs.`);
        
        let updated = 0;
        
        for (let i = 0; i < books.length; i++) {
            if (!books[i].youtube || books[i].youtube === "") {
                const query = `${books[i].romanizedTitle} telugu christian song`;
                console.log(`[${i+1}/${books.length}] Searching for: ${query}`);
                
                try {
                    const r = await yts(query);
                    if (r && r.videos && r.videos.length > 0) {
                        const videoId = r.videos[0].videoId;
                        console.log(`Found: https://www.youtube.com/watch?v=${videoId}`);
                        books[i].youtube = `https://www.youtube.com/watch?v=${videoId}`;
                        updated++;
                    } else {
                        console.log(`Not found.`);
                    }
                } catch (err) {
                    console.log(`Error searching for ${query}: ${err.message}`);
                }
                
                // Sleep to avoid rate limiting
                await new Promise(r => setTimeout(r, 1000));
                
                // Write incrementally every 10 updates so we don't lose progress if it crashes
                if (updated > 0 && updated % 10 === 0) {
                    fs.writeFileSync('../src/data/books/aradhana.json', JSON.stringify(books, null, 2), 'utf8');
                }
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
