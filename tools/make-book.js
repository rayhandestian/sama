// Build the puzzle book: node tools/make-book.js
//
// Deterministic. Every puzzle is generated from a fixed seed, kept only if it
// meets its level's definition, and the best few candidates per slot are chosen.
// Output: data/book.json
import { writeFileSync } from 'node:fs';
import { Board, generate, deduce, rate, solve, solvableWithin, format, rng } from '../src/engine.js';

// A level is defined by what a solver needs:
//   bound     longest what-if chain allowed (0 = counting only)
//   minBound  the puzzle must actually need at least this bound
//   maxWhatifs  cap on how many what-ifs the deducer needs
//   minOpen   every round of counting offers at least this many things to find
export const LEVELS = [
  { id: 1, name: 'Gentle',   bound: 0, minBound: 0, maxWhatifs: 0, minOpen: 2 },
  { id: 2, name: 'Steady',   bound: 0, minBound: 0, maxWhatifs: 0, minOpen: 1 },
  { id: 3, name: 'Tricky',   bound: 2, minBound: 2, maxWhatifs: 4, minOpen: 1 },
  { id: 4, name: 'Hard',     bound: 4, minBound: 3, maxWhatifs: 6, minOpen: 1 },
  { id: 5, name: 'Fiendish', bound: 8, minBound: 6, maxWhatifs: 8, minOpen: 1 },
];

// [level, rows, cols, how many]
const SLOTS = [
  [1, 4, 4, 2], [1, 5, 5, 8], [1, 6, 6, 10],
  [2, 6, 6, 6], [2, 7, 7, 6], [2, 8, 8, 4], [2, 9, 7, 2], [2, 10, 10, 2],
  [3, 6, 6, 4], [3, 7, 7, 6], [3, 8, 8, 6], [3, 10, 8, 2], [3, 10, 10, 2],
  [4, 7, 7, 4], [4, 8, 8, 6], [4, 9, 9, 4], [4, 10, 8, 2], [4, 10, 10, 4],
  [5, 8, 8, 4], [5, 9, 9, 4], [5, 10, 10, 6], [5, 12, 10, 3], [5, 12, 12, 3],
];

function accepts(board, level) {
  return g => {
    if (!solvableWithin(board, g, level.bound)) return false;
    if (level.bound === 0 && level.minOpen <= 1) return true;
    const { grade } = deduce(board, g, { maxChain: level.bound });
    return grade.whatifs <= level.maxWhatifs && grade.minOpen >= level.minOpen;
  };
}

function candidate(level, h, w, seed) {
  const board = new Board(h, w);
  const p = generate(board, { rng: rng(seed), accept: accepts(board, level) });
  const r = rate(board, p.givens);
  if (!r || r.bound < level.minBound || r.bound > level.bound) return null;
  if (r.whatifs > level.maxWhatifs || r.minOpen < level.minOpen) return null;
  if (solve(board, p.givens, { limit: 2 }).count !== 1) throw new Error('generated puzzle is not unique');
  const givens = p.givens.filter(v => v >= 0).length;
  // prefer few givens and long chains of consequence
  const score = r.rounds + 2 * r.whatifs - 1.5 * givens;
  return { level: level.id, h, w, seed, puzzle: format(board, p.givens), solution: format(board, p.solution), givens, rating: r, score };
}

export function build({ tries = 14, log = () => {} } = {}) {
  const book = [];
  for (const [lv, h, w, want] of SLOTS) {
    const level = LEVELS[lv - 1];
    const pool = [];
    const seen = new Set();
    const t0 = Date.now();
    for (let k = 0; pool.length < want * 3 && k < want * tries; k++) {
      const seed = lv * 1e6 + h * 1e4 + w * 1e2 + k;
      const c = candidate(level, h, w, seed);
      if (!c || seen.has(c.solution)) continue;
      seen.add(c.solution);
      pool.push(c);
    }
    pool.sort((a, b) => b.score - a.score || a.seed - b.seed);
    const chosen = pool.slice(0, want).sort((a, b) => a.rating.whatifs - b.rating.whatifs || b.givens - a.givens);
    log(`level ${lv} ${h}x${w}: wanted ${want}, pool ${pool.length}, took ${chosen.length} (${Date.now() - t0} ms)` +
      ` givens ${chosen.map(c => c.givens).join(',')} whatifs ${chosen.map(c => c.rating.whatifs).join(',')}`);
    book.push(...chosen);
  }
  return book.map((c, i) => ({
    id: i + 1, level: c.level, rows: c.h, cols: c.w, seed: c.seed,
    puzzle: c.puzzle, solution: c.solution, givens: c.givens,
    rating: { bound: c.rating.bound, whatifs: c.rating.whatifs, maxChain: c.rating.maxChain, rounds: c.rating.rounds, minOpen: c.rating.minOpen },
  }));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const book = build({ log: console.log });
  writeFileSync(new URL('../data/book.json', import.meta.url), JSON.stringify({ levels: LEVELS.map(({ id, name }) => ({ id, name })), puzzles: book }, null, 1) + '\n');
  console.log(`wrote ${book.length} puzzles`);
}
