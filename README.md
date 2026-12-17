# coordinate-grid-array

Create arrays of arrays representing coordinates on an x, y grid.

## Install

```sh
npm install coordinate-grid-array
```

## Usage

Grids are arrays of rows, so a cell is read as `grid[y][x]`, with `(0, 0)` at the top left.

```js
import { createGrid, createCoordinateGrid } from 'coordinate-grid-array';

createGrid(3, 2);
// [[null, null, null],
//  [null, null, null]]

createGrid(3, 2, 0);
// [[0, 0, 0],
//  [0, 0, 0]]

createGrid(3, 2, (x, y) => x + y);
// [[0, 1, 2],
//  [1, 2, 3]]

createCoordinateGrid(2, 2);
// [[{ x: 0, y: 0 }, { x: 1, y: 0 }],
//  [{ x: 0, y: 1 }, { x: 1, y: 1 }]]
```

### Centred grids

`create2d` makes a square grid centred on `(0, 0)`, like a Cartesian plane: x increases to the right and y increases upwards. Read cells with `getCell(grid, x, y)`.

```js
import { create2d, getCell } from 'coordinate-grid-array';

const grid = create2d(3);
// [[{ coords: { x: -1, y: 1 } },  { coords: { x: 0, y: 1 } },  { coords: { x: 1, y: 1 } }],
//  [{ coords: { x: -1, y: 0 } },  { coords: { x: 0, y: 0 } },  { coords: { x: 1, y: 0 } }],
//  [{ coords: { x: -1, y: -1 } }, { coords: { x: 0, y: -1 } }, { coords: { x: 1, y: -1 } }]]

getCell(grid, 1, 1);  // { coords: { x: 1, y: 1 } }  (top right)
getCell(grid, 5, 0);  // undefined (outside the grid)

getCell(grid, 0, 0).visited = true;   // modify a cell in place
setCell(grid, -1, -1, { wall: true }); // or replace it
```

## API

### `createGrid(width, height, fill = null)`

Returns a `height` × `width` array of arrays. `fill` is either a value placed in every cell or a function `(x, y) => value` called for each cell. Throws a `RangeError` if `width` or `height` is not a non-negative integer.

A fill value that is an object is shared by every cell. To give each cell its own object, pass a function: `createGrid(3, 3, () => ({}))`.

### `createCoordinateGrid(width, height)`

Returns a grid where every cell is its own `{ x, y }` coordinate.

### `create2d(size = 3, fill)`

Returns a `size` × `size` grid centred on `(0, 0)`. `size` must be an odd positive integer, so that there is a centre cell; anything else throws a `RangeError`. `fill` is an optional function `(x, y) => value` that receives each cell's centred coordinates; by default each cell is `{ coords: { x, y } }`.

### `getCell(grid, x, y)`

Returns the cell at centred coordinates `(x, y)` in a grid made by `create2d`, or `undefined` if `(x, y)` is outside the grid or not a pair of integers.

### `setCell(grid, x, y, value)`

Replaces the cell at centred coordinates `(x, y)` in a grid made by `create2d` with `value`, and returns `value`. Throws a `RangeError` if `(x, y)` is outside the grid or not a pair of integers, rather than silently ignoring the write.

## License

MIT
