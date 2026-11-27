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
  for (const i of board.live) dom[i] = givens && givens[i] >= 0 ? 1 << givens[i] : ALL;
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
 * @returns {{count: number, solutions: Int8Array[]}}
 */
export function solve(board, givens, { limit = 2, rng: random = null } = {}) {
  const solutions = [];
  const dom0 = domains(board, givens);
  if (!propagate(board, dom0)) return { count: 0, solutions };

  const search = dom => {
    let best = -1;
    let bestSize = 4;
    let ties = 0;
    for (const i of board.live) {
      const d = dom[i];
      const size = (d & 1) + ((d >> 1) & 1) + ((d >> 2) & 1);
      if (size < 2) continue;
      if (size < bestSize) {
        best = i;
        bestSize = size;
        ties = 1;
      } else if (size === bestSize && random && random() * ++ties < 1) {
        best = i;
      }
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
      if (solutions.length >= limit) return;
    }
  };
  search(dom0);
  return { count: solutions.length, solutions };
}
