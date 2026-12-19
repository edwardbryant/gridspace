import { ORIGINS } from './constants.js';

/**
 * Check `createGrid` options and work out the grid's size and origin.
 *
 * @param {unknown} options
 * @returns {{ width: number, height: number, origin: 'top-left' | 'center' }}
 */
export function resolveOptions(options) {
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

/** Throw a `RangeError` unless `value` is a positive integer. */
export function assertDimension(value, name) {
  if (!Number.isInteger(value) || value < 1) {
    throw new RangeError(`${name} must be a positive integer, got ${value}`);
  }
}

/** Throw a `TypeError` unless `value` is a function. */
export function assertFunction(value, method) {
  if (typeof value !== 'function') {
    throw new TypeError(`${method} expects a callback function`);
  }
}

/**
 * Throw a `TypeError` with `message` unless every point is an object. Whether
 * its `x` and `y` are inside a grid is checked separately.
 */
export function assertPoints(message, ...points) {
  for (const point of points) {
    if (point === null || typeof point !== 'object') {
      throw new TypeError(message);
    }
  }
}

/** `===`, except that `NaN` equals `NaN`. */
export function sameValue(a, b) {
  return a === b || (a !== a && b !== b);
}
