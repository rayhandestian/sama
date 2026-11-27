// Drawing a Sama board as SVG. Pure string building: no DOM, so the same code
// draws the page's board and the pictures in the docs.
//
// The picture says what the rule says. Every number sits in a disc, and discs
// holding the same number are joined across the shared edge. A number is true
// when its joins equal its value, so:
//   solid   the count is right as things stand
//   hollow  not enough joins yet
//   red     too many joins, or not enough room left to get there (the disc only:
//           the joins keep their colour, so the shape stays readable)

export const COLORS = {
  page: '#1F2F9E',
  paper: '#F7F8FC',
  given: '#DCE2F5',
  ink: '#0E1330',
  sun: '#FFB81C',
  blue: '#2B46D6',
  red: '#F0432B',
  plum: '#8466C2',
};
const TOKEN = [COLORS.ink, COLORS.sun, COLORS.blue, COLORS.plum, COLORS.plum];

const CELL = 100; // one cell in drawing units
const INSET = 3; // gap between tiles
const R = 29; // disc radius, and half the width of a join
const WALL = 9; // thickness of a hollow number's outline
const OVER = 2; // shapes of one colour overlap by this much, so no hairline shows where they meet
const FONT = "'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', sans-serif";

/** 'blank' | 'true' | 'hungry' | 'liar' for one cell of a partly filled grid. */
export function cellState(board, values, i) {
  const v = values[i];
  if (v < 0) return 'blank';
  let same = 0;
  let blank = 0;
  for (const j of board.nb[i]) {
    if (values[j] === v) same++;
    else if (values[j] < 0) blank++;
  }
  if (same > v || same + blank < v) return 'liar';
  return same === v ? 'true' : 'hungry';
}

/**
 * The inside of an <svg> for a board.
 * @param {object} o
 * @param {Int8Array} o.values  current numbers (-1 blank)
 * @param {Int8Array} o.givens  the puzzle's givens (-1 where the player fills in)
 * @param {Uint8Array} [o.notes] per cell, bit v set = "not v"; drawn as struck-through numbers
 * @param {{cell:number,label:string}[]} [o.labels] lettered badges; other cells are dimmed unless o.dim is false
 * @param {number[]} [o.wrong] cells to outline as mistakes
 * @param {number} [o.cursor] cell with the keyboard cursor
 * @param {boolean} [o.assist] draw hollow and red states (default true)
 * @param {number} [o.range] how many numbers are in play for notes: 5 (0..4) or 3 (0..2)
 * @param {boolean} [o.won] stagger a pop animation across the tokens
 */
export function drawBoard(board, { values, givens, notes = null, labels = null, dim = true, wrong = null, cursor = -1, assist = true, range = 5, won = false } = {}) {
  const { w } = board;
  const xy = i => [(i % w) * CELL, ((i / w) | 0) * CELL];
  const out = [];
  const cores = [];
  const tops = [];

  for (const i of board.live) {
    const [x, y] = xy(i);
    const given = givens && givens[i] >= 0;
    out.push(`<rect class="tile${given ? ' given' : ''}" x="${x + INSET}" y="${y + INSET}" width="${CELL - 2 * INSET}" height="${CELL - 2 * INSET}" rx="12" fill="${given ? COLORS.given : COLORS.paper}"/>`);
  }

  for (const i of board.live) {
    const v = values[i];
    const [x, y] = xy(i);
    const cx = x + CELL / 2;
    const cy = y + CELL / 2;
    if (v < 0) {
      if (notes && notes[i]) {
        // numbers crossed out, each struck through
        const out = [];
        for (let u = 0; u < range; u++) if ((notes[i] >> u) & 1) out.push(u);
        const size = out.length > 3 ? 21 : 29;
        const step = out.length > 3 ? 18 : 27;
        out.forEach((u, k) => {
          const nx = cx + (k - (out.length - 1) / 2) * step;
          tops.push(`<text class="note" x="${nx}" y="${cy}" dy=".36em" text-anchor="middle" font-family="${FONT}" font-size="${size}" font-weight="700" fill="${COLORS.ink}" fill-opacity=".62">${u}</text>` +
            `<path class="strike" d="M${nx - size * 0.36} ${cy + size * 0.42} L${nx + size * 0.36} ${cy - size * 0.42}" stroke="${COLORS.red}" stroke-width="3.6" stroke-linecap="round"/>`);
        });
      }
      continue;
    }
    const state = assist ? cellState(board, values, i) : 'true';
    const color = TOKEN[v];
    const hollow = state === 'hungry';
    const arms = [];
    for (const j of board.nb[i]) {
      if (values[j] !== v) continue;
      const d = j - i;
      // from the centre to just past the shared edge, so neighbouring arms overlap by a hair
      const reach = CELL / 2 + OVER;
      const rect = (half, cls, fill) => {
        const [ax, ay, aw, ah] =
          d === 1 ? [cx, cy - half, reach, 2 * half]
          : d === -1 ? [cx - reach, cy - half, reach, 2 * half]
          : d === w ? [cx - half, cy, 2 * half, reach]
          : [cx - half, cy - reach, 2 * half, reach];
        return `<rect class="${cls}" x="${ax}" y="${ay}" width="${aw}" height="${ah}" fill="${fill}"/>`;
      };
      arms.push(rect(R, 'arm ', color));
      if (hollow) cores.push(rect(R - WALL, 'core', COLORS.paper));
    }
    // four equal numbers round a corner: close the little hole between their arms
    // (drawn once, by the top-left cell of the four, so no seam can show)
    const r0 = (i / w) | 0;
    const c0 = i % w;
    if (r0 + 1 < board.h && c0 + 1 < w && values[i + 1] === v && values[i + w] === v && values[i + w + 1] === v) {
      const side = CELL - 2 * R + 2 * OVER;
      arms.push(`<rect class="fill" x="${cx + R - OVER}" y="${cy + R - OVER}" width="${side}" height="${side}" fill="${color}"/>`);
    }
    const delay = won ? ` style="--d:${(((i / w) | 0) + (i % w)) * 40}ms"` : '';
    out.push(`<g class="tok s-${assist ? state : 'plain'} v${v}"${delay}>${arms.join('')}<circle class="disc " cx="${cx}" cy="${cy}" r="${R}" fill="${state === 'liar' ? COLORS.red : color}"/></g>`);
    if (hollow) cores.push(`<circle class="core" cx="${cx}" cy="${cy}" r="${R - WALL}" fill="${COLORS.paper}"/>`);
    const light = hollow || (state !== 'liar' && v === 1);
    tops.push(`<text class="num" x="${cx}" y="${cy}" dy=".36em" text-anchor="middle" font-family="${FONT}" font-size="34" font-weight="800" fill="${light ? COLORS.ink : '#fff'}">${v}</text>`);
  }
  out.push(...cores, ...tops);

  if (wrong) {
    for (const i of wrong) {
      const [x, y] = xy(i);
      out.push(`<rect class="wrong" x="${x + 7}" y="${y + 7}" width="${CELL - 14}" height="${CELL - 14}" rx="9" fill="none" stroke="${COLORS.red}" stroke-width="5" stroke-dasharray="10 7"/>`);
    }
  }
  if (labels) {
    const named = new Set(labels.map(l => l.cell));
    for (const i of board.live) {
      if (named.has(i) || !dim) continue;
      const [x, y] = xy(i);
      out.push(`<rect class="dim" x="${x}" y="${y}" width="${CELL}" height="${CELL}" fill="${COLORS.page}" fill-opacity=".55"/>`);
    }
    for (const { cell, label } of labels) {
      const [x, y] = xy(cell);
      out.push(`<g class="badge"><circle cx="${x + 21}" cy="${y + 21}" r="18" fill="${COLORS.ink}" stroke="${COLORS.paper}" stroke-width="3"/><text x="${x + 21}" y="${y + 21}" dy=".36em" text-anchor="middle" font-family="${FONT}" font-size="${label.length > 1 ? 15 : 21}" font-weight="800" fill="#fff">${label}</text></g>`);
    }
  }
  if (cursor >= 0 && !board.hole[cursor]) {
    const [x, y] = xy(cursor);
    out.push(`<rect class="cursor" x="${x + 6.5}" y="${y + 6.5}" width="${CELL - 13}" height="${CELL - 13}" rx="9" fill="none" stroke="${COLORS.ink}" stroke-width="4"/>`);
  }
  return out.join('');
}

/** A complete standalone <svg> for a board, for docs and READMEs. */
export function boardSvg(board, opts = {}) {
  const W = board.w * CELL;
  const H = board.h * CELL;
  const bg = opts.background === undefined ? COLORS.page : opts.background;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${opts.width || W}" role="img">` +
    (opts.title ? `<title>${opts.title}</title>` : '') +
    (bg ? `<rect width="${W}" height="${H}" fill="${bg}"/>` : '') +
    drawBoard(board, opts) + '</svg>';
}
