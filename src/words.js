// Words: interface text in English and Indonesian, and hint explanations.
import { valueOf } from './engine.js';

export const STRINGS = {
  en: {
    rule: 'Every number counts the neighbours that match it.',
    ruleMore: 'Fill each cell with a number from 0 to 4. When the grid is full, every number must equal how many of the cells beside it (up, down, left, right) hold that same number.',
    howTitle: 'How it works',
    howExample: 'In this finished grid the 0 touches no other 0, each 1 touches exactly one 1, and each 2 touches exactly two 2s.',
    howPlay: 'Pick a number, then tap cells to place it. Tap a cell again to clear it. Drag to place several at once.',
    howMarks: 'A number is drawn hollow until its count is right, and red once it can no longer come right.',
    howNotes: 'Switch on Cross out and tap a cell to strike the selected number out there: a reminder that it cannot go in that cell.',
    howKeys: 'Keyboard: arrows move, 0 to 4 place, Backspace clears, N switches Cross out, Z undo, H hint, Enter accepts a hint.',
    place: 'Place {n}',
    erase: 'Erase',
    notes: 'Cross out',
    undo: 'Undo',
    redo: 'Redo',
    hint: 'Hint',
    restart: 'Start over',
    apply: 'Do it',
    dismiss: 'Got it',
    prev: 'Previous puzzle',
    next: 'Next puzzle',
    gentle: 'Gentle',
    steady: 'Steady',
    tricky: 'Tricky',
    hard: 'Hard',
    fiendish: 'Fiendish',
    minimal: 'Minimal',
    gentleBlurb: 'Every step comes from counting around one cell, and there are always several to choose from.',
    steadyBlurb: 'Counting is still enough, but with fewer givens the next step is harder to spot.',
    trickyBlurb: 'Now and then you must look one move ahead.',
    hardBlurb: 'Look two or three moves ahead.',
    fiendishBlurb: 'Long chains of consequence.',
    minimalBlurb: 'The fewest givens a board of each size can have and still have just one solution. A computer checked every smaller possibility.',
    puzzles: 'Puzzles',
    puzzleN: 'Puzzle {n}',
    daily: 'Today',
    dailyTitle: 'Puzzle of the day',
    dailyNote: 'Gentle on Monday, fiendish by Sunday.',
    make: 'Make one',
    makeTitle: 'A new puzzle',
    size: 'Size',
    level: 'Level',
    go: 'Make it',
    making: 'Making a puzzle…',
    solved: 'Solved. Every number tells the truth.',
    solvedIn: 'Solved in {time}.',
    doneOf: '{done} of {total} solved',
    wrongOne: 'One of your numbers cannot be right. It is outlined.',
    wrongMany: '{n} of your numbers cannot be right. They are outlined.',
    wrongNoteOne: 'One of your notes strikes out the right number. Its cell is outlined.',
    wrongNoteMany: '{n} of your notes strike out the right number. Their cells are outlined.',
    clearWrong: 'Clear them',
    clearWrongOne: 'Clear it',
    hintOnly: 'Your notes leave only {v} for {x}.',
    noHint: 'Nothing is left to work out.',
    hintLeaves: 'That leaves {v}.',
    hintSo: 'So {x} is {v}.',
    hintSuppose: 'Suppose {a} were {v}.',
    hintDead: 'Now {d} has no number left, so {a} is not {v}.',
    hintDeadSelf: 'But {a} was supposed to be {v}. So {a} is not {v}.',
    full0: '{p} is 0, so {x} is not 0.',
    full1: '{p} is 1 and already touches a 1, so {x} is not 1.',
    full2: '{p} is 2 and already touches two 2s, so {x} is not 2.',
    need1: '{p} is 1 and {x} is the only neighbour that can be 1, so {x} is 1.',
    need2: '{p} is 2 and only two of its neighbours can be 2, so {x} is 2.',
    few1: '{x} cannot be 1: none of its neighbours can be 1.',
    few2: '{x} cannot be 2: fewer than two of its neighbours can be 2.',
    many0: '{x} cannot be 0: it touches a 0.',
    many1: '{x} cannot be 1: it would touch two 1s.',
    many2: '{x} cannot be 2: it would touch three 2s.',
    then: 'Then {s}',
    cFull0: '{x} is not 0, because it touches {p}.',
    cFull1: '{p} already touches a 1, so {x} is not 1.',
    cFull2: '{p} already touches two 2s, so {x} is not 2.',
    cNeed1: '{x} is the only neighbour of {p} that can be 1, so {x} is 1.',
    cNeed2: 'only two neighbours of {p} can be 2, so {x} is 2.',
    cFew1: '{x} cannot be 1: none of its neighbours can be 1.',
    cFew2: '{x} cannot be 2: fewer than two of its neighbours can be 2.',
    cMany0: '{x} cannot be 0: it touches a 0.',
    cMany1: '{x} cannot be 1: it would touch two 1s.',
    cMany2: '{x} cannot be 2: it would touch three 2s.',
    retireAsk: 'You have not needed a 3 or a 4. You never will.',
    retireWhy: 'Why not?',
    retireProof: 'Take any grid with a 3 in it. Find the highest row that has a 3, and the leftmost 3 in that row. The cell above it is not a 3, and neither is the cell to its left. So it touches at most two 3s, and it lies. The same goes for 4.',
    retireDo: 'Put 3 and 4 away',
    retireKeep: 'Keep them',
    show34: 'Show 3 and 4',
    assist: 'Draw hollow and red numbers',
    language: 'Language',
    samaMeans: '“Sama” is Indonesian for “same”.',
    madeBy: 'Rule, puzzles and page made by Claude, an AI model, in one sitting.',
    source: 'Source and notes',
  },
  id: {
    rule: 'Setiap angka menghitung tetangga yang sama dengannya.',
    ruleMore: 'Isi setiap petak dengan angka 0 sampai 4. Saat semua petak terisi, setiap angka harus sama dengan banyaknya petak di sebelahnya (atas, bawah, kiri, kanan) yang berisi angka yang sama.',
    howTitle: 'Cara bermain',
    howExample: 'Pada papan yang sudah selesai ini, angka 0 tidak bersebelahan dengan 0 lain, setiap angka 1 bersebelahan dengan tepat satu angka 1, dan setiap angka 2 bersebelahan dengan tepat dua angka 2.',
    howPlay: 'Pilih angka, lalu ketuk petak untuk mengisinya. Ketuk petak itu lagi untuk mengosongkannya. Geser untuk mengisi beberapa petak sekaligus.',
    howMarks: 'Angka digambar berongga sampai hitungannya pas, dan merah bila hitungannya tidak mungkin pas lagi.',
    howNotes: 'Nyalakan Coret lalu ketuk petak untuk mencoret angka yang dipilih di sana: pengingat bahwa angka itu tidak mungkin di petak tersebut.',
    howKeys: 'Papan ketik: panah untuk bergerak, 0 sampai 4 untuk mengisi, Backspace untuk mengosongkan, N untuk Coret, Z urungkan, H petunjuk, Enter menerima petunjuk.',
    place: 'Isi {n}',
    erase: 'Hapus',
    notes: 'Coret',
    undo: 'Urungkan',
    redo: 'Ulangi',
    hint: 'Petunjuk',
    restart: 'Mulai lagi',
    apply: 'Lakukan',
    dismiss: 'Mengerti',
    prev: 'Teka-teki sebelumnya',
    next: 'Teka-teki berikutnya',
    gentle: 'Santai',
    steady: 'Sedang',
    tricky: 'Pelik',
    hard: 'Sulit',
    fiendish: 'Ganas',
    minimal: 'Minimal',
    gentleBlurb: 'Setiap langkah cukup dengan menghitung di sekitar satu petak, dan selalu ada beberapa langkah yang bisa dipilih.',
    steadyBlurb: 'Masih cukup dengan menghitung, tetapi angka awalnya lebih sedikit dan langkah berikutnya lebih sulit ditemukan.',
    trickyBlurb: 'Sesekali perlu melihat satu langkah ke depan.',
    hardBlurb: 'Lihat dua atau tiga langkah ke depan.',
    fiendishBlurb: 'Rantai akibat yang panjang.',
    minimalBlurb: 'Angka awal paling sedikit yang masih memberi tepat satu jawaban untuk papan seukuran itu. Komputer sudah memeriksa semua kemungkinan yang lebih kecil.',
    puzzles: 'Teka-teki',
    puzzleN: 'Teka-teki {n}',
    daily: 'Hari ini',
    dailyTitle: 'Teka-teki hari ini',
    dailyNote: 'Santai di hari Senin, ganas di hari Minggu.',
    make: 'Buat baru',
    makeTitle: 'Teka-teki baru',
    size: 'Ukuran',
    level: 'Tingkat',
    go: 'Buat',
    making: 'Sedang membuat teka-teki…',
    solved: 'Selesai. Semua angka berkata jujur.',
    solvedIn: 'Selesai dalam {time}.',
    doneOf: '{done} dari {total} selesai',
    wrongOne: 'Salah satu angkamu tidak mungkin benar. Angka itu ditandai.',
    wrongMany: '{n} angkamu tidak mungkin benar. Semuanya ditandai.',
    wrongNoteOne: 'Salah satu catatanmu mencoret angka yang benar. Petaknya ditandai.',
    wrongNoteMany: '{n} catatanmu mencoret angka yang benar. Petak-petaknya ditandai.',
    clearWrong: 'Hapus semuanya',
    clearWrongOne: 'Hapus',
    hintOnly: 'Catatanmu hanya menyisakan {v} untuk {x}.',
    noHint: 'Tidak ada lagi yang perlu dicari.',
    hintLeaves: 'Tinggal {v}.',
    hintSo: 'Jadi {x} adalah {v}.',
    hintSuppose: 'Andaikan {a} adalah {v}.',
    hintDead: 'Sekarang {d} tidak punya angka yang mungkin, jadi {a} bukan {v}.',
    hintDeadSelf: 'Padahal {a} diandaikan {v}. Jadi {a} bukan {v}.',
    full0: '{p} adalah 0, jadi {x} bukan 0.',
    full1: '{p} adalah 1 dan sudah bersebelahan dengan angka 1, jadi {x} bukan 1.',
    full2: '{p} adalah 2 dan sudah bersebelahan dengan dua angka 2, jadi {x} bukan 2.',
    need1: '{p} adalah 1 dan hanya {x} tetangganya yang bisa menjadi 1, jadi {x} adalah 1.',
    need2: '{p} adalah 2 dan hanya dua tetangganya yang bisa menjadi 2, jadi {x} adalah 2.',
    few1: '{x} tidak mungkin 1: tidak ada tetangganya yang bisa menjadi 1.',
    few2: '{x} tidak mungkin 2: kurang dari dua tetangganya yang bisa menjadi 2.',
    many0: '{x} tidak mungkin 0: ia bersebelahan dengan 0.',
    many1: '{x} tidak mungkin 1: ia akan bersebelahan dengan dua angka 1.',
    many2: '{x} tidak mungkin 2: ia akan bersebelahan dengan tiga angka 2.',
    then: 'Maka {s}',
    cFull0: '{x} bukan 0, karena bersebelahan dengan {p}.',
    cFull1: '{p} sudah bersebelahan dengan angka 1, jadi {x} bukan 1.',
    cFull2: '{p} sudah bersebelahan dengan dua angka 2, jadi {x} bukan 2.',
    cNeed1: 'hanya {x} tetangga {p} yang bisa menjadi 1, jadi {x} adalah 1.',
    cNeed2: 'hanya dua tetangga {p} yang bisa menjadi 2, jadi {x} adalah 2.',
    cFew1: '{x} tidak mungkin 1: tidak ada tetangganya yang bisa menjadi 1.',
    cFew2: '{x} tidak mungkin 2: kurang dari dua tetangganya yang bisa menjadi 2.',
    cMany0: '{x} tidak mungkin 0: ia bersebelahan dengan 0.',
    cMany1: '{x} tidak mungkin 1: ia akan bersebelahan dengan dua angka 1.',
    cMany2: '{x} tidak mungkin 2: ia akan bersebelahan dengan tiga angka 2.',
    retireAsk: 'Kamu belum pernah memerlukan angka 3 atau 4. Dan tidak akan pernah.',
    retireWhy: 'Kenapa?',
    retireProof: 'Ambil papan mana pun yang memuat angka 3. Cari baris paling atas yang punya angka 3, lalu angka 3 paling kiri di baris itu. Petak di atasnya bukan 3, begitu juga petak di kirinya. Jadi ia bersebelahan dengan paling banyak dua angka 3, dan ia berbohong. Hal yang sama berlaku untuk 4.',
    retireDo: 'Sembunyikan angka 3 dan 4',
    retireKeep: 'Tetap tampilkan',
    show34: 'Tampilkan 3 dan 4',
    assist: 'Tampilkan angka berongga dan merah',
    language: 'Bahasa',
    samaMeans: '“Sama” berarti setara atau serupa, dan itulah seluruh aturannya.',
    madeBy: 'Aturan, teka-teki, dan halaman ini dibuat oleh Claude, sebuah model AI, dalam sekali duduk.',
    source: 'Kode sumber dan catatan',
  },
};

/** Look up a string and fill in {placeholders}. */
export function t(lang, key, vars = {}) {
  const s = (STRINGS[lang] || STRINGS.en)[key] ?? STRINGS.en[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (_, k) => (k in vars ? String(vars[k]) : `{${k}}`));
}

const cap = s => s[0].toUpperCase() + s.slice(1);

/**
 * Turn a deduction step into sentences. Cells are named A, B, C… in the order
 * they come up; `labels` says which cell each letter stands for, so the page
 * can mark them on the board. Three kinds of step:
 *   direct  counting settles a cell (a hint): every step of the argument, then the number
 *   count   one counting elimination on its own
 *   whatif  "suppose A were v", the consequences, the contradiction
 *
 * @param dom candidate masks as they were before the step
 * @returns {{labels: {cell: number, label: string}[], lines: string[], result: {cell: number, removed: number, value: number}}}
 */
export function explain(lang, step, dom) {
  const labels = [];
  const name = cell => {
    let l = labels.find(x => x.cell === cell);
    if (!l) {
      const k = labels.length; // A..Z, then AA, AB, ...
      l = { cell, label: (k < 26 ? '' : String.fromCharCode(64 + Math.floor(k / 26))) + String.fromCharCode(65 + (k % 26)) };
      labels.push(l);
    }
    return l.label;
  };
  const lines = [];
  const left = dom[step.cell] & ~step.removed;
  const result = { cell: step.cell, removed: step.removed, value: valueOf(left) };

  if (step.type === 'direct') {
    // counting settles this cell: give every step of the argument, the cell itself being A
    name(step.cell);
    result.value = step.value;
    const d = dom.slice();
    for (const ev of step.chain) {
      const p = ev.kind === 'full' || ev.kind === 'need' ? name(ev.pivot) : null;
      let line = t(lang, ev.kind + ev.v, { p, x: name(ev.cell) });
      d[ev.cell] &= ~ev.removed;
      // a cell settled along the way is worth saying out loud; the next step may lean on it
      if (ev.cell !== step.cell && valueOf(d[ev.cell]) >= 0 && ev.kind !== 'need') line += ' ' + t(lang, 'hintSo', { x: name(ev.cell), v: valueOf(d[ev.cell]) });
      lines.push(line);
    }
    const last = step.chain[step.chain.length - 1];
    if (!(last.kind === 'need' && last.cell === step.cell)) lines.push(t(lang, 'hintLeaves', { v: step.value }));
  } else if (step.type === 'count') {
    const p = step.kind === 'full' || step.kind === 'need' ? name(step.pivot) : null;
    lines.push(t(lang, step.kind + step.v, { p, x: name(step.cell) }));
    if (result.value >= 0 && step.kind !== 'need') lines.push(t(lang, 'hintLeaves', { v: result.value }));
  } else {
    lines.push(t(lang, 'hintSuppose', { a: name(step.cell), v: step.v }));
    const d = dom.slice();
    d[step.cell] = 1 << step.v;
    for (const ev of step.chain) {
      const p = ev.kind === 'full' || ev.kind === 'need' ? name(ev.pivot) : null;
      const s = t(lang, 'c' + cap(ev.kind) + ev.v, { p, x: name(ev.cell) });
      // a sentence may open with a cell's letter; keep that capital
      let line = t(lang, 'then', { s: /^[A-Z]{1,2} /.test(s) ? s : s[0].toLowerCase() + s.slice(1) });
      d[ev.cell] &= ~ev.removed;
      if (valueOf(d[ev.cell]) >= 0 && ev.kind !== 'need') line += ' ' + t(lang, 'hintSo', { x: name(ev.cell), v: valueOf(d[ev.cell]) });
      lines.push(line);
    }
    lines.push(t(lang, step.dead === step.cell ? 'hintDeadSelf' : 'hintDead', { d: name(step.dead), a: name(step.cell), v: step.v }));
    if (result.value >= 0) lines.push(t(lang, 'hintLeaves', { v: result.value }));
  }
  return { labels, lines, result };
}
