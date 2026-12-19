const ORIGINS = ['top-left', 'center'];

// Node's console.log and util.inspect call this method if an object has it.
// Browsers ignore it.
const INSPECT = Symbol.for('nodejs.util.inspect.custom');

// Neighbour offsets as [columns right, rows down], in reading order.
const ORTHOGONAL_OFFSETS = [[0, -1], [-1, 0], [1, 0], [0, 1]];
const ALL_OFFSETS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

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
   * @returns {T | undefined} The cell, or `undefined` if (x, y) is outside the grid.
   */
  get(x, y) {
    if (!this.inBounds(x, y)) return undefined;
    return this.rows[this.#rowOffset + y * this.#yDirection][x + this.#colOffset];
  }

  /**
   * Replace the cell at (x, y).
   *
   * @param {number} x
   * @param {number} y
   * @param {T} value
   * @returns {T} The value that was set.
   * @throws {RangeError} If (x, y) is outside the grid.
   */
  set(x, y, value) {
    if (!this.inBounds(x, y)) {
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
  render({ cell = defaultCellText, axes = true } = {}) {
    if (typeof cell !== 'function') {
      throw new TypeError('render expects cell to be a function');
    }

    const lines = [];
    this.forEach((value, x, y) => {
      if (x === this.minX) lines.push({ y, cells: [] });
      lines[lines.length - 1].cells.push(String(cell(value, x, y)));
    });

    const xLabels = [];
    for (let x = this.minX; x <= this.maxX; x++) xLabels.push(String(x));

    let cellWidth = 1;
    for (const { cells } of lines) {
      for (const text of cells) cellWidth = Math.max(cellWidth, text.length);
    }
    if (axes) {
      for (const label of xLabels) cellWidth = Math.max(cellWidth, label.length);
    }
    const row = (texts) => texts.map((text) => text.padStart(cellWidth)).join(' ');

    if (!axes) return lines.map(({ cells }) => row(cells)).join('\n');

    const yWidth = Math.max(...lines.map(({ y }) => String(y).length));
    return [
      `${' '.repeat(yWidth)}  ${row(xLabels)}`,
      ...lines.map(({ y, cells }) => `${String(y).padStart(yWidth)}  ${row(cells)}`),
    ].join('\n');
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
      rows: this.rows.map((row) => row.slice()),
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

    const lines = text.split(/\r?\n/);
    while (lines.length > 0 && lines[0].trim() === '') lines.shift();
    while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();

    const indent = Math.min(
      ...lines.filter((line) => line.trim() !== '').map((line) => /^[ \t]*/.exec(line)[0].length),
    );
    const rows = lines.map((line) => {
      const content = line.slice(indent);
      // Array.from splits by character, keeping emoji and other symbols whole.
      return separator === undefined ? Array.from(content) : content.trim().split(separator);
    });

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
   * Get the cells next to (x, y) that are inside the grid, in reading order:
   * the row above first, left to right. Cells on an edge or corner have fewer
   * neighbours.
   *
   * @param {number} x
   * @param {number} y
   * @param {{ diagonals?: boolean }} [options] - Set `diagonals: false` for
   *   only the 4 cells above, below, left and right. Defaults to all 8.
   * @returns {{ cell: T, x: number, y: number }[]}
   * @throws {RangeError} If (x, y) is outside the grid.
   */
  neighbours(x, y, { diagonals = true } = {}) {
    if (!this.inBounds(x, y)) {
      throw new RangeError(`(${x}, ${y}) is outside the grid`);
    }
    const center = this.origin === 'center';
    const result = [];
    for (const [right, down] of diagonals ? ALL_OFFSETS : ORTHOGONAL_OFFSETS) {
      const nx = x + right;
      // Centred y increases upwards. `0 - down` avoids -0.
      const ny = y + (center ? 0 - down : down);
      if (this.inBounds(nx, ny)) {
        result.push({ cell: this.get(nx, ny), x: nx, y: ny });
      }
    }
    return result;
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

function assertFunction(value, method) {
  if (typeof value !== 'function') {
    throw new TypeError(`${method} expects a callback function`);
  }
}

function defaultCellText(value) {
  if (value === null || value === undefined) return '·';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

function resolveOptions(options) {
  if (options === null || typeof options !== 'object') {
    throw new TypeError('createGrid expects an options object');
  }

  const { size, origin = 'top-left' } = options;
  let { width, height } = options;

  if (size !== undefined) {
    if (width !== undefined || height !== undefined) {
      throw new TypeError('Pass either size or width/height, not both');
    }
    width = size;
    height = size;
  } else if (width === undefined) {
    throw new TypeError('Pass a size, or a width (and optionally a height)');
  } else if (height === undefined) {
    height = width;
  }

  const sizeName = size !== undefined ? 'size' : null;
  assertDimension(width, sizeName ?? 'width');
  assertDimension(height, sizeName ?? 'height');

  if (!ORIGINS.includes(origin)) {
    throw new RangeError(`origin must be 'top-left' or 'center', got ${origin}`);
  }

  return { width, height, origin };
}

function assertDimension(value, name) {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${name} must be a positive integer, got ${value}`);
  }
}
