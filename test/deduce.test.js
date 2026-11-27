import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Board, parse, format, solve, deduce, nextStep, rng } from '../src/engine.js';

const EASY = '....../....../....0./....../.2..0./2...2.';
const EASY_SOLUTION = '011220/220221/221101/110222/221202/221222';
// five givens; counting alone stalls after a dozen cells
const TRICKY = '...1../.1..../....../.....2/....../1...0.';
const TRICKY_SOLUTION = '222110/212222/210112/221022/121221/122201';

test('deduce solves a counting-only puzzle using counting steps only', () => {
  const { board, givens } = parse(EASY);
  const res = deduce(board, givens);
  assert.equal(res.solved, true);
  assert.equal(format(board, res.values), EASY_SOLUTION);
  assert.ok(res.steps.length > 0);
  assert.ok(res.steps.every(s => s.type === 'count'));
  assert.equal(res.grade.whatifs, 0);
  assert.equal(res.grade.maxChain, 0);
});

test('deduce falls back to what-if reasoning when counting stalls', () => {
  const { board, givens } = parse(TRICKY);
  const res = deduce(board, givens);
  assert.equal(res.solved, true);
  assert.equal(format(board, res.values), TRICKY_SOLUTION);
  const whatifs = res.steps.filter(s => s.type === 'whatif');
  assert.ok(whatifs.length >= 1);
  assert.equal(res.grade.whatifs, whatifs.length);
  assert.equal(res.grade.maxChain, Math.max(...whatifs.map(s => s.chain.length)));
});

test('a what-if never rules out the true value, and its chain ends at the dead cell', () => {
  const { board, givens } = parse(TRICKY);
  const sol = parse(TRICKY_SOLUTION).givens;
  for (const s of deduce(board, givens).steps) {
    if (s.type !== 'whatif') continue;
    assert.notEqual(sol[s.cell], s.v, 'assumed value must be false');
    assert.ok(s.chain.length >= 1);
    assert.equal(s.chain[s.chain.length - 1].cell, s.dead);
  }
});

test('counting steps never rule out the true value', () => {
  const { board, givens } = parse(TRICKY);
  const sol = parse(TRICKY_SOLUTION).givens;
  for (const s of deduce(board, givens).steps) {
    if (s.type !== 'count') continue;
    assert.equal((s.removed >> sol[s.cell]) & 1, 0);
  }
});

test('with a chain limit of zero deduce refuses what-ifs and reports unsolved', () => {
  const { board, givens } = parse(TRICKY);
  const res = deduce(board, givens, { maxChain: 0 });
  assert.equal(res.solved, false);
  assert.ok(res.steps.every(s => s.type === 'count'));
});

test('deduce does not claim to solve a puzzle with several solutions', () => {
  const board = new Board(3, 3);
  assert.equal(deduce(board, null).solved, false);
});

test('deduce is sound on random puzzles: whenever it says solved, the exact solver agrees', () => {
  const random = rng(5);
  const board = new Board(6, 6);
  let solvedSome = 0;
  for (let t = 0; t < 40; t++) {
    const sol = solve(board, null, { limit: 1, rng: random }).solutions[0];
    const givens = sol.map(v => (random() < 0.3 ? v : -1));
    const res = deduce(board, givens);
    const exact = solve(board, givens, { limit: 2 });
    if (res.solved) {
      solvedSome++;
      assert.equal(exact.count, 1);
      assert.equal(format(board, res.values), format(board, sol));
    } else {
      assert.ok(exact.count >= 1);
    }
  }
  assert.ok(solvedSome > 5);
});

test('nextStep gives the first available deduction from a partly filled grid', () => {
  const { board, givens } = parse(EASY);
  const step = nextStep(board, givens);
  assert.equal(step.type, 'count');
  const sol = parse(EASY_SOLUTION).givens;
  assert.equal((step.removed >> sol[step.cell]) & 1, 0);
});

test('nextStep returns null on a finished grid', () => {
  const { board, givens } = parse(EASY_SOLUTION);
  assert.equal(nextStep(board, givens), null);
});

test('the grade counts rounds of counting: a longer chain of consequences means more rounds', () => {
  const { board, givens } = parse(EASY);
  const g = deduce(board, givens).grade;
  assert.ok(g.rounds >= 5, `rounds = ${g.rounds}`);
  assert.ok(g.minOpen >= 1);
});

test('deduce drops the what-ifs it can do without, so only a handful remain', () => {
  const { board, givens } = parse(TRICKY);
  const res = deduce(board, givens);
  assert.ok(res.grade.whatifs <= 9, `needed ${res.grade.whatifs} what-ifs`);
});

test('whatIfs lists every candidate that counting refutes, each with its chain', async () => {
  const { whatIfs, domains, propagate } = await import('../src/engine.js');
  const { board, givens } = parse(TRICKY);
  const sol = parse(TRICKY_SOLUTION).givens;
  const dom = domains(board, givens);
  propagate(board, dom);
  const list = whatIfs(board, dom);
  assert.ok(list.length >= 5);
  for (const w of list) {
    assert.notEqual(sol[w.cell], w.v);
    assert.ok(w.chain.length >= 2);
  }
});

test('deduce and solvableWithin agree at every bound on random puzzles', async () => {
  const { solvableWithin, generate } = await import('../src/engine.js');
  const board = new Board(7, 7);
  for (let seed = 1; seed <= 12; seed++) {
    const p = generate(board, { rng: rng(seed), bound: 4 });
    for (const bound of [0, 2, 3, 4]) {
      assert.equal(deduce(board, p.givens, { maxChain: bound }).solved, solvableWithin(board, p.givens, bound), `seed ${seed} bound ${bound}`);
    }
  }
});

test('a what-if chain is a complete argument: replaying only its steps, each one is justified and the last empties a cell', async () => {
  const { whatIfs, domains, propagate, generate, valueOf } = await import('../src/engine.js');
  const boards = [new Board(6, 6), new Board(7, 7), parse('......./..#..../......./....#../......./.#...../.......').board];
  let chains = 0;
  for (const board of boards) {
    for (let seed = 1; seed <= 8; seed++) {
      const p = generate(board, { rng: rng(seed), bound: 6 });
      if (!p) continue;
      const dom = domains(board, p.givens);
      propagate(board, dom);
      for (const w of whatIfs(board, dom)) {
        chains++;
        const d = dom.slice();
        d[w.cell] = 1 << w.v;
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
        for (const ev of w.chain) {
          const bit = 1 << ev.v;
          const where = `seed ${seed}, suppose ${w.cell}=${w.v}, step ${ev.kind} at ${ev.cell}`;
          if (ev.kind === 'few' || ev.kind === 'many') {
            assert.ok(d[ev.cell] & bit, where);
            const [must, may] = tally(ev.cell, ev.v);
            assert.ok(ev.kind === 'few' ? may < ev.v : must > ev.v, where);
          } else {
            assert.equal(valueOf(d[ev.pivot]), ev.v, where);
            assert.ok(board.nb[ev.pivot].includes(ev.cell), where);
            const [must, may] = tally(ev.pivot, ev.v);
            assert.ok(ev.kind === 'full' ? must === ev.v : may === ev.v, where);
          }
          d[ev.cell] &= ~ev.removed;
        }
        assert.equal(d[w.dead], 0, `seed ${seed}, suppose ${w.cell}=${w.v}: the chain does not end in a contradiction`);
      }
    }
  }
  assert.ok(chains > 200, `only ${chains} chains checked`);
});

test('findWhatIf offers a refutation as short as any available, whatever it settles', async () => {
  const { whatIfs, findWhatIf, domains, propagate } = await import('../src/engine.js');
  const { craftAny } = await import('../src/levels.js');
  for (const [level, size, seed] of [[5, 7, 11], [5, 8, 12], [4, 8, 13], [3, 7, 14]]) {
    const p = craftAny(level, size, size, seed);
    const { board, givens } = parse(p.puzzle);
    const dom = domains(board, givens);
    propagate(board, dom);
    const all = whatIfs(board, dom);
    if (!all.length) continue;
    const shortest = Math.min(...all.map(w => w.chain.length));
    assert.equal(findWhatIf(board, dom).chain.length, shortest, `level ${level} seed ${seed}`);
  }
});

test('the grade counts what-ifs even when the puzzle is left unsolved', () => {
  const res = deduce(new Board(3, 3), null);
  const whatifs = res.steps.filter(s => s.type === 'whatif');
  assert.equal(res.solved, false);
  assert.ok(whatifs.length > 0);
  assert.equal(res.grade.whatifs, whatifs.length);
  assert.equal(res.grade.maxChain, Math.max(...whatifs.map(s => s.chain.length)));
});
