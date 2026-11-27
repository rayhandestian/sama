import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, parse, format, isSama, domains, propagate, solve, rng } from '../src/engine.js';

const EXAMPLE = '....../....../....0./....../.2..0./2...2.';
const EXAMPLE_SOLUTION = '011220/220221/221101/110222/221202/221222';

function single(dom, i) {
  const d = dom[i];
  return d === 1 ? 0 : d === 2 ? 1 : d === 4 ? 2 : -1;
}

test('a 2 in a corner forces both of its neighbours to be 2', () => {
  const { board, givens } = parse('2../.../...');
  const dom = domains(board, givens);
  assert.equal(propagate(board, dom), true);
  assert.equal(single(dom, 1), 2);
  assert.equal(single(dom, 3), 2);
});

test('a 0 cannot sit next to another 0', () => {
  const { board, givens } = parse('0../.../...');
  const dom = domains(board, givens);
  propagate(board, dom);
  assert.equal(dom[1] & 1, 0);
  assert.equal(dom[3] & 1, 0);
});

test('a 1 with a single place left for its partner fixes the partner', () => {
  const { board, givens } = parse('1.');
  const dom = domains(board, givens);
  assert.equal(propagate(board, dom), true);
  assert.equal(single(dom, 1), 1);
});

test('propagation reports a contradiction when a given cannot be true', () => {
  const { board, givens } = parse('0.');
  assert.equal(propagate(board, domains(board, givens)), false);
});

test('a 2 that already has its two twins bars its other neighbours from being 2', () => {
  const { board, givens } = parse('.2./22./...');
  const dom = domains(board, givens);
  propagate(board, dom);
  // centre cell (index 4) is 2 with twins above and to the left
  assert.equal(dom[5] & 4, 0);
  assert.equal(dom[7] & 4, 0);
});

test('counting alone solves the example puzzle', () => {
  const { board, givens } = parse(EXAMPLE);
  const dom = domains(board, givens);
  assert.equal(propagate(board, dom), true);
  const got = board.live.map(i => single(dom, i));
  assert.equal(format(board, got), EXAMPLE_SOLUTION);
});

test('square boards have 1, 1, 5, 21, 193, 746 Sama grids for sides 1 to 6', () => {
  const counts = [1, 2, 3, 4, 5, 6].map(n => solve(new Board(n, n), null, { limit: Infinity }).count);
  assert.deepEqual(counts, [1, 1, 5, 21, 193, 746]);
});

test('every grid the solver returns is a Sama grid, and they are all different', () => {
  const board = new Board(5, 5);
  const { solutions } = solve(board, null, { limit: Infinity });
  assert.equal(solutions.length, 193);
  assert.ok(solutions.every(s => isSama(board, s)));
  assert.equal(new Set(solutions.map(s => format(board, s))).size, 193);
});

test('the example puzzle has exactly one solution', () => {
  const { board, givens } = parse(EXAMPLE);
  const res = solve(board, givens, { limit: 2 });
  assert.equal(res.count, 1);
  assert.equal(format(board, res.solutions[0]), EXAMPLE_SOLUTION);
});

test('solve stops at the limit', () => {
  assert.equal(solve(new Board(5, 5), null, { limit: 2 }).count, 2);
});

test('solve finds nothing when the givens contradict each other', () => {
  const { board, givens } = parse('00./.../...');
  assert.equal(solve(board, givens, { limit: 2 }).count, 0);
});

test('a board with a hole is solved around the hole', () => {
  // a 3x3 ring of cells around a missing centre: the ring of eight 2s is one solution
  const { board } = parse('.../.#./...');
  const { solutions } = solve(board, null, { limit: Infinity });
  assert.ok(solutions.some(s => format(board, s) === '222/2#2/222'));
  assert.ok(solutions.every(s => isSama(board, s)));
});

test('the same seed gives the same random solution, different seeds usually differ', () => {
  const board = new Board(8, 8);
  const a = solve(board, null, { limit: 1, rng: rng(42) }).solutions[0];
  const b = solve(board, null, { limit: 1, rng: rng(42) }).solutions[0];
  const c = solve(board, null, { limit: 1, rng: rng(43) }).solutions[0];
  assert.equal(format(board, a), format(board, b));
  assert.notEqual(format(board, a), format(board, c));
});

test('a given 3 can never be satisfied, so the puzzle has no solution', () => {
  const { board, givens } = parse('.../.3./...');
  assert.equal(solve(board, givens, { limit: 2 }).count, 0);
  assert.equal(propagate(board, domains(board, givens)), false);
});

test('a random grid for a big board comes quickly whatever the seed', () => {
  // random search on an empty board can thrash for minutes on an unlucky seed unless it restarts
  const board = new Board(12, 12);
  const t0 = Date.now();
  for (let seed = 777400; seed < 777440; seed++) {
    const s = solve(board, null, { limit: 1, rng: rng(seed) }).solutions[0];
    assert.ok(isSama(board, s));
  }
  assert.ok(Date.now() - t0 < 10000, `took ${Date.now() - t0} ms`);
});
