export interface Coordinate {
  x: number;
  y: number;
}

/**
 * Create a 2D grid as an array of rows, indexed as `grid[y][x]`.
 * `fill` is either a value for every cell or a function of `(x, y)`.
 */
export function createGrid(width: number, height: number): null[][];
export function createGrid<T>(
  width: number,
  height: number,
  fill: T | ((x: number, y: number) => T),
): T[][];

/** Create a grid where every cell holds its own coordinates as `{ x, y }`. */
export function createCoordinateGrid(width: number, height: number): Coordinate[][];

/**
 * Create a square grid centred on (0, 0): x increases to the right, y increases
 * upwards. `size` must be an odd positive integer. Cells default to
 * `{ coords: { x, y } }`.
 */
export function create2d(size?: number): { coords: Coordinate }[][];
export function create2d<T>(size: number, fill: (x: number, y: number) => T): T[][];

/**
 * Get the cell at centred coordinates (x, y) in a grid made by `create2d`.
 * Returns `undefined` if (x, y) is outside the grid.
 */
export function getCell<T>(grid: T[][], x: number, y: number): T | undefined;

/**
 * Replace the cell at centred coordinates (x, y) in a grid made by `create2d`.
 * Returns the value. Throws a `RangeError` if (x, y) is outside the grid.
 */
export function setCell<T>(grid: T[][], x: number, y: number, value: T): T;
