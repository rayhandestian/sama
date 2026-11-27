// Draw the pictures used in the README and docs: node tools/make-figures.js
// Everything comes from the same drawing code as the page (src/draw.js).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { parse } from '../src/engine.js';
import { drawBoard, COLORS } from '../src/draw.js';

const out = new URL('../docs/img/', import.meta.url);
mkdirSync(out, { recursive: true });
const book = JSON.parse(readFileSync(new URL('../data/book.json', import.meta.url), 'utf8')).puzzles;

/** Several boards in a row on the page colour. Each panel: {text, values?, notes?, labels?}. */
function strip(panels, { width = 720, pad = 28, gap = 56, title = '' } = {}) {
  let x = pad;
  let height = 0;
  const parts = [];
  for (const p of panels) {
    const { board, givens } = parse(p.text);
    const values = p.values ? parse(p.values).givens : givens;
    const notes = new Uint8Array(board.n);
    for (const [cell, mask] of p.notes || []) notes[cell] = mask;
    parts.push(`<g transform="translate(${x} ${pad})">${drawBoard(board, { values, givens, notes, labels: p.labels || null, dim: false })}</g>`);
    x += board.w * 100 + gap;
    height = Math.max(height, board.h * 100);
  }
  const W = x - gap + pad;
  const H = height + 2 * pad;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${width}" role="img">` +
    `<title>${title}</title><rect width="${W}" height="${H}" rx="24" fill="${COLORS.page}"/>${parts.join('')}</svg>\n`;
}
const save = (name, svg) => {
  writeFileSync(new URL(name, out), svg);
  console.log('docs/img/' + name);
};
const L = (...cells) => cells.map((cell, k) => ({ cell, label: String.fromCharCode(65 + k) }));

// the front page: a hard 8x8 from the book, before and after
const hero = book.filter(p => p.level === 4 && p.rows === 8 && p.cols === 8).sort((a, b) => a.givens - b.givens)[0];
save('hero.svg', strip([{ text: hero.puzzle }, { text: hero.puzzle, values: hero.solution }], { width: 860, title: `Puzzle ${hero.id} and its solution` }));

// three givens are enough for an 8x8 board
const three = book.find(p => p.level === 6 && p.rows === 8);
save('three-givens.svg', strip([{ text: three.puzzle }, { text: three.puzzle, values: three.solution }], { width: 860, title: 'An 8x8 puzzle with three givens, and its only solution' }));

// and four for a 9x9 board
const [nineP, nineS] = readFileSync(new URL('../math/fewest/9-example.txt', import.meta.url), 'utf8').trim().split(' ');
save('four-givens.svg', strip([{ text: nineP }, { text: nineP, values: nineS }], { width: 860, title: 'A 9x9 puzzle with four givens, and its only solution' }));

// the rule at a glance
save('example.svg', strip([{ text: '.../.../...', values: '011/122/122' }], { width: 220, title: 'A finished 3x3 grid' }));

// techniques: what you see, and what follows
const N2 = 0b100, N1 = 0b010, N0 = 0b001;
save('saturation.svg', strip([
  { text: '.2./22./...', labels: L(4) },
  { text: '.2./22./...', labels: L(4), notes: [[5, N2], [7, N2]] },
], { width: 440, title: 'Saturation' }));
save('squeeze.svg', strip([
  { text: '2../.../...', labels: L(0) },
  { text: '2../.../...', values: '22./2../...', labels: L(0) },
], { width: 440, title: 'Squeeze' }));
save('double-shadow.svg', strip([
  { text: '.../0.1/..1', labels: L(4) },
  { text: '.../0.1/..1', values: '.../021/..1', labels: L(4) },
], { width: 440, title: 'Double shadow' }));
save('dead-corner.svg', strip([
  { text: '.1./.../...', labels: L(0) },
  { text: '.1./.../...', labels: L(0), notes: [[0, N2]] },
], { width: 440, title: 'Dead corner' }));
save('corner-pinch.svg', strip([
  { text: '..11/..../....', labels: L(1, 5) },
  { text: '..11/..../....', values: '..11/.2../....', labels: L(1, 5), notes: [[1, N1]] },
], { width: 560, title: 'Corner pinch' }));
save('overload.svg', strip([
  { text: '.2./2.2/...', labels: L(4) },
  { text: '.2./2.2/...', labels: L(4), notes: [[4, N2]] },
], { width: 440, title: 'Overload' }));
save('walled-in.svg', strip([
  { text: '.2./2.2/.2.', labels: L(4) },
  { text: '.2./2.2/.2.', values: '.2./202/.2.', labels: L(4) },
], { width: 440, title: 'Walled in' }));
