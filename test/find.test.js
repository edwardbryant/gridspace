// Tests for find, filter, some and count.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, coords } from '../src/index.js';
import { board } from './helpers.js';

test('find returns the first match in reading order with its coordinates', () => {
  assert.deepEqual(board().find((cell) => cell === '@'), { cell: '@', x: 0, y: 0 });
  assert.deepEqual(board().find((cell) => cell === '#'), { cell: '#', x: 1, y: 1 });
});

test('find returns undefined when nothing matches', () => {
  assert.equal(board().find((cell) => cell === 'missing'), undefined);
});

test('find can find a falsy cell value', () => {
  const grid = createGrid({ size: 2, fill: 1 });
  grid.set(1, 1, 0);
  assert.deepEqual(grid.find((cell) => cell === 0), { cell: 0, x: 1, y: 1 });
});

test('find and some stop at the first match', () => {
  let calls = 0;
  board().find(() => ++calls === 3);
  assert.equal(calls, 3);
  calls = 0;
  assert.equal(board().some(() => ++calls === 2), true);
  assert.equal(calls, 2);
});

test('filter returns every match in reading order', () => {
  assert.deepEqual(board().filter((cell) => cell === '#'), [
    { cell: '#', x: 1, y: 1 },
    { cell: '#', x: -1, y: -1 },
    { cell: '#', x: 2, y: -2 },
  ]);
  assert.deepEqual(board().filter(() => false), []);
});

test('some reports whether any cell matches', () => {
  assert.equal(board().some((cell) => cell === '@'), true);
  assert.equal(board().some((cell) => cell === 'missing'), false);
  assert.equal(board().some(() => 'truthy'), true);
});

test('count counts matching cells', () => {
  assert.equal(board().count((cell) => cell === '#'), 3);
  assert.equal(board().count((cell) => cell === '.'), 12);
  assert.equal(board().count(() => false), 0);
});

test('search predicates get (cell, x, y, grid)', () => {
  const grid = createGrid({ width: 3, height: 2, origin: 'center', fill: coords });
  for (const method of ['find', 'filter', 'some', 'count']) {
    const seen = [];
    grid[method]((cell, x, y, g) => {
      assert.deepEqual(cell, { x, y });
      assert.equal(g, grid);
      seen.push([x, y]);
      return false;
    });
    assert.deepEqual(seen, [[-1, 0], [0, 0], [1, 0], [-1, -1], [0, -1], [1, -1]], method);
  }
});

test('search methods can use coordinates and neighbours', () => {
  const walls = board();
  const nextToWall = walls.filter(
    (cell, x, y, g) => cell === '.' && g.neighbours(x, y, { diagonals: false }).some((n) => n.cell === '#'),
  );
  assert.equal(nextToWall.length, 8);
  // x runs -1..2 and y runs -2..1, so x === y at (-1, -1), (0, 0) and (1, 1).
  assert.equal(walls.count((_, x, y) => x === y), 3);
});

test('search methods reject a missing predicate', () => {
  for (const method of ['find', 'filter', 'some', 'count']) {
    assert.throws(() => board()[method](), TypeError, method);
  }
});
