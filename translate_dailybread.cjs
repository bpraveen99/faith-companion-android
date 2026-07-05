const fs = require('fs');
const path = require('path');

// Configuration
const API_KEY = process.env.GEMINI_API_KEY; 
const FILE_PATH = path.join(__dirname, 'src', 'data', 'dailyBread.json');
// Using the fast and reliable 2.5 flash model
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${API_KEY}`;

if (!API_KEY) {
    console.error("ERROR: GEMINI_API_KEY environment variable is missing.");
    console.log("Please run the script like this (in PowerShell):");
    console.log("$env:GEMINI_API_KEY='your_api_key_here'; node translate_dailybread.cjs");
    process.exit(1);
}

// Delay helper to prevent rate limiting (free tier limits)
const delay = ms => new Promise(res => setTimeout(res, ms));

async function translateWithGemini(englishTextObject) {
    const prompt = `
You are a professional Christian translator. Translate the following daily devotional from English to Telugu.
Maintain a reverent, inspiring, and poetic tone. Use accurate Biblical terminology based on the BSI Telugu Bible (e.g., use words like కృప, రక్షణ, పరిశుద్ధాత్మ).

Here is the JSON object to translate:
${JSON.stringify(englishTextObject, null, 2)}

Return ONLY a valid JSON object with the exact same keys ("title" and "content") but with the values translated into Telugu. Do not include markdown formatting like \`\`\`json. Return JUST the raw JSON string.`;

    const payload = {
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
            temperature: 0.2, // Low temperature for consistent translation
        }
    };

    const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API Error ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    let textResponse = data.candidates[0].content.parts[0].text;
    
    // Clean up markdown block if Gemini accidentally included it
    textResponse = textResponse.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
    
    return JSON.parse(textResponse);
}

async function run() {
    console.log("Loading dailyBread.json...");
    let data;
    try {
        data = JSON.parse(fs.readFileSync(FILE_PATH, 'utf8'));
    } catch (e) {
        console.error("Failed to read JSON file:", e.message);
        return;
    }

    const dates = Object.keys(data);
    console.log(`Found ${dates.length} entries.`);

    let translatedCount = 0;

    for (let i = 0; i < dates.length; i++) {
        const date = dates[i];
        const entry = data[date];

        // Skip if Telugu translation already exists
        if (entry.te && entry.te.title && entry.te.content) {
            continue;
        }

        console.log(`[${i + 1}/${dates.length}] Translating entry for ${date}...`);
        
        try {
            const translatedObj = await translateWithGemini(entry.en);
            
            if (translatedObj.title && translatedObj.content) {
                // Save the translation
                entry.te = translatedObj;
                
                // Write to file immediately so we don't lose progress if it crashes
                fs.writeFileSync(FILE_PATH, JSON.stringify(data, null, 2), 'utf8');
                translatedCount++;
                console.log(`  -> Success! Saved ${date}.`);
                
                // Wait 4 seconds to respect API rate limits
                await delay(4000); 
            } else {
                console.log(`  -> Failed: Invalid JSON format returned for ${date}.`);
            }
        } catch (error) {
            console.error(`  -> Error translating ${date}:`, error.message);
            console.log("Stopping script to prevent further errors.");
            break; // Stop on error (usually rate limit or network issue)
        }
    }

    console.log(`\nTranslation complete! Successfully translated ${translatedCount} new entries.`);
}

run();
