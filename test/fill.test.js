// Tests for fill and fillRect.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid } from '../src/index.js';
import { text } from './helpers.js';

test('fill sets every cell to a value and returns the grid', () => {
  const grid = createGrid({ width: 3, height: 2, fill: 0 });
  assert.equal(grid.fill('.'), grid);
  assert.equal(text(grid), '.../...');
});

test('fill with a function gets (x, y, cell, grid) in reading order', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 10 });
  const calls = [];
  grid.fill((x, y, cell, g) => {
    calls.push([x, y]);
    assert.equal(g, grid);
    return cell + x + y;
  });
  assert.deepEqual(calls, [[-1, 1], [0, 1], [1, 1], [-1, 0], [0, 0], [1, 0], [-1, -1], [0, -1], [1, -1]]);
  assert.deepEqual(grid.rows, [
    [10, 11, 12],
    [9, 10, 11],
    [8, 9, 10],
  ]);
});

test('fill with a function writes each cell before working out the next', () => {
  const grid = createGrid({ width: 4, height: 1, fill: 1 });
  grid.fill((x, y, cell, g) => (x === 0 ? cell : g.get(x - 1, y) + cell));
  assert.deepEqual(grid.rows, [[1, 2, 3, 4]]);
});

test('fill keeps the same rows, so earlier references stay valid', () => {
  const grid = createGrid({ size: 2, fill: 0 });
  const firstRow = grid.rows[0];
  grid.fill(1);
  assert.equal(grid.rows[0], firstRow);
  assert.deepEqual(firstRow, [1, 1]);
});

test('fillRect fills an inclusive rectangle with corners in any order', () => {
  const corners = [
    [{ x: 1, y: 1 }, { x: 3, y: 2 }],
    [{ x: 3, y: 2 }, { x: 1, y: 1 }],
    [{ x: 1, y: 2 }, { x: 3, y: 1 }],
    [{ x: 3, y: 1 }, { x: 1, y: 2 }],
  ];
  for (const [from, to] of corners) {
    const grid = createGrid({ width: 5, height: 4, fill: '.' });
    assert.equal(grid.fillRect(from, to, '#'), grid);
    assert.equal(text(grid), '...../.###./.###./.....', JSON.stringify([from, to]));
  }
});

test('fillRect can fill a single cell, a row or a column', () => {
  const grid = createGrid({ size: 3, fill: '.' });
  grid.fillRect({ x: 1, y: 1 }, { x: 1, y: 1 }, 'o');
  assert.equal(text(grid), '.../.o./...');
  grid.fillRect({ x: 0, y: 0 }, { x: 2, y: 0 }, '-');
  grid.fillRect({ x: 2, y: 0 }, { x: 2, y: 2 }, '|');
  assert.equal(text(grid), '--|/.o|/..|');
});

test('fillRect works on centred grids, top row first', () => {
  const grid = createGrid({ width: 5, height: 4, origin: 'center', fill: '.' });
  // x runs -2..2, y runs -2..1.
  const calls = [];
  grid.fillRect({ x: -1, y: -2 }, { x: 0, y: 0 }, (x, y) => {
    calls.push([x, y]);
    return '#';
  });
  assert.deepEqual(calls, [[-1, 0], [0, 0], [-1, -1], [0, -1], [-1, -2], [0, -2]]);
  assert.equal(text(grid), '...../.##../.##../.##..');
});

test('fillRect with a function gets the current cell', () => {
  const grid = createGrid({ size: 3, fill: (x, y) => x + y });
  grid.fillRect({ x: 0, y: 0 }, { x: 1, y: 1 }, (x, y, cell) => cell * 10);
  assert.deepEqual(grid.rows, [
    [0, 10, 2],
    [10, 20, 3],
    [2, 3, 4],
  ]);
});

test('fill and fillRect can be chained to draw a room', () => {
  const grid = createGrid({ width: 7, height: 5 })
    .fill(' ')
    .fillRect({ x: 0, y: 0 }, { x: 6, y: 4 }, '#')
    .fillRect({ x: 1, y: 1 }, { x: 5, y: 3 }, '.');
  assert.equal(grid.count((c) => c === '#'), 20);
  assert.equal(grid.count((c) => c === '.'), 15);
});

test('fillRect rejects corners outside the grid and leaves the grid unchanged', () => {
  const grid = createGrid({ size: 3, fill: '.' });
  assert.throws(() => grid.fillRect({ x: 0, y: 0 }, { x: 3, y: 1 }, '#'), RangeError);
  assert.throws(() => grid.fillRect({ x: -1, y: 0 }, { x: 1, y: 1 }, '#'), RangeError);
  assert.throws(() => grid.fillRect({ x: 0.5, y: 0 }, { x: 1, y: 1 }, '#'), RangeError);
  assert.throws(() => grid.fillRect(null, { x: 1, y: 1 }, '#'), TypeError);
  assert.equal(grid.count((c) => c !== '.'), 0);
});
