import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, parse, format, solve, deduce, rate, solvableWithin, generate, rng, BOUNDS } from '../src/engine.js';

const EASY = '....../....../....0./....../.2..0./2...2.';
const TRICKY = '...1../.1..../....../.....2/....../1...0.';

test('solvableWithin(…, 0) is true exactly when counting alone finishes the grid', () => {
  assert.equal(solvableWithin(parse(EASY).board, parse(EASY).givens, 0), true);
  assert.equal(solvableWithin(parse(TRICKY).board, parse(TRICKY).givens, 0), false);
});

test('solvableWithin with a generous bound accepts a puzzle that needs what-ifs', () => {
  assert.equal(solvableWithin(parse(TRICKY).board, parse(TRICKY).givens, 8), true);
});

test('solvableWithin rejects a puzzle with several solutions at any bound', () => {
  assert.equal(solvableWithin(new Board(3, 3), null, 99), false);
});

test('rate reports bound 0 for a counting puzzle', () => {
  const { board, givens } = parse(EASY);
  const r = rate(board, givens);
  assert.equal(r.bound, 0);
  assert.equal(r.whatifs, 0);
});

test('rate finds the smallest what-if bound that solves the puzzle', () => {
  const { board, givens } = parse(TRICKY);
  const r = rate(board, givens);
  assert.ok(r.bound >= 2);
  assert.ok(r.whatifs >= 1);
  assert.ok(r.maxChain <= r.bound);
  const easier = BOUNDS[BOUNDS.indexOf(r.bound) - 1];
  assert.equal(deduce(board, givens, { maxChain: easier }).solved, false);
  assert.equal(deduce(board, givens, { maxChain: r.bound }).solved, true);
});

test('rate returns null when the puzzle cannot be deduced', () => {
  assert.equal(rate(new Board(3, 3), null), null);
});

test('generate makes a puzzle with one solution whose givens agree with it', () => {
  const board = new Board(6, 6);
  const p = generate(board, { rng: rng(1) });
  const res = solve(board, p.givens, { limit: 2 });
  assert.equal(res.count, 1);
  assert.equal(format(board, res.solutions[0]), format(board, p.solution));
  for (const i of board.live) assert.ok(p.givens[i] === -1 || p.givens[i] === p.solution[i]);
});

test('by default a generated puzzle is solvable by counting alone', () => {
  const board = new Board(7, 7);
  const p = generate(board, { rng: rng(2) });
  assert.equal(solvableWithin(board, p.givens, 0), true);
});

test('a generated puzzle has no spare givens: removing any symmetric pair breaks it', () => {
  const board = new Board(6, 6);
  const p = generate(board, { rng: rng(3), symmetry: 'rot180' });
  for (const i of board.live) {
    if (p.givens[i] < 0) continue;
    const g = p.givens.slice();
    g[i] = -1;
    g[board.n - 1 - i] = -1;
    assert.equal(solvableWithin(board, g, 0), false);
  }
});

test('with rot180 symmetry the givens sit in a pattern that looks the same upside down', () => {
  const board = new Board(8, 8);
  const p = generate(board, { rng: rng(4), symmetry: 'rot180' });
  for (const i of board.live) assert.equal(p.givens[i] >= 0, p.givens[board.n - 1 - i] >= 0);
});

test('with no symmetry every single given is needed', () => {
  const board = new Board(6, 6);
  const p = generate(board, { rng: rng(5), symmetry: 'none' });
  for (const i of board.live) {
    if (p.givens[i] < 0) continue;
    const g = p.givens.slice();
    g[i] = -1;
    assert.equal(solvableWithin(board, g, 0), false);
  }
});

test('the same seed generates the same puzzle', () => {
  const board = new Board(7, 7);
  const a = generate(board, { rng: rng(9) });
  const b = generate(board, { rng: rng(9) });
  assert.equal(format(board, a.givens), format(board, b.givens));
});

test('a higher bound allows fewer givens on the same solution', () => {
  const board = new Board(8, 8);
  let easy = 0;
  let hard = 0;
  for (let seed = 1; seed <= 5; seed++) {
    const solution = solve(board, null, { limit: 1, rng: rng(seed) }).solutions[0];
    easy += generate(board, { rng: rng(seed), bound: 0, solution }).givens.filter(v => v >= 0).length;
    hard += generate(board, { rng: rng(seed), bound: 4, solution }).givens.filter(v => v >= 0).length;
  }
  assert.ok(hard < easy, `hard ${hard} vs easy ${easy}`);
});

test('generate works around holes and never puts a given in one', () => {
  const { board } = parse('....../.#..#./....../....../.#..#./......');
  const p = generate(board, { rng: rng(6) });
  assert.equal(solve(board, p.givens, { limit: 2 }).count, 1);
  for (let i = 0; i < board.n; i++) if (board.hole[i]) assert.equal(p.givens[i], -1);
});

test('generate returns null for a board that admits no Sama grid', () => {
  // a row of five with a stub under the middle: the stub and the two ends cannot all be satisfied
  const { board } = parse('...../##.##');
  assert.equal(solve(board, null, { limit: 1 }).count, 0);
  assert.equal(generate(board, { rng: rng(1) }), null);
});

test('generate keeps only puzzles the accept callback approves of', () => {
  const board = new Board(6, 6);
  // "gentle": counting only, and never a round with just one thing to find
  const accept = g => {
    const res = deduce(board, g, { maxChain: 0 });
    return res.solved && res.grade.minOpen >= 2;
  };
  const p = generate(board, { rng: rng(8), accept });
  const g = deduce(board, p.givens, { maxChain: 0 });
  assert.equal(g.solved, true);
  assert.ok(g.grade.minOpen >= 2);
});

test('generate can start from an existing puzzle and only ever removes givens from it', () => {
  const board = new Board(8, 8);
  const base = generate(board, { rng: rng(21), bound: 0 });
  const harder = generate(board, { rng: rng(22), bound: 4, solution: base.solution, from: base.givens });
  let removed = 0;
  for (const i of board.live) {
    if (harder.givens[i] >= 0) assert.equal(base.givens[i], harder.givens[i]);
    else if (base.givens[i] >= 0) removed++;
  }
  assert.ok(removed > 0);
  assert.equal(solve(board, harder.givens, { limit: 2 }).count, 1);
});

test('maxRemovals caps how many symmetric groups are taken away', () => {
  const board = new Board(8, 8);
  const base = generate(board, { rng: rng(21), bound: 0 });
  const harder = generate(board, { rng: rng(22), bound: 4, solution: base.solution, from: base.givens, maxRemovals: 1 });
  const count = g => g.filter(v => v >= 0).length;
  const diff = count(base.givens) - count(harder.givens);
  assert.ok(diff >= 1 && diff <= 2, `removed ${diff} givens`);
  for (const i of board.live) if (harder.givens[i] >= 0) assert.equal(base.givens[i], harder.givens[i]);
});
