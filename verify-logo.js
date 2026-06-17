const fs = require('fs');
const files = fs.readdirSync('public').filter(f => f.endsWith('.html'));
let issues = 0;
let faviconMissing = 0;
for (const f of files) {
  const content = fs.readFileSync('public/' + f, 'utf8');
  // Check logo img present
  if (content.includes('/images/logo.png')) {
    console.log('OK logo img: ' + f);
  }
  // Check favicon
  if (content.includes('rel="icon"')) {
    // ok
  } else {
    console.log('MISSING favicon: ' + f);
    faviconMissing++;
  }
  // Check old emoji logos in logo class
  const logoDivMatch = content.match(/class="logo"[^>]*>[^<]*(Eagle|EAGLE|\u26f3|\ud83e\udd85)/g);
  if (logoDivMatch) {
    for (const m of logoDivMatch) {
      if (m.indexOf('<img') === -1) {
        console.log('OLD LOGO in ' + f + ': ' + m.slice(0, 80));
        issues++;
      }
    }
  }
}
console.log('\nSummary: ' + issues + ' old logos remaining, ' + faviconMissing + ' missing favicons');
