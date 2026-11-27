// Hints as the page gives them: each one must be a complete, checkable argument
// from what the player can see, and hints alone must be able to finish a puzzle.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parse, format, domains, propagate, nextStep, valueOf } from '../src/engine.js';
import { craftAny } from '../src/levels.js';
import { explain } from '../src/words.js';

/** Replay a chain on candidate masks d, checking every step against the rule's four inferences. */
function replay(board, d, chain, where) {
  const tally = (c, v) => {
    let must = 0;
    let may = 0;
    for (const x of board.nb[c]) {
      if (d[x] & (1 << v)) {
        may++;
        if (d[x] === 1 << v) must++;
      }
    }
    return [must, may];
  };
  for (const ev of chain) {
    const bit = 1 << ev.v;
    if (ev.kind === 'few' || ev.kind === 'many') {
      assert.ok(d[ev.cell] & bit, where);
      const [must, may] = tally(ev.cell, ev.v);
      assert.ok(ev.kind === 'few' ? may < ev.v : must > ev.v, `${where}: ${ev.kind} at ${ev.cell} is not justified`);
    } else {
      assert.equal(valueOf(d[ev.pivot]), ev.v, `${where}: pivot ${ev.pivot} is not settled`);
      assert.ok(board.nb[ev.pivot].includes(ev.cell), where);
      const [must, may] = tally(ev.pivot, ev.v);
      assert.ok(ev.kind === 'full' ? must === ev.v : may === ev.v, `${where}: ${ev.kind} from ${ev.pivot} is not justified`);
    }
    d[ev.cell] &= ~ev.removed;
  }
}

/** Play a puzzle using nothing but hints, the way the page's "Do it" button would. */
function hintOnly(p) {
  const { board, givens } = parse(p.puzzle);
  const sol = parse(p.solution).givens;
  const values = givens.slice();
  const notes = new Uint8Array(board.n);
  const kinds = { direct: 0, whatif: 0 };
  for (let turn = 0; turn < 2000; turn++) {
    const dom = domains(board, values);
    for (const i of board.live) if (values[i] < 0) dom[i] &= ~notes[i];
    const step = nextStep(board, values, dom);
    if (!step) break;
    kinds[step.type]++;
    const where = `puzzle ${p.puzzle} turn ${turn}`;
    const d = dom.slice();
    if (step.type === 'direct') {
      replay(board, d, step.chain, where);
      assert.equal(valueOf(d[step.cell]), step.value, `${where}: the chain does not settle the cell`);
      assert.equal(step.value, sol[step.cell], where);
      values[step.cell] = step.value;
    } else {
      // a what-if must be a real supposition, not a counting elimination in disguise
      const fix = dom.slice();
      propagate(board, fix);
      assert.ok((fix[step.cell] >> step.v) & 1, `${where}: supposes a number that plain counting already rules out`);
      assert.notEqual(step.v, sol[step.cell], where);
      d[step.cell] = 1 << step.v;
      replay(board, d, step.chain, where);
      assert.equal(d[step.dead], 0, `${where}: the what-if does not end in a contradiction`);
      notes[step.cell] |= 1 << step.v;
      const left = dom[step.cell] & ~(1 << step.v);
      if (valueOf(left) >= 0) values[step.cell] = valueOf(left);
    }
    // the words must not fail on any step
    assert.ok(explain('en', step, dom).lines.length >= 1);
    assert.ok(explain('id', step, dom).lines.length >= 1);
  }
  return { solved: format(board, values) === p.solution, kinds };
}

test('the first hint on a counting puzzle settles a cell and shows the whole argument for it', () => {
  const { board, givens } = parse('....../....../....0./....../.2..0./2...2.');
  const step = nextStep(board, givens);
  assert.equal(step.type, 'direct');
  assert.ok(step.chain.length >= 1);
  const d = domains(board, givens);
  replay(board, d, step.chain, 'example');
  assert.equal(valueOf(d[step.cell]), step.value);
});

test('among the cells counting can settle, the hint picks one with the shortest argument', () => {
  const { board, givens } = parse('2../.../...');
  // the corner 2 needs both neighbours: one step each
  assert.equal(nextStep(board, givens).chain.length, 1);
});

for (const [level, rows, cols] of [[1, 6, 6], [2, 8, 8], [3, 8, 8], [4, 8, 8], [5, 9, 9]]) {
  test(`hints alone finish level-${level} puzzles, and every hint replays as a valid argument`, () => {
    for (let k = 0; k < 3; k++) {
      const res = hintOnly(craftAny(level, rows, cols, 5000 + 100 * level + 17 * k));
      assert.equal(res.solved, true);
      if (level <= 2) assert.equal(res.kinds.whatif, 0);
    }
  });
}

test('a what-if hint is self-contained even when the player has noted nothing', () => {
  // from the bare givens of a hard puzzle, with no notes, walk to the first what-if
  const p = craftAny(4, 8, 8, 5417);
  const { board, givens } = parse(p.puzzle);
  const values = givens.slice();
  let step;
  for (let turn = 0; turn < 200; turn++) {
    step = nextStep(board, values);
    if (!step || step.type === 'whatif') break;
    values[step.cell] = step.value;
  }
  assert.equal(step.type, 'whatif');
  const d = domains(board, values); // what the player sees: numbers only
  d[step.cell] = 1 << step.v;
  replay(board, d, step.chain, 'first what-if');
  assert.equal(d[step.dead], 0);
});
