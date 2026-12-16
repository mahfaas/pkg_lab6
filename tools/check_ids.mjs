import fs from 'node:fs';

const js = fs.readFileSync('js/main.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const ids = [...js.matchAll(/\$\('(\w+)'\)/g)].map((m) => m[1]);
const unique = [...new Set(ids)];
const missing = unique.filter((id) => !html.includes(`id="${id}"`));
console.log(`checked: ${unique.length}, missing: ${missing.length ? missing.join(', ') : 'none'}`);
