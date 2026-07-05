import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const enPath = path.join(__dirname, '../src/data/importedStreamsEn.json');
const tePath = path.join(__dirname, '../src/data/importedStreamsTe.json');
const chorusesPath = path.join(__dirname, '../src/data/books/choruses.json');
const aradhanaPath = path.join(__dirname, '../src/data/books/aradhana.json');
const hymnsPath = path.join(__dirname, '../src/data/books/hymns.json');
const supplementPath = path.join(__dirname, '../src/data/books/supplement.json');

const availableBooksPath = path.join(__dirname, '../src/data/books/availableBooks.json');

// Baseline Timestamp: Feb 9, 2026 (Today)
const BASELINE_TIMESTAMP = 1770634140000;

function addTimestamps(filePath) {
    if (!fs.existsSync(filePath)) {
        console.error(`File not found: ${filePath}`);
        return;
    }

    const content = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(content);
    let updatedCount = 0;

    if (Array.isArray(data)) {
        data.forEach(item => {
            item.updatedAt = BASELINE_TIMESTAMP;
            updatedCount++;
        });
    } else {
        for (const key in data) {
            data[key].updatedAt = BASELINE_TIMESTAMP;
            updatedCount++;
        }
    }

    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
    console.log(`Updated ${updatedCount} entries in ${path.basename(filePath)}`);
}

addTimestamps(enPath);
addTimestamps(tePath);
addTimestamps(chorusesPath);
addTimestamps(aradhanaPath);
addTimestamps(hymnsPath);
addTimestamps(supplementPath);
addTimestamps(availableBooksPath);
