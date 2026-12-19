// Tests for floodFill and path.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, Grid } from '../src/index.js';
import { maze, open, xy } from './helpers.js';

test('floodFill returns the connected area of equal cells in reading order', () => {
  const grid = Grid.fromString(`
    aab
    abb
    bba
  `);
  const area = grid.floodFill(0, 0);
  assert.deepEqual(xy(area), [[0, 0], [1, 0], [0, 1]]);
  assert.ok(area.every(({ cell }) => cell === 'a'));
  assert.deepEqual(xy(grid.floodFill(2, 0)), [[2, 0], [1, 1], [2, 1], [0, 2], [1, 2]]);
  assert.deepEqual(xy(grid.floodFill(2, 2)), [[2, 2]]);
});

test('floodFill with diagonals joins cells that touch at corners', () => {
  const grid = Grid.fromString(`
    a.a
    .a.
    a.a
  `);
  assert.equal(grid.floodFill(1, 1).length, 1);
  assert.equal(grid.floodFill(1, 1, { diagonals: true }).length, 5);
});

test('floodFill uses a match function given (cell, x, y, grid)', () => {
  const grid = maze();
  assert.equal(grid.floodFill(1, 1, { match: open }).length, 15);
  assert.equal(grid.floodFill(0, 0).length, 30);
  const seen = [];
  grid.floodFill(1, 1, {
    match: (cell, x, y, g) => {
      seen.push(g === grid && grid.get(x, y) === cell);
      return open(cell);
    },
  });
  assert.ok(seen.length > 0 && seen.every(Boolean));
});

test('floodFill returns an empty array when the start does not match', () => {
  assert.deepEqual(maze().floodFill(0, 0, { match: open }), []);
});

test('floodFill does not change the grid and can be used to paint', () => {
  const grid = Grid.fromString('aab\nabb');
  const area = grid.floodFill(0, 0);
  assert.deepEqual(grid.rows, Grid.fromString('aab\nabb').rows);
  for (const { x, y } of area) grid.set(x, y, 'z');
  assert.deepEqual(grid.rows, Grid.fromString('zzb\nzbb').rows);
});

test('floodFill treats NaN cells as equal to each other', () => {
  const grid = Grid.fromRows([[NaN, NaN, 1]]);
  assert.equal(grid.floodFill(0, 0).length, 2);
});

test('floodFill uses centred coordinates', () => {
  const grid = Grid.fromString('.#.\n.#.\n...', { origin: 'center' });
  assert.deepEqual(xy(grid.floodFill(0, 1)), [[0, 1], [0, 0]]);
  assert.equal(grid.floodFill(-1, 1).length, 7);
});

test('floodFill rejects a start outside the grid or a bad match option', () => {
  assert.throws(() => maze().floodFill(20, 0), RangeError);
  assert.throws(() => maze().floodFill(0, 0, { match: 'x' }), TypeError);
});

test('path finds a shortest route through a maze, including both ends', () => {
  const grid = maze();
  const route = grid.path(grid.find((c) => c === '@'), grid.find((c) => c === '$'), {
    passable: open,
  });
  assert.equal(route.length, 13);
  assert.deepEqual(route[0], { cell: '@', x: 1, y: 1 });
  assert.deepEqual(route.at(-1), { cell: '$', x: 7, y: 3 });
  for (let i = 1; i < route.length; i++) {
    const step = Math.abs(route[i].x - route[i - 1].x) + Math.abs(route[i].y - route[i - 1].y);
    assert.equal(step, 1, 'each step moves to an orthogonal neighbour');
    assert.ok(open(route[i].cell));
  }
});

test('path allows every cell by default', () => {
  const grid = createGrid({ width: 5, height: 1 });
  assert.equal(grid.path({ x: 0, y: 0 }, { x: 4, y: 0 }).length, 5);
});

test('path with diagonals takes diagonal steps but does not cut corners', () => {
  const empty = createGrid({ size: 4, fill: '.' });
  assert.equal(empty.path({ x: 0, y: 0 }, { x: 3, y: 3 }).length, 7);
  assert.equal(empty.path({ x: 0, y: 0 }, { x: 3, y: 3 }, { diagonals: true }).length, 4);

  const corner = Grid.fromString(`
    .#
    #.
  `);
  assert.equal(corner.path({ x: 0, y: 0 }, { x: 1, y: 1 }, { passable: open, diagonals: true }), undefined);

  const halfBlocked = Grid.fromString(`
    ..
    #.
  `);
  const route = halfBlocked.path({ x: 0, y: 0 }, { x: 1, y: 1 }, { passable: open, diagonals: true });
  assert.deepEqual(xy(route), [[0, 0], [1, 0], [1, 1]]);
});

test('path returns undefined when the end is unreachable or blocked', () => {
  const walled = Grid.fromString(`
    .#.
    .#.
  `);
  assert.equal(walled.path({ x: 0, y: 0 }, { x: 2, y: 0 }, { passable: open }), undefined);
  assert.equal(walled.path({ x: 0, y: 0 }, { x: 1, y: 0 }, { passable: open }), undefined);
});

test('path never checks the start cell', () => {
  const grid = Grid.fromString('#..');
  const route = grid.path({ x: 0, y: 0 }, { x: 2, y: 0 }, { passable: open });
  assert.deepEqual(xy(route), [[0, 0], [1, 0], [2, 0]]);
});

test('path from a cell to itself is just that cell', () => {
  const grid = Grid.fromString('#');
  assert.deepEqual(grid.path({ x: 0, y: 0 }, { x: 0, y: 0 }, { passable: open }), [
    { cell: '#', x: 0, y: 0 },
  ]);
});

test('path uses centred coordinates', () => {
  const grid = Grid.fromString(
    `
    ...
    ##.
    ...
  `,
    { origin: 'center' },
  );
  const route = grid.path({ x: -1, y: 1 }, { x: -1, y: -1 }, { passable: open });
  assert.deepEqual(xy(route), [[-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]]);
});

test('path calls passable once per cell at most', () => {
  const grid = createGrid({ size: 10, fill: '.' });
  const calls = new Map();
  grid.path({ x: 0, y: 0 }, { x: 9, y: 9 }, {
    diagonals: true,
    passable: (cell, x, y) => {
      const key = `${x},${y}`;
      calls.set(key, (calls.get(key) ?? 0) + 1);
      return true;
    },
  });
  assert.ok([...calls.values()].every((n) => n === 1));
});

test('path rejects bad arguments', () => {
  const grid = maze();
  assert.throws(() => grid.path({ x: 0, y: 0 }, { x: 50, y: 0 }), RangeError);
  assert.throws(() => grid.path({ x: -1, y: 0 }, { x: 1, y: 1 }), RangeError);
  assert.throws(() => grid.path(undefined, { x: 1, y: 1 }), TypeError);
  assert.throws(() => grid.path({ x: 1, y: 1 }, { x: 1, y: 2 }, { passable: 'no' }), TypeError);
});

test('path handles a large open grid quickly', () => {
  const grid = createGrid({ size: 301, origin: 'center', fill: 0 });
  const started = performance.now();
  const route = grid.path({ x: -150, y: 150 }, { x: 150, y: -150 });
  assert.equal(route.length, 601);
  assert.ok(performance.now() - started < 1000);
});
