const fs = require('fs');
const path = require('path');

const dataDir = path.resolve(__dirname, '../src/data');

function updateTimestamps(dir) {
    const files = fs.readdirSync(dir);

    files.forEach(file => {
        const filePath = path.join(dir, file);
        const stat = fs.statSync(filePath);

        if (stat.isDirectory()) {
            updateTimestamps(filePath);
        } else if (file.endsWith('.json')) {
            console.log(`Processing ${filePath}...`);
            try {
                const content = fs.readFileSync(filePath, 'utf8');
                const json = JSON.parse(content);
                const date = new Date();
                date.setHours(19, 0, 0, 0);
                const now = date.getTime();

                let modified = false;

                // Recursive function to find and update updatedAt
                function traverse(obj) {
                    for (const key in obj) {
                        if (key === 'updatedAt') {
                            obj[key] = now;
                            modified = true;
                        } else if (typeof obj[key] === 'object' && obj[key] !== null) {
                            traverse(obj[key]);
                        }
                    }
                }

                traverse(json);

                if (modified) {
                    fs.writeFileSync(filePath, JSON.stringify(json, null, 2), 'utf8');
                    console.log(`Updated timestamps in ${file}`);
                } else {
                    console.log(`No updatedAt field found in ${file}`);
                }

            } catch (error) {
                console.error(`Error processing ${file}:`, error);
            }
        }
    });
}

if (fs.existsSync(dataDir)) {
    console.log(`Scanning ${dataDir}...`);
    updateTimestamps(dataDir);
    console.log('Done.');
} else {
    console.error(`Directory not found: ${dataDir}`);
}
