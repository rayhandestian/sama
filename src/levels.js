// Difficulty levels, defined by what a solver needs rather than by size.
//
//   Gentle    counting only, and every round offers at least two things to find
//   Steady    counting only, and no half-turn pair of givens can be taken away
//             (a single given sometimes can: givens are removed in symmetric pairs)
//   Tricky    a few what-ifs with two-step chains ("if this were 1, that cell breaks")
//   Hard      what-ifs with three-step chains
//   Fiendish  what-ifs with chains of four to six steps
//
// "Counting" and "what-if" are defined in engine.js.
import { Board, generate, deduce, rate, format, rng, symmetryOf } from './engine.js';

export const LEVELS = [
  { id: 1, key: 'gentle', bound: 0, minBound: 0, maxWhatifs: 0, minOpen: 2 },
  { id: 2, key: 'steady', bound: 0, minBound: 0, maxWhatifs: 0, minOpen: 1 },
  { id: 3, key: 'tricky', bound: 2, minBound: 2, maxWhatifs: 4, removals: 2 },
  { id: 4, key: 'hard', bound: 3, minBound: 3, maxWhatifs: 6, removals: 3 },
  { id: 5, key: 'fiendish', bound: 6, minBound: 4, maxWhatifs: 12, removals: 4 },
];
// maxWhatifs and removals are for an 8x8 board; craft() scales them up for larger ones.

/**
 * Try to make a puzzle of the given level from one seed.
 * Returns {puzzle, solution, givens, rating, seed} or null when this seed's
 * puzzle does not land in the level (the caller tries the next seed).
 */
export function craft(levelId, rows, cols, seed) {
  const level = LEVELS[levelId - 1];
  const board = new Board(rows, cols);
  // a bigger board has room for more hard spots: scale the allowances with its area
  const scale = Math.max(1, (rows * cols) / 64);
  const maxWhatifs = Math.round(level.maxWhatifs * scale);
  const random = rng(seed);
  let p;
  if (level.id === 1) {
    const accept = g => {
      const d = deduce(board, g, { maxChain: 0 });
      return d.solved && d.grade.minOpen >= level.minOpen;
    };
    p = generate(board, { rng: random, accept });
  } else {
    // start from a counting puzzle, then take a few more givens away for the harder levels
    p = generate(board, { rng: random, bound: 0 });
    if (level.bound > 0) {
      p = generate(board, { rng: random, bound: level.bound, solution: p.solution, from: p.givens, maxRemovals: Math.round(level.removals * scale) });
    }
  }
  // a symmetric solution gives half the grid away to anyone who notices
  if (symmetryOf(board, p.solution)) return null;
  const r = rate(board, p.givens, level.bound);
  if (!r || r.bound < level.minBound || r.whatifs > maxWhatifs) return null;
  if (level.bound > 0 && r.whatifs < 1) return null;
  return {
    seed,
    puzzle: format(board, p.givens),
    solution: format(board, p.solution),
    givens: p.givens.reduce((k, v) => k + (v >= 0 ? 1 : 0), 0),
    rating: { bound: r.bound, whatifs: r.whatifs, maxChain: r.maxChain, rounds: r.rounds, minOpen: r.minOpen },
  };
}

/** Walk seeds from `seed` upward until one makes a puzzle of the level. */
export function craftAny(levelId, rows, cols, seed, maxTries = 400) {
  for (let k = 0; k < maxTries; k++) {
    const p = craft(levelId, rows, cols, seed + k);
    if (p) return p;
  }
  return null;
}
