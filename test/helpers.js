// Shared fixtures and helpers for the test files.
import { createGrid, Grid } from '../src/index.js';

/** The coordinates of a list of { x, y } entries, as [x, y] pairs. */
export const xy = (entries) => entries.map(({ x, y }) => [x, y]);

/** A grid's cells joined into a string, rows separated by '/'. */
export const text = (grid) => grid.rows.map((row) => row.join('')).join('/');

/** Whether a cell isn't a wall. */
export const open = (cell) => cell !== '#';

/**
 * Centred 4x4 grid:  y=1  . . # .
 *                    y=0  . @ . .
 *                   y=-1  # . . .
 *                   y=-2  . . . #
 */
export function board() {
  const grid = createGrid({ size: 4, origin: 'center', fill: '.' });
  grid.set(1, 1, '#');
  grid.set(0, 0, '@');
  grid.set(-1, -1, '#');
  grid.set(2, -2, '#');
  return grid;
}

/** A small maze with a start (@) and goal ($). */
export const maze = () =>
  Grid.fromString(`
    #########
    #@..#...#
    #.#.#.#.#
    #.#...#$#
    #########
  `);
