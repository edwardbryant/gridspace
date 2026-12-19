// Tests for reading and writing cells.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, coords } from '../src/index.js';

for (const [origin, width, height] of [
  ['top-left', 5, 3],
  ['center', 5, 3],
  ['center', 4, 4],
  ['center', 6, 3],
]) {
  test(`get finds every cell by its coordinates (${origin} ${width}x${height})`, () => {
    const grid = createGrid({ width, height, origin, fill: coords });
    for (let x = grid.minX; x <= grid.maxX; x++) {
      for (let y = grid.minY; y <= grid.maxY; y++) {
        assert.deepEqual(grid.get(x, y), { x, y });
      }
    }
  });

  test(`get and inBounds reject coordinates outside the grid (${origin} ${width}x${height})`, () => {
    const grid = createGrid({ width, height, origin, fill: coords });
    const outside = [
      [grid.minX - 1, 0],
      [grid.maxX + 1, 0],
      [0, grid.minY - 1],
      [0, grid.maxY + 1],
      [0, -50],
      [0.5, 0],
      [NaN, 0],
      ['0', 0],
    ];
    for (const [x, y] of outside) {
      assert.equal(grid.inBounds(x, y), false, `(${x}, ${y})`);
      assert.equal(grid.get(x, y), undefined, `(${x}, ${y})`);
    }
  });
}

test('set replaces cells on a top-left grid', () => {
  const grid = createGrid({ width: 3, height: 2, fill: 0 });
  assert.equal(grid.set(2, 1, 'bottom right'), 'bottom right');
  assert.deepEqual(grid.rows, [
    [0, 0, 0],
    [0, 0, 'bottom right'],
  ]);
});

test('set replaces cells on a centred grid', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 0 });
  grid.set(1, 1, 'top right');
  grid.set(-1, -1, 'bottom left');
  assert.deepEqual(grid.rows, [
    [0, 0, 'top right'],
    [0, 0, 0],
    ['bottom left', 0, 0],
  ]);
  assert.equal(grid.get(1, 1), 'top right');
});

test('set throws outside the grid and leaves it unchanged', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 0 });
  for (const [x, y] of [[2, 0], [-2, 0], [0, 2], [0, -2], [0.5, 0], [NaN, 0]]) {
    assert.throws(() => grid.set(x, y, 1), RangeError, `(${x}, ${y})`);
  }
  assert.deepEqual(grid.rows, createGrid({ size: 3, origin: 'center', fill: 0 }).rows);
});

test('cells from get can be modified in place', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: coords });
  grid.get(0, 0).visited = true;
  assert.deepEqual(grid.rows[1][1], { x: 0, y: 0, visited: true });
});
