import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, domains, propagate, deduce } from '../src/engine.js';
import { STRINGS, t, explain } from '../src/words.js';

test('every English string has an Indonesian counterpart and vice versa', () => {
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.id).sort());
});

test('t fills in placeholders', () => {
  assert.equal(t('en', 'solvedIn', { time: '1:05' }), 'Solved in 1:05.');
  assert.equal(t('id', 'solvedIn', { time: '1:05' }), 'Selesai dalam 1:05.');
});

test('explaining a single counting step labels the cells A, B in order of mention', () => {
  const { board, givens } = parse('0../.../...');
  const step = { type: 'count', kind: 'full', pivot: 0, cell: 1, v: 0, removed: 1 };
  const ex = explain('en', step, domains(board, givens));
  assert.deepEqual(ex.labels, [{ cell: 0, label: 'A' }, { cell: 1, label: 'B' }]);
  assert.equal(ex.lines[0], 'A is 0, so B is not 0.');
});

test('a hint that settles a cell calls that cell A, gives each step, and ends with what is left', () => {
  // top-right corner of "0 . / . ." after its neighbours: next to a 0 (not 0), only one neighbour could be 2 (not 2)
  const { board, givens } = parse('.0/..');
  const dom = domains(board, givens);
  const step = {
    type: 'direct', cell: 0, value: 1, removed: 0b101,
    chain: [
      { kind: 'full', pivot: 1, cell: 0, v: 0, removed: 1 },
      { kind: 'few', pivot: 0, cell: 0, v: 2, removed: 4 },
    ],
  };
  const ex = explain('en', step, dom);
  assert.equal(ex.labels[0].cell, 0);
  assert.equal(ex.labels[0].label, 'A');
  assert.deepEqual(ex.lines, [
    'B is 0, so A is not 0.',
    'A cannot be 2: fewer than two of its neighbours can be 2.',
    'That leaves 1.',
  ]);
  assert.deepEqual(ex.result, { cell: 0, removed: 0b101, value: 1 });
});

test('a hint that ends by a number claiming its last free neighbour needs no extra closing line', () => {
  const { board, givens } = parse('1.');
  const step = { type: 'direct', cell: 1, value: 1, removed: 0b101, chain: [{ kind: 'need', pivot: 0, cell: 1, v: 1, removed: 0b101 }] };
  const ex = explain('en', step, domains(board, givens));
  assert.deepEqual(ex.lines, ['B is 1 and A is the only neighbour that can be 1, so A is 1.']);
});

test('when an elimination leaves one candidate the explanation says which', () => {
  // a corner next to a 0: not 0 (touches a 0), not 2 (only one neighbour left that could be 2) -> 1
  const { board, givens } = parse('.0/..');
  const dom = domains(board, givens);
  dom[0] &= ~1; // already known: not 0
  const step = { type: 'count', kind: 'few', pivot: 0, cell: 0, v: 2, removed: 4 };
  const ex = explain('en', step, dom);
  assert.equal(ex.lines[0], 'A cannot be 2: fewer than two of its neighbours can be 2.');
  assert.equal(ex.lines[1], 'That leaves 1.');
  assert.equal(ex.result.value, 1);
});

test('explaining a what-if walks the chain and ends at the cell left with nothing', () => {
  const { board, givens } = parse('...1../.1..../....../.....2/....../1...0.');
  const w = deduce(board, givens).steps.find(s => s.type === 'whatif');
  const dom = domains(board, givens);
  propagate(board, dom);
  const ex = explain('en', w, dom);
  assert.match(ex.lines[0], /^Suppose A were [012]\.$/);
  assert.equal(ex.lines.length, w.chain.length + 2);
  assert.match(ex.lines.at(-1), /has no number left, so A is not [012]\.$/);
  assert.equal(ex.labels[0].cell, w.cell);
  assert.ok(ex.labels.some(l => l.cell === w.dead));
});

test('explanations exist in Indonesian too', () => {
  const { board, givens } = parse('0../.../...');
  const ex = explain('id', { type: 'count', kind: 'full', pivot: 0, cell: 1, v: 0, removed: 1 }, domains(board, givens));
  assert.equal(ex.lines[0], 'A adalah 0, jadi B bukan 0.');
});

test('when a what-if comes back to contradict its own starting cell, the last line says so plainly', () => {
  // made-up step: suppose cell 0 is 1; then cell 0 cannot be 1
  const { board, givens } = parse('.../.../...');
  const step = { type: 'whatif', cell: 0, v: 1, removed: 2, dead: 0, chain: [{ kind: 'few', pivot: 0, cell: 0, v: 1, removed: 2 }] };
  const ex = explain('en', step, domains(board, givens));
  assert.equal(ex.lines.at(-1), 'But A was supposed to be 1. So A is not 1.');
});

test('a what-if that settles its cell says which number is left', () => {
  const { board, givens } = parse('.../.../...');
  const dom = domains(board, givens);
  dom[0] = 0b101; // 0 or 2
  const step = { type: 'whatif', cell: 0, v: 0, removed: 1, dead: 1, chain: [{ kind: 'many', pivot: 1, cell: 1, v: 0, removed: 1 }] };
  const ex = explain('en', step, dom);
  assert.equal(ex.lines.at(-1), 'That leaves 2.');
  assert.equal(ex.result.value, 2);
});

test('cells are lettered A to Z and then AA, AB, so a long chain never runs out of names', () => {
  const { board, givens } = parse('....../....../....../....../....../......');
  const chain = [];
  for (let c = 1; c <= 30; c++) chain.push({ kind: 'many', pivot: c, cell: c, v: 0, removed: 1 });
  const ex = explain('en', { type: 'whatif', cell: 0, v: 0, removed: 1, dead: 30, chain }, domains(board, givens));
  const labels = ex.labels.map(l => l.label);
  assert.equal(labels[25], 'Z');
  assert.equal(labels[26], 'AA');
  assert.equal(labels[27], 'AB');
  assert.ok(labels.every(l => /^[A-Z]{1,2}$/.test(l)));
});
