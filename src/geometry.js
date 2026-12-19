/**
 * The points on a straight line from `from` to `to`, including both ends, in
 * order from `from`, using Bresenham's line algorithm. Each step moves to a
 * neighbouring point, diagonals included, so there are no gaps.
 *
 * Plain Bresenham can pick different points depending on which end it starts
 * from. This always draws from the end with the smaller (x, y) and reverses
 * if needed, so swapping the ends gives the same points in reverse.
 *
 * @param {{ x: number, y: number }} from - Integer coordinates.
 * @param {{ x: number, y: number }} to - Integer coordinates.
 * @returns {{ x: number, y: number }[]}
 */
export function linePoints(from, to) {
  const flip = to.x < from.x || (to.x === from.x && to.y < from.y);
  const [a, b] = flip ? [to, from] : [from, to];

  const dx = Math.abs(b.x - a.x);
  const dy = -Math.abs(b.y - a.y);
  const stepX = a.x < b.x ? 1 : -1;
  const stepY = a.y < b.y ? 1 : -1;
  let error = dx + dy;
  let x = a.x;
  let y = a.y;
  const points = [];
  for (;;) {
    points.push({ x, y });
    if (x === b.x && y === b.y) break;
    const doubled = 2 * error;
    if (doubled >= dy) {
      error += dy;
      x += stepX;
    }
    if (doubled <= dx) {
      error += dx;
      y += stepY;
    }
  }
  return flip ? points.reverse() : points;
}

const METRICS = {
  manhattan: (dx, dy) => dx + dy,
  chebyshev: (dx, dy) => Math.max(dx, dy),
  euclidean: (dx, dy) => Math.hypot(dx, dy),
};

/**
 * The distance between two points, measured one of three ways:
 *
 * - `'manhattan'` (default): steps needed moving only up, down, left and
 *   right. Matches `grid.path` without diagonals.
 * - `'chebyshev'`: steps needed when diagonal moves are allowed too. Matches
 *   `grid.path` with `diagonals: true`, and is the size of the square ring
 *   a point is on around the other.
 * - `'euclidean'`: the straight-line distance.
 *
 * The result is the same for either origin, because only the differences
 * between coordinates are used.
 *
 * @param {{ x: number, y: number }} a - Any object with `x` and `y`, such as
 *   a result of `find`.
 * @param {{ x: number, y: number }} b
 * @param {'manhattan' | 'chebyshev' | 'euclidean'} [metric='manhattan']
 * @returns {number}
 * @throws {TypeError} If `a` or `b` doesn't have finite numbers for `x` and `y`.
 * @throws {RangeError} If `metric` isn't one of the three names.
 *
 * @example
 * distance({ x: 0, y: 0 }, { x: 3, y: 4 });               // 7
 * distance({ x: 0, y: 0 }, { x: 3, y: 4 }, 'chebyshev');  // 4
 * distance({ x: 0, y: 0 }, { x: 3, y: 4 }, 'euclidean');  // 5
 */
export function distance(a, b, metric = 'manhattan') {
  for (const point of [a, b]) {
    if (
      point === null ||
      typeof point !== 'object' ||
      !Number.isFinite(point.x) ||
      !Number.isFinite(point.y)
    ) {
      throw new TypeError('distance expects two objects with finite numbers for x and y');
    }
  }
  if (!Object.hasOwn(METRICS, metric)) {
    throw new RangeError(
      `metric must be 'manhattan', 'chebyshev' or 'euclidean', got ${metric}`,
    );
  }
  return METRICS[metric](Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}
