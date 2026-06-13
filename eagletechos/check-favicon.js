const fs = require('fs');
const files = fs.readdirSync('public').filter(f => f.endsWith('.html'));
let found = false;
for (const f of files) {
  const content = fs.readFileSync('public/' + f, 'utf8');
  const count = (content.match(/rel="icon"/g) || []).length;
  if (count > 1) { console.log(f + ': ' + count + ' favicon tags'); found = true; }
}
if (!found) console.log('No duplicates found.');
