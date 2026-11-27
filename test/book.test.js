import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parse, format, solve, rate, deduce, symmetryOf, canonicalForm } from '../src/engine.js';
import { LEVELS } from '../src/levels.js';
import { build } from '../tools/make-book.js';

const book = JSON.parse(readFileSync(new URL('../data/book.json', import.meta.url), 'utf8'));
const made = book.puzzles.filter(p => p.level <= 5);
const minimal = book.puzzles.filter(p => p.level === 6);

test('the book has 100 graded puzzles and 6 minimal ones, numbered in order', () => {
  assert.equal(made.length, 100);
  assert.equal(minimal.length, 6);
  assert.deepEqual(book.puzzles.map(p => p.id), book.puzzles.map((_, i) => i + 1));
});

test('every puzzle has exactly one solution, and it is the one stored', () => {
  for (const p of book.puzzles) {
    const { board, givens } = parse(p.puzzle);
    assert.equal(board.h, p.rows);
    assert.equal(board.w, p.cols);
    const res = solve(board, givens, { limit: 2 });
    assert.equal(res.count, 1, `puzzle ${p.id}`);
    assert.equal(format(board, res.solutions[0]), p.solution, `puzzle ${p.id}`);
    assert.equal(givens.filter(v => v >= 0).length, p.givens, `puzzle ${p.id}`);
  }
});

test('every graded puzzle sits in its level: the stored rating is what the rater says today', () => {
  for (const p of made) {
    const level = LEVELS[p.level - 1];
    const { board, givens } = parse(p.puzzle);
    const r = rate(board, givens, level.bound);
    assert.deepEqual(p.rating, { bound: r.bound, whatifs: r.whatifs, maxChain: r.maxChain, rounds: r.rounds, minOpen: r.minOpen }, `puzzle ${p.id}`);
    assert.ok(r.bound >= level.minBound && r.bound <= level.bound, `puzzle ${p.id} bound ${r.bound}`);
    if (level.bound === 0) assert.equal(r.whatifs, 0);
    else assert.ok(r.whatifs >= 1);
  }
});

test('gentle puzzles never leave only one thing to find', () => {
  for (const p of made.filter(x => x.level === 1)) {
    const { board, givens } = parse(p.puzzle);
    assert.ok(deduce(board, givens, { maxChain: 0 }).grade.minOpen >= 2, `puzzle ${p.id}`);
  }
});

test('no graded puzzle has a symmetric solution, and no two share a solution even after turning or flipping', () => {
  const seen = new Map();
  for (const p of made) {
    const { board, givens } = parse(p.solution);
    assert.equal(symmetryOf(board, givens), null, `puzzle ${p.id}`);
    const shape = canonicalForm(board, givens);
    assert.ok(!seen.has(shape), `puzzle ${p.id} repeats the solution of puzzle ${seen.get(shape)}`);
    seen.set(shape, p.id);
  }
});

test('the givens of every graded puzzle look the same upside down', () => {
  for (const p of made) {
    const flat = p.puzzle.replaceAll('/', '');
    for (let i = 0; i < flat.length; i++) assert.equal(flat[i] === '.', flat[flat.length - 1 - i] === '.', `puzzle ${p.id}`);
  }
});

test('the minimal chapter has 1, 1, 2, 2, 3, 3 givens for boards of side 3 to 8', () => {
  assert.deepEqual(minimal.map(p => [p.rows, p.givens]), [[3, 1], [4, 1], [5, 2], [6, 2], [7, 3], [8, 3]]);
});

test('rebuilding the book from its seeds gives the same book', () => {
  assert.deepEqual(build(), book);
});
