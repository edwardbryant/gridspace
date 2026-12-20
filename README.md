# gridspace

[![Tests](https://github.com/edwardbryant/gridspace/actions/workflows/test.yml/badge.svg)](https://github.com/edwardbryant/gridspace/actions/workflows/test.yml)

A JavaScript utility for creating 2D grids as arrays of arrays, with x, y coordinates. The utility attempts to be flexible for different needs by allowing the user to make grids of different sizes and set the grid origin to be either the top-left corner (default) or at the center of the grid. The utility also includes numerous helpers for using the grid, such as counting cells, finding specific cells, pathfinding between cells, and more (see, API below for a full list). 

The overall goal is to make a grid utility that is flexible and useful for a wide range of applications, including many grid-based games (e.g., military strategy or tactical games, life simulations, text-based adventures, etc.). If you attempt to use this utility and find it is lacking a feature you think is useful in your specific situation, I'd be happy to consider adding or expanding new features.

Please let me know if you find this utility useful in your project(s).

## Install

```sh
npm install gridspace
```

## Usage

```js
import { createGrid, coords, distance } from 'gridspace';

// Top-left origin: (0, 0) is the top-left cell, y increases downwards.
const board = createGrid({ width: 3, height: 2, fill: 0 });
board.set(2, 1, 5);
board.rows;
// [[0, 0, 0],
//  [0, 0, 5]]

// Centred origin: (0, 0) is the middle cell, y increases upwards.
const plane = createGrid({ size: 3, origin: 'center', fill: coords });
plane.rows;
// [[{ x: -1, y: 1 },  { x: 0, y: 1 },  { x: 1, y: 1 }],
//  [{ x: -1, y: 0 },  { x: 0, y: 0 },  { x: 1, y: 0 }],
//  [{ x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 }]]

plane.get(1, 1);              // { x: 1, y: 1 } (top right)
plane.get(5, 0);              // undefined (outside the grid)
plane.get(2, 0, { wrap: true });  // { x: -1, y: 0 }: past the right edge, wraps to the left
plane.set(2, 0, 'wrapped', { wrap: true });   // sets the cell at (-1, 0)
plane.get(0, 0).visited = true;

// Visit every cell with its coordinates, top row first.
plane.forEach((cell, x, y) => {
  console.log(x, y, cell);
});

// Make a new grid from this one; the original is unchanged.
const distances = plane.map((cell, x, y) => Math.abs(x) + Math.abs(y));
distances.get(1, 1);                          // 2

// Draw the grid as text. In Node, console.log(grid) shows this too.
console.log(createGrid({ size: 4, origin: 'center', fill: '.' }).render());
//     -1  0  1  2
//  1   .  .  .  .
//  0   .  .  .  .
// -1   .  .  .  .
// -2   .  .  .  .

// Loop with for...of; break stops early.
for (const { cell, x, y } of plane) {
  if (cell.visited) break;
}
[...plane];                                   // [{ cell, x: -1, y: 1 }, ...]

// Search the grid. Results come in reading order, with coordinates.
plane.find((cell) => cell.visited);           // { cell, x: 0, y: 0 } or undefined
plane.filter((cell, x, y) => x === y);        // [{ cell, x: -1, y: -1 }, ...]
plane.some((cell) => cell.visited);           // true
plane.count((cell, x) => x > 0);              // 3

// Fill the whole grid or a rectangle, changing it in place.
const room = createGrid({ width: 7, height: 5, fill: ' ' })
  .fillRect({ x: 0, y: 0 }, { x: 6, y: 4 }, '#')  // walls
  .fillRect({ x: 1, y: 1 }, { x: 5, y: 3 }, '.'); // floor inside
room.fill(' ');                               // clear it again

// Copies and comparisons.
const snapshot = plane.clone();               // new rows, shared cells; clone({ deep: true }) copies cells too
plane.equals(snapshot);                       // true: same size, origin and cells

// Turned and mirrored copies; the original is unchanged.
const piece = Grid.fromString('##.\n.##');
piece.rotate();                               // 90° clockwise; rotate(-1) is anticlockwise, rotate(2) is 180°
piece.flip('horizontal');                     // left and right swapped; 'vertical' turns it upside down
piece.transpose();                            // rows become columns

// How far apart two cells are.
distance({ x: -1, y: 1 }, { x: 1, y: -1 });                // 4 steps without diagonals
distance({ x: -1, y: 1 }, { x: 1, y: -1 }, 'chebyshev');   // 2 steps with diagonals

// Whole rows and columns, and straight lines between cells.
plane.row(0);                                 // the middle row, left to right
plane.column(-1);                             // the left column, top to bottom
plane.line({ x: -1, y: 1 }, { x: 1, y: -1 }); // the diagonal from top left to bottom right

// The connected area around a cell, and the shortest route between two cells.
const maze = Grid.fromString(`
  #######
  #@..#$#
  #.#...#
  #######
`);
maze.floodFill(1, 1, { match: (cell) => cell !== '#' });   // every open cell reachable from (1, 1)
maze.path(maze.find((c) => c === '@'), maze.find((c) => c === '$'), {
  passable: (cell) => cell !== '#',
});                                           // [{ cell: '@', x: 1, y: 1 }, ..., { cell: '$', x: 5, y: 1 }]

// The cells around (0, 0): all 8 by default, or 4 without diagonals.
plane.neighbours(0, 0);                       // [{ cell, x: -1, y: 1 }, { cell, x: 0, y: 1 }, ...]
plane.neighbours(0, 0, { diagonals: false }); // above, left, right, below
```

### Creating grids from data

```js
import { Grid } from 'gridspace';

// From text: each character is a cell. Indentation and blank edge lines are ignored.
const level = Grid.fromString(`
  #####
  #.@.#
  #####
`);
level.find((cell) => cell === '@');        // { cell: '@', x: 2, y: 1 }

// Longer cells with a separator, turned into values with a cell function.
const numbers = Grid.fromString('1, 2, 3\n4, 5, 6', { separator: /\s*,\s*/, cell: Number });

// From an array of rows.
const board = Grid.fromRows([['x', 'o'], ['o', 'x']]);

// Save and restore, keeping the origin.
const saved = JSON.stringify(level);
const data = JSON.parse(saved);
const restored = Grid.fromRows(data.rows, { origin: data.origin });
```

## API

### `createGrid(options)`

Returns a new `Grid`. Options:

| Option | Default | Description |
|---|---|---|
| `size` | | Width and height of a square grid. Use instead of `width` and `height`. |
| `width` | | Number of columns. |
| `height` | `width` | Number of rows. |
| `origin` | `'top-left'` | `'top-left'`: (0, 0) is the top-left cell and y increases downwards. `'center'`: (0, 0) is the middle cell and y increases upwards. With an even width or height there is no exact middle, so (0, 0) goes in the column or row just before it: in a 4 × 4 grid, it's the second cell of the second row. |
| `fill` | `null` | A value for every cell, or a function `(x, y) => value` called with each cell's coordinates. |

Throws a `TypeError` if neither `size` nor `width` is given, or if both are, and a `RangeError` for sizes that aren't positive integers, an unknown `origin`, or an even width or height on a centred grid.

A `fill` value that is an object is shared by every cell. To give each cell its own object, pass a function: `fill: () => ({})`. (A function value is always called as a fill function, so to fill cells *with* a function, wrap it: `fill: () => myFn`.)

### `Grid.fromRows(rows, { origin = 'top-left' })`

Returns a new `Grid` from an array of rows, read as `rows[row][col]` with row 0 at the top. The cells are copied, so later changes to `rows` don't affect the grid. Throws a `TypeError` if `rows` isn't an array of arrays, and a `RangeError` if it's empty or the rows differ in length.

### `Grid.fromString(text, { origin = 'top-left', separator, cell })`

Returns a new `Grid` from text, one line per row with the top line first. Blank lines at the start and end, and indentation shared by every line, are removed, so the text can be an indented template string.

- By default each character is a cell, kept as a string. Emoji count as one character.
- `separator` (a string or regular expression, such as `','` or `/\s+/`) splits each line into longer cells instead. Lines are trimmed first.
- `cell: (text, x, y) => value` turns each cell's text into its value, for example `cell: Number`.

Throws a `RangeError` if there are no rows or the rows differ in length.

Because blank edge lines and shared indentation are removed, a top or bottom row made only of spaces is dropped, and so is a column of spaces down the left side. Some editors also remove trailing spaces, which can make rows uneven. If spaces are meaningful cells, use another character for them, such as `.`.

### `coords(x, y)`

A ready-made fill function that gives each cell its own coordinates as `{ x, y }`.

### `distance(a, b, metric = 'manhattan')`

The distance between two points, given as any objects with `x` and `y` (such as `find` results). There are three ways to measure it:

| `metric` | Measures | From (0, 0) to (3, 4) |
|---|---|---|
| `'manhattan'` (default) | Steps moving only up, down, left and right. Matches `grid.path` without diagonals. | `7` |
| `'chebyshev'` | Steps when diagonal moves are allowed too. Matches `grid.path` with `diagonals: true`. | `4` |
| `'euclidean'` | The straight-line distance. | `5` |

The result is the same for either origin. Throws a `TypeError` if a point doesn't have finite numbers for `x` and `y`, and a `RangeError` for an unknown metric.

### `Grid`

| Member | Description |
|---|---|
| `grid.get(x, y, { wrap = false })` | The cell at (x, y), or `undefined` if it's outside the grid. With `wrap: true`, coordinates past an edge continue from the opposite edge, like a torus, so any integer (x, y) gives a cell. |
| `grid.set(x, y, value, { wrap = false })` | Replaces the cell at (x, y) and returns `value`. With `wrap: true`, coordinates past an edge continue from the opposite edge, the same as `get`. Throws a `RangeError` if (x, y) is outside the grid (with `wrap`, if it isn't a pair of integers). |
| `grid.forEach((cell, x, y, grid) => {})` | Calls the function for every cell in reading order: the top row first, left to right. `x` and `y` use the grid's origin. |
| `for (const { cell, x, y } of grid)` | Grids are iterable: `for...of`, spread syntax, `Array.from` and destructuring give `{ cell, x, y }` for every cell in reading order. Unlike `forEach`, a `for...of` loop can stop early with `break`. |
| `grid.fill(value)` | Sets every cell, changing the grid, and returns the grid so calls can be chained. `value` is either the value for every cell or a function `(x, y, cell, grid) => newValue`, given the cell's current value. Cells are written in reading order as the function goes, so a function that reads other cells may see some already changed; to work from the old values throughout, use `map`. |
| `grid.fillRect(from, to, value)` | Sets every cell in the rectangle with corners `from` and `to` (any objects with `x` and `y`, in any order), including the corners' rows and columns. `value` works as in `fill`. Changes the grid and returns it. Throws a `RangeError` if a corner is outside the grid, before changing anything. |
| `grid.clone({ deep = false })` | A copy with the same size, origin and cells, and its own rows, so `set` on one doesn't affect the other. Cells are shared by default. With `deep: true`, cells are copied with `structuredClone`, which handles plain objects, arrays, dates, maps and sets, but throws for functions and turns class instances into plain objects. For other cells, use `grid.map` with your own copy function. |
| `grid.equals(other, compare)` | `true` if `other` is a `Grid` with the same width, height and origin and equal cells everywhere; `false` otherwise, including for things that aren't grids. Cells are compared with `===`, except that `NaN` equals `NaN`, so object cells must be the same objects. Pass `compare: (a, b, x, y) => boolean` to compare cells another way. Stops at the first difference. |
| `grid.rotate(turns = 1)` | A new grid turned by whole quarter turns, as drawn with the top row first: `1` is 90° clockwise, `2` is 180°, `-1` is 90° anticlockwise. Odd turns swap the width and height. Throws a `RangeError` if `turns` isn't an integer. |
| `grid.flip(direction)` | A new grid mirrored: `'horizontal'` swaps left and right, `'vertical'` turns it upside down. Throws a `RangeError` for any other direction. |
| `grid.transpose()` | A new grid with rows and columns swapped, so the top row becomes the left column. The width and height swap. |
| `grid.find((cell, x, y, grid) => boolean)` | The first cell, in reading order, for which the function returns a truthy value, as `{ cell, x, y }`; `undefined` if none. Stops at the first match. |
| `grid.filter((cell, x, y, grid) => boolean)` | Every cell for which the function returns a truthy value, as `{ cell, x, y }` objects in reading order. |
| `grid.some((cell, x, y, grid) => boolean)` | `true` if the function returns a truthy value for any cell. Stops at the first match. |
| `grid.count((cell, x, y, grid) => boolean)` | The number of cells for which the function returns a truthy value. |
| `grid.map((cell, x, y, grid) => value)` | Returns a new `Grid` with the same size and origin, where each cell is the function's result for the matching cell. Called in reading order. The original grid is unchanged. |
| `grid.row(y)` | Every cell in the row at `y`, as `{ cell, x, y }` objects left to right. Throws a `RangeError` if there's no such row. |
| `grid.column(x)` | Every cell in the column at `x`, as `{ cell, x, y }` objects top to bottom. Throws a `RangeError` if there's no such column. |
| `grid.line(from, to)` | The cells on a straight line from `from` to `to` (any objects with `x` and `y`), including both ends, in order from `from`. Uses Bresenham's algorithm, so lines at any angle have no gaps, and swapping the ends gives the same cells in reverse. Useful for line of sight: `grid.line(a, b).slice(1, -1).every(({ cell }) => cell !== '#')`. Throws a `RangeError` if either end is outside the grid. |
| `grid.floodFill(x, y, { match, diagonals = false })` | The area connected to (x, y), like a paint bucket: the start cell and every matching cell reachable through matching cells, as `{ cell, x, y }` objects in reading order. By default a cell matches if it equals the start cell; pass `match: (cell, x, y, grid) => boolean` to choose. `diagonals: true` also joins cells that touch at a corner. Returns `[]` if the start cell doesn't match. Doesn't change the grid; to paint the area, `set` each result. Throws a `RangeError` if (x, y) is outside the grid. |
| `grid.path(from, to, { passable, diagonals = false })` | A shortest route from `from` to `to` (any objects with `x` and `y`, such as `find` results), as `{ cell, x, y }` objects including both ends, or `undefined` if there's none. `passable: (cell, x, y, grid) => boolean` chooses which cells can be walked through (all by default); the start cell is never checked, the end cell is. Every step counts the same. With `diagonals: true`, diagonal steps are allowed but can't cut corners: both cells beside the step must be passable. Throws a `RangeError` if either end is outside the grid. |
| `grid.render({ cell, axes = true })` | Draws the grid as a text string, one line per row with the top row first, for logging or debugging. `axes` labels columns and rows with their coordinates. `cell: (cell, x, y) => string` controls how each cell is shown; by default `null` and `undefined` show as `·`, objects as JSON and anything else with `String()`. Columns are padded to line up. |
| `grid.toJSON()` | The grid as plain data: `{ width, height, origin, rows }`, with the rows copied. Used by `JSON.stringify(grid)`. Restore with `Grid.fromRows(data.rows, { origin: data.origin })`. |
| `grid.toString()` | The same as `grid.render()` with default options. Called automatically when a grid is turned into a string. |
| `grid.neighbours(x, y, { diagonals = true, wrap = false })` | The cells next to (x, y), as `{ cell, x, y }` objects with the row above first, left to right. All 8 by default; with `diagonals: false`, only the 4 above, left, right and below. Without `wrap`, edge and corner cells have fewer. With `wrap: true`, edges join the opposite edges so every cell has the full set; the coordinates returned are the wrapped ones inside the grid, and (x, y) may be any integers. On grids 1 or 2 cells wide or high, each neighbour appears once and (x, y) itself is left out. Throws a `RangeError` if (x, y) is outside the grid (with `wrap`, if it isn't a pair of integers). |
| `grid.inBounds(x, y)` | Whether (x, y) is a cell in the grid. Coordinates must be integers. |
| `grid.rows` | The cells as a plain array of arrays, read as `rows[row][col]` with row 0 at the top. Change cells freely, but don't add or remove rows or columns. |
| `grid.width`, `grid.height` | The grid's size. |
| `grid.origin` | `'top-left'` or `'center'`. |
| `grid.minX`, `grid.maxX`, `grid.minY`, `grid.maxY` | The range of valid coordinates. |

A grid's properties can't be reassigned, but its cells can be changed. `set`, `fill` and `fillRect` change a grid in place; every other method leaves it unchanged.

`rotate`, `flip` and `transpose` return new grids with the same origin and leave the original unchanged. The cells themselves aren't copied, so object cells are shared between the two grids. On a centred grid with an odd width and height, the middle cell stays at (0, 0). With an even side there's no exact middle, so (0, 0) is placed by the usual rule for the new shape and may end up on a different cell.

In Node, `console.log(grid)` prints the size, origin and `grid.render()` output instead of the object's internals.

Converting a grid to a string, with `grid.toString()`, `String(grid)` or a template string like `` `Board:\n${grid}` ``, also gives the `render()` output. This is the easiest way to see a grid in a browser console, where the Node hook doesn't apply.

## License

MIT
