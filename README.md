# coordinate-grid-array

Create 2D grids as arrays of arrays, and read and write cells by x, y coordinates. The origin can be the top-left corner or the centre of the grid.

## Install

```sh
npm install coordinate-grid-array
```

## Usage

```js
import { createGrid, coords } from 'coordinate-grid-array';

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

// The cells around (0, 0): all 8 by default, or 4 without diagonals.
plane.neighbours(0, 0);                       // [{ cell, x: -1, y: 1 }, { cell, x: 0, y: 1 }, ...]
plane.neighbours(0, 0, { diagonals: false }); // above, left, right, below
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

### `coords(x, y)`

A ready-made fill function that gives each cell its own coordinates as `{ x, y }`.

### `Grid`

| Member | Description |
|---|---|
| `grid.get(x, y)` | The cell at (x, y), or `undefined` if it's outside the grid. |
| `grid.set(x, y, value)` | Replaces the cell at (x, y) and returns `value`. Throws a `RangeError` if (x, y) is outside the grid. |
| `grid.forEach((cell, x, y, grid) => {})` | Calls the function for every cell in reading order: the top row first, left to right. `x` and `y` use the grid's origin. |
| `for (const { cell, x, y } of grid)` | Grids are iterable: `for...of`, spread syntax, `Array.from` and destructuring give `{ cell, x, y }` for every cell in reading order. Unlike `forEach`, a `for...of` loop can stop early with `break`. |
| `grid.find((cell, x, y, grid) => boolean)` | The first cell, in reading order, for which the function returns a truthy value, as `{ cell, x, y }`; `undefined` if none. Stops at the first match. |
| `grid.filter((cell, x, y, grid) => boolean)` | Every cell for which the function returns a truthy value, as `{ cell, x, y }` objects in reading order. |
| `grid.some((cell, x, y, grid) => boolean)` | `true` if the function returns a truthy value for any cell. Stops at the first match. |
| `grid.count((cell, x, y, grid) => boolean)` | The number of cells for which the function returns a truthy value. |
| `grid.map((cell, x, y, grid) => value)` | Returns a new `Grid` with the same size and origin, where each cell is the function's result for the matching cell. Called in reading order. The original grid is unchanged. |
| `grid.render({ cell, axes = true })` | Draws the grid as a text string, one line per row with the top row first, for logging or debugging. `axes` labels columns and rows with their coordinates. `cell: (cell, x, y) => string` controls how each cell is shown; by default `null` and `undefined` show as `·`, objects as JSON and anything else with `String()`. Columns are padded to line up. |
| `grid.toString()` | The same as `grid.render()` with default options. Called automatically when a grid is turned into a string. |
| `grid.neighbours(x, y, { diagonals = true })` | The cells next to (x, y) that are inside the grid, as `{ cell, x, y }` objects in reading order: the row above first, left to right. All 8 by default; with `diagonals: false`, only the 4 above, left, right and below. Edge and corner cells have fewer. Throws a `RangeError` if (x, y) is outside the grid. |
| `grid.inBounds(x, y)` | Whether (x, y) is a cell in the grid. Coordinates must be integers. |
| `grid.rows` | The cells as a plain array of arrays, read as `rows[row][col]` with row 0 at the top. Change cells freely, but don't add or remove rows or columns. |
| `grid.width`, `grid.height` | The grid's size. |
| `grid.origin` | `'top-left'` or `'center'`. |
| `grid.minX`, `grid.maxX`, `grid.minY`, `grid.maxY` | The range of valid coordinates. |

A grid's properties can't be reassigned, but its cells can be changed.

In Node, `console.log(grid)` prints the size, origin and `grid.render()` output instead of the object's internals.

Converting a grid to a string, with `grid.toString()`, `String(grid)` or a template string like `` `Board:\n${grid}` ``, also gives the `render()` output. This is the easiest way to see a grid in a browser console, where the Node hook doesn't apply.

## License

MIT
