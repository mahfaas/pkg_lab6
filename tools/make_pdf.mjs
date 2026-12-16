import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(import.meta.dirname, '..');
const MD = path.join(ROOT, 'Отчет_ЛР6_Шульдов.md');
const HTML = path.join(ROOT, 'Отчет_ЛР6_Шульдов.html');
const PDF = path.join(ROOT, 'Отчет_ЛР6_Шульдов.pdf');
const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const TMP_PROFILE = path.join(process.env.TEMP || ROOT, 'kilo-edge-pdf-profile');

function escapeHtml(s) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function inline(s) {
  let t = escapeHtml(s);
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  return t;
}

function codeToHtml(text) {
  let t = escapeHtml(text);
  t = t
    .replace(/⎡/g, '[').replace(/⎤/g, ']')
    .replace(/⎢/g, '[').replace(/⎥/g, ']')
    .replace(/⎣/g, '[').replace(/⎦/g, ']');
  return `<pre>${t}</pre>`;
}

function splitRow(line) {
  return line.replace(/^\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
}

function isSeparator(line) {
  return /^\|[\s:|-]+\|$/.test(line.trim());
}

function convert(md) {
  const lines = md.split(/\r?\n/);
  const out = [];
  let para = [];
  let code = null;
  let table = null;
  let list = null;
  let inTitle = true;

  const flushPara = () => {
    if (para.length) {
      out.push(`<p>${inline(para.join(' '))}</p>`);
      para = [];
    }
  };
  const flushList = () => {
    if (list) {
      out.push(`<${list.tag}>${list.items.map((i) => `<li>${inline(i)}</li>`).join('')}</${list.tag}>`);
      list = null;
    }
  };
  const flushTable = () => {
    if (table) {
      const [head, ...rows] = table;
      let html = '<table><thead><tr>';
      for (const c of head) html += `<th>${inline(c)}</th>`;
      html += '</tr></thead><tbody>';
      for (const r of rows) {
        html += '<tr>';
        for (const c of r) html += `<td>${inline(c)}</td>`;
        html += '</tr>';
      }
      html += '</tbody></table>';
      out.push(html);
      table = null;
    }
  };
  const flushAll = () => {
    flushPara();
    flushList();
    flushTable();
  };

  for (const raw of lines) {
    const line = raw.trimEnd();

    if (line.startsWith('```')) {
      if (code === null) {
        flushAll();
        code = [];
      } else {
        out.push(codeToHtml(code.join('\n')));
        code = null;
      }
      continue;
    }
    if (code !== null) {
      code.push(line);
      continue;
    }

    if (/^\s*$/.test(line)) {
      flushAll();
      inTitle = false;
      continue;
    }

    if (/^(-{3,}|_{3,})$/.test(line.trim())) {
      flushAll();
      out.push('<hr>');
      continue;
    }

    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flushAll();
      const level = h[1].length;
      const cls = level === 1 ? ' class="title"' : '';
      const numbered = /^\d/.test(h[2]);
      const breakCls = level === 2 && numbered ? ' class="chapter"' : cls;
      out.push(`<h${level}${breakCls}>${inline(h[2])}</h${level}>`);
      continue;
    }

    if (line.trim().startsWith('|')) {
      flushPara();
      flushList();
      if (isSeparator(line)) continue;
      const cells = splitRow(line.trim());
      if (!table) table = [cells];
      else table.push(cells);
      continue;
    }

    const ul = line.match(/^\s*[-*]\s+(.*)$/);
    const ol = line.match(/^\s*(\d+)\.\s+(.*)$/);
    if (ul) {
      flushPara();
      flushTable();
      if (!list || list.tag !== 'ul') {
        flushList();
        list = { tag: 'ul', items: [] };
      }
      list.items.push(ul[1]);
      continue;
    }
    if (ol) {
      flushPara();
      flushTable();
      if (!list || list.tag !== 'ol') {
        flushList();
        list = { tag: 'ol', items: [] };
      }
      list.items.push(ol[2]);
      continue;
    }

    flushList();
    flushTable();
    para.push(line.trim());
  }
  flushAll();
  return out.join('\n');
}

const CSS = `
@page { size: A4; margin: 18mm 16mm 20mm 16mm; }
* { box-sizing: border-box; }
body {
  font-family: "Times New Roman", Georgia, serif;
  font-size: 11.5pt;
  line-height: 1.45;
  color: #111;
  margin: 0;
  counter-reset: h2;
}
h1 {
  font-size: 17pt;
  text-align: center;
  margin: 0 0 6pt;
}
h1.title { margin-top: 4pt; }
h2 {
  font-size: 13.5pt;
  margin: 14pt 0 8pt;
  border-bottom: 1.2pt solid #333;
  padding-bottom: 3pt;
}
h2.chapter { page-break-before: always; margin-top: 0; }
h3 { font-size: 12pt; margin: 12pt 0 6pt; }
h4 { font-size: 11pt; margin: 10pt 0 5pt; }
p { margin: 0 0 7pt; text-align: justify; }
ul, ol { margin: 0 0 8pt 0; padding-left: 22pt; }
li { margin-bottom: 3pt; text-align: justify; }
hr { border: none; border-top: 0.8pt solid #999; margin: 10pt 0; }
pre {
  font-family: "Cascadia Mono", Consolas, "Courier New", monospace;
  font-size: 9pt;
  line-height: 1.35;
  background: #f5f5f5;
  border: 0.7pt solid #ccc;
  border-radius: 3pt;
  padding: 7pt 9pt;
  margin: 0 0 9pt;
  white-space: pre;
  page-break-inside: avoid;
}
code {
  font-family: "Cascadia Mono", Consolas, "Courier New", monospace;
  font-size: 9.5pt;
  background: #f1f1f1;
  padding: 0 2pt;
}
pre code { background: none; padding: 0; }
table {
  border-collapse: collapse;
  margin: 0 auto 10pt;
  page-break-inside: avoid;
}
th, td {
  border: 0.8pt solid #555;
  padding: 3.5pt 8pt;
  font-size: 10pt;
  text-align: left;
  vertical-align: top;
}
th { background: #ececec; font-weight: bold; }
strong { font-weight: bold; }
`;

const md = fs.readFileSync(MD, 'utf8').replace(/^\uFEFF/, '');
const body = convert(md);
const html = `<!DOCTYPE html>
<html lang="ru">
<head>
<meta charset="utf-8">
<title>Отчёт по лабораторной работе № 6</title>
<style>${CSS}</style>
</head>
<body>
${body}
</body>
</html>`;
fs.writeFileSync(HTML, html, 'utf8');

fs.mkdirSync(TMP_PROFILE, { recursive: true });
execFileSync(EDGE, [
  '--headless=new',
  '--disable-gpu',
  `--user-data-dir=${TMP_PROFILE}`,
  '--no-pdf-header-footer',
  `--print-to-pdf=${PDF}`,
  pathToFileURL(HTML).href,
], { stdio: 'ignore' });

const kb = (fs.statSync(PDF).size / 1024).toFixed(1);
console.log(`OK: ${path.basename(PDF)} (${kb} KB), ${path.basename(HTML)} обновлён`);
