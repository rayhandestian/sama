"""Sama grids on boards of fixed small height: find the linear recurrence each count obeys.

    python3 math/narrow.py        # needs math/build/count (see README)

For a fixed number of rows m, the counts c(n) of Sama grids on the m x n board
satisfy a linear recurrence (the frontier of a column-by-column scan has finitely
many states). This finds the shortest one by Berlekamp-Massey modulo a large
prime, then checks it against exact values well past the terms used to find it.
The recurrence is "found and checked", not derived by hand.
"""
import pathlib
import subprocess

P = (1 << 61) - 1
here = pathlib.Path(__file__).resolve().parent


def count(m, n):
    out = subprocess.run([str(here / 'build' / 'count'), str(n), str(m)], capture_output=True, text=True, check=True).stdout
    return int(out.split()[2])


def berlekamp_massey(seq):
    """Shortest c with seq[i] = sum(c[j] * seq[i-1-j]) mod P."""
    ls, cur = [], []
    lf = ld = 0
    for i, x in enumerate(seq):
        t = sum(cur[j] * seq[i - 1 - j] for j in range(len(cur))) % P
        if (x - t) % P == 0:
            continue
        if not cur:
            cur = [0] * (i + 1)
            lf, ld = i, (x - t) % P
            continue
        k = (x - t) * pow(ld, P - 2, P) % P
        c = [0] * (i - lf - 1) + [k] + [(-k * v) % P for v in ls]
        if len(c) < len(cur):
            c += [0] * (len(cur) - len(c))
        for j in range(len(cur)):
            c[j] = (c[j] + cur[j]) % P
        if i - lf + len(ls) >= len(cur):
            ls, lf, ld = cur[:], i, (x - t) % P
        cur = c
    return cur


if __name__ == '__main__':
    for m, terms in ((1, 40), (2, 40), (3, 90), (4, 100)):  # 4 x n overflows 128 bits a little past n = 110
        seq = [count(m, n) for n in range(1, terms + 1)]
        rec = berlekamp_massey([s % P for s in seq[: terms * 2 // 3]])
        coef = [c if c < P // 2 else c - P for c in rec]
        ok = all(seq[i] == sum(coef[j] * seq[i - 1 - j] for j in range(len(coef))) for i in range(len(coef), terms))
        print(f'{m} x n: first terms {seq[:14]}')
        print(f'   order {len(coef)}; c(n) = ' + ' '.join(f'{c:+d}*c(n-{j + 1})' for j, c in enumerate(coef) if c))
        print(f'   holds exactly for every n up to {terms}: {ok}')
