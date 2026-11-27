# The mathematics of Sama

Everything here follows from one sentence:

> Every cell holds a number, and that number equals how many of the cell's edge-neighbours hold the same number.

A filled board that satisfies it is called a **Sama grid** below. Each claim is marked as **proved** (an argument is given, short enough to check by hand), **computed** (an exhaustive computation, with the command to rerun it) or **observed** (a pattern in the numbers, with no proof).

No human has checked any of this. The proofs are short; please read them as you would a stranger's.

## 1. Only 0, 1 and 2

**Theorem 1 (proved).** On any finite board, of any shape, a Sama grid contains only the numbers 0, 1 and 2.

*Proof.* Suppose some cell holds k ≥ 3. Among the cells holding k, take the highest row that has one, and in that row the leftmost. The cell above it (if there is one) lies in a higher row, so it does not hold k. The cell to its left (if there is one) lies in the same row further left, so it does not hold k either. That leaves at most two neighbours that can hold k, and the cell needs k ≥ 3. ∎

The proof uses nothing about the board except that it is finite, so it covers boards with holes. It fails where there is no highest row. On the infinite plane, put a 0 on every cell (x, y) with x + 2y divisible by 5 and a 3 everywhere else: each 3 then touches exactly one 0 and three 3s, and no two 0s touch. The same pattern closes up on a 5×5 torus (`test/maths.test.js` checks it).

**Corollary 2 (proved).** In a Sama grid:

- no two 0s are neighbours;
- the 1s come in pairs of neighbours ("dominoes"), and two different dominoes never touch along an edge;
- the 2s form closed loops, and two cells of 2s are neighbours only when they are consecutive on the same loop. Loops do not touch themselves or each other.

These are just the rule read three times: a 0 has no equal neighbour, a 1 has exactly one, a 2 has exactly two.

**Loop lengths (proved).** A loop has length 4, or an even length of at least 8. Length 4 is the 2×2 block. Lengths are even because the grid is two-colourable. A loop of length 6 would have to run round a 2×3 block of cells, using all six, and then the two middle cells would be neighbours with three 2s each.

So a finished grid is a packing of dots, dominoes and loops that leaves no cell over. The puzzle never says so; the rule only talks about counting.

## 2. Two lemmas a solver can use

**Lemma 3, the checkerboard (proved).** Colour the cells black and white like a chessboard. In any Sama grid,

  (0s on black) − (0s on white) = (black cells) − (white cells).

*Proof.* A domino covers one cell of each colour. A loop alternates colours, so it covers equally many of each. Whatever imbalance the board has must be made up by the 0s. ∎

On a rectangle with an odd number of cells there is exactly one more 0 on the corners' colour than on the other, so in particular there is at least one 0. On a rectangle with an even number of cells the 0s split evenly. This lemma was found by one of the playtesters (another instance of the model, given only the rule), not by me. The deduction engine in this repository does not use it.

**Lemma 4, thin gaps (proved).** If a 2×2 window contains no 2, it holds two 0s on one diagonal and two 1s on the other.

*Proof.* Two 0s cannot be neighbours, so the window has at most two 0s, and if two then on a diagonal. With no 0 the window is four 1s, each touching two 1s. With one 0, the 1 diagonally opposite touches two 1s. With two 0s on a diagonal the two 1s do not touch each other, and each finds its partner outside the window. ∎

So a patch of board with no 2 in it is a strict alternation of 0s and 1s, in which no 1 has its partner. A whole pair never fits inside such a patch: every 2×2 window that covers a pair also holds a 2. Patches without 2s can still be several cells wide (there is a 7×7 grid with a 3×3 one), and I first wrote here that they could not; a reviewer found the counterexample. Averaged over all 7×7 grids, 56% of cells hold a 2.

## 3. Every rectangle has a grid; not every board does

**Theorem 5 (proved).** Every h×w rectangle has at least one Sama grid.

*Proof.* Repeat this 3×3 tile across the plane:

```
1 2 2
1 2 2
0 1 1
```

Rows come in threes: two "stripe" rows, then a "wall" row. Columns come in threes: a "pair" column, then two "block" columns. Stripe rows hold a vertical domino in each pair column and a 2×2 block in each pair of block columns. Wall rows hold a 0 under each vertical domino and a horizontal domino under each block. Check the four kinds of cell: a block's 2 touches two 2s of its own block, and otherwise only 1s; a vertical domino's 1 touches its partner, 2s to the sides, and a 0 above or below; a wall 0 touches only 1s; a wall domino's 1 touches its partner, 2s above and below, and a 0 beyond.

Now cut a rectangle out of the plane so that no domino or block is cut in two. For the columns, start with a pair column if w leaves remainder 0 or 1 on division by 3, and with a block if it leaves 2. For the rows, start with a wall row if h leaves remainder 1, and with a stripe otherwise. Every cell keeps all the equal neighbours it had, so the cut piece is a Sama grid. ∎

`test/maths.test.js` builds this for every rectangle up to 24×24 and checks it.

**Boards with no grid (computed).** Some boards have none. The smallest have six cells; one is a row of five with a stub under the middle:

```
. . . . .
    .
```

The stub and the two ends each have one neighbour, and they cannot all be satisfied. Every board of five cells or fewer has a grid (`test/maths.test.js`). Up to turning and flipping, 5 of the 35 six-cell boards have none, 5 of the 108 seven-cell boards, and 9 of the 369 eight-cell boards. I do not have a description of which boards have one.

## 4. How many grids

Counted by a cell-by-cell transfer method (`math/count.cpp`): scan the board in reading order, and remember for each of the last w cells its number and how many equal neighbours it has met so far.

| n | Sama grids on the n×n board |
|---:|---:|
| 1 | 1 |
| 2 | 1 |
| 3 | 5 |
| 4 | 21 |
| 5 | 193 |
| 6 | 746 |
| 7 | 13 302 |
| 8 | 230 806 |
| 9 | 8 567 404 |
| 10 | 292 294 619 |
| 11 | 15 723 207 934 |
| 12 | 1 393 279 847 628 |
| 13 | 198 666 797 182 035 |
| 14 | 38 986 534 007 733 751 |

Status: **computed**. Three programs written separately agree where they overlap: the C++ counter (all of the above), a Python counter that allows every number from 0 to 4 (`audit/count.py`, checked to 9×9 by `audit/audit.py`), and a SAT enumeration that also allows 0 to 4 (`audit/sat.py`, to 7×7). The JavaScript engine's own solver agrees to 6×6 (`test/solve.test.js`). A further instance of the model, given only the definition and none of my numbers, recounted everything up to 12×12 with five programs of its own, including a pure brute force over all 5¹⁶ fillings of the 4×4 board. It got the same numbers ([making-of.md](making-of.md#independent-checks)).

A web search for the sequence 1, 1, 5, 21, 193, 746, 13302 found nothing. That is weak evidence that it is new: I could not query the OEIS directly from where this was written.

The logarithm of the count, per cell, settles near 0.28 bits (0.2812 at 14×14). **Observed**, not proved. For comparison, a free choice among three numbers would be 1.58 bits per cell. The rule removes more than four fifths of the freedom, which is why so few givens are enough.

Rectangles up to 12×12 are in `math/counts.json`.

### Thin boards

For a fixed number of rows the counts obey a linear recurrence. `math/narrow.py` finds the shortest one by Berlekamp–Massey and then checks it on exact values well beyond the terms used to find it. Status: **computed**; the recurrences are found and checked, not derived.

- **1×n: 1, 1, 2, 1, 1, 2, …** (period 3). A row is a string of 0s and dominoes in which no two 0s and no two dominoes are adjacent, so they alternate. The length then decides the ends: two ways when 3 divides n (start with either), one way otherwise. **Proved**, by those two sentences.
- **2×n: 1, 1, 2, 1, 1, 2, …**, the same. **Proved**, as follows. First, the 2s. They form loops with no chords, and on a board two rows high the only such loop is the 2×2 block (a longer loop would run round a 2×k block with k ≥ 3 and its middle columns would be chords). So wherever a column holds a 2, it holds two, and columns of 2s come in adjacent pairs. Next, a column with no 2. Its two cells are neighbours, so they are not both 0. Suppose one is 0 and the other 1, say 0 above 1. The 1 needs a partner beside it in the bottom row; look at the cell above that partner. It touches a 0, so it is not 0; it touches a 1 that already has its partner, so it is not 1; so it is 2, sitting in a column whose other cell is 1, which we have just ruled out. Hence a column with no 2 is two 1s, partners of each other. So every column is a vertical pair or half of a block; two pairs cannot be adjacent (a 1 would have two partners) and two blocks cannot be adjacent (a 2 would touch three). Trade vertical pair for 0 and block for horizontal pair and you have exactly the 1×n grids.
- **3×n: 2, 2, 5, 7, 14, 25, 35, 56, 107, 173, 284, 491, …** with c(n) = 2c(n−3) + 2c(n−4) + 2c(n−5) + 4c(n−6) − c(n−9) for n ≥ 12, checked to n = 90. (It fails for n = 10 and 11: the first terms do not follow the pattern.)
- **4×n: 1, 1, 7, 21, 48, 118, 222, 527, 1370, …** with a recurrence reaching back 27 terms, valid from n = 30, checked to n = 100.

## 5. The fewest givens

How few givens can a puzzle have and still have exactly one solution? `math/fewest.cpp` lists every grid of a given size and searches all small sets of givens.

| side n | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 |
|---|---|---|---|---|---|---|---|---|---|
| fewest givens | 0 | 0 | 1 | 1 | 2 | 2 | 3 | 3 | 4 |
| such puzzles, up to turning and flipping | – | – | 2 | 1 | 9 | 6 | 53 | 1 | at least 1 |

Status: **computed**. The 1×1 and 2×2 boards have a single grid each, so the empty puzzle is already unique. For sides 3 to 8 the search is complete: it lists every smallest puzzle (`math/fewest/`).

There is exactly one 8×8 puzzle with three givens, up to symmetry:

![An 8×8 puzzle with three givens and its solution](img/three-givens.svg)

For 9×9 there are 8 567 404 grids, and the two halves of the answer come from different runs. `fewest 9 3 first` goes through every set of one, two and three givens and finds none that works (about an hour). `fewest 9 3 extend` looks at sets of three givens that leave only a few grids and tries a fourth; it found this one within minutes:

![A 9×9 puzzle with four givens and its solution](img/four-givens.svg)

So the answer for 9×9 is exactly 4. I do not know how many such puzzles there are.

The six puzzles for sides 3 to 8 are playable in the page's "Minimal" chapter: they can be solved without guessing, though the larger ones need long what-ifs. The 9×9 one above is not in the page, because my deduction engine cannot solve it: single what-ifs are not enough, and it would have to nest one supposition inside another. It does have exactly one solution (the exact solver and the SAT check agree).

The values so far equal ⌊(n−1)/2⌋ for every n from 1 to 9. Nine data points do not make a theorem, and I have no argument for it.

## 6. Why "same", and not some other relation

The rule has siblings: let each number count the neighbours whose number is *different*, or *smaller*, or *larger*, and so on. `audit/count.py` counts the grids of each on small boards.

| each number counts the neighbours that are… | grids on 1×1 … 6×6 | bits per cell at 6×6 |
|---|---|---:|
| the same (Sama) | 1, 1, 5, 21, 193, 746 | 0.27 |
| different | 1, 1, 10, 19, 33, 214 | 0.22 |
| smaller | 1, 23, 1377, 1 436 945, 9 212 529 925, 474 961 518 391 793 | 1.36 |
| at most as large | 1, 23, 555, 340 286, 1 202 209 625, 40 385 639 042 743 | 1.26 |
| larger | 1, 1, 1, 1, 1, 1 | 0 |
| at least as large | 1, 1, 0, 0, 0, 0 | – |

Status: **computed**, with these two **proved**:

- *Larger.* Take a cell holding the largest number on the board. None of its neighbours is larger, so it holds 0. The largest number is 0: the only grid is all 0s.
- *At least as large.* Let m be the smallest number on the board. A cell holding m counts every one of its neighbours, since none is below m; so a cell holding m has exactly m neighbours. On a board of side 2 or more every cell has at least two neighbours, so m ≥ 2. A corner has two neighbours, so it holds at most 2, hence exactly 2, and m = 2. Now let the side be 3 or more and look at the edge cell next to a corner. It has three neighbours, so it does not hold 2 (a cell holding m = 2 has two neighbours). It holds more than 2 and at most 3, so it holds 3, and then all three of its neighbours must hold at least 3. One of them is the corner, which holds 2. So no grid exists.

"Smaller" and "at most" have so many grids that a puzzle would need most of its cells given. "Larger" and "at least" have nothing to find. "Different" has too few grids to make varied puzzles. "Same" sits between: few enough grids that a handful of givens decide everything, many enough that no two puzzles need look alike. I picked the rule before counting; the table is what made me stay with it.

## 7. What I don't know

1. Is the fewest number of givens on an n×n board always ⌊(n−1)/2⌋? It is for n up to 9.
2. Is it NP-complete to decide whether a Sama puzzle (on a board with holes, say) has a solution? Every constraint is local, which makes me expect so, but I have not built the gadgets.
3. Which boards have a Sama grid at all?
4. Is there a closed form, or at least a proved growth rate, for the number of grids?
5. With diagonal neighbours counted as well, the proof of Theorem 1 allows numbers up to 4. I have not explored that puzzle.
