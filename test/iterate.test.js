// Tests for forEach, map and iteration.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, Grid, coords } from '../src/index.js';
import { board } from './helpers.js';

test('forEach visits every cell in reading order (top-left)', () => {
  const grid = createGrid({ width: 3, height: 2, fill: (x, y) => `${x},${y}` });
  const visited = [];
  grid.forEach((cell, x, y, g) => {
    assert.equal(cell, `${x},${y}`);
    assert.equal(g, grid);
    visited.push([x, y]);
  });
  assert.deepEqual(visited, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
});

test('forEach visits every cell in reading order (center)', () => {
  const grid = createGrid({ width: 3, height: 3, origin: 'center', fill: coords });
  const visited = [];
  grid.forEach((cell, x, y) => {
    assert.deepEqual(cell, { x, y });
    assert.ok(!Object.is(y, -0) && !Object.is(x, -0));
    visited.push([x, y]);
  });
  assert.deepEqual(visited, [
    [-1, 1], [0, 1], [1, 1],
    [-1, 0], [0, 0], [1, 0],
    [-1, -1], [0, -1], [1, -1],
  ]);
});

test('forEach sees cells changed by set, and can set cells itself', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 0 });
  grid.set(0, 0, 5);
  let total = 0;
  grid.forEach((cell) => {
    total += cell;
  });
  assert.equal(total, 5);

  grid.forEach((_, x, y, g) => g.set(x, y, x + y));
  assert.deepEqual(grid.rows, [
    [0, 1, 2],
    [-1, 0, 1],
    [-2, -1, 0],
  ]);
});

test('map returns a new grid of callback results with the same shape', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 0 });
  const distances = grid.map((cell, x, y) => cell + Math.abs(x) + Math.abs(y));
  assert.ok(distances instanceof Grid);
  assert.notEqual(distances, grid);
  assert.deepEqual(
    [distances.width, distances.height, distances.origin],
    [3, 3, 'center'],
  );
  assert.deepEqual(distances.rows, [
    [2, 1, 2],
    [1, 0, 1],
    [2, 1, 2],
  ]);
  assert.equal(distances.get(1, 1), 2);
});

test('map calls back in reading order with cell, x, y and the source grid', () => {
  const grid = createGrid({ width: 3, height: 2, fill: coords });
  const calls = [];
  grid.map((cell, x, y, source) => {
    assert.deepEqual(cell, { x, y });
    assert.equal(source, grid);
    calls.push([x, y]);
  });
  assert.deepEqual(calls, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
});

test('map leaves the original grid unchanged', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: 1 });
  const doubled = grid.map((cell) => cell * 2);
  doubled.set(0, 0, 99);
  assert.deepEqual(grid.rows, createGrid({ size: 4, origin: 'center', fill: 1 }).rows);
  assert.equal(doubled.rows[1][1], 99);
  assert.equal(doubled.rows[0][0], 2);
});

test('map keeps coordinates on even centred grids', () => {
  const grid = createGrid({ width: 4, height: 2, origin: 'center', fill: coords });
  const labels = grid.map((_, x, y) => `${x},${y}`);
  assert.deepEqual(labels.rows, [
    ['-1,0', '0,0', '1,0', '2,0'],
    ['-1,-1', '0,-1', '1,-1', '2,-1'],
  ]);
  assert.equal(labels.get(2, -1), '2,-1');
});

test('map can return functions as cell values', () => {
  const fn = () => 'hi';
  const grid = createGrid({ size: 1 }).map(() => fn);
  assert.equal(grid.get(0, 0), fn);
});

test('map rejects a missing callback', () => {
  assert.throws(() => createGrid({ size: 2 }).map(), TypeError);
});

test('for...of yields { cell, x, y } in reading order (top-left)', () => {
  const grid = createGrid({ width: 3, height: 2, fill: (x, y) => `${x},${y}` });
  const seen = [];
  for (const { cell, x, y } of grid) {
    assert.equal(cell, `${x},${y}`);
    seen.push([x, y]);
  }
  assert.deepEqual(seen, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
});

test('for...of uses centred coordinates, including even grids, without -0', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: coords });
  const seen = [];
  for (const { cell, x, y } of grid) {
    assert.deepEqual(cell, { x, y });
    assert.ok(!Object.is(x, -0) && !Object.is(y, -0));
    seen.push([x, y]);
  }
  assert.equal(seen.length, 16);
  assert.deepEqual(seen[0], [-1, 1]);
  assert.deepEqual(seen[5], [0, 0]);
  assert.deepEqual(seen[15], [2, -2]);
});

test('for...of can stop early with break', () => {
  let visited = 0;
  for (const { cell } of board()) {
    visited++;
    if (cell === '@') break;
  }
  assert.equal(visited, 6);
});

test('the grid works with spread, Array.from and destructuring', () => {
  const grid = createGrid({ size: 2, fill: 0 });
  assert.equal([...grid].length, 4);
  assert.deepEqual(Array.from(grid, ({ x, y }) => [x, y]), [[0, 0], [1, 0], [0, 1], [1, 1]]);
  const [first, second] = grid;
  assert.deepEqual(first, { cell: 0, x: 0, y: 0 });
  assert.deepEqual(second, { cell: 0, x: 1, y: 0 });
});

test('the iterator sees cells changed during the loop', () => {
  const grid = createGrid({ width: 3, height: 1, fill: 0 });
  const seen = [];
  for (const { cell, x, y } of grid) {
    seen.push(cell);
    if (x === 0) grid.set(2, y, 'changed');
  }
  assert.deepEqual(seen, [0, 0, 'changed']);
});

test('each loop gets a fresh iterator', () => {
  const grid = createGrid({ size: 2, fill: 1 });
  assert.equal([...grid].length, 4);
  assert.equal([...grid].length, 4);
});

test('forEach rejects a missing callback', () => {
  assert.throws(() => createGrid({ size: 2 }).forEach(), TypeError);
});
