// Tests for row, column and line.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, Grid, coords } from '../src/index.js';
import { xy } from './helpers.js';

test('row returns a row left to right', () => {
  const grid = Grid.fromString('abc\ndef');
  assert.deepEqual(grid.row(1), [
    { cell: 'd', x: 0, y: 1 },
    { cell: 'e', x: 1, y: 1 },
    { cell: 'f', x: 2, y: 1 },
  ]);
});

test('column returns a column top to bottom', () => {
  const grid = Grid.fromString('abc\ndef');
  assert.deepEqual(grid.column(2), [
    { cell: 'c', x: 2, y: 0 },
    { cell: 'f', x: 2, y: 1 },
  ]);
});

test('row and column use centred coordinates, top first', () => {
  const grid = Grid.fromString('abcd\nefgh\nijkl\nmnop', { origin: 'center' });
  assert.deepEqual(grid.row(0).map(({ cell }) => cell).join(''), 'efgh');
  assert.deepEqual(grid.row(-2).map(({ cell }) => cell).join(''), 'mnop');
  assert.deepEqual(xy(grid.row(1)), [[-1, 1], [0, 1], [1, 1], [2, 1]]);
  assert.deepEqual(grid.column(0).map(({ cell }) => cell).join(''), 'bfjn');
  assert.deepEqual(xy(grid.column(2)), [[2, 1], [2, 0], [2, -1], [2, -2]]);
});

test('row and column reject positions outside the grid', () => {
  const grid = createGrid({ size: 3, origin: 'center' });
  for (const bad of [2, -2, 0.5, NaN, '0']) {
    assert.throws(() => grid.row(bad), RangeError, `row ${bad}`);
    assert.throws(() => grid.column(bad), RangeError, `column ${bad}`);
  }
});

test('row and column make win checks easy', () => {
  const board = Grid.fromString(`
    xox
    xo.
    xxo
  `);
  const wins = (entries) => entries.every(({ cell }) => cell === entries[0].cell && cell !== '.');
  assert.equal(wins(board.column(0)), true);
  assert.equal(wins(board.column(1)), false);
  assert.equal(wins(board.row(0)), false);
  assert.equal(wins(board.line({ x: 0, y: 0 }, { x: 2, y: 2 })), false);
});

test('line covers horizontal, vertical and diagonal lines in order from the start', () => {
  const grid = createGrid({ size: 5 });
  assert.deepEqual(xy(grid.line({ x: 0, y: 2 }, { x: 4, y: 2 })), [[0, 2], [1, 2], [2, 2], [3, 2], [4, 2]]);
  assert.deepEqual(xy(grid.line({ x: 1, y: 4 }, { x: 1, y: 1 })), [[1, 4], [1, 3], [1, 2], [1, 1]]);
  assert.deepEqual(xy(grid.line({ x: 4, y: 0 }, { x: 0, y: 4 })), [[4, 0], [3, 1], [2, 2], [1, 3], [0, 4]]);
  assert.deepEqual(xy(grid.line({ x: 2, y: 2 }, { x: 2, y: 2 })), [[2, 2]]);
});

test('line at any angle has no gaps and moves one cell per step', () => {
  const grid = createGrid({ width: 9, height: 5 });
  for (const to of [{ x: 8, y: 3 }, { x: 3, y: 4 }, { x: 8, y: 1 }, { x: 1, y: 4 }]) {
    const entries = grid.line({ x: 0, y: 0 }, to);
    assert.deepEqual(xy([entries[0], entries.at(-1)]), [[0, 0], [to.x, to.y]]);
    assert.equal(entries.length, Math.max(to.x, to.y) + 1);
    for (let i = 1; i < entries.length; i++) {
      const dx = Math.abs(entries[i].x - entries[i - 1].x);
      const dy = Math.abs(entries[i].y - entries[i - 1].y);
      assert.ok(dx <= 1 && dy <= 1 && dx + dy > 0);
    }
  }
});

test('line gives the same cells in reverse when the ends are swapped', () => {
  const grid = createGrid({ width: 9, height: 7, origin: 'center' });
  const ends = [[-4, -3], [4, 3], [-4, 3], [4, -1], [0, 3], [-2, -3], [3, 0]];
  for (const [ax, ay] of ends) {
    for (const [bx, by] of ends) {
      const forward = xy(grid.line({ x: ax, y: ay }, { x: bx, y: by }));
      const backward = xy(grid.line({ x: bx, y: by }, { x: ax, y: ay }));
      assert.deepEqual(forward, backward.reverse(), `(${ax}, ${ay}) to (${bx}, ${by})`);
    }
  }
});

test('line works on centred grids and returns current cell values', () => {
  const grid = createGrid({ size: 5, origin: 'center', fill: coords });
  const entries = grid.line({ x: -2, y: 2 }, { x: 2, y: -2 });
  assert.deepEqual(xy(entries), [[-2, 2], [-1, 1], [0, 0], [1, -1], [2, -2]]);
  for (const { cell, x, y } of entries) assert.deepEqual(cell, { x, y });
});

test('line accepts find results and can check line of sight', () => {
  const grid = Grid.fromString(`
    @....
    ..#..
    ....$
  `);
  const sees = (from, to) =>
    grid.line(from, to).slice(1, -1).every(({ cell }) => cell !== '#');
  const me = grid.find((c) => c === '@');
  assert.equal(sees(me, grid.find((c) => c === '$')), false);
  assert.equal(sees(me, { x: 4, y: 0 }), true);
});

test('line rejects ends outside the grid', () => {
  const grid = createGrid({ size: 3 });
  assert.throws(() => grid.line({ x: 0, y: 0 }, { x: 3, y: 0 }), RangeError);
  assert.throws(() => grid.line({ x: 0, y: 0.5 }, { x: 1, y: 0 }), RangeError);
  assert.throws(() => grid.line(null, { x: 1, y: 0 }), TypeError);
});
