// Build the single-file page: node tools/build.js  ->  docs/index.html
//
// A very small bundler. Each module in src/ becomes a closure that returns its
// exports; imports become destructuring from those closures. No dependencies.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const root = new URL('../', import.meta.url);
const read = p => readFileSync(new URL(p, root), 'utf8');

const MODULES = ['engine', 'levels', 'words', 'draw', 'app']; // in dependency order
const REPO = process.env.SAMA_REPO || 'https://github.com/rayhandestian/sama';

function bundle() {
  const parts = [];
  for (const name of MODULES) {
    let src = read(`src/${name}.js`);
    const exports = [];
    src = src.replace(/^import \{([^}]+)\} from '\.\/(\w+)\.js';\s*$/gm, (_, names, from) => `const {${names}} = __${from};`);
    if (/^import /m.test(src)) throw new Error(`${name}.js: unsupported import form`);
    src = src.replace(/^export (function|const|class) (\w+)/gm, (_, kind, id) => {
      exports.push(id);
      return `${kind} ${id}`;
    });
    if (/^export /m.test(src)) throw new Error(`${name}.js: unsupported export form`);
    parts.push(`const __${name} = (() => {\n${src}\nreturn { ${exports.join(', ')} };\n})();`);
  }
  return parts.join('\n\n');
}

const book = JSON.parse(read('data/book.json'));
const slim = {
  puzzles: book.puzzles.map(({ id, level, rows, cols, puzzle, solution }) => ({ id, level, rows, cols, puzzle, solution })),
};
const font = readFileSync(new URL('assets/plus-jakarta-sans-latin-wght-normal.woff2', root)).toString('base64');
const fontFace = `@font-face { font-family: 'Plus Jakarta Sans'; font-style: normal; font-weight: 200 800; font-display: swap; src: url(data:font/woff2;base64,${font}) format('woff2'); }\n`;

const js = bundle();
if (js.includes('</script')) throw new Error('script would close early');
// A stamp of the puzzles and of the code that makes them. Saved progress is keyed
// to puzzle numbers and seeds, so the page forgets it when this changes.
const stamp = createHash('sha256').update(JSON.stringify(slim)).update(read('src/engine.js')).update(read('src/levels.js')).digest('hex').slice(0, 12);

const html = read('src/index.html')
  .replace('__REPO__', REPO)
  .replace('__BUILD__', stamp)
  .replace('/*__CSS__*/', () => fontFace + read('src/style.css'))
  .replace('/*__BOOK__*/', () => JSON.stringify(slim))
  .replace('/*__JS__*/', () => js);

mkdirSync(new URL('docs/', root), { recursive: true });
writeFileSync(new URL('docs/index.html', root), html);
console.log(`docs/index.html  ${(html.length / 1024).toFixed(0)} KB, ${slim.puzzles.length} puzzles`);
