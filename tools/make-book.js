// Build the puzzle book: node tools/make-book.js
//
// Deterministic. Every puzzle comes from a fixed seed through the level recipes
// in src/levels.js; for each slot a pool of candidates is made and the ones with
// the fewest givens and the longest chains of consequence are kept.
// Output: data/book.json
import { readFileSync, writeFileSync } from 'node:fs';
import { LEVELS, craft } from '../src/levels.js';
import { parse, rate, symmetryOf, canonicalForm } from '../src/engine.js';

/** The chapter after the five levels: puzzles with the fewest givens possible. */
export const MINIMAL = 6;

/**
 * math/fewest/N.txt lists every N x N puzzle with the minimum number of givens
 * (found by math/fewest.cpp). Take the friendliest one of each size: an
 * asymmetric solution if there is one, then the shortest what-ifs, then the fewest.
 */
function minimalChapter() {
  const out = [];
  for (const n of [3, 4, 5, 6, 7, 8]) {
    const lines = readFileSync(new URL(`../math/fewest/${n}.txt`, import.meta.url), 'utf8').trim().split('\n');
    const rated = [];
    for (const line of lines) {
      const [puzzle, solution] = line.split(' ');
      const { board, givens } = parse(puzzle);
      const r = rate(board, givens, 12);
      if (!r) continue;
      const lopsided = symmetryOf(board, parse(solution).givens) ? 1 : 0;
      rated.push({ puzzle, solution, r, key: [lopsided, r.bound, r.whatifs, puzzle] });
    }
    rated.sort((a, b) => {
      for (let k = 0; k < 4; k++) if (a.key[k] !== b.key[k]) return a.key[k] < b.key[k] ? -1 : 1;
      return 0;
    });
    const best = rated[0];
    out.push({
      level: MINIMAL, rows: n, cols: n, seed: 0, givens: [...best.puzzle].filter(ch => ch >= '0' && ch <= '2').length,
      puzzle: best.puzzle, solution: best.solution,
      rating: { bound: best.r.bound, whatifs: best.r.whatifs, maxChain: best.r.maxChain, rounds: best.r.rounds, minOpen: best.r.minOpen },
    });
  }
  return out;
}

// [level, rows, cols, how many]
export const SLOTS = [
  [1, 4, 4, 1], [1, 5, 5, 6], [1, 6, 6, 5],
  [2, 6, 6, 5], [2, 7, 7, 5], [2, 8, 8, 4], [2, 9, 7, 2], [2, 9, 9, 2], [2, 10, 10, 2],
  [3, 6, 6, 4], [3, 7, 7, 6], [3, 8, 8, 6], [3, 9, 9, 3], [3, 10, 8, 2], [3, 10, 10, 3],
  [4, 6, 6, 2], [4, 7, 7, 5], [4, 8, 8, 6], [4, 9, 9, 4], [4, 10, 8, 3], [4, 10, 10, 4],
  [5, 7, 7, 2], [5, 8, 8, 4], [5, 9, 9, 4], [5, 10, 10, 5], [5, 12, 10, 3], [5, 12, 12, 2],
];

const score = c => c.rating.rounds + 2 * c.rating.whatifs - 1.5 * c.givens;

export function build({ log = () => {} } = {}) {
  const puzzles = [];
  const used = new Set(); // solutions already in the book, up to turning and flipping
  for (const [lv, rows, cols, want] of SLOTS) {
    const pool = [];
    const seen = new Set();
    const t0 = Date.now();
    for (let k = 0; pool.length < want * 3 && k < want * 60; k++) {
      const c = craft(lv, rows, cols, lv * 1e6 + rows * 1e4 + cols * 1e2 + k);
      if (!c) continue;
      const sol = parse(c.solution);
      c.shape = canonicalForm(sol.board, sol.givens);
      if (seen.has(c.shape) || used.has(c.shape)) continue;
      seen.add(c.shape);
      pool.push(c);
    }
    pool.sort((a, b) => score(b) - score(a) || a.seed - b.seed);
    const chosen = pool.slice(0, want).sort((a, b) => a.rating.whatifs - b.rating.whatifs || b.givens - a.givens || a.seed - b.seed);
    if (chosen.length < want) throw new Error(`level ${lv} ${rows}x${cols}: only ${chosen.length} of ${want}`);
    log(`level ${lv} ${rows}x${cols}: pool ${pool.length} in ${Date.now() - t0} ms; givens ${chosen.map(c => c.givens).join(',')}; what-ifs ${chosen.map(c => c.rating.whatifs).join(',')}; rounds ${chosen.map(c => c.rating.rounds).join(',')}`);
    for (const c of chosen) {
      used.add(c.shape);
      puzzles.push({ level: lv, rows, cols, ...c });
    }
  }
  const minimal = minimalChapter();
  log(`minimal: ${minimal.map(p => `${p.rows}x${p.cols} with ${p.givens}`).join(', ')}`);
  puzzles.push(...minimal);
  return {
    levels: [...LEVELS.map(({ id, key }) => ({ id, key })), { id: MINIMAL, key: 'minimal' }],
    puzzles: puzzles.map((p, i) => ({ id: i + 1, level: p.level, rows: p.rows, cols: p.cols, seed: p.seed, givens: p.givens, puzzle: p.puzzle, solution: p.solution, rating: p.rating })),
  };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const book = build({ log: console.log });
  writeFileSync(new URL('../data/book.json', import.meta.url), JSON.stringify(book, null, 1) + '\n');
  console.log(`wrote ${book.puzzles.length} puzzles to data/book.json`);
}
