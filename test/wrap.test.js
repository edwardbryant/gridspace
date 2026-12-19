// Tests for wrapping around the edges.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, Grid, coords } from '../src/index.js';
import { xy } from './helpers.js';

test('get with wrap continues from the opposite edge (top-left)', () => {
  const grid = createGrid({ width: 4, height: 3, fill: coords });
  assert.deepEqual(grid.get(4, 0, { wrap: true }), { x: 0, y: 0 });
  assert.deepEqual(grid.get(-1, 0, { wrap: true }), { x: 3, y: 0 });
  assert.deepEqual(grid.get(0, -1, { wrap: true }), { x: 0, y: 2 });
  assert.deepEqual(grid.get(0, 3, { wrap: true }), { x: 0, y: 0 });
  assert.deepEqual(grid.get(-9, 10, { wrap: true }), { x: 3, y: 1 });
  assert.deepEqual(grid.get(2, 1, { wrap: true }), { x: 2, y: 1 });
});

test('get with wrap works on centred grids, including even ones', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: coords });
  // x runs -1..2, y runs -2..1.
  assert.deepEqual(grid.get(3, 0, { wrap: true }), { x: -1, y: 0 });
  assert.deepEqual(grid.get(-2, 0, { wrap: true }), { x: 2, y: 0 });
  assert.deepEqual(grid.get(0, 2, { wrap: true }), { x: 0, y: -2 });
  assert.deepEqual(grid.get(0, -3, { wrap: true }), { x: 0, y: 1 });
  for (let x = -10; x <= 10; x++) {
    for (let y = -10; y <= 10; y++) {
      const cell = grid.get(x, y, { wrap: true });
      assert.ok(grid.inBounds(cell.x, cell.y));
      assert.equal((((cell.x - x) % 4) + 4) % 4, 0);
      assert.equal((((cell.y - y) % 4) + 4) % 4, 0);
    }
  }
});

test('get without wrap still returns undefined outside the grid', () => {
  const grid = createGrid({ size: 3, fill: 1 });
  assert.equal(grid.get(3, 0), undefined);
  assert.equal(grid.get(3, 0, {}), undefined);
  assert.equal(grid.get(3, 0, { wrap: false }), undefined);
});

test('get with wrap returns undefined for non-integer coordinates', () => {
  const grid = createGrid({ size: 3, fill: 1 });
  for (const [x, y] of [[0.5, 0], [NaN, 0], [Infinity, 0], ['1', 0]]) {
    assert.equal(grid.get(x, y, { wrap: true }), undefined, `(${x}, ${y})`);
  }
});

test('neighbours with wrap gives corner cells the full set', () => {
  const grid = createGrid({ width: 4, height: 3, fill: coords });
  assert.deepEqual(xy(grid.neighbours(0, 0, { wrap: true })), [
    [3, 2], [0, 2], [1, 2],
    [3, 0], [1, 0],
    [3, 1], [0, 1], [1, 1],
  ]);
  assert.deepEqual(xy(grid.neighbours(3, 2, { wrap: true, diagonals: false })), [
    [3, 1], [2, 2], [0, 2], [3, 0],
  ]);
  for (const { cell, x, y } of grid.neighbours(0, 0, { wrap: true })) {
    assert.deepEqual(cell, { x, y });
  }
});

test('neighbours with wrap matches neighbours without it away from the edges', () => {
  const grid = createGrid({ size: 5, origin: 'center', fill: coords });
  assert.deepEqual(grid.neighbours(0, 0, { wrap: true }), grid.neighbours(0, 0));
});

test('neighbours with wrap works on centred grids', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: coords });
  assert.deepEqual(xy(grid.neighbours(1, 1, { wrap: true, diagonals: false })), [
    [1, -1], [0, 1], [-1, 1], [1, 0],
  ]);
});

test('neighbours with wrap accepts any integer start and wraps it', () => {
  const grid = createGrid({ size: 3 });
  assert.deepEqual(grid.neighbours(3, 3, { wrap: true }), grid.neighbours(0, 0, { wrap: true }));
  assert.throws(() => grid.neighbours(0.5, 0, { wrap: true }), RangeError);
  assert.throws(() => grid.neighbours(3, 3), RangeError);
});

test('neighbours with wrap lists each cell once and never the cell itself', () => {
  const twoByTwo = createGrid({ size: 2, fill: coords });
  assert.deepEqual(xy(twoByTwo.neighbours(0, 0, { wrap: true })), [[1, 1], [0, 1], [1, 0]]);
  const strip = createGrid({ width: 3, height: 1 });
  assert.deepEqual(xy(strip.neighbours(0, 0, { wrap: true })), [[2, 0], [1, 0]]);
  assert.deepEqual(createGrid({ size: 1 }).neighbours(0, 0, { wrap: true }), []);
});

test('a glider on a wrapped Game of Life board comes back after 4 x size steps', () => {
  const start = Grid.fromString(`
    .#....
    ..#...
    ###...
    ......
    ......
    ......
  `).map((cell) => cell === '#');
  const step = (grid) =>
    grid.map((alive, x, y, g) => {
      const count = g.neighbours(x, y, { wrap: true }).filter((n) => n.cell).length;
      return count === 3 || (alive && count === 2);
    });
  let grid = start;
  for (let i = 0; i < 24; i++) grid = step(grid);
  assert.deepEqual(grid.rows, start.rows);
  assert.equal(step(start).count((alive) => alive), 5);
});

test('set with wrap writes to the wrapped cell (top-left)', () => {
  const grid = createGrid({ width: 4, height: 3, fill: '.' });
  assert.equal(grid.set(-1, 0, 'a', { wrap: true }), 'a');
  grid.set(0, 3, 'b', { wrap: true });
  grid.set(9, -4, 'c', { wrap: true });
  assert.deepEqual(grid.rows, [
    ['b', '.', '.', 'a'],
    ['.', '.', '.', '.'],
    ['.', 'c', '.', '.'],
  ]);
});

test('set with wrap works on centred grids, including even ones', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: 0 });
  // x runs -1..2, y runs -2..1.
  grid.set(3, 0, 'left', { wrap: true });
  grid.set(0, 2, 'bottom', { wrap: true });
  assert.equal(grid.get(-1, 0), 'left');
  assert.equal(grid.get(0, -2), 'bottom');
});

test('set and get with wrap agree for any integer coordinates', () => {
  const grid = createGrid({ width: 3, height: 5, origin: 'center', fill: 0 });
  for (let x = -7; x <= 7; x++) {
    for (let y = -7; y <= 7; y++) {
      const value = `${x},${y}`;
      grid.set(x, y, value, { wrap: true });
      assert.equal(grid.get(x, y, { wrap: true }), value);
    }
  }
});

test('set without wrap still throws outside the grid', () => {
  const grid = createGrid({ size: 3, fill: 0 });
  assert.throws(() => grid.set(3, 0, 1), RangeError);
  assert.throws(() => grid.set(3, 0, 1, {}), RangeError);
  assert.throws(() => grid.set(3, 0, 1, { wrap: false }), RangeError);
});

test('set with wrap rejects non-integer coordinates and leaves the grid unchanged', () => {
  const grid = createGrid({ size: 3, fill: 0 });
  for (const [x, y] of [[0.5, 0], [NaN, 0], [Infinity, 0], ['1', 0]]) {
    assert.throws(() => grid.set(x, y, 1, { wrap: true }), RangeError, `(${x}, ${y})`);
  }
  assert.equal(grid.count((cell) => cell !== 0), 0);
});
