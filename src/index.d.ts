export type Origin = 'top-left' | 'center';

export interface Coordinate {
  x: number;
  y: number;
}

/** A cell together with its coordinates. */
export interface CellEntry<T> {
  cell: T;
  x: number;
  y: number;
}

/** A neighbouring cell together with its coordinates. */
export type Neighbour<T> = CellEntry<T>;

interface BaseGridOptions {
  /**
   * Where (0, 0) is. `'top-left'` (default): y increases downwards.
   * `'center'`: (0, 0) is the middle cell and y increases upwards. With an
   * even width or height, (0, 0) is just before the middle, e.g. the second
   * cell of the second row of a 4 x 4 grid.
   */
  origin?: Origin;
}

interface SizeOptions extends BaseGridOptions {
  /** Width and height of a square grid. */
  size: number;
  width?: never;
  height?: never;
}

interface WidthHeightOptions extends BaseGridOptions {
  size?: never;
  /** Number of columns. */
  width: number;
  /** Number of rows. Defaults to `width`. */
  height?: number;
}

export interface RenderOptions<T> {
  /** Turns a cell into the text to show. */
  cell?: (cell: T, x: number, y: number) => string;
  /** Label columns and rows with their coordinates. Defaults to `true`. */
  axes?: boolean;
}

export type GridOptions<T> = (SizeOptions | WidthHeightOptions) & {
  /** A value for every cell, or a function called with each cell's grid coordinates. */
  fill?: T | ((x: number, y: number) => T);
};

export interface GridJSON<T> {
  width: number;
  height: number;
  origin: Origin;
  rows: T[][];
}

interface FromStringOptions {
  /** Where (0, 0) is. Defaults to `'top-left'`. */
  origin?: Origin;
  /** Splits each line into cells, e.g. `','` or `/\s+/`. By default each character is a cell. */
  separator?: string | RegExp;
}

export class Grid<T> {
  constructor(options: GridOptions<T>);

  /**
   * Create a grid from an array of equal-length rows, read as `rows[row][col]`
   * with row 0 at the top. The cells are copied.
   */
  static fromRows<T>(rows: readonly (readonly T[])[], options?: { origin?: Origin }): Grid<T>;

  /**
   * Create a grid from text, one line per row. Each character is a cell unless
   * `separator` is given. Blank lines at the start and end and shared
   * indentation are removed. `cell` turns each cell's text into its value.
   */
  static fromString(text: string, options?: FromStringOptions): Grid<string>;
  static fromString<T>(
    text: string,
    options: FromStringOptions & { cell: (text: string, x: number, y: number) => T },
  ): Grid<T>;

  /** The grid as plain data, used by `JSON.stringify(grid)`. */
  toJSON(): GridJSON<T>;

  /** Number of columns. */
  readonly width: number;
  /** Number of rows. */
  readonly height: number;
  /** Where (0, 0) is. */
  readonly origin: Origin;
  /** Smallest x coordinate in the grid. */
  readonly minX: number;
  /** Largest x coordinate in the grid. */
  readonly maxX: number;
  /** Smallest y coordinate in the grid. */
  readonly minY: number;
  /** Largest y coordinate in the grid. */
  readonly maxY: number;
  /**
   * The cells as a plain array of arrays, read as `rows[row][col]`, with row 0
   * at the top. Cells can be changed, but rows should not be added or removed.
   */
  readonly rows: T[][];

  /** Whether (x, y) is a cell in this grid. */
  inBounds(x: number, y: number): boolean;
  /**
   * Get the cell at (x, y), or `undefined` if it is outside the grid. With
   * `wrap: true`, coordinates past an edge continue from the opposite edge.
   */
  get(x: number, y: number, options?: { wrap?: boolean }): T | undefined;
  /**
   * Replace the cell at (x, y) and return the value. With `wrap: true`,
   * coordinates past an edge continue from the opposite edge. Throws a
   * `RangeError` outside the grid (with `wrap`, if (x, y) isn't a pair of
   * integers).
   */
  set(x: number, y: number, value: T, options?: { wrap?: boolean }): T;
  /**
   * Loop over the grid with `for...of`, spread syntax or `Array.from`. Yields
   * `{ cell, x, y }` for every cell in reading order.
   */
  [Symbol.iterator](): Generator<CellEntry<T>, void, undefined>;
  /** Call `callback` for every cell in reading order: the top row first, left to right. */
  forEach(callback: (cell: T, x: number, y: number, grid: Grid<T>) => void): void;
  /**
   * The first cell, in reading order, for which `predicate` returns a truthy
   * value, with its coordinates; `undefined` if none. Stops at the first match.
   */
  find<S extends T>(
    predicate: (cell: T, x: number, y: number, grid: Grid<T>) => cell is S,
  ): CellEntry<S> | undefined;
  find(predicate: (cell: T, x: number, y: number, grid: Grid<T>) => unknown): CellEntry<T> | undefined;
  /** Every cell for which `predicate` returns a truthy value, with its coordinates, in reading order. */
  filter<S extends T>(
    predicate: (cell: T, x: number, y: number, grid: Grid<T>) => cell is S,
  ): CellEntry<S>[];
  filter(predicate: (cell: T, x: number, y: number, grid: Grid<T>) => unknown): CellEntry<T>[];
  /** Whether `predicate` returns a truthy value for any cell. Stops at the first match. */
  some(predicate: (cell: T, x: number, y: number, grid: Grid<T>) => unknown): boolean;
  /** The number of cells for which `predicate` returns a truthy value. */
  count(predicate: (cell: T, x: number, y: number, grid: Grid<T>) => unknown): number;
  /**
   * A new grid of the same size and origin, where each cell is `callback`'s
   * result for the matching cell of this grid. This grid is not changed.
   */
  map<U>(callback: (cell: T, x: number, y: number, grid: Grid<T>) => U): Grid<U>;
  /**
   * Set every cell, changing this grid, and return the grid. `value` is the
   * value for every cell, or a function of `(x, y, cell, grid)` that returns
   * each cell's new value. Cells are written in reading order as they go.
   */
  fill(value: T | ((x: number, y: number, cell: T, grid: Grid<T>) => T)): this;
  /**
   * Set every cell in the rectangle between corners `from` and `to`
   * (inclusive, any order), changing this grid, and return the grid. `value`
   * works as in `fill`. Throws a `RangeError` if a corner is outside the grid.
   */
  fillRect(
    from: { x: number; y: number },
    to: { x: number; y: number },
    value: T | ((x: number, y: number, cell: T, grid: Grid<T>) => T),
  ): this;
  /**
   * A copy with its own rows and the same size, origin and cells. Cells are
   * shared unless `deep: true`, which copies them with `structuredClone`
   * (functions throw; class instances become plain objects).
   */
  clone(options?: { deep?: boolean }): Grid<T>;
  /**
   * Whether `other` is a grid with the same width, height and origin and equal
   * cells everywhere. Cells are compared with `===` (`NaN` equals `NaN`) unless
   * `compare` is given. `false` if `other` isn't a `Grid`.
   */
  equals<U>(other: Grid<U>, compare?: (a: T, b: U, x: number, y: number) => unknown): boolean;
  equals(other: unknown, compare?: (a: T, b: unknown, x: number, y: number) => unknown): boolean;
  /**
   * A new grid turned by whole quarter turns as drawn (top row first): 1 is
   * 90° clockwise (the default), 2 is 180°, -1 is 90° anticlockwise. Odd turns
   * swap width and height. Same origin; cells aren't copied. Throws a
   * `RangeError` if `turns` isn't an integer.
   */
  rotate(turns?: number): Grid<T>;
  /**
   * A new grid mirrored: `'horizontal'` swaps left and right, `'vertical'`
   * turns it upside down. Same size and origin; cells aren't copied.
   */
  flip(direction: 'horizontal' | 'vertical'): Grid<T>;
  /**
   * A new grid with rows and columns swapped (the top row becomes the left
   * column). Width and height swap; same origin; cells aren't copied.
   */
  transpose(): Grid<T>;
  /**
   * Draw the grid as text, one line per row with the top row first. By default
   * rows and columns are labelled with their coordinates, and cells show as
   * `·` for `null`/`undefined`, JSON for objects and `String()` otherwise.
   * In Node, `console.log(grid)` shows this too.
   */
  render(options?: RenderOptions<T>): string;
  /** The grid drawn as text with the default `render()` options. */
  toString(): string;
  /**
   * The cells next to (x, y), the row above first. All 8 by default; pass
   * `{ diagonals: false }` for only the 4 orthogonal ones. Without `wrap`, only
   * cells inside the grid are included. With `wrap: true`, edges join the
   * opposite edges, the returned coordinates are wrapped into the grid, each
   * cell appears once and (x, y) itself is never included. Throws a
   * `RangeError` if (x, y) is outside the grid (with `wrap`, if it isn't a
   * pair of integers).
   */
  neighbours(
    x: number,
    y: number,
    options?: { diagonals?: boolean; wrap?: boolean },
  ): Neighbour<T>[];
  /**
   * The area connected to (x, y): the start cell plus every matching cell
   * reachable through matching cells, in reading order. By default cells match
   * if they equal the start cell. Empty if the start cell doesn't match.
   * Doesn't change the grid. Throws a `RangeError` if (x, y) is outside the grid.
   */
  floodFill(
    x: number,
    y: number,
    options?: {
      match?: (cell: T, x: number, y: number, grid: Grid<T>) => unknown;
      /** Also connect cells that only touch at a corner. Defaults to `false`. */
      diagonals?: boolean;
    },
  ): CellEntry<T>[];
  /**
   * A shortest path from `from` to `to`, including both ends, or `undefined` if
   * there is none. Every step counts the same; diagonal steps can't cut
   * corners. Throws a `RangeError` if either end is outside the grid.
   */
  /** Every cell in the row at `y`, left to right. Throws a `RangeError` if there is no such row. */
  row(y: number): CellEntry<T>[];
  /** Every cell in the column at `x`, top to bottom. Throws a `RangeError` if there is no such column. */
  column(x: number): CellEntry<T>[];
  /**
   * The cells on a straight line from `from` to `to`, including both ends, in
   * order from `from`, with no gaps. Swapping the ends gives the same cells in
   * reverse. Throws a `RangeError` if either end is outside the grid.
   */
  line(from: { x: number; y: number }, to: { x: number; y: number }): CellEntry<T>[];
  path(
    from: { x: number; y: number },
    to: { x: number; y: number },
    options?: {
      /** Which cells can be walked through. The start is never checked. Defaults to all. */
      passable?: (cell: T, x: number, y: number, grid: Grid<T>) => unknown;
      /** Allow diagonal steps. Defaults to `false`. */
      diagonals?: boolean;
    },
  ): CellEntry<T>[] | undefined;
}

/** Create a grid. Cells default to `null`. */
export function createGrid<T>(
  options: (SizeOptions | WidthHeightOptions) & { fill: (x: number, y: number) => T },
): Grid<T>;
export function createGrid(options: SizeOptions | WidthHeightOptions): Grid<null>;
export function createGrid<T>(options: GridOptions<T> & { fill: T }): Grid<T>;

/** A fill function that gives each cell its own coordinates as `{ x, y }`. */
export function coords(x: number, y: number): Coordinate;

export type DistanceMetric = 'manhattan' | 'chebyshev' | 'euclidean';

/**
 * The distance between two points. `'manhattan'` (default) counts steps
 * without diagonals, `'chebyshev'` counts steps with diagonals, and
 * `'euclidean'` is the straight-line distance. Throws a `TypeError` for
 * points without finite `x` and `y`, and a `RangeError` for an unknown metric.
 */
export function distance(
  a: { x: number; y: number },
  b: { x: number; y: number },
  metric?: DistanceMetric,
): number;
