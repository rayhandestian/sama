# Solving Sama: a field guide

This page gives things away. The best moment in the puzzle is working out for yourself what the numbers can and cannot do, and the first section below spoils it. If you have not solved a few puzzles yet, [go and play](../README.md#play) first.

Most of the names here were coined by a playtester: another instance of the model that was handed the bare rule and two hard puzzles, solved them by hand, and reported which moves it found itself making more than once. I have kept its names.

In every picture, shaded cells are what you already know. The left board is the situation; the right board is what follows.

## What the numbers turn into

You may write any number from 0 to 4, but only three of them ever survive ([proof](maths.md#1-only-0-1-and-2)).

![A finished 3×3 grid](img/example.svg)

- A **0** stands alone: no 0 beside it.
- A **1** has exactly one partner. Two 1s side by side make a pair, and a pair touches no other 1.
- A **2** has exactly two 2s beside it, so 2s chain into closed loops. The smallest loop is a 2×2 block. A loop never touches itself or another loop.

From here on, solving is deciding where the dots, pairs and loops go.

## Shadows

Every finished thing casts a shadow on the cells around it.

- Beside a 0, a cell is not 0.
- Beside a 1 that has its partner, a cell is not 1.
- Beside a 2 that already has two 2s, a cell is not 2. The playtester called this **saturation**.

![Saturation](img/saturation.svg)

A has its two 2s. The other two cells beside it cannot be 2.

## Squeeze

A number that has exactly as many places left as it needs takes them all. A 2 in a corner is the plainest case: it has two neighbours and needs two 2s.

![Squeeze](img/squeeze.svg)

The same goes for a 1 with a single cell left where its partner could be.

## Double shadow

A cell in two shadows has one number left.

![Double shadow](img/double-shadow.svg)

A is beside a 0, so it is not 0. It is beside a 1 that already has its partner, so it is not 1. It is 2. The other two combinations work the same way: beside a 0 and barred from 2 means 1; beside a finished pair and barred from 2 means 0.

## Dead corner

A corner can only be 2 if both its neighbours are 2. One neighbour that is not 2 settles it.

![Dead corner](img/dead-corner.svg)

An edge cell with a non-2 beside it along the edge behaves the same way: as a 2 it would need both its remaining neighbours.

## Overload

A cell that would touch three 2s cannot be 2.

![Overload](img/overload.svg)

Likewise a cell that would touch two 1s cannot be 1.

## Walled in

A cell that cannot be 2 and has nowhere for a partner is 0.

![Walled in](img/walled-in.svg)

A touches four 2s: too many to be a 2 itself, and none of them can be its partner.

## Corner pinch

A pair on the edge, two cells from the corner.

![Corner pinch](img/corner-pinch.svg)

A sits beside a finished pair, so it is 0 or 2.

- If A is 2, it needs two 2s, and the only cells that can supply them are the corner and B.
- If A is 0, the corner cannot be 0 (it touches A) and cannot be 2 (dead corner), so it is 1 and its partner is the cell below it. B now touches a 0 and a finished pair: double shadow, B is 2.

Either way B is 2. The corner ends up as a 2×2 block or as a pair standing on its end.

## Looking ahead

When no single cell gives anything away, pick a cell with two possibilities and follow one of them. If it runs into a wall within a few steps, it was the wrong one. The page's hints do exactly this and show the chain; the puzzle's levels are graded by how long the chain has to be.

Two habits make this fair rather than trial and error:

- Start from a cell with only two candidates. Corners and cells in a shadow are good.
- Watch for **either-way** conclusions: when both branches force the same number somewhere else, write it in without knowing which branch is true. The corner pinch is one of these.

## Counting colours

Imagine the board coloured like a chessboard. A pair covers one cell of each colour, and a loop covers equally many of each. So the 0s have to make up whatever imbalance the board has ([proof](maths.md#2-two-lemmas-a-solver-can-use)).

On a board with an odd number of cells there is exactly one more 0 on the corner colour than on the other. On an even board they split evenly. This is rarely needed, but near the end of a sparse puzzle it can say what colour the last 0 stands on.
