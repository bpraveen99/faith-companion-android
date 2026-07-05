const fs = require('fs');
const path = require('path');

const filePath = 'C:/Users/DELL/.gemini/antigravity/scratch/church-songs-app/src/data/dailyBread.json';
const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));

const missingDates = [];
const startDate = new Date('2026-01-01');
const endDate = new Date('2026-12-31');

for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    const dateStr = d.toISOString().split('T')[0];
    if (!data[dateStr]) {
        missingDates.push(dateStr);
    }
}

if (missingDates.length === 0) {
    console.log('SUCCESS: All dates for 2026 are present.');
} else {
    console.log('MISSING DATES:', missingDates.length);
    console.log(missingDates.join(', '));
}
