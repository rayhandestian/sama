// Sama engine. No dependencies; runs in Node and in the browser.
//
// The one rule: every cell holds a number, and that number equals how many of
// the cell's edge-neighbours hold the same number.
//
// Cells are indexed row-major: i = r * w + c. A value of -1 means "blank".

export const VALUES = [0, 1, 2]; // 3 and 4 can never occur on a finite board; see docs/maths.md
const ALL = 7; // bitmask with bits 0, 1, 2 set

export class Board {
  /**
   * @param {number} h rows
   * @param {number} w columns
   * @param {number[]} holes indices of cells that are not part of the board
   */
  constructor(h, w, holes = []) {
    this.h = h;
    this.w = w;
    this.n = h * w;
    this.hole = new Uint8Array(this.n);
    for (const i of holes) this.hole[i] = 1;
    this.nb = [];
    this.live = [];
    for (let i = 0; i < this.n; i++) {
      const list = [];
      if (!this.hole[i]) {
        this.live.push(i);
        const r = (i / w) | 0;
        const c = i % w;
        if (r > 0 && !this.hole[i - w]) list.push(i - w);
        if (c > 0 && !this.hole[i - 1]) list.push(i - 1);
        if (c < w - 1 && !this.hole[i + 1]) list.push(i + 1);
        if (r < h - 1 && !this.hole[i + w]) list.push(i + w);
      }
      this.nb.push(list);
    }
  }
}

/** Parse "..2/#.0" style text: rows separated by "/", "." blank, "#" hole. */
export function parse(text) {
  const rows = text.trim().split('/');
  const w = rows[0].length;
  if (rows.some(r => r.length !== w)) throw new Error('all rows must have the same length');
  const holes = [];
  const givens = new Int8Array(rows.length * w).fill(-1);
  rows.forEach((row, r) => {
    [...row].forEach((ch, c) => {
      const i = r * w + c;
      if (ch === '#') holes.push(i);
      else if (ch === '.') givens[i] = -1;
      else if (ch >= '0' && ch <= '4') givens[i] = ch.charCodeAt(0) - 48;
      else throw new Error(`unexpected character "${ch}"`);
    });
  });
  return { board: new Board(rows.length, w, holes), givens };
}

export function format(board, values) {
  const rows = [];
  for (let r = 0; r < board.h; r++) {
    let s = '';
    for (let c = 0; c < board.w; c++) {
      const i = r * board.w + c;
      s += board.hole[i] ? '#' : values[i] < 0 ? '.' : String(values[i]);
    }
    rows.push(s);
  }
  return rows.join('/');
}

/** True when the grid is completely filled and every cell tells the truth. */
export function isSama(board, values) {
  for (const i of board.live) {
    const v = values[i];
    if (v < 0) return false;
    let same = 0;
    for (const j of board.nb[i]) if (values[j] === v) same++;
    if (same !== v) return false;
  }
  return true;
}

/**
 * Cells whose statement can no longer come true: they already have too many
 * twins, or too few even if every blank neighbour turned into a twin.
 */
export function liars(board, values) {
  const out = [];
  for (const i of board.live) {
    const v = values[i];
    if (v < 0) continue;
    let same = 0;
    let blank = 0;
    for (const j of board.nb[i]) {
      if (values[j] === v) same++;
      else if (values[j] < 0) blank++;
    }
    if (same > v || same + blank < v) out.push(i);
  }
  return out;
}

/** The flips and turns that map an h x w rectangle onto itself, as [name, (r, c) => [r2, c2]]. */
function symmetries(h, w) {
  const maps = [];
  if (h === w) maps.push(['transpose', (r, c) => [c, r]], ['anti-transpose', (r, c) => [w - 1 - c, h - 1 - r]]);
  maps.push(['mirror', (r, c) => [r, w - 1 - c]], ['flip', (r, c) => [h - 1 - r, c]], ['half-turn', (r, c) => [h - 1 - r, w - 1 - c]]);
  if (h === w) maps.push(['quarter-turn', (r, c) => [c, w - 1 - r]], ['quarter-turn back', (r, c) => [h - 1 - c, r]]);
  return maps;
}

function image(board, values, f) {
  const { h, w } = board;
  const out = new Int8Array(board.n);
  for (let r = 0; r < h; r++) {
    for (let c = 0; c < w; c++) {
      const [r2, c2] = f(r, c);
      out[r2 * w + c2] = values[r * w + c];
    }
  }
  return out;
}

/**
 * Does a filled grid look the same after a flip or turn of the board?
 * Returns the name of the first symmetry found, or null.
 */
export function symmetryOf(board, values) {
  for (const [name, f] of symmetries(board.h, board.w)) {
    const turned = image(board, values, f);
    if (turned.every((v, i) => v === values[i])) return name;
  }
  return null;
}

/**
 * One name for a grid and all its flipped and turned copies: the smallest of
 * their texts. Two grids are "the same up to symmetry" when these agree.
 * (For boards without holes.)
 */
export function canonicalForm(board, values) {
  let best = format(board, values);
  for (const [, f] of symmetries(board.h, board.w)) {
    const text = format(board, image(board, values, f));
    if (text < best) best = text;
  }
  return best;
}

// ---------------------------------------------------------------------------
// Candidates and counting
// ---------------------------------------------------------------------------
// A cell's candidates are a 3-bit mask: bit v set means "could still be v".

/** Seeded PRNG (mulberry32). Returns a function giving floats in [0, 1). */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Candidate masks for a puzzle: givens are fixed, blanks are open, holes are 0. */
export function domains(board, givens) {
  const dom = new Uint8Array(board.n);
  // a given above 2 can never be true (docs/maths.md), so it gets no candidates at all
  for (const i of board.live) dom[i] = givens && givens[i] >= 0 ? (givens[i] <= 2 ? 1 << givens[i] : 0) : ALL;
  return dom;
}

/** The value of a decided cell, or -1 if it still has several candidates. */
export function valueOf(d) {
  return d === 1 ? 0 : d === 2 ? 1 : d === 4 ? 2 : -1;
}

/**
 * "Counting": the four inferences that look at one cell and its neighbours.
 *
 *   few   a cell cannot be v if fewer than v of its neighbours could be v
 *   many  a cell cannot be v if more than v of its neighbours already are v
 *   full  a cell that is v and already has v twins bars its other neighbours from v
 *   need  a cell that is v and has exactly v neighbours that could be v makes them all v
 *
 * Mutates dom. Returns false on contradiction (some cell has no candidate left).
 * If trace is given ({events: [], elimBy: Int32Array(3n) filled with -1}) every
 * elimination is recorded, so a chain of reasoning can be replayed for a human.
 */
export function propagate(board, dom, start = null, trace = null) {
  const nb = board.nb;
  const queue = [];
  const queued = new Uint8Array(board.n);
  const push = i => {
    if (!queued[i]) {
      queued[i] = 1;
      queue.push(i);
    }
  };
  for (const i of start || board.live) push(i);

  const record = (kind, pivot, cell, v, removed) => {
    const e = trace.events.length;
    trace.events.push({ kind, pivot, cell, v, removed });
    for (let u = 0; u < 3; u++) if ((removed >> u) & 1) trace.elimBy[cell * 3 + u] = e;
  };

  for (let head = 0; head < queue.length; head++) {
    const c = queue[head];
    queued[c] = 0;
    let d = dom[c];
    if (d === 0) {
      if (trace) trace.dead = c;
      return false;
    }
    const ns = nb[c];

    // few / many: prune this cell's own candidates
    let changed = false;
    for (let v = 0; v < 3; v++) {
      const bit = 1 << v;
      if (!(d & bit)) continue;
      let must = 0;
      let may = 0;
      for (let k = 0; k < ns.length; k++) {
        const dn = dom[ns[k]];
        if (dn & bit) {
          may++;
          if (dn === bit) must++;
        }
      }
      if (may < v || must > v) {
        d &= ~bit;
        changed = true;
        if (trace) record(may < v ? 'few' : 'many', c, c, v, bit);
      }
    }
    if (changed) {
      dom[c] = d;
      if (d === 0) {
        if (trace) trace.dead = c;
        return false;
      }
      for (let k = 0; k < ns.length; k++) push(ns[k]);
    }

    // full / need: a decided cell constrains its neighbours
    const v = valueOf(d);
    if (v < 0) continue;
    const bit = 1 << v;
    let must = 0;
    let may = 0;
    for (let k = 0; k < ns.length; k++) {
      const dn = dom[ns[k]];
      if (dn & bit) {
        may++;
        if (dn === bit) must++;
      }
    }
    if (must === may) continue;
    if (must === v) {
      for (let k = 0; k < ns.length; k++) {
        const x = ns[k];
        if ((dom[x] & bit) && dom[x] !== bit) {
          dom[x] &= ~bit;
          if (trace) record('full', c, x, v, bit);
          push(x);
          for (const y of nb[x]) push(y);
        }
      }
    } else if (may === v) {
      for (let k = 0; k < ns.length; k++) {
        const x = ns[k];
        if ((dom[x] & bit) && dom[x] !== bit) {
          if (trace) record('need', c, x, v, dom[x] & ~bit);
          dom[x] = bit;
          push(x);
          for (const y of nb[x]) push(y);
        }
      }
    }
  }
  return true;
}

// ---------------------------------------------------------------------------
// Exact solver
// ---------------------------------------------------------------------------

/**
 * Count solutions (up to limit) by counting + backtracking.
 * With `rng` the values are tried in random order, which is how a random Sama
 * grid is drawn: solve(board, null, {limit: 1, rng}).
 * @returns {{count: number, solutions: Int8Array[]}}
 */
export function solve(board, givens, { limit = 2, rng: random = null } = {}) {
  const dom0 = domains(board, givens);
  if (!propagate(board, dom0)) return { count: 0, solutions: [] };

  // A random search can wander into a huge dead region and thrash there for
  // minutes. So each random attempt gets a budget of steps; when it runs out we
  // start again (the generator keeps drawing, so the next attempt differs) with
  // a slightly larger one. Small budgets and many restarts beat patience here:
  // over 120 seeds on 14x14, doubling the budget each time gave a worst case of
  // 33 s, growing it by 15% gave 3 s. An ordinary, exhaustive search has no budget.
  for (let budget = random ? 20 * board.n : Infinity; ; budget *= 1.15) {
    const solutions = [];
    let steps = 0;
    let gaveUp = false;
    const search = dom => {
      if (++steps > budget) {
        gaveUp = true;
        return;
      }
      // The undecided cell with fewest candidates. An exhaustive search takes the
      // first such cell. A random one prefers cells with the most decided
      // neighbours (so it grows outward from where it started and stays local)
      // and picks among equals at random.
      let best = -1;
      let bestSize = 4;
      let bestNear = -1;
      let ties = 0;
      for (const i of board.live) {
        const d = dom[i];
        const size = (d & 1) + ((d >> 1) & 1) + ((d >> 2) & 1);
        if (size < 2 || size > bestSize) continue;
        if (!random) {
          if (size < bestSize) {
            best = i;
            bestSize = size;
            if (size === 2) break;
          }
          continue;
        }
        let near = 0;
        for (const j of board.nb[i]) if (valueOf(dom[j]) >= 0) near++;
        if (size < bestSize || near > bestNear) {
          best = i;
          bestSize = size;
          bestNear = near;
          ties = 1;
        } else if (near === bestNear && random() * ++ties < 1) best = i;
      }
      if (best < 0) {
        const s = new Int8Array(board.n).fill(-1);
        for (const i of board.live) s[i] = valueOf(dom[i]);
        solutions.push(s);
        return;
      }
      const order = VALUES.filter(v => (dom[best] >> v) & 1);
      if (random) {
        for (let k = order.length - 1; k > 0; k--) {
          const j = (random() * (k + 1)) | 0;
          [order[k], order[j]] = [order[j], order[k]];
        }
      }
      for (const v of order) {
        const next = dom.slice();
        next[best] = 1 << v;
        if (propagate(board, next, [best, ...board.nb[best]])) search(next);
        if (gaveUp || solutions.length >= limit) return;
      }
    };
    search(dom0);
    if (!gaveUp) return { count: solutions.length, solutions };
  }
}

// ---------------------------------------------------------------------------
// Deduction the way a person does it
// ---------------------------------------------------------------------------

/**
 * Every elimination that counting can make right now, without applying any.
 * Each is {kind, pivot, cell, v, removed}; `removed` is a candidate mask.
 * Duplicates (the same candidate removed for two reasons) are reported once.
 */
export function available(board, dom) {
  const out = [];
  const seen = new Uint8Array(board.n);
  const add = (kind, pivot, cell, v, removed) => {
    removed &= ~seen[cell];
    if (!removed) return;
    seen[cell] |= removed;
    out.push({ kind, pivot, cell, v, removed });
  };
  const tally = (c, bit) => {
    let must = 0;
    let may = 0;
    for (const x of board.nb[c]) {
      if (dom[x] & bit) {
        may++;
        if (dom[x] === bit) must++;
      }
    }
    return [must, may];
  };
  // statements about a decided cell first: they read most naturally as hints
  for (const c of board.live) {
    const v = valueOf(dom[c]);
    if (v < 0) continue;
    const bit = 1 << v;
    const [must, may] = tally(c, bit);
    if (must === may) continue;
    if (must === v) {
      for (const x of board.nb[c]) if ((dom[x] & bit) && dom[x] !== bit) add('full', c, x, v, bit);
    } else if (may === v) {
      for (const x of board.nb[c]) if ((dom[x] & bit) && dom[x] !== bit) add('need', c, x, v, dom[x] & ~bit);
    }
  }
  for (const c of board.live) {
    for (const v of VALUES) {
      const bit = 1 << v;
      if (!(dom[c] & bit)) continue;
      const [must, may] = tally(c, bit);
      if (may < v) add('few', c, c, v, bit);
      else if (must > v) add('many', c, c, v, bit);
    }
  }
  return out;
}

function newTrace(n) {
  return { events: [], elimBy: new Int32Array(n * 3).fill(-1), dead: -1 };
}

/**
 * From a traced propagation, keep only the eliminations that a conclusion
 * actually rests on, in the order they happened. The conclusion is given as
 * `roots`, a list of [cell, value] eliminations; by default it is "the dead cell
 * lost everything", for a propagation that ended in a contradiction.
 */
function chainOf(board, start, trace, roots = null) {
  const { events, elimBy, dead } = trace;
  const needed = new Set();
  const stack = [];
  const lacks = (x, u, before) =>
    !(start[x] & (1 << u)) || (elimBy[x * 3 + u] >= 0 && elimBy[x * 3 + u] < before);
  const want = (x, u, before) => {
    if (!(start[x] & (1 << u))) return; // never had it: a fact, not a consequence
    const e = elimBy[x * 3 + u];
    if (e >= 0 && e < before && !needed.has(e)) {
      needed.add(e);
      stack.push(e);
    }
  };
  const wantDecided = (x, v, before) => {
    for (const u of VALUES) if (u !== v) want(x, u, before);
  };
  const decided = (x, v, before) => VALUES.every(u => u === v || lacks(x, u, before));

  for (const [x, u] of roots || VALUES.map(u => [dead, u])) want(x, u, events.length);
  while (stack.length) {
    const e = stack.pop();
    const { kind, pivot, cell, v } = events[e];
    if (kind === 'few') {
      for (const x of board.nb[cell]) want(x, v, e);
    } else if (kind === 'many') {
      for (const x of board.nb[cell]) if (decided(x, v, e)) wantDecided(x, v, e);
    } else if (kind === 'full') {
      wantDecided(pivot, v, e);
      for (const y of board.nb[pivot]) if (y !== cell && decided(y, v, e)) wantDecided(y, v, e);
    } else {
      wantDecided(pivot, v, e);
      for (const y of board.nb[pivot]) want(y, v, e);
    }
  }
  return [...needed].sort((a, b) => a - b).map(e => events[e]);
}

/**
 * Every "what if" that counting refutes: assume a candidate, follow the
 * consequences, hit a contradiction. Each entry carries the chain of
 * eliminations the contradiction rests on.
 *
 * `full` matters when `dom` is not already at the counting fixpoint (a player
 * who has not written down everything counting gives): the consequences are
 * then followed from the whole board, so the chain is a complete argument
 * from exactly what `dom` says and nothing more.
 */
export function whatIfs(board, dom, full = false) {
  const out = [];
  for (const c of board.live) {
    if (valueOf(dom[c]) >= 0) continue;
    for (const v of VALUES) {
      if (!((dom[c] >> v) & 1)) continue;
      const w = refute(board, dom, c, v, full);
      if (w) out.push(w);
    }
  }
  return out;
}

/** Assume cell = v and count: returns the refuting what-if step, or null if no contradiction. */
function refute(board, dom, cell, v, full = false) {
  const start = dom.slice();
  start[cell] = 1 << v;
  const work = start.slice();
  const trace = newTrace(board.n);
  if (propagate(board, work, full ? null : [cell, ...board.nb[cell]], trace)) return null;
  return { type: 'whatif', cell, v, removed: 1 << v, chain: chainOf(board, start, trace), dead: trace.dead };
}

/**
 * The what-if to show a player who asks for a hint: the shortest chain on
 * offer, and among equally short ones the one whose conclusion settles the
 * most cells. (An earlier version preferred a what-if that settled something
 * over a shorter one that did not, and a reviewer caught it showing a 36-step
 * chain where a 2-step one was available.)
 */
export function findWhatIf(board, dom, maxChain = Infinity, full = false) {
  let best = null;
  let bestGain = -1;
  for (const w of whatIfs(board, dom, full)) {
    if (w.chain.length > maxChain) continue;
    if (best && w.chain.length > best.chain.length) continue;
    const work = dom.slice();
    work[w.cell] &= ~w.removed;
    propagate(board, work, full ? null : [w.cell, ...board.nb[w.cell]]);
    let gain = 0;
    for (const i of board.live) if (valueOf(work[i]) >= 0 && valueOf(dom[i]) < 0) gain++;
    if (!best || w.chain.length < best.chain.length || gain > bestGain) {
      best = w;
      bestGain = gain;
    }
  }
  return best;
}

/** Apply every available counting elimination, round by round. Returns false on contradiction. */
function countRounds(board, dom, steps, grade) {
  for (;;) {
    const batch = available(board, dom);
    if (!batch.length) return true;
    grade.rounds++;
    grade.minOpen = Math.min(grade.minOpen, batch.length);
    grade.counts += batch.length;
    for (const ev of batch) {
      dom[ev.cell] &= ~ev.removed;
      steps.push({ type: 'count', round: grade.rounds, ...ev });
      if (dom[ev.cell] === 0) return false;
    }
  }
}

const allDecided = (board, dom) => board.live.every(i => valueOf(dom[i]) >= 0);

/**
 * Replay a solve using only the given what-ifs (as [cell, v] pairs, in order),
 * re-deriving each one at the point it is used. Null if any of them no longer
 * goes through or the grid is not finished at the end.
 */
function replay(board, givens, picks, maxChain) {
  const dom = domains(board, givens);
  const steps = [];
  const grade = { whatifs: 0, maxChain: 0, sumChain: 0, rounds: 0, minOpen: Infinity, counts: 0 };
  if (!countRounds(board, dom, steps, grade)) return null;
  for (const [cell, v] of picks) {
    if (!((dom[cell] >> v) & 1)) continue; // counting got there first
    const w = refute(board, dom, cell, v);
    if (!w || w.chain.length > maxChain) return null;
    steps.push(w);
    dom[cell] &= ~w.removed;
    grade.whatifs++;
    grade.sumChain += w.chain.length;
    grade.maxChain = Math.max(grade.maxChain, w.chain.length);
    if (!countRounds(board, dom, steps, grade)) return null;
  }
  if (!allDecided(board, dom)) return null;
  return { dom, steps, grade };
}

/**
 * Solve by counting, falling back to what-ifs when counting stalls.
 * Never guesses: every step is a proof. `maxChain` caps how long a what-if may be.
 * What-ifs that turn out not to be needed are dropped from the final account.
 *
 * grade: whatifs   number of what-ifs needed
 *        maxChain  longest what-if chain (0 when counting suffices)
 *        sumChain  total what-if chain length
 *        rounds    rounds of counting, applying everything available each round
 *        minOpen   fewest eliminations on offer in any round (1 = a strict bottleneck)
 *        counts    total counting eliminations
 */
export function deduce(board, givens, { maxChain = Infinity } = {}) {
  let dom = domains(board, givens);
  let steps = [];
  let grade = { whatifs: 0, maxChain: 0, sumChain: 0, rounds: 0, minOpen: Infinity, counts: 0 };
  const picks = [];
  let contradiction = !countRounds(board, dom, steps, grade);
  // Sweep the grid, taking every what-if that fits under the cap, until a sweep finds none.
  // (Same order of work as solvableWithin, so the two always agree.)
  let progress = maxChain > 0;
  while (progress && !contradiction && !allDecided(board, dom)) {
    progress = false;
    for (const c of board.live) {
      if (contradiction) break;
      for (const v of VALUES) {
        if (valueOf(dom[c]) >= 0 || !((dom[c] >> v) & 1)) continue;
        const w = refute(board, dom, c, v);
        if (!w || w.chain.length > maxChain) continue;
        picks.push([c, v]);
        steps.push(w);
        grade.whatifs++;
        grade.sumChain += w.chain.length;
        grade.maxChain = Math.max(grade.maxChain, w.chain.length);
        dom[c] &= ~w.removed;
        progress = true;
        contradiction = !countRounds(board, dom, steps, grade);
        if (contradiction) break;
      }
    }
  }
  let solved = !contradiction && allDecided(board, dom);

  if (solved && picks.length) {
    // drop what-ifs the solve can do without, latest first
    let kept = picks;
    let best = replay(board, givens, kept, maxChain);
    for (let k = kept.length - 1; k >= 0; k--) {
      const trial = kept.filter((_, j) => j !== k);
      const r = replay(board, givens, trial, maxChain);
      if (r) {
        kept = trial;
        best = r;
      }
    }
    if (best) ({ dom, steps, grade } = best);
  }
  if (grade.minOpen === Infinity) grade.minOpen = 0;

  const values = new Int8Array(board.n).fill(-1);
  for (const i of board.live) values[i] = valueOf(dom[i]);
  return { solved, contradiction, values, dom, steps, grade };
}

/**
 * The next cell counting can settle, with the argument for it: the chain of
 * eliminations, each justified by the ones before it, that leaves the cell one
 * number. Of all the cells counting can settle, the one with the shortest
 * chain. Null if counting settles nothing more.
 */
export function nextSettled(board, dom) {
  const work = dom.slice();
  const trace = newTrace(board.n);
  if (!propagate(board, work, null, trace)) return null;
  let best = null;
  for (const i of board.live) {
    const v = valueOf(work[i]);
    if (v < 0 || valueOf(dom[i]) >= 0) continue;
    const roots = VALUES.filter(u => u !== v && (dom[i] >> u) & 1).map(u => [i, u]);
    const chain = chainOf(board, dom, trace, roots);
    if (!best || chain.length < best.chain.length) best = { type: 'direct', cell: i, value: v, removed: dom[i] & ~(1 << v), chain };
  }
  return best;
}

/**
 * A hint: the next thing to do from a partly filled grid (blanks are -1), with
 * its whole argument, or null when nothing is left to deduce. `dom` may carry
 * extra knowledge (a player's crossed-out candidates). Assumes what is filled
 * in is correct.
 *
 *   {type: 'direct', cell, value, chain}   counting settles this cell
 *   {type: 'whatif', cell, v, chain, dead} supposing cell = v leads to a contradiction
 */
export function nextStep(board, values, dom = null) {
  dom = dom || domains(board, values);
  if (allDecided(board, dom)) return null;
  const settled = nextSettled(board, dom);
  if (settled) return settled;
  // Counting settles nothing. Choose the supposition as a solver would, from
  // everything counting already rules out (noted by the player or not), so that
  // it is a real "what if" and not a counting step in disguise. Then retell it
  // from only what the player can see, so the chain is complete in itself.
  const known = dom.slice();
  if (!propagate(board, known)) return null;
  const pick = findWhatIf(board, known);
  return pick && (refute(board, dom, pick.cell, pick.v, true) || pick);
}

// ---------------------------------------------------------------------------
// Rating and generating
// ---------------------------------------------------------------------------

/**
 * Can the puzzle be finished using counting plus what-ifs whose chains are at
 * most `bound` long? (bound 0 = counting only.) Faster than deduce: no bookkeeping.
 */
export function solvableWithin(board, givens, bound) {
  const dom = domains(board, givens);
  if (!propagate(board, dom)) return false;
  for (;;) {
    if (allDecided(board, dom)) return true;
    if (bound <= 0) return false;
    let progress = false;
    for (const c of board.live) {
      for (const v of VALUES) {
        if (valueOf(dom[c]) >= 0 || !((dom[c] >> v) & 1)) continue;
        const w = refute(board, dom, c, v);
        if (!w || w.chain.length > bound) continue;
        dom[c] &= ~w.removed;
        if (!propagate(board, dom, [c, ...board.nb[c]])) return false;
        progress = true;
      }
    }
    if (!progress) return false;
  }
}

/** The what-if chain caps that rate() tries, smallest first. */
export const BOUNDS = [0, 2, 3, 4, 6, 8, 12];

/**
 * How hard is the puzzle? Finds the smallest what-if bound that solves it and
 * returns that solve's grade plus `bound`. Null if even the largest bound fails.
 */
export function rate(board, givens, cap = 12) {
  for (const bound of BOUNDS) {
    if (bound > cap) break;
    if (!solvableWithin(board, givens, bound)) continue;
    return { bound, ...deduce(board, givens, { maxChain: bound }).grade };
  }
  return null;
}

/**
 * Make a puzzle: take a solution, then remove givens (in symmetric groups) for
 * as long as the puzzle stays acceptable. By default "acceptable" means solvable
 * within `bound`; pass `accept(givens)` for anything finer. `from` starts from an
 * existing puzzle on the same solution instead of the full grid, and `maxRemovals`
 * stops after that many groups have gone.
 * @returns {{givens: Int8Array, solution: Int8Array} | null} null if the board has no Sama grid
 */
export function generate(board, { rng: random = Math.random, bound = 0, symmetry = 'rot180', solution = null, accept = null, from = null, maxRemovals = Infinity } = {}) {
  const ok = accept || (g => solvableWithin(board, g, bound));
  const sol = solution || solve(board, null, { limit: 1, rng: random }).solutions[0];
  if (!sol) return null;

  const partner = i => {
    if (symmetry === 'none') return i;
    const j = board.n - 1 - i; // half-turn
    return board.hole[j] ? i : j;
  };
  const groups = [];
  for (const i of board.live) {
    const j = partner(i);
    if (j === i) groups.push([i]);
    else if (i < j) groups.push([i, j]);
  }
  for (let k = groups.length - 1; k > 0; k--) {
    const j = (random() * (k + 1)) | 0;
    [groups[k], groups[j]] = [groups[j], groups[k]];
  }

  const givens = Int8Array.from(from || sol);
  let removals = 0;
  for (const group of groups) {
    if (removals >= maxRemovals) break;
    if (group.every(i => givens[i] < 0)) continue;
    const before = group.map(i => givens[i]);
    for (const i of group) givens[i] = -1;
    if (ok(givens)) removals++;
    else group.forEach((i, k) => (givens[i] = before[k]));
  }
  return { givens, solution: sol };
}
