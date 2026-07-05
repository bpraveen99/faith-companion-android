const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '../src/data/importedStreamsEn.json');

try {
    const rawData = fs.readFileSync(filePath, 'utf8');
    const data = JSON.parse(rawData);

    let modifications = 0;

    // Regex to match "01Streams  11/5/01  10:01 AM  Page 12" and similar patterns
    // It seems to be: 01Streams <spaces> date <spaces> time <spaces> Page <number>
    // flexible regex to catch variations
    const streamsRegex = /01Streams\s+\d{1,2}\/\d{1,2}\/\d{2}\s+\d{1,2}:\d{2}\s+(AM|PM)\s+Page\s+\d+/g;

    // Regex to match standalone page numbers on a line (like "13" or "67")
    // These often appear right after the streams line or on their own line.
    // We'll look for lines that are JUST a number, possibly with whitespace.
    // IMPORTANT: We must be careful not to delete Scripture references like "Psalm 23:1"
    // The artifacts seem to be on their own lines.
    const pageNumberRegex = /^\s*\d+\s*$/gm;


    for (const key in data) {
        if (data.hasOwnProperty(key)) {
            let content = data[key].content;
            const originalContent = content;

            // Remove the 01Streams lines
            content = content.replace(streamsRegex, '');

            // Remove standalone page numbers.
            // We split by newline to safely check line by line
            let lines = content.split('\n');
            const cleanLines = lines.filter(line => {
                // Check if line is just a number
                if (line.match(/^\s*\d+\s*$/)) {
                    // It's likely a page number artifact.
                    // But let's verify context? Actually, in this dataset, usually verses are attached to text or have colons.
                    // Standalone numbers are almost certainly page numbers.
                    return false;
                }
                return true;
            });

            content = cleanLines.join('\n');

            // Clean up excessive newlines created by removals
            content = content.replace(/\n{3,}/g, '\n\n');

            if (content !== originalContent) {
                data[key].content = content;
                modifications++;
            }
        }
    }

    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
    console.log(`Cleaned ${modifications} entries in ${filePath}`);

} catch (err) {
    console.error('Error processing file:', err);
}
