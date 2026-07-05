const fs = require('fs');
const path = require('path');

const startDate = new Date('2026-01-01T00:00:00');
const endDate = new Date('2026-12-31T00:00:00');
const data = {};

for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const dateStr = `${year}-${month}-${day}`;

    data[dateStr] = {
        "en": {
            "title": `Daily Devotion for ${dateStr}`,
            "content": `This is the dummy English content for ${dateStr}. Please replace this text with your actual messages when they are ready.`
        }
    };
}

const outputPath = path.join(__dirname, 'src', 'data', 'dailyBread.json');
fs.writeFileSync(outputPath, JSON.stringify(data, null, 2), 'utf-8');
console.log(`Generated ${Object.keys(data).length} dummy entries to ${outputPath}`);
