// Breadth-first searches over a grid's cells, numbered by flat index
// (row * width + col, so ascending index is reading order). They know nothing
// about cell values or coordinates: the grid passes in `step`, which moves
// between indexes, and a function that says whether a cell can be used.

import { ALL_OFFSETS, DIAGONAL_OFFSETS, ORTHOGONAL_OFFSETS } from './constants.js';

/**
 * @callback Step
 * @param {number} index
 * @param {number} right - Columns to the right (negative for left).
 * @param {number} down - Rows down (negative for up).
 * @returns {number} The index there, or -1 if it's off the grid.
 */

/**
 * The indexes connected to `start` through cells that `accepts` allows,
 * including `start`, in ascending order. Empty if `start` isn't accepted.
 * `accepts` is called at most once per cell.
 *
 * @param {object} search
 * @param {number} search.start
 * @param {number} search.size - Number of cells.
 * @param {Step} search.step
 * @param {boolean} search.diagonals - Also connect cells touching at a corner.
 * @param {(index: number) => unknown} search.accepts
 * @returns {number[]}
 */
export function floodFillIndexes({ start, size, step, diagonals, accepts }) {
  // 0 = not checked yet, 1 = in the area, 2 = checked and not a match.
  const state = new Uint8Array(size);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;

  const visit = (index) => {
    if (accepts(index)) {
      state[index] = 1;
      queue[tail++] = index;
    } else {
      state[index] = 2;
    }
  };

  visit(start);
  const offsets = diagonals ? ALL_OFFSETS : ORTHOGONAL_OFFSETS;
  while (head < tail) {
    const index = queue[head++];
    for (const [right, down] of offsets) {
      const next = step(index, right, down);
      if (next !== -1 && state[next] === 0) visit(next);
    }
  }

  const area = [];
  for (let index = 0; index < size; index++) {
    if (state[index] === 1) area.push(index);
  }
  return area;
}

/**
 * A shortest route of indexes from `start` to `goal`, including both, or
 * `undefined` if there is none. Every step counts the same. With
 * `diagonals`, a diagonal step is only allowed when both cells beside it can
 * be entered, so routes don't cut corners. `canEnter` is never asked about
 * `start`, and is called at most once per cell.
 *
 * @param {object} search
 * @param {number} search.start
 * @param {number} search.goal
 * @param {number} search.size - Number of cells.
 * @param {Step} search.step
 * @param {boolean} search.diagonals
 * @param {(index: number) => unknown} search.canEnter
 * @returns {number[] | undefined}
 */
export function shortestPathIndexes({ start, goal, size, step, diagonals, canEnter }) {
  // 0 = not checked yet, 1 = can enter, 2 = blocked.
  const state = new Uint8Array(size);
  const enterable = (index) => {
    if (state[index] === 0) state[index] = canEnter(index) ? 1 : 2;
    return state[index] === 1;
  };

  if (start !== goal && !enterable(goal)) return undefined;

  const previous = new Int32Array(size).fill(-1);
  const queue = new Int32Array(size);
  let head = 0;
  let tail = 0;
  queue[tail++] = start;
  previous[start] = start;

  while (head < tail && previous[goal] === -1) {
    const index = queue[head++];
    const tryStep = (right, down) => {
      const next = step(index, right, down);
      if (next !== -1 && previous[next] === -1 && enterable(next)) {
        previous[next] = index;
        queue[tail++] = next;
      }
    };
    for (const [right, down] of ORTHOGONAL_OFFSETS) tryStep(right, down);
    if (diagonals) {
      for (const [right, down] of DIAGONAL_OFFSETS) {
        const across = step(index, right, 0);
        const vertical = step(index, 0, down);
        if (across !== -1 && vertical !== -1 && enterable(across) && enterable(vertical)) {
          tryStep(right, down);
        }
      }
    }
  }

  if (previous[goal] === -1) return undefined;
  const route = [];
  for (let index = goal; ; index = previous[index]) {
    route.push(index);
    if (index === start) break;
  }
  return route.reverse();
}
