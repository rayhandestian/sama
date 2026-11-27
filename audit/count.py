"""Count self-describing grids by dynamic programming, for the Sama rule and its siblings.

    python3 audit/count.py            # table for six rules, boards 1x1 .. 6x6
    python3 audit/count.py same 9     # one rule, up to 9x9

A grid is "honest under REL" when every cell's number equals how many of its
edge-neighbours n satisfy  value(n) REL value(cell).  Sama is REL = "same".

This is the first counter written for the project (before the engine existed)
and it allows every value 0..4, so it checks the engine's and the C++ counter's
assumption that 3 and 4 never occur.
"""
import operator
import sys
from collections import defaultdict

RELS = {'same': operator.eq, 'different': operator.ne, 'smaller': operator.lt,
        'larger': operator.gt, 'at most': operator.le, 'at least': operator.ge}


def count(h, w, relname='same', maxv=4):
    rel = RELS[relname]
    # frontier: for each column, the most recent cell placed there as (value, matches so far)
    states = {tuple([None] * w): 1}
    for r in range(h):
        for c in range(w):
            new = defaultdict(int)
            for fr, ways in states.items():
                up = fr[c]
                left = fr[c - 1] if c > 0 else None
                for v in range(maxv + 1):
                    cnt = 0
                    if up is not None:
                        uv, uc = up
                        if rel(v, uv):
                            uc += 1
                        if uc != uv:      # the cell above has now seen all its neighbours
                            continue
                        if rel(uv, v):
                            cnt += 1
                    lf = None
                    if left is not None:
                        lv, lc = left
                        if rel(v, lv):
                            lc += 1
                        if lc > lv:
                            continue
                        if rel(lv, v):
                            cnt += 1
                        if lc + (1 if r < h - 1 else 0) < lv:
                            continue
                        lf = (lv, lc)
                    rem = (1 if c < w - 1 else 0) + (1 if r < h - 1 else 0)
                    if cnt > v or cnt + rem < v:
                        continue
                    nf = list(fr)
                    if lf is not None:
                        nf[c - 1] = lf
                    nf[c] = (v, cnt)
                    new[tuple(nf)] += ways
            states = new
    return sum(ways for fr, ways in states.items() if all(v == k for v, k in fr))


if __name__ == '__main__':
    if len(sys.argv) > 1:
        rel = sys.argv[1]
        top = int(sys.argv[2]) if len(sys.argv) > 2 else 8
        for n in range(1, top + 1):
            print(n, count(n, n, rel), flush=True)
    else:
        for rel in RELS:
            print(f'{rel:10s}', [count(n, n, rel) for n in range(1, 7)], flush=True)
