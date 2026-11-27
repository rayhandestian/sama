// Build the puzzle book: node tools/make-book.js
//
// Deterministic. Every puzzle comes from a fixed seed through the level recipes
// in src/levels.js; for each slot a pool of candidates is made and the ones with
// the fewest givens and the longest chains of consequence are kept.
// Output: data/book.json
import { writeFileSync } from 'node:fs';
import { LEVELS, craft } from '../src/levels.js';

// [level, rows, cols, how many]
export const SLOTS = [
  [1, 4, 4, 2], [1, 5, 5, 5], [1, 6, 6, 5],
  [2, 6, 6, 5], [2, 7, 7, 5], [2, 8, 8, 4], [2, 9, 7, 2], [2, 9, 9, 2], [2, 10, 10, 2],
  [3, 6, 6, 4], [3, 7, 7, 6], [3, 8, 8, 6], [3, 9, 9, 3], [3, 10, 8, 2], [3, 10, 10, 3],
  [4, 6, 6, 2], [4, 7, 7, 5], [4, 8, 8, 6], [4, 9, 9, 4], [4, 10, 8, 3], [4, 10, 10, 4],
  [5, 7, 7, 2], [5, 8, 8, 4], [5, 9, 9, 4], [5, 10, 10, 5], [5, 12, 10, 3], [5, 12, 12, 2],
];

const score = c => c.rating.rounds + 2 * c.rating.whatifs - 1.5 * c.givens;

export function build({ log = () => {} } = {}) {
  const puzzles = [];
  for (const [lv, rows, cols, want] of SLOTS) {
    const pool = [];
    const seen = new Set();
    const t0 = Date.now();
    for (let k = 0; pool.length < want * 3 && k < want * 40; k++) {
      const c = craft(lv, rows, cols, lv * 1e6 + rows * 1e4 + cols * 1e2 + k);
      if (!c || seen.has(c.solution)) continue;
      seen.add(c.solution);
      pool.push(c);
    }
    pool.sort((a, b) => score(b) - score(a) || a.seed - b.seed);
    const chosen = pool.slice(0, want).sort((a, b) => a.rating.whatifs - b.rating.whatifs || b.givens - a.givens || a.seed - b.seed);
    if (chosen.length < want) throw new Error(`level ${lv} ${rows}x${cols}: only ${chosen.length} of ${want}`);
    log(`level ${lv} ${rows}x${cols}: pool ${pool.length} in ${Date.now() - t0} ms; givens ${chosen.map(c => c.givens).join(',')}; what-ifs ${chosen.map(c => c.rating.whatifs).join(',')}; rounds ${chosen.map(c => c.rating.rounds).join(',')}`);
    for (const c of chosen) puzzles.push({ level: lv, rows, cols, ...c });
  }
  return {
    levels: LEVELS.map(({ id, key }) => ({ id, key })),
    puzzles: puzzles.map((p, i) => ({ id: i + 1, level: p.level, rows: p.rows, cols: p.cols, seed: p.seed, givens: p.givens, puzzle: p.puzzle, solution: p.solution, rating: p.rating })),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const book = build({ log: console.log });
  writeFileSync(new URL('../data/book.json', import.meta.url), JSON.stringify(book, null, 1) + '\n');
  console.log(`wrote ${book.puzzles.length} puzzles to data/book.json`);
}
