// Tests for createGrid and options.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, Grid, coords } from '../src/index.js';

test('createGrid returns a Grid with cells defaulting to null', () => {
  const grid = createGrid({ width: 3, height: 2 });
  assert.ok(grid instanceof Grid);
  assert.equal(grid.width, 3);
  assert.equal(grid.height, 2);
  assert.equal(grid.origin, 'top-left');
  assert.deepEqual(grid.rows, [
    [null, null, null],
    [null, null, null],
  ]);
});

test('size makes a square grid, and height defaults to width', () => {
  assert.deepEqual(createGrid({ size: 2, fill: 0 }).rows, [
    [0, 0],
    [0, 0],
  ]);
  assert.deepEqual(createGrid({ width: 2, fill: 0 }).rows, [
    [0, 0],
    [0, 0],
  ]);
});

test('fill can be a static value', () => {
  assert.deepEqual(createGrid({ width: 2, height: 1, fill: 'a' }).rows, [['a', 'a']]);
});

test('rows are independent arrays', () => {
  const grid = createGrid({ size: 2, fill: 0 });
  grid.rows[0][0] = 1;
  assert.equal(grid.rows[1][0], 0);
});

test('a fill function gets top-left coordinates, y increasing downwards', () => {
  assert.deepEqual(createGrid({ width: 3, height: 2, fill: coords }).rows, [
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
    [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
  ]);
});

test('a fill function gets centred coordinates, y increasing upwards', () => {
  assert.deepEqual(createGrid({ size: 3, origin: 'center', fill: coords }).rows, [
    [{ x: -1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }],
    [{ x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 }],
  ]);
});

test('centred grids can be rectangular', () => {
  const grid = createGrid({ width: 5, height: 3, origin: 'center', fill: coords });
  assert.deepEqual(
    [grid.minX, grid.maxX, grid.minY, grid.maxY],
    [-2, 2, -1, 1],
  );
  assert.deepEqual(grid.rows[0][0], { x: -2, y: 1 });
  assert.deepEqual(grid.rows[2][4], { x: 2, y: -1 });
});

test('bounds of a top-left grid', () => {
  const grid = createGrid({ width: 4, height: 2 });
  assert.deepEqual([grid.minX, grid.maxX, grid.minY, grid.maxY], [0, 3, 0, 1]);
});

test('createGrid rejects bad sizes', () => {
  for (const options of [
    { width: 0 },
    { width: -1, height: 2 },
    { width: 2, height: 1.5 },
    { width: '3' },
    { size: 0 },
  ]) {
    assert.throws(() => createGrid(options), RangeError, JSON.stringify(options));
  }
});

test('createGrid rejects missing or conflicting sizes', () => {
  assert.throws(() => createGrid(), TypeError);
  assert.throws(() => createGrid({}), TypeError);
  assert.throws(() => createGrid({ height: 3 }), TypeError);
  assert.throws(() => createGrid({ size: 3, width: 3 }), TypeError);
  assert.throws(() => createGrid(3), TypeError);
});

test('createGrid rejects an unknown origin', () => {
  assert.throws(() => createGrid({ size: 3, origin: 'centre' }), RangeError);
});

test('an even centred grid puts (0, 0) just before the middle', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: coords });
  assert.deepEqual(grid.rows[1][1], { x: 0, y: 0 });
  assert.deepEqual([grid.minX, grid.maxX, grid.minY, grid.maxY], [-1, 2, -2, 1]);
  assert.deepEqual(grid.rows.map((row) => row.map(({ x, y }) => `${x},${y}`)), [
    ['-1,1', '0,1', '1,1', '2,1'],
    ['-1,0', '0,0', '1,0', '2,0'],
    ['-1,-1', '0,-1', '1,-1', '2,-1'],
    ['-1,-2', '0,-2', '1,-2', '2,-2'],
  ]);
});

test('centred grids can mix odd and even sides', () => {
  const grid = createGrid({ width: 3, height: 2, origin: 'center', fill: coords });
  assert.deepEqual([grid.minX, grid.maxX, grid.minY, grid.maxY], [-1, 1, -1, 0]);
  assert.deepEqual(grid.rows[0][1], { x: 0, y: 0 });

  const wide = createGrid({ width: 6, height: 5, origin: 'center', fill: coords });
  assert.deepEqual([wide.minX, wide.maxX, wide.minY, wide.maxY], [-2, 3, -2, 2]);
  assert.deepEqual(wide.rows[2][2], { x: 0, y: 0 });
});

test('set, forEach and neighbours work on an even centred grid', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: 0 });
  grid.set(0, 0, 'origin');
  grid.set(2, -2, 'bottom right');
  assert.equal(grid.rows[1][1], 'origin');
  assert.equal(grid.rows[3][3], 'bottom right');

  const visited = [];
  grid.forEach((_, x, y) => visited.push([x, y]));
  assert.equal(visited.length, 16);
  assert.deepEqual(visited[0], [-1, 1]);
  assert.deepEqual(visited[5], [0, 0]);
  assert.deepEqual(visited[15], [2, -2]);

  const around = grid.neighbours(2, -2).map(({ x, y }) => [x, y]);
  assert.deepEqual(around, [[1, -1], [2, -1], [1, -2]]);
});

test('a 2x2 centred grid has (0, 0) at the top left and no -0 bounds', () => {
  const grid = createGrid({ size: 2, origin: 'center', fill: coords });
  assert.deepEqual(grid.rows[0][0], { x: 0, y: 0 });
  assert.deepEqual([grid.minX, grid.maxX, grid.minY, grid.maxY], [0, 1, -1, 0]);
  assert.ok(!Object.is(grid.minX, -0));
  assert.doesNotThrow(() => createGrid({ size: 1, origin: 'center' }));
});

test('grid properties cannot be reassigned', () => {
  const grid = createGrid({ size: 3 });
  assert.throws(() => {
    grid.width = 10;
  }, TypeError);
});
