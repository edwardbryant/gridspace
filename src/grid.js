import { ALL_OFFSETS, INSPECT, ORTHOGONAL_OFFSETS } from './constants.js';
import { linePoints } from './geometry.js';
import { floodFillIndexes, shortestPathIndexes } from './search.js';
import { renderGrid, textToRows } from './text.js';
import { copyRows, flipRows, rotateRows, transposeRows } from './transform.js';
import {
  assertFunction,
  assertPoints,
  resolveOptions,
  sameValue,
} from './validate.js';

/**
 * A 2D grid of cells, stored as an array of rows.
 *
 * With `origin: 'top-left'`, (0, 0) is the top-left cell, x increases to the
 * right and y increases downwards. With `origin: 'center'`, (0, 0) is the
 * middle cell, x increases to the right and y increases upwards. When the
 * width or height is even there is no exact middle, so (0, 0) goes in the
 * column or row just before it: in a 4 x 4 grid it is the second cell of the
 * second row.
 *
 * Create grids with `createGrid`.
 *
 * @template T
 */
export class Grid {
  #colOffset;
  #rowOffset;
  #yDirection;

  /**
   * @param {GridOptions<T>} [options]
   */
  constructor(options = {}) {
    const { width, height, origin } = resolveOptions(options);
    const fill = 'fill' in options ? options.fill : null;

    /** Number of columns. */
    this.width = width;
    /** Number of rows. */
    this.height = height;
    /** Where (0, 0) is: `'top-left'` or `'center'`. */
    this.origin = origin;

    if (origin === 'center') {
      // Index of the middle column and row; for an even size, the one just
      // before the middle.
      const centerCol = Math.floor((width - 1) / 2);
      const centerRow = Math.floor((height - 1) / 2);
      this.minX = 0 - centerCol; // `0 -` avoids -0 for a 1- or 2-wide grid.
      this.maxX = width - 1 - centerCol;
      this.minY = centerRow - (height - 1);
      this.maxY = centerRow;
      this.#colOffset = centerCol;
      this.#rowOffset = centerRow;
      this.#yDirection = -1;
    } else {
      this.minX = 0;
      this.maxX = width - 1;
      this.minY = 0;
      this.maxY = height - 1;
      this.#colOffset = 0;
      this.#rowOffset = 0;
      this.#yDirection = 1;
    }

    const makeCell = typeof fill === 'function' ? fill : () => fill;

    /**
     * The cells as a plain array of arrays, read as `rows[row][col]`, with
     * row 0 at the top. Cells can be changed, but rows should not be added
     * or removed.
     *
     * @type {T[][]}
     */
    this.rows = Array.from({ length: height }, (_, row) =>
      Array.from({ length: width }, (_, col) =>
        makeCell(col - this.#colOffset, this.#yOfRow(row)),
      ),
    );

    Object.freeze(this);
  }

  /**
   * Whether (x, y) is a cell in this grid.
   *
   * @param {number} x
   * @param {number} y
   * @returns {boolean}
   */
  inBounds(x, y) {
    return (
      Number.isInteger(x) &&
      Number.isInteger(y) &&
      x >= this.minX &&
      x <= this.maxX &&
      y >= this.minY &&
      y <= this.maxY
    );
  }

  /**
   * Get the cell at (x, y).
   *
   * @param {number} x
   * @param {number} y
   * @param {{ wrap?: boolean }} [options] - With `wrap: true`, coordinates
   *   past an edge continue from the opposite edge, so any integer (x, y)
   *   gives a cell.
   * @returns {T | undefined} The cell, or `undefined` if (x, y) is outside the
   *   grid (or, with `wrap`, isn't a pair of integers).
   */
  get(x, y, options) {
    if (options !== undefined && options.wrap) {
      if (!Number.isInteger(x) || !Number.isInteger(y)) return undefined;
      x = this.#wrapX(x);
      y = this.#wrapY(y);
    } else if (!this.inBounds(x, y)) {
      return undefined;
    }
    return this.rows[this.#rowOffset + y * this.#yDirection][x + this.#colOffset];
  }

  /**
   * Replace the cell at (x, y).
   *
   * @param {number} x
   * @param {number} y
   * @param {T} value
   * @param {{ wrap?: boolean }} [options] - With `wrap: true`, coordinates
   *   past an edge continue from the opposite edge, so any integer (x, y)
   *   sets a cell.
   * @returns {T} The value that was set.
   * @throws {RangeError} If (x, y) is outside the grid (or, with `wrap`,
   *   isn't a pair of integers).
   */
  set(x, y, value, options) {
    if (options !== undefined && options.wrap) {
      if (!Number.isInteger(x) || !Number.isInteger(y)) {
        throw new RangeError(`(${x}, ${y}) is not a pair of integers`);
      }
      x = this.#wrapX(x);
      y = this.#wrapY(y);
    } else if (!this.inBounds(x, y)) {
      throw new RangeError(`(${x}, ${y}) is outside the grid`);
    }
    this.rows[this.#rowOffset + y * this.#yDirection][x + this.#colOffset] = value;
    return value;
  }

  /**
   * Call `callback` once for every cell, in reading order: the top row first,
   * left to right.
   *
   * @param {(cell: T, x: number, y: number, grid: Grid<T>) => void} callback -
   *   Called with each cell, its coordinates and the grid.
   * @returns {void}
   */
  forEach(callback) {
    assertFunction(callback, 'forEach');
    this.#visit((cell, x, y) => {
      callback(cell, x, y, this);
    });
  }

  /**
   * Find the first cell, in reading order, for which `predicate` returns a
   * truthy value. Stops searching as soon as one is found.
   *
   * @param {(cell: T, x: number, y: number, grid: Grid<T>) => unknown} predicate
   * @returns {{ cell: T, x: number, y: number } | undefined} The cell and its
   *   coordinates, or `undefined` if no cell matches.
   */
  find(predicate) {
    assertFunction(predicate, 'find');
    let found;
    this.#visit((cell, x, y) => {
      if (predicate(cell, x, y, this)) {
        found = { cell, x, y };
        return true;
      }
      return false;
    });
    return found;
  }

  /**
   * Find every cell for which `predicate` returns a truthy value.
   *
   * @param {(cell: T, x: number, y: number, grid: Grid<T>) => unknown} predicate
   * @returns {{ cell: T, x: number, y: number }[]} The matching cells and their
   *   coordinates, in reading order.
   */
  filter(predicate) {
    assertFunction(predicate, 'filter');
    const matches = [];
    this.#visit((cell, x, y) => {
      if (predicate(cell, x, y, this)) matches.push({ cell, x, y });
    });
    return matches;
  }

  /**
   * Whether `predicate` returns a truthy value for at least one cell. Stops
   * checking as soon as one does.
   *
   * @param {(cell: T, x: number, y: number, grid: Grid<T>) => unknown} predicate
   * @returns {boolean}
   */
  some(predicate) {
    assertFunction(predicate, 'some');
    return this.#visit((cell, x, y) => Boolean(predicate(cell, x, y, this)));
  }

  /**
   * Count the cells for which `predicate` returns a truthy value.
   *
   * @param {(cell: T, x: number, y: number, grid: Grid<T>) => unknown} predicate
   * @returns {number}
   */
  count(predicate) {
    assertFunction(predicate, 'count');
    let total = 0;
    this.#visit((cell, x, y) => {
      if (predicate(cell, x, y, this)) total++;
    });
    return total;
  }

  /**
   * Call `visitor(cell, x, y)` for each cell in reading order, stopping early
   * if it returns `true`. Returns whether it stopped early.
   */
  #visit(visitor) {
    const { rows, width, height } = this;
    for (let row = 0; row < height; row++) {
      const y = this.#yOfRow(row);
      const cells = rows[row];
      for (let col = 0; col < width; col++) {
        if (visitor(cells[col], col - this.#colOffset, y) === true) return true;
      }
    }
    return false;
  }

  /** The y coordinate of a row index. */
  #yOfRow(row) {
    // Centred y counts up from the bottom; written this way to avoid -0.
    return this.origin === 'center' ? this.#rowOffset - row : row;
  }

  /**
   * Loop over the grid with `for...of`, spread syntax or `Array.from`. Yields
   * `{ cell, x, y }` for every cell in reading order: the top row first, left
   * to right. Each cell is read when it is reached, so changes made during
   * the loop are seen.
   *
   * @returns {Generator<{ cell: T, x: number, y: number }, void, undefined>}
   *
   * @example
   * for (const { cell, x, y } of grid) {
   *   if (cell === '@') break;
   * }
   */
  *[Symbol.iterator]() {
    const { rows, width, height } = this;
    for (let row = 0; row < height; row++) {
      const y = this.#yOfRow(row);
      for (let col = 0; col < width; col++) {
        yield { cell: rows[row][col], x: col - this.#colOffset, y };
      }
    }
  }

  /**
   * Create a new grid of the same size and origin, where each cell is the
   * result of calling `callback` on the matching cell of this grid. This grid
   * is not changed.
   *
   * @template U
   * @param {(cell: T, x: number, y: number, grid: Grid<T>) => U} callback -
   *   Called with each cell, its coordinates and this grid, in reading order.
   * @returns {Grid<U>}
   */
  map(callback) {
    assertFunction(callback, 'map');
    return new Grid({
      width: this.width,
      height: this.height,
      origin: this.origin,
      fill: (x, y) => callback(this.get(x, y), x, y, this),
    });
  }

  /**
   * Set every cell, changing this grid. `value` is either the value for every
   * cell, or a function called with each cell's coordinates and current value
   * that returns its new value.
   *
   * A function is called in reading order and each cell is written before
   * the next is worked out, so a function that reads other cells may see
   * some already changed. To work out every cell from the old values, use
   * `map`, which makes a new grid.
   *
   * @param {T | ((x: number, y: number, cell: T, grid: Grid<T>) => T)} value
   * @returns {this} The grid, so calls can be chained.
   *
   * @example
   * grid.fill('.');                         // clear the grid
   * grid.fill((x, y, cell) => cell + 1);    // add 1 to every cell
   */
  fill(value) {
    const makeCell = typeof value === 'function' ? value : () => value;
    const rows = this.rows;
    this.#visit((cell, x, y) => {
      rows[this.#rowOffset + y * this.#yDirection][x + this.#colOffset] = makeCell(x, y, cell, this);
    });
    return this;
  }

  /**
   * Set every cell in the rectangle with corners `from` and `to`, including
   * both corners' rows and columns, changing this grid. The corners can be
   * given in any order. `value` works as in `fill`.
   *
   * @param {{ x: number, y: number }} from - One corner; any object with `x`
   *   and `y`, such as a result of `find`.
   * @param {{ x: number, y: number }} to - The opposite corner.
   * @param {T | ((x: number, y: number, cell: T, grid: Grid<T>) => T)} value
   * @returns {this} The grid, so calls can be chained.
   * @throws {RangeError} If either corner is outside the grid.
   *
   * @example
   * // A room: walls all round, floor inside.
   * grid
   *   .fillRect({ x: 0, y: 0 }, { x: 6, y: 4 }, '#')
   *   .fillRect({ x: 1, y: 1 }, { x: 5, y: 3 }, '.');
   */
  fillRect(from, to, value) {
    assertPoints('fillRect expects two corner objects with x and y', from, to);
    this.#indexOf(from.x, from.y);
    this.#indexOf(to.x, to.y);

    const makeCell = typeof value === 'function' ? value : () => value;
    const left = Math.min(from.x, to.x);
    const right = Math.max(from.x, to.x);
    const bottom = Math.min(from.y, to.y);
    const top = Math.max(from.y, to.y);
    // Go through rows top to bottom as drawn, matching reading order.
    const [firstY, lastY, stepY] = this.origin === 'center' ? [top, bottom, -1] : [bottom, top, 1];
    for (let y = firstY; stepY > 0 ? y <= lastY : y >= lastY; y += stepY) {
      const row = this.rows[this.#rowOffset + y * this.#yDirection];
      for (let x = left; x <= right; x++) {
        const col = x + this.#colOffset;
        row[col] = makeCell(x, y, row[col], this);
      }
    }
    return this;
  }

  /**
   * A copy of the grid with the same size, origin and cells. The copy has its
   * own rows, so `set` on one doesn't affect the other.
   *
   * By default the cells themselves are shared, which is all that's needed
   * for numbers, strings and other values that can't be changed. If cells are
   * objects you change in place, pass `{ deep: true }` to copy them too, using
   * `structuredClone`. That copies plain objects, arrays, dates, maps and
   * sets, but throws for functions, and class instances come back as plain
   * objects. For anything else, use `map` with your own copy function.
   *
   * @param {{ deep?: boolean }} [options]
   * @returns {Grid<T>}
   */
  clone({ deep = false } = {}) {
    const rows = deep ? structuredClone(this.rows) : copyRows(this.rows);
    return Grid.fromRows(rows, { origin: this.origin });
  }

  /**
   * Whether `other` is a grid with the same width, height and origin, and
   * equal cells in every position.
   *
   * By default cells are equal if they are `===`, except that `NaN` equals
   * `NaN`. Object cells are compared by identity, so two grids with
   * separately made but matching objects are not equal unless you pass
   * `compare`.
   *
   * @param {unknown} other
   * @param {(a: T, b: unknown, x: number, y: number) => unknown} [compare] -
   *   Decides whether the cells at (x, y) are equal: `a` from this grid, `b`
   *   from `other`.
   * @returns {boolean} `false` if `other` isn't a `Grid`.
   */
  equals(other, compare = sameValue) {
    assertFunction(compare, 'equals');
    if (!(other instanceof Grid)) return false;
    if (other === this) return true;
    if (
      other.width !== this.width ||
      other.height !== this.height ||
      other.origin !== this.origin
    ) {
      return false;
    }
    const otherRows = other.rows;
    return !this.#visit((cell, x, y) => {
      const row = this.#rowOffset + y * this.#yDirection;
      return !compare(cell, otherRows[row][x + this.#colOffset], x, y);
    });
  }

  /**
   * A new grid turned a quarter turn at a time, as it looks when drawn with
   * the top row first. Positive `turns` go clockwise, negative ones
   * anticlockwise. An odd number of turns swaps the width and height. The
   * new grid has the same origin; the cells themselves aren't copied.
   *
   * On a centred grid with an odd width and height the middle cell stays at
   * (0, 0). With an even side there is no exact middle, so (0, 0) is placed
   * by the usual rule for the new shape and may be a different cell.
   *
   * @param {number} [turns=1] - Whole quarter turns; 1 is 90° clockwise, 2 is
   *   180°, -1 is 90° anticlockwise.
   * @returns {Grid<T>}
   * @throws {RangeError} If `turns` isn't an integer.
   */
  rotate(turns = 1) {
    return Grid.fromRows(rotateRows(this.rows, turns), { origin: this.origin });
  }

  /**
   * A new grid mirrored. `'horizontal'` swaps left and right; `'vertical'`
   * turns it upside down. The new grid has the same size and origin; the
   * cells themselves aren't copied.
   *
   * @param {'horizontal' | 'vertical'} direction
   * @returns {Grid<T>}
   * @throws {RangeError} If `direction` isn't `'horizontal'` or `'vertical'`.
   */
  flip(direction) {
    return Grid.fromRows(flipRows(this.rows, direction), { origin: this.origin });
  }

  /**
   * A new grid with rows and columns swapped, as if mirrored along the
   * diagonal from the top-left corner: the top row becomes the left column.
   * The width and height swap; the origin stays the same and the cells
   * themselves aren't copied.
   *
   * @returns {Grid<T>}
   */
  transpose() {
    return Grid.fromRows(transposeRows(this.rows), { origin: this.origin });
  }

  /**
   * Draw the grid as text, one line per row, with the top row first.
   *
   * @param {object} [options]
   * @param {(cell: T, x: number, y: number) => string} [options.cell] - Turns a
   *   cell into the text to show. By default `null` and `undefined` show as
   *   `·`, objects as JSON and anything else with `String()`.
   * @param {boolean} [options.axes=true] - Label the columns with their x
   *   coordinates and the rows with their y coordinates.
   * @returns {string}
   *
   * @example
   * createGrid({ size: 3, origin: 'center', fill: '.' }).render();
   * //     -1 0 1
   * //   1  . . .
   * //   0  . . .
   * //  -1  . . .
   */
  render(options) {
    return renderGrid(this, options);
  }

  /**
   * The grid drawn as text with the default `render()` options, so that
   * `String(grid)` and `${grid}` in template strings show the grid.
   *
   * @returns {string}
   */
  toString() {
    return this.render();
  }

  /**
   * The grid as plain data, used by `JSON.stringify(grid)`. Restore it with
   * `Grid.fromRows(data.rows, { origin: data.origin })`.
   *
   * @returns {{ width: number, height: number, origin: 'top-left' | 'center', rows: T[][] }}
   */
  toJSON() {
    return {
      width: this.width,
      height: this.height,
      origin: this.origin,
      rows: copyRows(this.rows),
    };
  }

  /**
   * Create a grid from an array of rows, read as `rows[row][col]` with row 0
   * at the top. The cells are copied, so later changes to `rows` don't affect
   * the grid.
   *
   * @template T
   * @param {T[][]} rows - A non-empty array of equal-length, non-empty rows.
   * @param {{ origin?: 'top-left' | 'center' }} [options]
   * @returns {Grid<T>}
   * @throws {TypeError} If `rows` is not an array of arrays.
   * @throws {RangeError} If there are no rows, or the rows differ in length.
   */
  static fromRows(rows, { origin = 'top-left' } = {}) {
    if (!Array.isArray(rows) || !rows.every(Array.isArray)) {
      throw new TypeError('fromRows expects an array of arrays');
    }
    if (rows.length === 0 || rows[0].length === 0) {
      throw new RangeError('fromRows needs at least one row with at least one cell');
    }
    const width = rows[0].length;
    rows.forEach((row, index) => {
      if (row.length !== width) {
        throw new RangeError(
          `Every row must have the same length: row 0 has ${width} cells but row ${index} has ${row.length}`,
        );
      }
    });

    const grid = new Grid({ width, height: rows.length, origin });
    rows.forEach((row, index) => {
      const target = grid.rows[index];
      for (let col = 0; col < width; col++) target[col] = row[col];
    });
    return grid;
  }

  /**
   * Create a grid from text, one line per row with the top line first. By
   * default each character is a cell; pass `separator` to split lines into
   * longer cells instead.
   *
   * Blank lines at the start and end, and indentation shared by every line,
   * are removed, so the text can be written as an indented template string.
   * This also drops a top or bottom row made only of spaces, and a column of
   * spaces down the left side.
   *
   * @template T
   * @param {string} text
   * @param {object} [options]
   * @param {'top-left' | 'center'} [options.origin='top-left']
   * @param {string | RegExp} [options.separator] - Splits each line into
   *   cells, e.g. `','` or `/\s+/`. Lines are trimmed first.
   * @param {(text: string, x: number, y: number) => T} [options.cell] - Turns
   *   each cell's text into its value. By default cells stay as strings.
   * @returns {Grid<T>}
   * @throws {RangeError} If there are no rows, or the rows differ in length.
   *
   * @example
   * Grid.fromString(`
   *   #####
   *   #.@.#
   *   #####
   * `);
   */
  static fromString(text, { origin = 'top-left', separator, cell } = {}) {
    if (typeof text !== 'string') {
      throw new TypeError('fromString expects a string');
    }
    if (cell !== undefined) assertFunction(cell, 'fromString cell option');

    const rows = textToRows(text, separator);
    const grid = Grid.fromRows(rows, { origin });
    return cell ? grid.map((value, x, y) => cell(value, x, y)) : grid;
  }

  /**
   * Shows the rendered grid when the grid is passed to `console.log` in Node.
   *
   * @returns {string}
   */
  [INSPECT]() {
    return `Grid ${this.width} x ${this.height}, origin ${this.origin}\n${this.render()}`;
  }

  /**
   * Get the cells next to (x, y), in order of position: the row above first,
   * left to right.
   *
   * Without `wrap`, only cells inside the grid are included, so cells on an
   * edge or corner have fewer neighbours. With `wrap: true`, the grid's edges
   * join up with the opposite edges, like a torus, so every cell has the full
   * set; the returned coordinates are the wrapped ones inside the grid. On a
   * grid only 1 or 2 cells wide or high, where wrapping reaches the same cell
   * from more than one side, each cell is included once and (x, y) itself is
   * left out.
   *
   * @param {number} x
   * @param {number} y
   * @param {{ diagonals?: boolean, wrap?: boolean }} [options] - Set
   *   `diagonals: false` for only the 4 cells above, below, left and right
   *   (defaults to all 8). Set `wrap: true` to wrap around the edges; (x, y)
   *   itself may then be any integers.
   * @returns {{ cell: T, x: number, y: number }[]}
   * @throws {RangeError} If (x, y) is outside the grid, or with `wrap` isn't
   *   a pair of integers.
   */
  neighbours(x, y, { diagonals = true, wrap = false } = {}) {
    if (wrap) {
      if (!Number.isInteger(x) || !Number.isInteger(y)) {
        throw new RangeError(`(${x}, ${y}) is not a pair of integers`);
      }
      x = this.#wrapX(x);
      y = this.#wrapY(y);
    } else if (!this.inBounds(x, y)) {
      throw new RangeError(`(${x}, ${y}) is outside the grid`);
    }
    const center = this.origin === 'center';
    const result = [];
    const seen = wrap ? new Set([`${x},${y}`]) : undefined;
    for (const [right, down] of diagonals ? ALL_OFFSETS : ORTHOGONAL_OFFSETS) {
      let nx = x + right;
      // Centred y increases upwards. `0 - down` avoids -0.
      let ny = y + (center ? 0 - down : down);
      if (wrap) {
        nx = this.#wrapX(nx);
        ny = this.#wrapY(ny);
        const key = `${nx},${ny}`;
        if (seen.has(key)) continue;
        seen.add(key);
      } else if (!this.inBounds(nx, ny)) {
        continue;
      }
      result.push({ cell: this.get(nx, ny), x: nx, y: ny });
    }
    return result;
  }

  /** Wrap an integer x into the grid's x range. */
  #wrapX(x) {
    return this.minX + ((((x - this.minX) % this.width) + this.width) % this.width);
  }

  /** Wrap an integer y into the grid's y range. */
  #wrapY(y) {
    return this.minY + ((((y - this.minY) % this.height) + this.height) % this.height);
  }

  /**
   * Find the area connected to (x, y): the start cell plus every cell that
   * matches and can be reached from it through matching cells. Like a paint
   * bucket, by default a cell matches if it equals the start cell. The grid
   * is not changed.
   *
   * @param {number} x
   * @param {number} y
   * @param {object} [options]
   * @param {(cell: T, x: number, y: number, grid: Grid<T>) => unknown} [options.match] -
   *   Which cells belong to the area. Defaults to cells equal to the start
   *   cell (`NaN` equals `NaN`).
   * @param {boolean} [options.diagonals=false] - Also connect cells that only
   *   touch at a corner.
   * @returns {{ cell: T, x: number, y: number }[]} The connected cells in
   *   reading order; empty if the start cell itself doesn't match.
   * @throws {RangeError} If (x, y) is outside the grid.
   *
   * @example
   * // Paint the area around (2, 3) red.
   * for (const { x, y } of grid.floodFill(2, 3)) grid.set(x, y, 'red');
   */
  floodFill(x, y, { match, diagonals = false } = {}) {
    const start = this.#indexOf(x, y);
    if (match === undefined) {
      const startCell = this.get(x, y);
      match = (cell) => sameValue(cell, startCell);
    } else {
      assertFunction(match, 'floodFill match option');
    }
    const area = floodFillIndexes({
      start,
      size: this.width * this.height,
      step: (index, right, down) => this.#step(index, right, down),
      diagonals,
      accepts: (index) => {
        const { cell, x: cx, y: cy } = this.#entryAt(index);
        return match(cell, cx, cy, this);
      },
    });
    return area.map((index) => this.#entryAt(index));
  }

  /**
   * Find a shortest path from one cell to another, moving one cell at a
   * time. Returns the cells along the way, including both ends, or
   * `undefined` if the end can't be reached.
   *
   * Every step counts the same, so with `diagonals: true` a diagonal step
   * costs the same as a straight one. A diagonal step isn't allowed to cut
   * a corner: both cells it passes between must be passable.
   *
   * @param {{ x: number, y: number }} from - Start; any object with `x` and
   *   `y`, such as a result of `find`.
   * @param {{ x: number, y: number }} to - End.
   * @param {object} [options]
   * @param {(cell: T, x: number, y: number, grid: Grid<T>) => unknown} [options.passable] -
   *   Which cells can be walked through. Defaults to every cell. The start
   *   cell is never checked; the end cell is.
   * @param {boolean} [options.diagonals=false] - Allow diagonal steps.
   * @returns {{ cell: T, x: number, y: number }[] | undefined}
   * @throws {RangeError} If `from` or `to` is outside the grid.
   *
   * @example
   * grid.path(grid.find((c) => c === '@'), grid.find((c) => c === '$'), {
   *   passable: (cell) => cell !== '#',
   * });
   */
  path(from, to, { passable, diagonals = false } = {}) {
    assertPoints('path expects start and end objects with x and y', from, to);
    const start = this.#indexOf(from.x, from.y);
    const goal = this.#indexOf(to.x, to.y);
    if (passable !== undefined) assertFunction(passable, 'path passable option');

    const route = shortestPathIndexes({
      start,
      goal,
      size: this.width * this.height,
      step: (index, right, down) => this.#step(index, right, down),
      diagonals,
      canEnter:
        passable === undefined
          ? () => true
          : (index) => {
              const { cell, x, y } = this.#entryAt(index);
              return passable(cell, x, y, this);
            },
    });
    return route && route.map((index) => this.#entryAt(index));
  }

  /**
   * Every cell in the row at `y`, left to right.
   *
   * @param {number} y
   * @returns {{ cell: T, x: number, y: number }[]}
   * @throws {RangeError} If there is no row at `y`.
   */
  row(y) {
    if (!Number.isInteger(y) || y < this.minY || y > this.maxY) {
      throw new RangeError(`There is no row at y = ${y}`);
    }
    const entries = [];
    for (let x = this.minX; x <= this.maxX; x++) {
      entries.push({ cell: this.get(x, y), x, y });
    }
    return entries;
  }

  /**
   * Every cell in the column at `x`, top to bottom.
   *
   * @param {number} x
   * @returns {{ cell: T, x: number, y: number }[]}
   * @throws {RangeError} If there is no column at `x`.
   */
  column(x) {
    if (!Number.isInteger(x) || x < this.minX || x > this.maxX) {
      throw new RangeError(`There is no column at x = ${x}`);
    }
    const entries = [];
    for (let row = 0; row < this.height; row++) {
      const y = this.#yOfRow(row);
      entries.push({ cell: this.get(x, y), x, y });
    }
    return entries;
  }

  /**
   * The cells on a straight line from `from` to `to`, including both ends,
   * in order from `from`. Each step moves to a neighbouring cell, including
   * diagonally, so lines at any angle have no gaps. Swapping the ends gives
   * the same cells in reverse.
   *
   * @param {{ x: number, y: number }} from - Start; any object with `x` and
   *   `y`, such as a result of `find`.
   * @param {{ x: number, y: number }} to - End.
   * @returns {{ cell: T, x: number, y: number }[]}
   * @throws {RangeError} If `from` or `to` is outside the grid.
   *
   * @example
   * // Can (0, 0) see (5, 3)?
   * grid.line({ x: 0, y: 0 }, { x: 5, y: 3 }).slice(1, -1).every(({ cell }) => cell !== '#');
   */
  line(from, to) {
    assertPoints('line expects start and end objects with x and y', from, to);
    this.#indexOf(from.x, from.y);
    this.#indexOf(to.x, to.y);
    return linePoints(from, to).map(({ x, y }) => ({ cell: this.get(x, y), x, y }));
  }

  /** The flat index (row * width + col) of (x, y). Throws outside the grid. */
  #indexOf(x, y) {
    if (!this.inBounds(x, y)) {
      throw new RangeError(`(${x}, ${y}) is outside the grid`);
    }
    return (this.#rowOffset + y * this.#yDirection) * this.width + x + this.#colOffset;
  }

  /** The index one step right and down from `index`, or -1 off the grid. */
  #step(index, right, down) {
    const col = (index % this.width) + right;
    const row = Math.floor(index / this.width) + down;
    if (col < 0 || col >= this.width || row < 0 || row >= this.height) return -1;
    return row * this.width + col;
  }

  /** `{ cell, x, y }` for a flat index. */
  #entryAt(index) {
    const row = Math.floor(index / this.width);
    const col = index % this.width;
    return { cell: this.rows[row][col], x: col - this.#colOffset, y: this.#yOfRow(row) };
  }
}

/**
 * Create a grid.
 *
 * @template T
 * @param {GridOptions<T>} [options]
 * @returns {Grid<T>}
 *
 * @example
 * createGrid({ width: 3, height: 2, fill: 0 });
 * createGrid({ size: 5, origin: 'center', fill: coords });
 */
export function createGrid(options) {
  return new Grid(options);
}

/**
 * A fill function that gives each cell its own coordinates as `{ x, y }`.
 *
 * @param {number} x
 * @param {number} y
 * @returns {{ x: number, y: number }}
 */
export function coords(x, y) {
  return { x, y };
}

/**
 * @template T
 * @typedef {object} GridOptions
 * @property {number} [size] - Width and height of a square grid. Use instead of
 *   `width` and `height`.
 * @property {number} [width] - Number of columns.
 * @property {number} [height] - Number of rows. Defaults to `width`.
 * @property {'top-left' | 'center'} [origin='top-left'] - Where (0, 0) is. A
 *   centred grid with an even width or height puts (0, 0) just before the
 *   middle, e.g. the second cell of the second row of a 4 x 4 grid.
 * @property {T | ((x: number, y: number) => T)} [fill=null] - A value for every
 *   cell, or a function called with each cell's grid coordinates.
 */
