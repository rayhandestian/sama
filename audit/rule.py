"""The rule, written out once more in Python, on purpose sharing nothing with the JavaScript engine.

A grid is a list of rows; each row a list of ints, or None for a cell that is not part of the board.
"""


def neighbours(grid, r, c):
    for dr, dc in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        rr, cc = r + dr, c + dc
        if 0 <= rr < len(grid) and 0 <= cc < len(grid[0]) and grid[rr][cc] is not None:
            yield rr, cc


def is_sama(grid):
    """Every number equals how many of its edge-neighbours hold the same number."""
    for r, row in enumerate(grid):
        for c, v in enumerate(row):
            if v is None:
                continue
            if v < 0:
                return False
            if sum(1 for rr, cc in neighbours(grid, r, c) if grid[rr][cc] == v) != v:
                return False
    return True


def parse(text):
    """'..2/#.0' -> rows of ints; -1 for a blank, None for a hole."""
    return [[None if ch == '#' else -1 if ch == '.' else int(ch) for ch in row] for row in text.split('/')]
