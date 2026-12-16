import fs from 'node:fs';
import zlib from 'node:zlib';

const html = fs.readFileSync('Отчет_ЛР6_Шульдов.html', 'utf8');
const checks = [
  ['заголовок-титул', html.includes('<h1 class="title">Отчёт по лабораторной работе № 6</h1>')],
  ['глав с разрывом страницы (6)', (html.match(/<h2 class="chapter">/g) || []).length === 6],
  ['таблиц (>= 3)', (html.match(/<table>/g) || []).length >= 3],
  ['код-блоков (>= 5)', (html.match(/<pre>/g) || []).length >= 5],
  ['ASCII-скобки в матрицах', !/[⎡⎢⎣⎤⎥⎦]/.test(html)],
  ['формула Родрига', html.includes('u·(u·v)·(1 − cos θ)')],
  ['сквозной пример', html.includes('577,78') || html.includes('577,77')],
  ['кириллица не искажена', html.includes('Шульдов Станислав, группа 11')],
  ['конвейер', html.includes('M = T · R_оси · Rz · Ry · Rx · S')],
  ['нет раздела запуска', !html.includes('## 6. Запуск')],
];
let bad = 0;
for (const [name, okv] of checks) {
  console.log(`${okv ? 'OK  ' : 'FAIL'} ${name}`);
  if (!okv) bad++;
}

const pdf = fs.readFileSync('Отчет_ЛР6_Шульдов.pdf');
let pages = 0;
const re = /stream\r?\n?/g;
let m;
while ((m = re.exec(pdf.toString('latin1'))) !== null) {
  const start = m.index + m[0].length;
  const end = pdf.indexOf('endstream', start);
  if (end < 0) continue;
  const chunk = pdf.subarray(start, end);
  try {
    const inflated = zlib.inflateSync(chunk).toString('latin1');
    pages += (inflated.match(/\/Type\s*\/Page[^s]/g) || []).length;
  } catch {
    const raw = chunk.toString('latin1');
    pages += (raw.match(/\/Type\s*\/Page[^s]/g) || []).length;
  }
}
console.log(`PDF: ${(pdf.length / 1024).toFixed(1)} KB, объектов-страниц в потоках: ${pages}`);
if (bad > 0 || pages < 4) process.exit(1);
