const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, 'src/data/books/choruses.json');
const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

let count = 0;
const updated = data.map(song => {
    if (song.songNumber >= 15 && song.teluguLyrics) {
        count++;
        return {
            ...song,
            teluguLyrics: song.teluguLyrics.replace(/\n/g, ' ').replace(/\s{2,}/g, ' ').trim()
        };
    }
    return song;
});

fs.writeFileSync(filePath, JSON.stringify(updated, null, 2), 'utf8');
console.log(`Done! Stripped \\n from teluguLyrics for ${count} songs (songNumber >= 15).`);
