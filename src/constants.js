/** The allowed values of a grid's `origin`. */
export const ORIGINS = ['top-left', 'center'];

/**
 * Node's console.log and util.inspect call a method with this key if an
 * object has one. Browsers ignore it.
 */
export const INSPECT = Symbol.for('nodejs.util.inspect.custom');

// Neighbour offsets as [columns right, rows down], in reading order.

/** The 4 cells above, left, right and below. */
export const ORTHOGONAL_OFFSETS = [[0, -1], [-1, 0], [1, 0], [0, 1]];

/** All 8 surrounding cells. */
export const ALL_OFFSETS = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

/** The 4 diagonal cells. */
export const DIAGONAL_OFFSETS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
