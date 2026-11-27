import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse } from '../src/engine.js';
import { cellState, drawBoard, boardSvg } from '../src/draw.js';

const count = (s, re) => (s.match(re) || []).length;

test('a blank cell has state blank', () => {
  const { board, givens } = parse('../..');
  assert.equal(cellState(board, givens, 0), 'blank');
});

test('a number whose count is right is true, one still short is hungry, one that cannot come right lies', () => {
  const ring = parse('22/22');
  assert.equal(cellState(ring.board, ring.givens, 0), 'true');
  const open = parse('2./..');
  assert.equal(cellState(open.board, open.givens, 0), 'hungry');
  const zeros = parse('00/..');
  assert.equal(cellState(zeros.board, zeros.givens, 0), 'liar');
  const stuck = parse('21/1.');
  assert.equal(cellState(stuck.board, stuck.givens, 0), 'liar');
});

test('a lone 0 is true even while its neighbours are blank', () => {
  const { board, givens } = parse('0./..');
  assert.equal(cellState(board, givens, 0), 'true');
});

test('a 3 is hungry while it could still be fed and a liar once it cannot', () => {
  const mid = parse('.../.3./...');
  assert.equal(cellState(mid.board, mid.givens, 4), 'hungry');
  const corner = parse('3./..');
  assert.equal(cellState(corner.board, corner.givens, 0), 'liar');
});

test('the drawing has one tile per live cell and none for holes', () => {
  const { board, givens } = parse('.#/..');
  const svg = drawBoard(board, { values: givens, givens });
  assert.equal(count(svg, /class="tile/g), 3);
});

test('a 2x2 ring of 2s is drawn with four links, each made of two arms', () => {
  const { board, givens } = parse('22/22');
  const svg = drawBoard(board, { values: givens, givens });
  assert.equal(count(svg, /class="arm /g), 8);
  assert.equal(count(svg, /class="disc /g), 4);
});

test('cells are not linked to neighbours holding a different number', () => {
  const { board, givens } = parse('20/11');
  const svg = drawBoard(board, { values: givens, givens });
  assert.equal(count(svg, /class="arm /g), 2); // only the pair of 1s
});

test('hungry numbers are drawn hollow and true ones solid when assist is on', () => {
  const { board, givens } = parse('2./..');
  assert.match(drawBoard(board, { values: givens, givens }), /class="core"/);
  const ring = parse('22/22');
  assert.doesNotMatch(drawBoard(ring.board, { values: ring.givens, givens: ring.givens }), /class="core"/);
});

test('with assist off nothing is hollow and nothing is marked as lying', () => {
  const { board, givens } = parse('00/2.');
  const svg = drawBoard(board, { values: givens, givens, assist: false });
  assert.doesNotMatch(svg, /class="core"/);
  assert.doesNotMatch(svg, /s-liar/);
});

test('given cells get a shaded tile; cells the player filled do not', () => {
  const { board, givens } = parse('2./..');
  const values = givens.slice();
  values[1] = 2;
  const svg = drawBoard(board, { values, givens });
  assert.equal(count(svg, /class="tile given"/g), 1);
  assert.equal(count(svg, /class="tile"/g), 3);
});

test('labels put a lettered badge on the named cells and dim the rest', () => {
  const { board, givens } = parse('0../.../...');
  const svg = drawBoard(board, { values: givens, givens, labels: [{ cell: 0, label: 'A' }, { cell: 1, label: 'B' }] });
  assert.equal(count(svg, /class="badge"/g), 2);
  assert.equal(count(svg, /class="dim"/g), 7);
});

test('notes show the numbers ruled out of a blank cell, each struck through', () => {
  const { board, givens } = parse('../..');
  const notes = new Uint8Array(4);
  notes[0] = 0b00101; // 0 and 2 ruled out
  const svg = drawBoard(board, { values: givens, givens, notes });
  assert.deepEqual([...svg.matchAll(/class="note"[^>]*>(\d)</g)].map(m => m[1]), ['0', '2']);
  assert.equal(count(svg, /class="strike"/g), 2);
});

test('with 3 and 4 put away, notes about them are not drawn', () => {
  const { board, givens } = parse('../..');
  const notes = new Uint8Array(4);
  notes[0] = 0b11000;
  assert.equal(count(drawBoard(board, { values: givens, givens, notes, range: 3 }), /class="note"/g), 0);
});

test('a 2x2 block of equal numbers is drawn without a hole in the middle', () => {
  const { board, givens } = parse('22/22');
  assert.equal(count(drawBoard(board, { values: givens, givens }), /class="fill"/g), 1);
  const ring = parse('222/2.2/222');
  assert.equal(count(drawBoard(ring.board, { values: ring.givens, givens: ring.givens }), /class="fill"/g), 0);
});

test('boardSvg wraps the drawing in a standalone svg sized to the board', () => {
  const { board, givens } = parse('.../...');
  const svg = boardSvg(board, { values: givens, givens });
  assert.match(svg, /^<svg[^>]*viewBox="0 0 300 200"/);
});

test('labels can be shown without dimming the other cells', () => {
  const { board, givens } = parse('0../.../...');
  const svg = drawBoard(board, { values: givens, givens, labels: [{ cell: 0, label: 'A' }], dim: false });
  assert.equal(count(svg, /class="badge"/g), 1);
  assert.equal(count(svg, /class="dim"/g), 0);
});

test('a lying number turns its own disc red but leaves its joins in the number\'s colour', async () => {
  const { COLORS } = await import('../src/draw.js');
  const { board, givens } = parse('00/..');
  const svg = drawBoard(board, { values: givens, givens });
  const discs = [...svg.matchAll(/class="disc "[^>]*fill="([^"]+)"/g)].map(m => m[1]);
  const arms = [...svg.matchAll(/class="arm "[^>]*fill="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(discs, [COLORS.red, COLORS.red]);
  assert.deepEqual(arms, [COLORS.ink, COLORS.ink]);
});
