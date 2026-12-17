/**
 * Create a 2D grid as an array of rows, indexed as `grid[y][x]`.
 *
 * @template T
 * @param {number} width - Number of columns (x axis).
 * @param {number} height - Number of rows (y axis).
 * @param {T | ((x: number, y: number) => T)} [fill=null] - A value for every
 *   cell, or a function called with each cell's `(x, y)` that returns its value.
 * @returns {T[][]}
 */
export function createGrid(width, height, fill = null) {
  assertSize(width, 'width');
  assertSize(height, 'height');

  const makeCell = typeof fill === 'function' ? fill : () => fill;

  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => makeCell(x, y)),
  );
}

/**
 * Create a grid where every cell holds its own coordinates as `{ x, y }`.
 *
 * @param {number} width - Number of columns (x axis).
 * @param {number} height - Number of rows (y axis).
 * @returns {{ x: number, y: number }[][]}
 */
export function createCoordinateGrid(width, height) {
  return createGrid(width, height, (x, y) => ({ x, y }));
}

/**
 * Create a square grid centred on (0, 0), like a Cartesian plane.
 *
 * The middle cell is (0, 0), x increases to the right and y increases
 * upwards, so for `size = 3` the top-left cell is (-1, 1) and the
 * bottom-right is (1, -1). Read cells with `getCell(grid, x, y)`.
 *
 * @template T
 * @param {number} [size=3] - Cells per side. Must be an odd positive integer
 *   so that there is a centre cell.
 * @param {(x: number, y: number) => T} [fill] - Called with each cell's
 *   centred `(x, y)`. Defaults to `{ coords: { x, y } }`.
 * @returns {T[][]}
 */
export function create2d(size = 3, fill = (x, y) => ({ coords: { x, y } })) {
  if (!Number.isInteger(size) || size < 1 || size % 2 === 0) {
    throw new RangeError(`size must be an odd positive integer, got ${size}`);
  }
  if (typeof fill !== 'function') {
    throw new TypeError('fill must be a function of (x, y)');
  }

  const half = (size - 1) / 2;
  return createGrid(size, size, (col, row) => fill(col - half, half - row));
}

/**
 * Get the cell at centred coordinates (x, y) in a grid made by `create2d`.
 *
 * @template T
 * @param {T[][]} grid - A grid returned by `create2d`.
 * @param {number} x - Horizontal position; 0 is the centre column.
 * @param {number} y - Vertical position; 0 is the centre row, positive is up.
 * @returns {T | undefined} The cell, or `undefined` if (x, y) is outside the grid.
 */
export function getCell(grid, x, y) {
  const index = toIndex(grid, x, y);
  return index && grid[index.row][index.col];
}

/**
 * Replace the cell at centred coordinates (x, y) in a grid made by `create2d`.
 *
 * @template T
 * @param {T[][]} grid - A grid returned by `create2d`.
 * @param {number} x - Horizontal position; 0 is the centre column.
 * @param {number} y - Vertical position; 0 is the centre row, positive is up.
 * @param {T} value - The new cell value.
 * @returns {T} The value that was set.
 * @throws {RangeError} If (x, y) is outside the grid or not a pair of integers.
 */
export function setCell(grid, x, y, value) {
  const index = toIndex(grid, x, y);
  if (!index) {
    throw new RangeError(`(${x}, ${y}) is outside the grid`);
  }
  grid[index.row][index.col] = value;
  return value;
}

function toIndex(grid, x, y) {
  const half = (grid.length - 1) / 2;
  if (!Number.isInteger(x) || !Number.isInteger(y)) return undefined;
  if (Math.abs(x) > half || Math.abs(y) > half) return undefined;
  return { row: half - y, col: half + x };
}

function assertSize(value, name) {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError(`${name} must be a non-negative integer, got ${value}`);
  }
}
