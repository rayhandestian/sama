// The printable book: node tools/make-print.js  ->  build/book.html
// (tools/make-pdf.py then prints that page to docs/sama-book.pdf with headless Chrome.)
//
// Puzzles are drawn the plain pencil-puzzle way: thin grid, givens as digits on
// grey. Solutions at the back use the page's own drawing (src/draw.js).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { parse } from '../src/engine.js';
import { drawBoard } from '../src/draw.js';
import { STRINGS } from '../src/words.js';

const root = new URL('../', import.meta.url);
const book = JSON.parse(readFileSync(new URL('data/book.json', root), 'utf8'));
const font = readFileSync(new URL('assets/plus-jakarta-sans-latin-wght-normal.woff2', root)).toString('base64');
const names = { 1: 'Gentle', 2: 'Steady', 3: 'Tricky', 4: 'Hard', 5: 'Fiendish', 6: 'Minimal' };
const blurbs = Object.fromEntries(Object.entries(names).map(([id, n]) => [id, STRINGS.en[n.toLowerCase() + 'Blurb']]));

function plain(p) {
  const { board, givens } = parse(p.puzzle);
  const cells = [];
  for (const i of board.live) {
    const x = (i % board.w) * 10;
    const y = ((i / board.w) | 0) * 10;
    const g = givens[i];
    cells.push(`<rect x="${x}" y="${y}" width="10" height="10" fill="${g >= 0 ? '#e4e7f0' : '#fff'}" stroke="#333" stroke-width=".18"/>` +
      (g >= 0 ? `<text x="${x + 5}" y="${y + 5}" dy=".36em" text-anchor="middle" font-size="5.6" font-weight="700">${g}</text>` : ''));
  }
  const mm = board.w > 10 ? 6.8 : board.w === 10 ? 8.0 : 8.4; // millimetres per cell, so two boards fit across a page
  return `<svg class="grid" viewBox="-0.3 -0.3 ${board.w * 10 + 0.6} ${board.h * 10 + 0.6}" style="width:${(board.w * mm).toFixed(1)}mm">${cells.join('')}` +
    `<rect x="0" y="0" width="${board.w * 10}" height="${board.h * 10}" fill="none" stroke="#111" stroke-width=".55"/></svg>`;
}
function solved(p) {
  const { board, givens } = parse(p.puzzle);
  // the font is set once in the stylesheet; dropping it from every digit keeps the file a third the size
  const inner = drawBoard(board, { values: parse(p.solution).givens, givens }).replace(/ font-family="[^"]*"/g, '').replace(/ class="[^"]*"/g, '');
  return `<svg class="sol" viewBox="0 0 ${board.w * 100} ${board.h * 100}">${inner}</svg>`;
}

let n = 0;
let level = 0;
const sections = [];
const answers = [];
for (const p of book.puzzles) {
  if (p.level !== level) {
    level = p.level;
    n = 0;
    sections.push(`${level > 1 ? '</div>' : ''}<h2>${names[level]}</h2><p class="blurb">${blurbs[level]}</p><div class="puzzles">`);
    answers.push(`${level > 1 ? '</div>' : ''}<h3>${names[level]}</h3><div class="answers">`);
  }
  n++;
  sections.push(`<figure><figcaption>${names[level]} ${n}</figcaption>${plain(p)}</figure>`);
  answers.push(`<figure>${solved(p)}<figcaption>${names[level]} ${n}</figcaption></figure>`);
}

const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Sama: the book</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
@font-face { font-family: 'Plus Jakarta Sans'; font-weight: 200 800; src: url(data:font/woff2;base64,${font}) format('woff2'); }
@page { size: A4; margin: 16mm 15mm 18mm; }
* { box-sizing: border-box; }
body { margin: 0 auto; max-width: 180mm; padding: 0 4mm; font: 500 10.5pt/1.5 'Plus Jakarta Sans', system-ui, sans-serif; color: #0E1330; }
svg text { font-family: 'Plus Jakarta Sans', system-ui, sans-serif; fill: #0E1330; }
.cover { height: 250mm; display: flex; flex-direction: column; justify-content: center; break-after: page; }
.cover .mark { font-size: 54pt; font-weight: 800; letter-spacing: -0.04em; line-height: 1; }
.cover .rule { font-size: 27pt; font-weight: 800; letter-spacing: -0.03em; line-height: 1.08; max-width: 14ch; margin: 14mm 0 3mm; }
.cover .rule2 { font-size: 13pt; font-weight: 600; color: #5a607a; max-width: 30ch; }
.cover .art { width: 96mm; margin-top: 16mm; padding: 3mm; background: #1F2F9E; border-radius: 4mm; }
.cover .art .sol { border-radius: 0; }
.cover .small { margin-top: 12mm; color: #5a607a; max-width: 62ch; }
.how { }
.how p { max-width: 68ch; margin: 0 0 3mm; }
.how .sol { width: 30mm; margin: 2mm 0 4mm; display: block; }
h2 { font-size: 20pt; font-weight: 800; letter-spacing: -0.02em; margin: 0 0 1mm; break-before: page; break-after: avoid; }
h2.first { break-before: auto; }
h3 { font-size: 12pt; font-weight: 800; margin: 6mm 0 2mm; break-after: avoid; }
.blurb { color: #5a607a; margin: 0 0 6mm; break-after: avoid; }
.puzzles { display: flex; flex-wrap: wrap; gap: 9mm 8mm; align-items: flex-start; }
figure { margin: 0; break-inside: avoid; }
.puzzles figcaption { font-weight: 700; margin-bottom: 1.2mm; }
.grid { display: block; height: auto; }
.answers { display: grid; grid-template-columns: repeat(5, 1fr); gap: 5mm 4mm; }
.answers figcaption { font-size: 8pt; font-weight: 600; text-align: center; margin-top: .8mm; }
.sol { display: block; width: 100%; height: auto; background: #1F2F9E; border-radius: 1.2mm; }
@media screen { body { padding: 12mm 6mm; } .cover { height: auto; padding: 20mm 0; } }
</style>
</head>
<body>
<section class="cover">
  <div class="mark">sama</div>
  <div class="rule">${STRINGS.en.rule}</div>
  <div class="rule2">${STRINGS.id.rule}</div>
  <div class="art">${solved(book.puzzles.filter(p => p.level === 4 && p.rows === 8 && p.cols === 8).sort((a, b) => a.givens - b.givens)[0])}</div>
  <p class="small">${book.puzzles.length} puzzles, from gentle to fiendish, and six with as few givens as can be. Every one has exactly one solution and can be solved without guessing. The rule, the puzzles and this book were made by Claude, an AI model, in one sitting; no person has checked them, but three separate programs have.</p>
</section>
<section class="how">
  <h2 class="first">How it works</h2>
  <p>${STRINGS.en.ruleMore}</p>
  ${solved({ puzzle: '.../.../...', solution: '011/122/122' })}
  <p>${STRINGS.en.howExample}</p>
  <p>That is the whole rule. Grey cells are given. Work in pencil: it helps to mark, small, the numbers a cell cannot be.</p>
  <p>The levels say what a puzzle asks of you, not how big it is. In Gentle and Steady puzzles there is always a cell you can settle by counting what is around it. From Tricky on you will sometimes need to say "suppose this were a 1…" and follow it until something breaks; the higher the level, the further you have to follow. The Minimal puzzles have the fewest givens that a board of their size can have.</p>
  <p>Solutions are at the back, drawn the way the web page draws them: equal neighbours are joined up.</p>
</section>
${sections.join('\n')}
</div>
<h2>Solutions</h2>
${answers.join('\n')}
</div>
</body>
</html>
`;
mkdirSync(new URL('build/', root), { recursive: true });
writeFileSync(new URL('build/book.html', root), html);
console.log(`build/book.html  ${(html.length / 1024).toFixed(0)} KB`);
