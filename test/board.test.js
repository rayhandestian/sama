import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, parse, format, isSama, liars } from '../src/engine.js';

test('a corner cell has two neighbours, an edge cell three, an inner cell four', () => {
  const b = new Board(3, 3);
  assert.equal(b.nb[0].length, 2);
  assert.equal(b.nb[1].length, 3);
  assert.equal(b.nb[4].length, 4);
  assert.deepEqual([...b.nb[4]].sort((x, y) => x - y), [1, 3, 5, 7]);
});

test('a hole is nobody\'s neighbour', () => {
  const b = new Board(3, 3, [4]);
  assert.equal(b.nb[1].length, 2);
  assert.equal(b.nb[4].length, 0);
  assert.equal(b.live.length, 8);
});

test('parse reads rows separated by slashes; dots are blanks and # are holes', () => {
  const { board, givens } = parse('.2./#.0');
  assert.equal(board.h, 2);
  assert.equal(board.w, 3);
  assert.deepEqual([...givens], [-1, 2, -1, -1, -1, 0]);
  assert.equal(board.hole[3], 1);
});

test('format is the inverse of parse', () => {
  const s = '.2./#.0';
  const { board, givens } = parse(s);
  assert.equal(format(board, givens), s);
});

test('parse rejects ragged rows', () => {
  assert.throws(() => parse('../...'), /same length/);
});

test('the 2x2 block of 2s is a Sama grid', () => {
  const { board, givens } = parse('22/22');
  assert.equal(isSama(board, givens), true);
});

test('a grid with a lying cell is not Sama, and liars names the cell', () => {
  const { board, givens } = parse('22/21');
  assert.equal(isSama(board, givens), false);
  // the top-left 2 still has two 2-neighbours; the other three cells lie
  assert.deepEqual(liars(board, givens), [0, 1, 2, 3].filter(i => i !== 0));
});

test('liars ignores cells whose neighbourhood is not fully filled in yet', () => {
  const { board, givens } = parse('2./..');
  assert.deepEqual(liars(board, givens), []);
});

test('liars flags a cell that already has too many twins even if blanks remain', () => {
  const { board, givens } = parse('00/..');
  assert.deepEqual(liars(board, givens), [0, 1]);
});

test('a 3 or a 4 counts as a liar once it can no longer reach its number', async () => {
  const { board, givens } = parse('23/22');
  // the 3 in the corner has only two neighbours
  assert.deepEqual(liars(board, givens), [0, 1, 3]);
});

test('symmetryOf names a symmetry of a filled grid, or returns null', async () => {
  const { symmetryOf } = await import('../src/engine.js');
  const sym = parse('011/101/110');
  assert.equal(symmetryOf(sym.board, sym.givens), 'transpose');
  const plain = parse('012/200/110');
  assert.equal(symmetryOf(plain.board, plain.givens), null);
  const tall = parse('01/10/01/10');
  assert.equal(symmetryOf(tall.board, tall.givens), 'half-turn');
});

test('canonicalForm is the same for a grid and its turned or flipped copies, and differs for other grids', async () => {
  const { canonicalForm } = await import('../src/engine.js');
  const a = parse('012/200/110');
  const turned = parse('120/101/002'); // a, a quarter-turn round
  const flipped = parse('210/002/011'); // a, mirrored left to right
  const other = parse('011/122/122');
  assert.equal(canonicalForm(a.board, a.givens), canonicalForm(turned.board, turned.givens));
  assert.equal(canonicalForm(a.board, a.givens), canonicalForm(flipped.board, flipped.givens));
  assert.notEqual(canonicalForm(a.board, a.givens), canonicalForm(other.board, other.givens));
  const tall = parse('01/10/11/20');
  const tallTurned = parse('02/11/01/10'); // half turn
  assert.equal(canonicalForm(tall.board, tall.givens), canonicalForm(tallTurned.board, tallTurned.givens));
});
