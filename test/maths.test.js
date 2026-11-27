// Small checks of claims made in docs/maths.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Board, parse, isSama, solve, canonicalForm } from '../src/engine.js';

/** The pattern from the existence proof: rows repeat (stripe, stripe, wall), columns repeat with period 3. */
function woven(h, w) {
  // columns: start with a vertical domino when w leaves remainder 0 or 1 on division by 3, with a block when it leaves 2
  const colKind = c => ((w % 3 === 2 ? c + 1 : c) % 3 === 0 ? 'D' : 'B');
  // rows: start with a wall when h leaves remainder 1, with a stripe otherwise
  const rowKind = r => ((h % 3 === 1 ? r + 2 : r) % 3 === 2 ? 'W' : 'S');
  const g = new Int8Array(h * w);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const wall = rowKind(r) === 'W';
      const dom = colKind(c) === 'D';
      g[r * w + c] = wall ? (dom ? 0 : 1) : dom ? 1 : 2;
    }
  }
  return g;
}

test('every rectangle up to 24x24 has a Sama grid: the woven pattern of blocks, pairs and dots', () => {
  for (let h = 1; h <= 24; h++) {
    for (let w = 1; w <= 24; w++) assert.ok(isSama(new Board(h, w), woven(h, w)), `${h}x${w}`);
  }
});

test('the plane has a grid with 3s: 0s on a perfect code, 3s everywhere else (checked on a 5x5 torus)', () => {
  const n = 5;
  const v = (x, y) => ((x + 2 * y) % 5 === 0 ? 0 : 3);
  for (let x = 0; x < n; x++) {
    for (let y = 0; y < n; y++) {
      const nb = [[x + 1, y], [x + 4, y], [x, y + 1], [x, y + 4]].map(([a, b]) => v(a % n, b % n));
      assert.equal(nb.filter(u => u === v(x, y)).length, v(x, y));
    }
  }
});

test('the checkerboard lemma: 0s carry the whole colour imbalance, in every 5x5 and 6x6 grid', () => {
  for (const n of [5, 6]) {
    const board = new Board(n, n);
    for (const s of solve(board, null, { limit: Infinity }).solutions) {
      let zeros = 0;
      let cells = 0;
      for (let i = 0; i < n * n; i++) {
        const sign = (((i / n) | 0) + (i % n)) % 2 === 0 ? 1 : -1;
        cells += sign;
        if (s[i] === 0) zeros += sign;
      }
      assert.equal(zeros, cells);
    }
  }
});

test('loops of 2s have length 4 or at least 8, never 6, in every 6x6 grid', () => {
  const n = 6;
  const board = new Board(n, n);
  const lengths = new Set();
  for (const s of solve(board, null, { limit: Infinity }).solutions) {
    const seen = new Uint8Array(n * n);
    for (let i = 0; i < n * n; i++) {
      if (s[i] !== 2 || seen[i]) continue;
      let size = 0;
      const stack = [i];
      seen[i] = 1;
      while (stack.length) {
        const x = stack.pop();
        size++;
        for (const y of board.nb[x]) if (s[y] === 2 && !seen[y]) { seen[y] = 1; stack.push(y); }
      }
      lengths.add(size);
    }
  }
  assert.ok(lengths.has(4) && lengths.has(8));
  assert.ok(!lengths.has(6) && !lengths.has(2));
  assert.ok([...lengths].every(l => l % 2 === 0));
});

test('a row of five cells with a stub under the middle has no Sama grid, and no smaller board lacks one', () => {
  assert.equal(solve(parse('...../##.##').board, null, { limit: 1 }).count, 0);
  // every connected board of at most five cells fits, after a turn if need be, in a 3x5 rectangle
  for (let mask = 1; mask < 1 << 15; mask++) {
    const cells = [];
    for (let i = 0; i < 15; i++) if ((mask >> i) & 1) cells.push(i);
    if (cells.length > 5) continue;
    const holes = [];
    for (let i = 0; i < 15; i++) if (!((mask >> i) & 1)) holes.push(i);
    assert.equal(solve(new Board(3, 5, holes), null, { limit: 1 }).count, 1, `mask ${mask}`);
  }
});

test('the stored lists of fewest-givens puzzles are what the page claims: unique, and 1, 1, 2, 2, 3, 3 givens', () => {
  const expect = { 3: 1, 4: 1, 5: 2, 6: 2, 7: 3, 8: 3 };
  for (const [n, k] of Object.entries(expect)) {
    const lines = readFileSync(new URL(`../math/fewest/${n}.txt`, import.meta.url), 'utf8').trim().split('\n');
    const shapes = new Set();
    for (const line of lines) {
      const [puzzle, solution] = line.split(' ');
      const { board, givens } = parse(puzzle);
      assert.equal(givens.filter(v => v >= 0).length, k);
      assert.equal(solve(board, givens, { limit: 2 }).count, 1);
      shapes.add(canonicalForm(board, parse(solution).givens));
    }
    assert.ok(shapes.size >= 1);
  }
});

test('a 9x9 puzzle with four givens has exactly one solution', () => {
  const [puzzle, solution] = readFileSync(new URL('../math/fewest/9-example.txt', import.meta.url), 'utf8').trim().split(' ');
  const { board, givens } = parse(puzzle);
  assert.equal(givens.filter(v => v >= 0).length, 4);
  const res = solve(board, givens, { limit: 2 });
  assert.equal(res.count, 1);
  assert.equal([...res.solutions[0]].join(''), solution.replaceAll('/', ''));
});
