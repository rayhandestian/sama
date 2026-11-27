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

test('a patch with no 2 can be three cells wide: a counterexample, from a reviewer, to an earlier claim', () => {
  const { board, givens } = parse('1022201/1221221/2201022/2110112/2201022/0221220/1122211');
  assert.ok(isSama(board, givens));
  for (let r = 2; r <= 4; r++) for (let c = 2; c <= 4; c++) assert.notEqual(givens[r * 7 + c], 2);
});

test('five of the 35 six-cell boards have no Sama grid', () => {
  // grow every board of six cells, up to turning and flipping
  const canon = cells => {
    let best = null;
    for (let t = 0; t < 8; t++) {
      const pts = cells.map(([x, y]) => {
        let [a, b] = t & 4 ? [y, x] : [x, y];
        if (t & 1) a = -a;
        if (t & 2) b = -b;
        return [a, b];
      });
      const mx = Math.min(...pts.map(p => p[0]));
      const my = Math.min(...pts.map(p => p[1]));
      const key = pts.map(([a, b]) => [a - mx, b - my]).sort((p, q) => p[0] - q[0] || p[1] - q[1]).map(p => p.join(',')).join(';');
      if (best === null || key < best) best = key;
    }
    return best;
  };
  let shapes = new Set([canon([[0, 0]])]);
  for (let k = 2; k <= 6; k++) {
    const next = new Set();
    for (const key of shapes) {
      const cells = key.split(';').map(s => s.split(',').map(Number));
      const has = new Set(cells.map(c => c.join(',')));
      for (const [x, y] of cells) {
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!has.has([x + dx, y + dy].join(','))) next.add(canon([...cells, [x + dx, y + dy]]));
        }
      }
    }
    shapes = next;
  }
  assert.equal(shapes.size, 35);
  let none = 0;
  for (const key of shapes) {
    const cells = key.split(';').map(s => s.split(',').map(Number));
    const w = Math.max(...cells.map(c => c[0])) + 1;
    const h = Math.max(...cells.map(c => c[1])) + 1;
    const live = new Set(cells.map(([x, y]) => y * w + x));
    const holes = [];
    for (let i = 0; i < w * h; i++) if (!live.has(i)) holes.push(i);
    if (solve(new Board(h, w, holes), null, { limit: 1 }).count === 0) none++;
  }
  assert.equal(none, 5);
});
