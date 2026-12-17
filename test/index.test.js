import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, createCoordinateGrid, create2d, getCell, setCell } from '../src/index.js';

test('createGrid builds height rows of width cells, defaulting to null', () => {
  const grid = createGrid(3, 2);
  assert.deepEqual(grid, [
    [null, null, null],
    [null, null, null],
  ]);
});

test('createGrid fills with a static value', () => {
  assert.deepEqual(createGrid(2, 2, 0), [
    [0, 0],
    [0, 0],
  ]);
});

test('createGrid calls a fill function with (x, y)', () => {
  assert.deepEqual(createGrid(3, 2, (x, y) => `${x},${y}`), [
    ['0,0', '1,0', '2,0'],
    ['0,1', '1,1', '2,1'],
  ]);
});

test('rows are independent arrays', () => {
  const grid = createGrid(2, 2, 0);
  grid[0][0] = 1;
  assert.equal(grid[1][0], 0);
});

test('createGrid handles zero sizes', () => {
  assert.deepEqual(createGrid(0, 0), []);
  assert.deepEqual(createGrid(0, 2), [[], []]);
});

test('createGrid rejects invalid sizes', () => {
  assert.throws(() => createGrid(-1, 2), RangeError);
  assert.throws(() => createGrid(2, 1.5), RangeError);
  assert.throws(() => createGrid('3', 2), RangeError);
});

test('createCoordinateGrid stores each cell coordinates', () => {
  const grid = createCoordinateGrid(2, 2);
  assert.deepEqual(grid, [
    [{ x: 0, y: 0 }, { x: 1, y: 0 }],
    [{ x: 0, y: 1 }, { x: 1, y: 1 }],
  ]);
  assert.deepEqual(grid[1][0], { x: 0, y: 1 });
});

test('create2d defaults to a 3x3 grid centred on (0, 0)', () => {
  assert.deepEqual(create2d(), [
    [{ coords: { x: -1, y: 1 } }, { coords: { x: 0, y: 1 } }, { coords: { x: 1, y: 1 } }],
    [{ coords: { x: -1, y: 0 } }, { coords: { x: 0, y: 0 } }, { coords: { x: 1, y: 0 } }],
    [{ coords: { x: -1, y: -1 } }, { coords: { x: 0, y: -1 } }, { coords: { x: 1, y: -1 } }],
  ]);
});

test('create2d accepts a fill function of centred (x, y)', () => {
  assert.deepEqual(create2d(3, (x, y) => `${x},${y}`), [
    ['-1,1', '0,1', '1,1'],
    ['-1,0', '0,0', '1,0'],
    ['-1,-1', '0,-1', '1,-1'],
  ]);
});

test('create2d allows a 1x1 grid', () => {
  assert.deepEqual(create2d(1), [[{ coords: { x: 0, y: 0 } }]]);
});

test('create2d rejects even, non-integer and non-positive sizes', () => {
  for (const size of [0, -3, 2, 4, 3.5, '3']) {
    assert.throws(() => create2d(size), RangeError, `size ${size}`);
  }
  assert.throws(() => create2d(3, 'x'), TypeError);
});

test('getCell finds every cell by its centred coordinates', () => {
  const grid = create2d(5);
  for (let x = -2; x <= 2; x++) {
    for (let y = -2; y <= 2; y++) {
      assert.deepEqual(getCell(grid, x, y), { coords: { x, y } });
    }
  }
});

test('getCell returns undefined outside the grid', () => {
  const grid = create2d(3);
  for (const [x, y] of [[2, 0], [-2, 0], [0, 2], [0, -2], [0, -5], [0.5, 0], [NaN, 0]]) {
    assert.equal(getCell(grid, x, y), undefined, `(${x}, ${y})`);
  }
});

test('cells from getCell can be modified in place', () => {
  const grid = create2d(3);
  getCell(grid, 0, 0).test = 'my test';
  assert.deepEqual(getCell(grid, 0, 0), { coords: { x: 0, y: 0 }, test: 'my test' });
  assert.equal(grid[1][1].test, 'my test');
});

test('create2d grids are plain arrays', () => {
  const grid = create2d(3);
  assert.equal([...grid].length, 3);
  grid.push([]);
  assert.equal(grid.length, 4);
});

test('setCell replaces the cell at centred coordinates', () => {
  const grid = create2d(3, () => 0);
  assert.equal(setCell(grid, 1, 1, 'top right'), 'top right');
  setCell(grid, -1, -1, 'bottom left');
  assert.deepEqual(grid, [
    [0, 0, 'top right'],
    [0, 0, 0],
    ['bottom left', 0, 0],
  ]);
  assert.equal(getCell(grid, 1, 1), 'top right');
});

test('setCell throws outside the grid and leaves it unchanged', () => {
  const grid = create2d(3, () => 0);
  for (const [x, y] of [[2, 0], [-2, 0], [0, 2], [0, -2], [0.5, 0], [NaN, 0]]) {
    assert.throws(() => setCell(grid, x, y, 1), RangeError, `(${x}, ${y})`);
  }
  assert.deepEqual(grid, create2d(3, () => 0));
});
