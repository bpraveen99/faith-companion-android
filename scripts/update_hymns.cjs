const fs = require('fs');
const https = require('https');
const path = require('path');

const HYMNS_PATH = path.join(__dirname, '../src/data/books/hymns.json');
const EXTERNAL_URL = 'https://raw.githubusercontent.com/WeCareLtd/SingUntoLord_DB/main/EnglishHymns.json';

const fetchJson = (url) => {
    return new Promise((resolve, reject) => {
        https.get(url, (res) => {
            let data = '';
            res.on('data', (chunk) => data += chunk);
            res.on('end', () => {
                try {
                    resolve(JSON.parse(data));
                } catch (e) {
                    reject(e);
                }
            });
        }).on('error', (err) => reject(err));
    });
};

const main = async () => {
    try {
        console.log('Fetching external hymns...');
        const externalHymns = await fetchJson(EXTERNAL_URL);

        console.log(`Fetched ${externalHymns.length} hymns from external source.`);

        // Overwrite local file
        fs.writeFileSync(HYMNS_PATH, JSON.stringify(externalHymns, null, 6));
        console.log('Successfully overwritten hymns.json');

    } catch (err) {
        console.error('Error:', err);
        process.exit(1);
    }
};

main();
