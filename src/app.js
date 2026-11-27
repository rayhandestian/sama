// The page. Everything about the puzzle itself lives in engine.js; this file is
// input, drawing, progress and words.
import { parse, format, isSama, domains, nextStep, valueOf } from './engine.js';
import { LEVELS, craftAny } from './levels.js';
import { t, explain } from './words.js';
import { drawBoard, COLORS } from './draw.js';

const $ = sel => document.querySelector(sel);
const esc = s => String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));

const BOOK = JSON.parse($('#book-data').textContent);
const REPO = document.documentElement.dataset.repo || '';

// --- what is remembered between visits --------------------------------------

const KEY = 'sama.v1';
const BUILD = document.documentElement.dataset.build || ''; // a stamp of the book's puzzles
const isRecord = x => typeof x === 'object' && x !== null && !Array.isArray(x);
function load() {
  try {
    const got = JSON.parse(localStorage.getItem(KEY));
    return isRecord(got) ? got : {};
  } catch {
    return {};
  }
}
const store = Object.assign({ lang: null, retired: false, asked34: false, assist: true, welcomed: false, progress: {}, cache: {}, last: null }, load());
// progress in the book belongs to one edition of it; a rebuilt book starts afresh
if (store.build !== BUILD || !isRecord(store.progress)) {
  store.progress = {};
  store.last = null;
  store.build = BUILD;
}
if (!isRecord(store.cache)) store.cache = {};
if (store.lang !== 'en' && store.lang !== 'id') {
  store.lang = (navigator.language || 'en').toLowerCase().startsWith('id') ? 'id' : 'en';
}
/** Take in what other tabs have saved: every puzzle's progress except the one open here. */
function refresh() {
  const disk = load();
  if (disk.build !== BUILD || !isRecord(disk.progress)) return;
  const mine = P && store.progress[P.key];
  store.progress = disk.progress;
  if (P) {
    if (mine) store.progress[P.key] = mine;
    else delete store.progress[P.key];
  }
  if (isRecord(disk.cache)) store.cache = Object.assign(disk.cache, store.cache);
}
function save() {
  try {
    refresh();
    localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    // private windows and full disks: play on without saving
  }
}
const T = (key, vars) => t(store.lang, key, vars);

// --- puzzles ------------------------------------------------------------------

// weekday (0 = Sunday) -> [level, rows, cols]
const DAILY = [[5, 10, 10], [1, 6, 6], [2, 7, 7], [3, 7, 7], [3, 8, 8], [4, 8, 8], [4, 9, 9]];
const SIZES = [[5, 5], [6, 6], [7, 7], [8, 8], [9, 7], [9, 9], [10, 8], [10, 10], [12, 10], [12, 12]];

function build(key, levelId, puzzle, solution, extra = {}) {
  const { board, givens } = parse(puzzle);
  return { key, levelId, board, givens, solution: parse(solution).givens, ...extra };
}
function bookPuzzle(id) {
  const p = BOOK.puzzles.find(x => x.id === id);
  return p ? build('b' + id, p.level, p.puzzle, p.solution, { bookId: id }) : null;
}
function today(d = new Date()) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}
function dateOf(ymd) {
  return new Date(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8));
}
/** A small fingerprint of a puzzle's givens, so saved progress is never laid over a different puzzle. */
function mark(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return (h >>> 0).toString(36);
}
/** Made and daily puzzles take a moment to generate, so each is kept once made. */
function remember(key, levelId, made, extra) {
  const keys = Object.keys(store.cache);
  if (keys.length >= 40) delete store.cache[keys[0]];
  store.cache[key] = { l: levelId, p: made.puzzle, s: made.solution };
  return build(key, levelId, made.puzzle, made.solution, extra);
}
function recalled(key, extra) {
  const c = store.cache[key];
  if (!isRecord(c) || typeof c.p !== 'string' || typeof c.s !== 'string' || !(c.l >= 1 && c.l <= 5)) return null;
  try {
    return build(key, c.l, c.p, c.s, extra);
  } catch {
    delete store.cache[key];
    return null;
  }
}
function dailyPuzzle(ymd) {
  const date = dateOf(ymd);
  // only real dates: 20261340 must not quietly become some day in 2027
  if (today(date) !== ymd) return null;
  const key = 'd' + ymd;
  const hit = recalled(key, { date: ymd });
  if (hit) return hit;
  const [lv, rows, cols] = DAILY[date.getDay()];
  const made = craftAny(lv, rows, cols, (+ymd % 40000000) * 100);
  return made ? remember(key, lv, made, { date: ymd }) : null;
}
function madePuzzle(lv, rows, cols, seed) {
  if (!(lv >= 1 && lv <= 5 && rows >= 4 && rows <= 12 && cols >= 4 && cols <= 12 && seed >= 0 && seed < 4294967296)) return null;
  const asked = `m${lv}-${rows}x${cols}-${seed}`;
  const hit = recalled(asked, { seed });
  if (hit) return hit;
  const made = craftAny(lv, rows, cols, seed);
  return made ? remember(`m${lv}-${rows}x${cols}-${made.seed}`, lv, made, { seed: made.seed }) : null;
}
function fromKey(key) {
  if (/^b\d+$/.test(key)) return bookPuzzle(+key.slice(1));
  if (/^d\d{8}$/.test(key)) return dailyPuzzle(key.slice(1));
  const m = /^m(\d)-(\d{1,2})x(\d{1,2})-(\d{1,10})$/.exec(key);
  return m ? madePuzzle(+m[1], +m[2], +m[3], +m[4]) : null;
}
const isDone = key => Boolean(store.progress[key] && store.progress[key].done);
function firstUnsolved() {
  const p = BOOK.puzzles.find(x => !isDone('b' + x.id));
  return (p || BOOK.puzzles[0]).id;
}

// --- the game in progress -----------------------------------------------------

let P = null; // the puzzle
let S = null; // the session: numbers placed so far, notes, undo, hint
let tab = 1; // which level's list is showing
let brush = 2;
let ticker = 0;

function welcome() {
  return { welcome: true, lines: [T('ruleMore')] }; // short enough that board and number pad stay on a phone's screen
}

function open(key) {
  stroke = null; // a finger still down on the old puzzle must not paint the new one
  refresh();
  const p = fromKey(key) || bookPuzzle(firstUnsolved());
  P = p;
  S = {
    values: p.givens.slice(), notes: new Uint8Array(p.board.n), undo: [], redo: [],
    notesMode: false, cursor: -1, keys: false, hint: null, marks: null,
    ms: 0, running: false, since: 0, solved: false, proof: false,
  };
  const text = format(p.board, p.givens);
  const saved = store.progress[p.key];
  if (saved !== undefined) {
    // saved progress is only trusted if it is for these givens and has this shape
    const rows = isRecord(saved) && saved.h === mark(text) && typeof saved.v === 'string' ? saved.v.split('/') : [];
    if (rows.length === p.board.h && rows.every(r => r.length === p.board.w)) {
      for (const i of p.board.live) {
        if (p.givens[i] >= 0) continue;
        const ch = rows[(i / p.board.w) | 0][i % p.board.w];
        if (ch >= '0' && ch <= '4') S.values[i] = +ch;
        const note = typeof saved.n === 'string' ? parseInt(saved.n[i], 32) : NaN;
        if (note > 0 && S.values[i] < 0) S.notes[i] = note & 31;
      }
      S.ms = Number.isFinite(saved.ms) && saved.ms > 0 && saved.ms < 1e9 ? saved.ms : 0;
      S.solved = saved.done === true && isSama(p.board, S.values);
    } else delete store.progress[p.key];
  }
  if (brush !== 'erase' && brush > 2 && store.retired) brush = 2;
  if (!Object.keys(store.progress).length && !store.welcomed) S.hint = welcome();
  tab = p.levelId;
  store.last = p.key;
  save();
  if (location.hash !== '#' + p.key) {
    try {
      history.replaceState(null, '', '#' + p.key);
    } catch {
      location.hash = p.key; // some embedding frames refuse replaceState
    }
  }
  clearInterval(ticker);
  ticker = setInterval(tick, 1000);
  renderAll();
  window.scrollTo({ top: 0 }); // whichever link brought us here, show the board
}

/** Go to a puzzle the way a link would, so the browser's Back button comes back. */
function go(key) {
  if (location.hash === '#' + key) open(key);
  else location.hash = key;
}

function persist() {
  const blank = P.board.live.every(i => P.givens[i] >= 0 || (S.values[i] < 0 && !S.notes[i]));
  if (blank && !S.solved && !isDone(P.key)) delete store.progress[P.key];
  else {
    store.progress[P.key] = {
      h: mark(format(P.board, P.givens)),
      v: format(P.board, S.values),
      n: Array.from(S.notes, m => m.toString(32)).join(''),
      ms: elapsed(),
      done: S.solved || isDone(P.key),
    };
  }
  save();
}

const elapsed = () => S.ms + (S.running ? Date.now() - S.since : 0);
function startClock() {
  if (S.running || S.solved) return;
  S.running = true;
  S.since = Date.now();
}
function stopClock() {
  if (!S.running) return;
  S.ms += Date.now() - S.since;
  S.running = false;
}
function clockText() {
  const s = Math.floor(elapsed() / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
function tick() {
  if (document.hidden) stopClock();
  const el = $('#clock');
  if (el) el.textContent = elapsed() > 0 ? clockText() : '';
}

const picture = () => ({ v: S.values.slice(), n: S.notes.slice() });
/** Record the state before a change. Call only once the change has really happened. */
function commit(before) {
  S.undo.push(before);
  if (S.undo.length > 400) S.undo.shift();
  S.redo.length = 0;
}
const snapshot = () => commit(picture());
function restore(from, to) {
  if (!from.length || S.solved) return;
  to.push({ v: S.values.slice(), n: S.notes.slice() });
  const snap = from.pop();
  S.values = snap.v;
  S.notes = snap.n;
  changed();
}
const undo = () => restore(S.undo, S.redo);
const redo = () => restore(S.redo, S.undo);

const editable = i => i >= 0 && !P.board.hole[i] && P.givens[i] < 0;

/** What one touch of the current brush does, decided by the first cell touched. */
function strokeFor(i) {
  if (!editable(i)) return null;
  if (brush === 'erase') {
    return j => {
      S.values[j] = -1;
      S.notes[j] = 0;
    };
  }
  const bit = 1 << brush;
  if (S.notesMode) {
    if (S.values[i] >= 0) return null;
    const on = !(S.notes[i] & bit);
    return j => {
      if (S.values[j] >= 0) return;
      if (on) S.notes[j] |= bit;
      else S.notes[j] &= ~bit;
    };
  }
  if (S.values[i] === brush) {
    return j => {
      if (S.values[j] === brush) S.values[j] = -1;
    };
  }
  return j => {
    S.values[j] = brush;
  };
}

/** After any change to the grid. */
function changed() {
  store.welcomed = true;
  S.hint = null;
  S.marks = null;
  startClock();
  if (P.board.live.every(i => S.values[i] >= 0) && isSama(P.board, S.values)) {
    stopClock();
    S.solved = true;
    stroke = null; // a finishing stroke that slides on must not touch the solved grid
  }
  persist();
  renderBoard(S.solved);
  renderTools();
  renderSay();
  if (S.solved) renderBook();
}

// --- hints --------------------------------------------------------------------

function hint() {
  if (S.solved) return;
  const blanks = P.board.live.filter(i => S.values[i] < 0);
  const wrong = P.board.live.filter(i => P.givens[i] < 0 && S.values[i] >= 0 && S.values[i] !== P.solution[i]);
  const badNotes = blanks.filter(i => (S.notes[i] >> P.solution[i]) & 1);
  if (wrong.length) {
    // a hint built on a wrong number would be nonsense: point the mistakes out first
    S.marks = { wrong };
    S.hint = { lines: [wrong.length === 1 ? T('wrongOne') : T('wrongMany', { n: wrong.length })], action: 'clearWrong' };
  } else if (badNotes.length) {
    S.marks = { wrong: badNotes };
    S.hint = { lines: [badNotes.length === 1 ? T('wrongNoteOne') : T('wrongNoteMany', { n: badNotes.length })], action: 'clearNotes' };
  } else {
    const dom = domains(P.board, S.values);
    for (const i of blanks) dom[i] &= ~(S.notes[i] & 7); // build on what the player has already crossed out
    const noted = blanks.find(i => valueOf(dom[i]) >= 0);
    if (noted !== undefined) {
      // the player's own cross-outs leave one number here: nothing to deduce, just write it in
      const v = valueOf(dom[noted]);
      S.marks = { labels: [{ cell: noted, label: 'A' }] };
      S.hint = { lines: [T('hintOnly', { x: 'A', v })], result: { cell: noted, removed: 0, value: v }, action: 'apply' };
    } else {
      const step = nextStep(P.board, S.values, dom);
      if (!step) {
        S.marks = null;
        S.hint = { lines: [T('noHint')] };
      } else {
        const ex = explain(store.lang, step, dom);
        S.marks = { labels: ex.labels };
        S.hint = { lines: ex.lines, result: ex.result, action: 'apply', list: ex.lines.length > 2 };
      }
    }
  }
  startClock();
  renderBoard();
  renderSay();
}

function applyHint() {
  const h = S.hint;
  if (!h || !h.action) return;
  snapshot();
  if (h.action === 'clearWrong') {
    for (const i of S.marks.wrong) S.values[i] = -1;
  } else if (h.action === 'clearNotes') {
    for (const i of S.marks.wrong) S.notes[i] &= ~(1 << P.solution[i]);
  } else if (h.result.value >= 0) {
    S.values[h.result.cell] = h.result.value;
    S.notes[h.result.cell] = 0;
  } else {
    S.notes[h.result.cell] |= h.result.removed;
  }
  changed();
}

// --- drawing ------------------------------------------------------------------

// the five made-to-order levels, then the chapter of fewest-givens puzzles (book only)
const CHAPTERS = [...LEVELS.map(l => ({ id: l.id, key: l.key })), { id: 6, key: 'minimal' }];
const levelKey = id => CHAPTERS[id - 1].key;

function titleOf(p) {
  if (p.bookId) {
    const n = BOOK.puzzles.filter(x => x.level === p.levelId && x.id <= p.bookId).length;
    return `${T(levelKey(p.levelId))} ${n}`;
  }
  // short enough to sit beside the clock on a phone
  if (p.date) return dateOf(p.date).toLocaleDateString(store.lang === 'id' ? 'id-ID' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  return T(levelKey(p.levelId));
}

function renderBar() {
  $('#title').textContent = titleOf(P);
  $('#sub').textContent = `${P.board.h}×${P.board.w}` + (P.date ? `, ${T(levelKey(P.levelId)).toLowerCase()}` : '');
  $('#prev').disabled = !(P.bookId > 1);
  $('#next').disabled = P.bookId === BOOK.puzzles.length;
  $('#prev').setAttribute('aria-label', T('prev'));
  $('#next').setAttribute('aria-label', T('next'));
  tick();
}

function renderBoard(won = false) {
  const svg = $('#board');
  const { h, w } = P.board;
  svg.setAttribute('viewBox', `0 0 ${w * 100} ${h * 100}`);
  svg.style.aspectRatio = `${w} / ${h}`;
  svg.classList.toggle('won', won);
  svg.innerHTML = drawBoard(P.board, {
    values: S.values, givens: P.givens, notes: S.notes,
    labels: S.marks && S.marks.labels, dim: Boolean(S.hint), wrong: S.marks && S.marks.wrong,
    cursor: S.keys ? S.cursor : -1, assist: store.assist, range: store.retired ? 3 : 5, won,
  });
}

function token(v) {
  const fill = [COLORS.ink, COLORS.sun, COLORS.blue, COLORS.plum, COLORS.plum][v];
  return `<svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="24" fill="${fill}"/><text x="32" y="32" dy=".36em" text-anchor="middle" font-size="28" font-weight="800" fill="${v === 1 ? COLORS.ink : '#fff'}">${v}</text></svg>`;
}

function renderPad() {
  const numbers = store.retired ? [0, 1, 2] : [0, 1, 2, 3, 4];
  $('#pad').innerHTML = numbers.map(v =>
    `<button class="key" data-brush="${v}" aria-pressed="${brush === v}" aria-label="${esc(T('place', { n: v }))}">${token(v)}</button>`
  ).join('') +
    `<button class="key" data-brush="erase" aria-pressed="${brush === 'erase'}" aria-label="${esc(T('erase'))}"><svg viewBox="0 0 64 64" aria-hidden="true"><path d="M20 20 L44 44 M44 20 L20 44" stroke="${COLORS.ink}" stroke-width="7" stroke-linecap="round"/></svg></button>`;
  $('#pad').style.setProperty('--keys', numbers.length + 1);
}

function renderTools() {
  $('#notes').textContent = T('notes');
  $('#notes').setAttribute('aria-pressed', S.notesMode);
  $('#undo').textContent = T('undo');
  $('#undo').disabled = !S.undo.length || S.solved;
  $('#redo').textContent = T('redo');
  $('#redo').disabled = !S.redo.length || S.solved;
  $('#hint').textContent = T('hint');
  $('#hint').disabled = S.solved;
  $('#restart').textContent = T('restart');
  $('#restart').disabled = P.board.live.every(i => P.givens[i] >= 0 || (S.values[i] < 0 && !S.notes[i]));
}

function renderSay() {
  const el = $('#say');
  let html = '';
  if (S.hint) {
    const h = S.hint;
    html = h.list
      ? `<ol>${h.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ol>`
      : h.lines.map(l => `<p>${esc(l)}</p>`).join('');
    html += '<div class="row">';
    if (h.action === 'apply') html += `<button class="solid" data-do="apply">${esc(T('apply'))}</button>`;
    else if (h.action) html += `<button class="solid" data-do="apply">${esc(T(S.marks.wrong.length === 1 ? 'clearWrongOne' : 'clearWrong'))}</button>`;
    html += `<button class="quiet" data-do="close">${esc(T('dismiss'))}</button></div>`;
  } else if (S.solved) {
    html = `<p class="big">${esc(T('solved'))}</p><p>${esc(T('solvedIn', { time: clockText() }))}</p>` +
      `<div class="row"><button class="solid" data-do="next">${esc(T('next'))}</button></div>`;
    if (!store.retired && !store.asked34) {
      html += `<p class="aside">${esc(T('retireAsk'))}</p>`;
      if (S.proof) html += `<p>${esc(T('retireProof'))}</p>`;
      html += '<div class="row">';
      if (!S.proof) html += `<button class="quiet" data-do="why">${esc(T('retireWhy'))}</button>`;
      html += `<button class="quiet" data-do="retire">${esc(T('retireDo'))}</button><button class="quiet" data-do="keep">${esc(T('retireKeep'))}</button></div>`;
    }
  }
  el.innerHTML = html;
  el.hidden = !html;
  placeSay();
}

// Beside the board on a wide screen. On a phone a hint takes the place of the
// number pad, so the words sit right under the board they talk about; the
// greeting goes above the board and hides nothing.
const wide = window.matchMedia('(min-width: 861px)');
function placeSay() {
  const el = $('#say');
  const greeting = Boolean(S.hint && S.hint.welcome);
  if (wide.matches) {
    if (el.parentElement !== $('.side') || el.previousElementSibling) $('.side').prepend(el);
  } else if (greeting) {
    if (el.nextElementSibling !== $('.bar')) $('.bar').before(el);
  } else if (el.previousElementSibling !== $('#board')) $('#board').after(el);
  el.classList.toggle('greeting', greeting);
  $('.stage').classList.toggle('covered', !wide.matches && Boolean(S.hint) && !greeting);
}
wide.addEventListener('change', placeSay);

function renderBook() {
  const done = BOOK.puzzles.filter(p => isDone('b' + p.id)).length;
  $('#book-title').textContent = T('puzzles');
  $('#book-count').textContent = T('doneOf', { done, total: BOOK.puzzles.length });
  $('#tabs').innerHTML = CHAPTERS.map(l =>
    `<button role="tab" data-tab="${l.id}" aria-selected="${tab === l.id}">${esc(T(l.key))}</button>`).join('');
  $('#blurb').textContent = T(levelKey(tab) + 'Blurb');
  let n = 0;
  $('#chips').innerHTML = BOOK.puzzles.filter(p => p.level === tab).map(p => {
    n++;
    const cls = ['chip', isDone('b' + p.id) ? 'done' : '', store.progress['b' + p.id] && !isDone('b' + p.id) ? 'begun' : ''].join(' ');
    return `<a class="${cls}" href="#b${p.id}" ${P.bookId === p.id ? 'aria-current="true"' : ''} aria-label="${esc(T('puzzleN', { n }))}, ${p.rows}×${p.cols}">${n}<small>${p.rows}×${p.cols}</small></a>`;
  }).join('');
}

function renderSide() {
  $('#rule').textContent = T('rule');
  $('#how-title').textContent = T('howTitle');
  const ex = parse('011/122/122');
  $('#how-body').innerHTML =
    `<svg class="example" viewBox="0 0 300 300" role="img" aria-label="${esc(T('howExample'))}">${drawBoard(ex.board, { values: ex.givens, givens: null })}</svg>` +
    ['ruleMore', 'howExample', 'howPlay', 'howMarks', 'howNotes', 'howKeys'].map(k => `<p>${esc(T(k))}</p>`).join('');
  $('#daily').textContent = T('dailyTitle');
  $('#daily-note').textContent = T('dailyNote');
  $('#make-title').textContent = T('makeTitle');
  $('#make-level-label').textContent = T('level');
  $('#make-size-label').textContent = T('size');
  $('#make-go').textContent = T('go');
  const lv = $('#make-level');
  const keepLv = lv.value || '3';
  lv.innerHTML = LEVELS.map(l => `<option value="${l.id}">${esc(T(l.key))}</option>`).join('');
  lv.value = keepLv;
  const sz = $('#make-size');
  const keepSz = sz.value || '8x8';
  sz.innerHTML = SIZES.map(([r, c]) => `<option value="${r}x${c}">${r}×${c}</option>`).join('');
  sz.value = keepSz;
  $('#opt-34-label').textContent = T('show34');
  $('#opt-34').checked = !store.retired;
  $('#opt-assist-label').textContent = T('assist');
  $('#opt-assist').checked = store.assist;
  $('#foot').innerHTML = `<p>${esc(T('samaMeans'))}</p><p>${esc(T('madeBy'))}` + (REPO ? ` <a href="${esc(REPO)}">${esc(T('source'))}</a>` : '') + '</p>';
  for (const b of document.querySelectorAll('[data-lang]')) b.setAttribute('aria-pressed', b.dataset.lang === store.lang);
  document.documentElement.lang = store.lang;
}

function renderAll() {
  renderSide();
  renderBar();
  renderBoard(false);
  renderPad();
  renderTools();
  renderSay();
  renderBook();
}

// --- input --------------------------------------------------------------------

function cellAt(ev) {
  const box = $('#board').getBoundingClientRect();
  const c = Math.floor(((ev.clientX - box.left) / box.width) * P.board.w);
  const r = Math.floor(((ev.clientY - box.top) / box.height) * P.board.h);
  if (c < 0 || r < 0 || c >= P.board.w || r >= P.board.h) return -1;
  const i = r * P.board.w + c;
  return P.board.hole[i] ? -1 : i;
}

let stroke = null;
let strokeLast = -1;
let strokeBefore = null;

function touch(i) {
  if (!stroke || S.solved || !editable(i) || i === strokeLast) return;
  strokeLast = i;
  const before = S.values[i] * 64 + S.notes[i];
  stroke(i);
  if (S.values[i] >= 0) S.notes[i] = 0;
  if (S.values[i] * 64 + S.notes[i] !== before) {
    if (strokeBefore) {
      commit(strokeBefore); // one undo step for the whole stroke, and only if it changed something
      strokeBefore = null;
    }
    changed();
  }
}

$('#board').addEventListener('pointerdown', ev => {
  if (ev.button > 0) return;
  const i = cellAt(ev);
  S.keys = false;
  if (i < 0) return;
  ev.preventDefault(); // also keeps the browser from drawing a focus ring round the whole board
  S.cursor = i;
  if (S.hint) {
    // the pad may be hidden behind the card, so the selected number is not one the player just chose
    closeHint();
    return;
  }
  if (S.solved) return;
  stroke = strokeFor(i);
  if (!stroke) return;
  $('#board').setPointerCapture(ev.pointerId);
  strokeLast = -1;
  strokeBefore = picture();
  touch(i);
});
$('#board').addEventListener('pointermove', ev => {
  if (stroke) touch(cellAt(ev));
});
const endStroke = () => {
  stroke = null;
  strokeBefore = null;
};
$('#board').addEventListener('pointerup', endStroke);
$('#board').addEventListener('pointercancel', endStroke);

function setBrush(b) {
  brush = b;
  renderPad();
}
$('#pad').addEventListener('click', ev => {
  const key = ev.target.closest('[data-brush]');
  if (key) setBrush(key.dataset.brush === 'erase' ? 'erase' : +key.dataset.brush);
});

function keyPlace(v, asNote) {
  const i = S.cursor;
  if (!editable(i) || S.solved) return;
  const was = [brush, S.notesMode];
  brush = v;
  S.notesMode = asNote;
  const act = strokeFor(i);
  const before = picture();
  if (act) {
    act(i);
    if (S.values[i] >= 0) S.notes[i] = 0;
  }
  [brush, S.notesMode] = [v === 'erase' ? was[0] : v, was[1]];
  if (S.values[i] !== before.v[i] || S.notes[i] !== before.n[i]) {
    commit(before);
    changed();
  }
  renderPad();
}

function moveCursor(dr, dc) {
  const { h, w, hole, live } = P.board;
  if (S.cursor < 0) S.cursor = live[0];
  else {
    let r = (S.cursor / w) | 0;
    let c = S.cursor % w;
    for (;;) {
      r += dr;
      c += dc;
      if (r < 0 || c < 0 || r >= h || c >= w) break;
      if (!hole[r * w + c]) {
        S.cursor = r * w + c;
        break;
      }
    }
  }
  S.keys = true;
  renderBoard();
}

document.addEventListener('keydown', ev => {
  if (ev.target.closest('select, input, textarea, summary')) return;
  const mod = ev.metaKey || ev.ctrlKey;
  const k = ev.key.toLowerCase();
  if (k === ' ' && ev.target.closest('button, a')) return; // Space presses the focused button
  if (mod) {
    if (k === 'z' && !ev.shiftKey) undo();
    else if (k === 'y' || (k === 'z' && ev.shiftKey)) redo();
    else return;
    ev.preventDefault();
    return;
  }
  const arrow = { arrowup: [-1, 0], arrowdown: [1, 0], arrowleft: [0, -1], arrowright: [0, 1] }[k];
  const digit = /^(?:Digit|Numpad)([0-4])$/.exec(ev.code);
  if (arrow) moveCursor(...arrow);
  else if (digit && !(+digit[1] > 2 && store.retired)) {
    // a digit writes at the cursor only when the cursor is showing; otherwise it just picks the number
    if (S.keys && S.cursor >= 0) keyPlace(+digit[1], ev.shiftKey || S.notesMode);
    else setBrush(+digit[1]);
  } else if (k === 'backspace' || k === 'delete' || k === ' ') {
    if (S.keys) keyPlace('erase', false);
  }
  else if (k === 'n') toggleNotes();
  else if (k === 'z') undo();
  else if (k === 'y') redo();
  else if (k === 'h') hint();
  else if (k === 'escape' && S.hint) closeHint();
  else if (k === 'enter' && S.hint && S.hint.action && !ev.target.closest('button, a')) applyHint();
  else return;
  ev.preventDefault();
});

function toggleNotes() {
  S.notesMode = !S.notesMode;
  renderTools();
}
/** "Got it": put the card away. Its letters stay on the board until the next move. */
function closeHint() {
  if (!store.welcomed) {
    store.welcomed = true;
    save();
  }
  S.hint = null;
  renderBoard();
  renderSay();
}
function restart() {
  if (S.solved) {
    delete store.progress[P.key];
    save();
    open(P.key);
    renderBook();
    return;
  }
  snapshot();
  S.values = P.givens.slice();
  S.notes = new Uint8Array(P.board.n);
  changed();
}
function goNext() {
  go('b' + (P.bookId && P.bookId < BOOK.puzzles.length ? P.bookId + 1 : firstUnsolved()));
  window.scrollTo({ top: 0 });
}

$('#notes').addEventListener('click', toggleNotes);
$('#undo').addEventListener('click', undo);
$('#redo').addEventListener('click', redo);
$('#hint').addEventListener('click', hint);
$('#restart').addEventListener('click', restart);
$('#prev').addEventListener('click', () => P.bookId > 1 && go('b' + (P.bookId - 1)));
$('#next').addEventListener('click', goNext);

$('#say').addEventListener('click', ev => {
  const act = ev.target.closest('[data-do]');
  if (!act) return;
  const what = act.dataset.do;
  if (what === 'apply') applyHint();
  else if (what === 'close') closeHint();
  else if (what === 'next') goNext();
  else if (what === 'why') {
    S.proof = true;
    renderSay();
  } else if (what === 'retire' || what === 'keep') {
    store.asked34 = true;
    store.retired = what === 'retire';
    if (store.retired && brush !== 'erase' && brush > 2) brush = 2;
    save();
    renderAll();
  }
});

$('#tabs').addEventListener('click', ev => {
  const b = ev.target.closest('[data-tab]');
  if (!b) return;
  tab = +b.dataset.tab;
  renderBook();
});
$('#daily').addEventListener('click', () => makeThen(() => 'd' + today()));
$('#make-go').addEventListener('click', () => {
  const lv = +$('#make-level').value;
  const [rows, cols] = $('#make-size').value.split('x').map(Number);
  makeThen(() => `m${lv}-${rows}x${cols}-${1 + Math.floor(Math.random() * 1e9)}`);
});
/** Generating can take a moment on a phone: say so, let the page paint, then do it. */
function makeThen(keyOf) {
  const el = $('#say');
  el.hidden = false;
  el.innerHTML = `<p>${esc(T('making'))}</p>`;
  el.scrollIntoView({ block: 'nearest' });
  setTimeout(() => {
    go(keyOf());
    window.scrollTo({ top: 0 });
  }, 30);
}

$('#opt-34').addEventListener('change', ev => {
  store.retired = !ev.target.checked;
  store.asked34 = true;
  if (store.retired && brush !== 'erase' && brush > 2) brush = 2;
  save();
  renderAll();
});
$('#opt-assist').addEventListener('change', ev => {
  store.assist = ev.target.checked;
  save();
  renderBoard();
});
for (const b of document.querySelectorAll('[data-lang]')) {
  b.addEventListener('click', () => {
    store.lang = b.dataset.lang;
    save();
    if (S.hint && S.hint.welcome) S.hint = welcome(); // say the greeting again in the new language
    else {
      S.hint = null; // a hint's sentences are in the old language: drop it and its marks
      S.marks = null;
    }
    renderAll();
  });
}

window.addEventListener('storage', ev => {
  if (ev.key !== KEY) return;
  refresh();
  renderBook();
});
window.addEventListener('hashchange', () => {
  const key = location.hash.slice(1);
  if (key && key !== P.key) open(key);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopClock();
    persist();
  } else if (!S.solved && S.ms > 0) startClock(); // back at the puzzle: thinking counts
});

open(location.hash.slice(1) || store.last || 'b' + firstUnsolved());
