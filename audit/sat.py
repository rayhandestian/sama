"""Count the solutions of a Sama puzzle with a SAT solver.

Independent of the JavaScript engine in two ways: different technology, and it
does NOT assume that only 0, 1 and 2 occur. Every cell may be 0..4 here, so a
unique answer from this file also confirms that no 3 or 4 sneaks in.

Encoding: one variable per (cell, value). Exactly one value per cell. For a cell
with value v, exactly v of its neighbours carry v, written out clause by clause
over subsets of the (at most four) neighbours.
"""
from itertools import combinations

from pysat.solvers import Cadical153

from rule import neighbours, parse

MAXV = 4


def encode(grid):
    cells = [(r, c) for r, row in enumerate(grid) for c, v in enumerate(row) if v is not None]
    var = {}
    for cell in cells:
        for v in range(MAXV + 1):
            var[cell, v] = len(var) + 1
    clauses = []
    for (r, c) in cells:
        clauses.append([var[(r, c), v] for v in range(MAXV + 1)])
        for a, b in combinations(range(MAXV + 1), 2):
            clauses.append([-var[(r, c), a], -var[(r, c), b]])
        if grid[r][c] >= 0:
            clauses.append([var[(r, c), grid[r][c]]])
        nbs = list(neighbours(grid, r, c))
        for v in range(MAXV + 1):
            me = var[(r, c), v]
            if v > len(nbs):
                clauses.append([-me])
                continue
            # at most v neighbours equal v
            for group in combinations(nbs, v + 1):
                clauses.append([-me] + [-var[n, v] for n in group])
            # at least v neighbours equal v
            for group in combinations(nbs, len(nbs) - v + 1):
                clauses.append([-me] + [var[n, v] for n in group])
    return cells, var, clauses


def solutions(grid, limit=2):
    """Up to `limit` solutions, each as a grid like the input."""
    cells, var, clauses = encode(grid)
    found = []
    with Cadical153(bootstrap_with=clauses) as solver:
        while len(found) < limit and solver.solve():
            model = set(l for l in solver.get_model() if l > 0)
            sol = [[None if x is None else -1 for x in row] for row in grid]
            for (r, c) in cells:
                sol[r][c] = next(v for v in range(MAXV + 1) if var[(r, c), v] in model)
            found.append(sol)
            solver.add_clause([-var[(r, c), sol[r][c]] for (r, c) in cells])
    return found


def count_all(rows, cols):
    """Number of Sama grids on an empty rows x cols board (small boards only)."""
    grid = [[-1] * cols for _ in range(rows)]
    sols = solutions(grid, limit=10 ** 9)
    return len(sols), max(v for s in sols for row in s for v in row)


if __name__ == '__main__':
    import sys
    for text in sys.argv[1:]:
        sols = solutions(parse(text))
        print(text, '->', len(sols), 'solution(s)' if len(sols) < 2 else 'or more solutions')
