"""Audit the shipped puzzle book without using any of the JavaScript.

    python3 audit/audit.py        # needs: pip install python-sat

For every puzzle in data/book.json:
  1. the stored solution obeys the rule            (audit/rule.py)
  2. the solution agrees with the givens
  3. the puzzle has exactly one solution, even when 3 and 4 are allowed  (audit/sat.py)
Then the counts of Sama grids are recomputed two more ways and compared with
math/counts.json (made by the C++ counter).
"""
import json
import pathlib
import sys
import time

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from rule import is_sama, parse  # noqa: E402
from sat import count_all, solutions  # noqa: E402
from count import count  # noqa: E402

root = pathlib.Path(__file__).resolve().parent.parent
book = json.loads((root / 'data' / 'book.json').read_text())
bad = []
t0 = time.time()
for p in book['puzzles']:
    givens, sol = parse(p['puzzle']), parse(p['solution'])
    name = f"puzzle {p['id']} (level {p['level']}, {p['rows']}x{p['cols']})"
    if len(givens) != p['rows'] or len(givens[0]) != p['cols']:
        bad.append(name + ': size does not match')
    if not is_sama(sol):
        bad.append(name + ': stored solution breaks the rule')
    if any(g not in (-1, s) for grow, srow in zip(givens, sol) for g, s in zip(grow, srow)):
        bad.append(name + ': a given disagrees with the solution')
    found = solutions(givens, limit=2)
    if len(found) != 1:
        bad.append(name + f': {len(found)} solutions found, expected exactly one')
    elif found[0] != sol:
        bad.append(name + ': the unique solution is not the stored one')
# controls: the checks above must be able to fail
first = book['puzzles'][0]
loose = parse(first['puzzle'].replace('0', '.').replace('1', '.').replace('2', '.'))
if len(solutions(loose, limit=2)) < 2:
    bad.append('control failed: an empty grid should have several solutions')
broken = parse(first['solution'])
broken[0][0] = (broken[0][0] + 1) % 3
if is_sama(broken):
    bad.append('control failed: a damaged solution should break the rule')

print(f"{len(book['puzzles'])} puzzles checked in {time.time() - t0:.1f} s: " + ('all unique, all correct' if not bad else f'{len(bad)} PROBLEMS'))
for line in bad:
    print('  ' + line)

counts_file = root / 'math' / 'counts.json'
if counts_file.exists():
    square = json.loads(counts_file.read_text())['square']
    for n in range(1, 8):
        by_sat, top = count_all(n, n)
        by_dp = count(n, n, 'same', maxv=4)
        ok = by_sat == by_dp == int(square[str(n)])
        if not ok or top > 2:
            bad.append(f'count for {n}x{n}: SAT {by_sat}, DP {by_dp}, stored {square[str(n)]}, largest value seen {top}')
        print(f'{n}x{n}: {by_sat} grids by SAT (values 0..4 allowed, largest used: {top}), {by_dp} by DP, {square[str(n)]} stored  {"ok" if ok else "MISMATCH"}')
    for n in range(8, 10):
        by_dp = count(n, n, 'same', maxv=4)
        ok = by_dp == int(square[str(n)])
        if not ok:
            bad.append(f'count for {n}x{n}: DP {by_dp}, stored {square[str(n)]}')
        print(f'{n}x{n}: {by_dp} by DP, {square[str(n)]} stored  {"ok" if ok else "MISMATCH"}')

sys.exit(1 if bad else 0)
