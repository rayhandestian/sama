import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, solve, rate, deduce, symmetryOf } from '../src/engine.js';
import { LEVELS, craft, craftAny } from '../src/levels.js';

test('there are five levels, numbered 1 to 5', () => {
  assert.deepEqual(LEVELS.map(l => l.id), [1, 2, 3, 4, 5]);
});

test('craft returns a uniquely solvable puzzle with its solution, or null if the seed misses the level', () => {
  let made = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const p = craft(2, 6, 6, seed);
    if (!p) continue;
    made++;
    const { board, givens } = parse(p.puzzle);
    const res = solve(board, givens, { limit: 2 });
    assert.equal(res.count, 1);
    assert.equal(p.solution.replaceAll('/', ''), [...res.solutions[0]].join(''));
  }
  assert.ok(made >= 3);
});

test('a level-1 puzzle needs counting only and never offers fewer than two things to find', () => {
  const p = craftAny(1, 5, 5, 100);
  const { board, givens } = parse(p.puzzle);
  const g = deduce(board, givens, { maxChain: 0 });
  assert.equal(g.solved, true);
  assert.ok(g.grade.minOpen >= 2);
});

test('a level-2 puzzle is solved by counting alone', () => {
  const p = craftAny(2, 7, 7, 100);
  const { board, givens } = parse(p.puzzle);
  assert.equal(rate(board, givens).bound, 0);
});

for (const [level, lo, hi] of [[3, 2, 2], [4, 3, 3], [5, 4, 6]]) {
  test(`a level-${level} puzzle needs what-ifs with chains of ${lo} to ${hi}, and not too many of them`, () => {
    const p = craftAny(level, 7, 7, 100);
    const { board, givens } = parse(p.puzzle);
    const r = rate(board, givens);
    assert.ok(r.bound >= lo && r.bound <= hi, `bound ${r.bound}`);
    assert.ok(r.whatifs >= 1 && r.whatifs <= LEVELS[level - 1].maxWhatifs, `whatifs ${r.whatifs}`); // 7x7 is under the 8x8 baseline, so no scaling
    assert.deepEqual(p.rating, { bound: r.bound, whatifs: r.whatifs, maxChain: r.maxChain, rounds: r.rounds, minOpen: r.minOpen });
  });
}

test('craftAny walks seeds until one lands, and reports which', () => {
  const a = craftAny(3, 6, 6, 500);
  const b = craftAny(3, 6, 6, 500);
  assert.equal(a.puzzle, b.puzzle);
  assert.ok(a.seed >= 500);
  assert.equal(craft(3, 6, 6, a.seed).puzzle, a.puzzle);
});

test('craft never returns a puzzle whose solution has a symmetry', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const p = craft(2, 5, 5, seed);
    if (!p) continue;
    const { board, givens } = parse(p.solution);
    assert.equal(symmetryOf(board, givens), null, p.solution);
  }
});
