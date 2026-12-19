// Tests for neighbours.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, coords } from '../src/index.js';
import { xy } from './helpers.js';

test('neighbours returns all 8 surrounding cells in reading order (top-left)', () => {
  const grid = createGrid({ size: 3, fill: coords });
  const result = grid.neighbours(1, 1);
  assert.deepEqual(xy(result), [
    [0, 0], [1, 0], [2, 0],
    [0, 1], [2, 1],
    [0, 2], [1, 2], [2, 2],
  ]);
  for (const { cell, x, y } of result) assert.deepEqual(cell, { x, y });
});

test('neighbours uses centred coordinates with y increasing upwards', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: coords });
  const result = grid.neighbours(0, 0);
  assert.deepEqual(xy(result), [
    [-1, 1], [0, 1], [1, 1],
    [-1, 0], [1, 0],
    [-1, -1], [0, -1], [1, -1],
  ]);
  for (const { cell, x, y } of result) {
    assert.deepEqual(cell, { x, y });
    assert.ok(!Object.is(y, -0), 'no -0');
  }
});

test('neighbours with diagonals: false returns up, left, right, down', () => {
  assert.deepEqual(xy(createGrid({ size: 3 }).neighbours(1, 1, { diagonals: false })), [
    [1, 0], [0, 1], [2, 1], [1, 2],
  ]);
  assert.deepEqual(
    xy(createGrid({ size: 3, origin: 'center' }).neighbours(0, 0, { diagonals: false })),
    [[0, 1], [-1, 0], [1, 0], [0, -1]],
  );
});

test('neighbours leaves out cells beyond edges and corners', () => {
  const grid = createGrid({ width: 4, height: 3, origin: 'top-left' });
  assert.deepEqual(xy(grid.neighbours(0, 0)), [[1, 0], [0, 1], [1, 1]]);
  assert.deepEqual(xy(grid.neighbours(3, 2, { diagonals: false })), [[3, 1], [2, 2]]);
  assert.deepEqual(xy(grid.neighbours(1, 0)), [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);

  const centred = createGrid({ size: 3, origin: 'center' });
  assert.deepEqual(xy(centred.neighbours(1, 1)), [[0, 1], [0, 0], [1, 0]]);
  assert.deepEqual(xy(centred.neighbours(-1, -1)), [[-1, 0], [0, 0], [0, -1]]);
});

test('a 1x1 grid has no neighbours', () => {
  assert.deepEqual(createGrid({ size: 1 }).neighbours(0, 0), []);
});

test('neighbours reflects the current cell values', () => {
  const grid = createGrid({ size: 3, fill: 0 });
  grid.set(0, 0, 'changed');
  assert.equal(grid.neighbours(1, 1)[0].cell, 'changed');
});

test('neighbours throws for coordinates outside the grid', () => {
  const grid = createGrid({ size: 3, origin: 'center' });
  for (const [x, y] of [[2, 0], [0, -2], [0.5, 0]]) {
    assert.throws(() => grid.neighbours(x, y), RangeError, `(${x}, ${y})`);
  }
});

test('map can compute a new generation from neighbours', () => {
  // A vertical blinker in Game of Life becomes horizontal.
  const alive = new Set(['0,1', '0,0', '0,-1']);
  const grid = createGrid({ size: 5, origin: 'center', fill: (x, y) => alive.has(`${x},${y}`) });
  const next = grid.map((isAlive, x, y, g) => {
    const count = g.neighbours(x, y).filter((n) => n.cell).length;
    return count === 3 || (isAlive && count === 2);
  });
  const live = [];
  next.forEach((isAlive, x, y) => isAlive && live.push([x, y]));
  assert.deepEqual(live, [[-1, 0], [0, 0], [1, 0]]);
});
