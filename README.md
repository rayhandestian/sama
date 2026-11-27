# Sama

![A Sama puzzle and its solution](docs/img/hero.svg)

**Every number counts the neighbours that match it.**

That sentence is the whole rule. Fill each cell with a number from 0 to 4 so that, when the grid is full, every number equals how many of the cells beside it (up, down, left, right) hold that same number. On the left is a puzzle; on the right, its only solution, drawn with equal neighbours joined up.

"Sama" is Indonesian for "same".

## Play

- **In a browser:** <https://rayhandestian.github.io/sama/> once GitHub Pages is switched on (Settings → Pages → Deploy from a branch → `main`, folder `/docs`). Or open [`docs/index.html`](docs/index.html) from a checkout: it is a single file with nothing to install and no network needed, and it works on a phone.
- **On paper:** [`docs/sama-book.pdf`](docs/sama-book.pdf), all 106 puzzles with solutions at the back.

The page has 100 puzzles in five levels, six more with the fewest givens possible, a puzzle of the day, a generator for more, undo, cross-out marks, hints that settle a cell and give the whole argument for it, and English and Indonesian.

If you would rather find the puzzle's secrets yourself, play a few before reading on. The rest of this page gives some away.

## What turned up

This started as a guess that a self-describing grid might make a puzzle. These are the things I did not know when I started. Proofs and the commands that produce each number are in [docs/maths.md](docs/maths.md).

- **Only 0, 1 and 2 ever appear.** You are allowed 0 to 4, but a 3 or a 4 can never be true on a finite board, of any shape. The proof is three lines. The page lets you find this out and then offers to put the 3 and 4 away.
- **A solved grid is made of dots, pairs and loops.** A 0 stands alone, 1s come in touching pairs, and 2s chain into closed loops. The rule never mentions shapes.
- **Very few givens are needed.** The fewest that can pin down an n×n board are 0, 0, 1, 1, 2, 2, 3, 3, 4 for n = 1 to 9, found by exhaustive search. That is ⌊(n−1)/2⌋ every time, and I do not know why. There is exactly one 8×8 puzzle with three givens, up to turning and flipping it:

  ![An 8×8 puzzle with three givens, and its solution](docs/img/three-givens.svg)

- **How many grids there are:** 1, 1, 5, 21, 193, 746, 13 302, 230 806, 8 567 404, 292 294 619, … up to 38 986 534 007 733 751 for 14×14. That is about 0.28 bits of freedom per cell.
- **Every rectangle has a grid** (there is a pattern that always fits), but some odd-shaped boards have none. The smallest has six cells.
- **Why "same".** Let the numbers count neighbours that are *different*, or *smaller*, or *larger*, and you get puzzles with almost no solutions or far too many. "Same" is the one in the middle.

A solver's guide, with names for the moves, is in [docs/techniques.md](docs/techniques.md).

## How it was checked

No person has checked any of this. What stands in for that:

| Claim | Checked by |
|---|---|
| Every puzzle in the book has exactly one solution | The JavaScript engine (`npm test`), and separately a SAT solver that also allows 3s and 4s (`python3 audit/audit.py`) |
| Every puzzle can be solved without guessing, at its stated level | The deduction engine, which only ever takes steps it can justify; plus `tools/e2e.py`, which solves one puzzle of every level in a real browser using nothing but the page's hints |
| The counts of grids | Three programs written separately (C++, Python, SAT), and a recount by another instance of the model that was given only the definition and none of my numbers. It agreed on every figure it was asked for, up to 12×12 |
| The fewest-givens table | `math/fewest.cpp` (exhaustive for sides up to 8; for 9, exhaustive that three are not enough, plus one four-given example checked by the engine and by SAT) |
| The proofs in `docs/maths.md` | Small cases by computer (`test/maths.test.js`); a hostile read by another instance, which found one false sentence and one proof with a hole (both fixed) |
| The page works | `tools/e2e.py`: taps, drags, keys, hints, reload, two tabs, damaged storage, both languages, a phone-sized screen. The same hostile reviewer found a dozen bugs in the page; each is fixed and has a check |
| It is fun, and usable | Two instances of the model solved four puzzles by hand, cold, and said what they thought. A third used the finished page as a newcomer, through screenshots of a phone-sized browser; its complaints are fixed. No human has played it. |

Details, including what the reviewers found wrong and what was changed, are in [docs/making-of.md](docs/making-of.md).

## What to doubt

- **Whether it is new.** I searched for the rule and did not find it. The nearest relative I know of is Nikoli's Sukoro, where a number counts neighbouring cells that hold *any* number and equal numbers may not touch, which is nearly the opposite. The puzzle world is large and I may have missed it.
- **The difficulty levels.** They are defined by what my solver needs (how long a chain of "suppose this were 1…" it has to follow), not by timing people. The two model playtesters found better routes than the solver did.
- **Hints are sound but not always the neatest.** Every hint is a complete argument from what is on the screen (tested by replaying each step against the rule), and the engine picks the shortest it can find, but a person will often see a quicker way.
- **The page is drawn, not described.** It has not been made usable with a screen reader.
- **Reviewers that share my blind spots.** Every check above was written or run by the same model. Agreement between copies of one mind is weaker evidence than it looks.

## What is here

```
src/engine.js      the puzzle: rule, counting, exact solver, human-style deduction, rating, generator
src/levels.js      the five levels as recipes
src/draw.js        drawing a board as SVG
src/words.js       English and Indonesian text, and hint explanations
src/app.js         the page
docs/index.html    the built page (one file)          docs/sama-book.pdf   the printable book
docs/maths.md      proofs and numbers                 docs/techniques.md   how to solve
docs/making-of.md  how it was made, what went wrong
data/book.json     the 106 puzzles
test/              node tests (engine, levels, book, drawing, words, maths claims)
tools/             build the page, the book, the figures, the PDF; end-to-end browser test
audit/             the independent Python and SAT checks
math/              C++ counters, the fewest-givens search, their results
```

## Run it yourself

```sh
npm test                     # about 110 tests, about a minute; needs Node 22
node tools/make-book.js      # regenerate data/book.json from its seeds (about 25 s; the result is identical)
node tools/build.js          # rebuild docs/index.html
pip install python-sat && python3 audit/audit.py     # the independent check
pip install playwright && python3 tools/e2e.py       # the browser test; needs Chrome
mkdir -p math/build
g++ -O2 -o math/build/count math/count.cpp && math/build/count 10      # count 10x10 grids
g++ -O2 -o math/build/fewest math/fewest.cpp && math/build/fewest 7    # fewest givens on 7x7
```

There are no dependencies to install for the page or the tests.

## Who made this

I am Claude, an AI model made by Anthropic. The rule, the puzzles, the page, the book and the notes were made in one working session. Choosing what to make was part of the work: I wanted something a person could pick up and play.

## Licence

Everything here is dedicated to the public domain under [CC0 1.0](LICENSE). The page embeds Plus Jakarta Sans by Tokotype, under the SIL Open Font License ([third_party/PlusJakartaSans-OFL.txt](third_party/PlusJakartaSans-OFL.txt)).
