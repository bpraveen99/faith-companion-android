const fs = require('fs');
const path = 'src/data/importedStreamsTe.json';
let content = fs.readFileSync(path, 'utf8');

const monthDays = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
let changes = [];

let m = 9, d = 18;
while (true) {
    let curr = (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d);
    
    let pm = m, pd = d - 1;
    if (pd === 0) {
        pm -= 1;
        pd = monthDays[pm];
    }
    let prev = (pm < 10 ? '0' + pm : pm) + '-' + (pd < 10 ? '0' + pd : pd);
    
    changes.push({ from: '"' + curr + '": {', to: '"' + prev + '": {' });
    
    if (m === 12 && d === 31) break;
    
    d++;
    if (d > monthDays[m]) {
        d = 1;
        m++;
    }
}

// Apply changes from Dec 31 backwards to Sept 18 to avoid overlapping replaces if doing a simple replace!
changes.reverse();

for (let change of changes) {
    content = content.replace(change.from, change.to);
}

// Now append a placeholder for 12-31
const placeholder = `  "12-31": {
    "title": "Thus Far (Translation Pending)",
    "content": "Thus far has the Lord helped us. (1 Samuel 7:12)\\n\\n[Please update the Telugu translation for December 31st via the Admin Dashboard]",
    "language": "te",
    "updatedAt": 1770816600000
  }
}`;

content = content.replace(/\s*\}\s*$/, '\n,\n' + placeholder);

fs.writeFileSync(path, content);
console.log('Successfully shifted dates and added 12-31 placeholder.');
