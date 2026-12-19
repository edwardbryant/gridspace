// Pure functions that turn an array of rows into a new array of rows. They
// make new row arrays but don't copy the cells.

/**
 * Rows turned by whole quarter turns as drawn (top row first). Positive
 * `turns` go clockwise.
 *
 * @template T
 * @param {T[][]} rows
 * @param {number} turns
 * @returns {T[][]}
 * @throws {RangeError} If `turns` isn't an integer.
 */
export function rotateRows(rows, turns) {
  if (!Number.isInteger(turns)) {
    throw new RangeError(`turns must be an integer, got ${turns}`);
  }
  const height = rows.length;
  const width = rows[0].length;
  switch (((turns % 4) + 4) % 4) {
    case 0:
      return copyRows(rows);
    case 1: // Clockwise: the left column, read bottom to top, becomes the top row.
      return Array.from({ length: width }, (_, col) =>
        Array.from({ length: height }, (_, row) => rows[height - 1 - row][col]),
      );
    case 2:
      return rows.map((row) => row.slice().reverse()).reverse();
    default: // Anticlockwise: the right column, read top to bottom, becomes the top row.
      return Array.from({ length: width }, (_, col) =>
        Array.from({ length: height }, (_, row) => rows[row][width - 1 - col]),
      );
  }
}

/**
 * Rows mirrored: `'horizontal'` swaps left and right, `'vertical'` turns them
 * upside down.
 *
 * @template T
 * @param {T[][]} rows
 * @param {'horizontal' | 'vertical'} direction
 * @returns {T[][]}
 * @throws {RangeError} For any other direction.
 */
export function flipRows(rows, direction) {
  if (direction === 'horizontal') return rows.map((row) => row.slice().reverse());
  if (direction === 'vertical') return copyRows(rows).reverse();
  throw new RangeError(`direction must be 'horizontal' or 'vertical', got ${direction}`);
}

/**
 * Rows and columns swapped: the top row becomes the left column.
 *
 * @template T
 * @param {T[][]} rows
 * @returns {T[][]}
 */
export function transposeRows(rows) {
  const height = rows.length;
  const width = rows[0].length;
  return Array.from({ length: width }, (_, col) =>
    Array.from({ length: height }, (_, row) => rows[row][col]),
  );
}

/**
 * New row arrays holding the same cells.
 *
 * @template T
 * @param {T[][]} rows
 * @returns {T[][]}
 */
export function copyRows(rows) {
  return rows.map((row) => row.slice());
}
