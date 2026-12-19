// Tests for fromRows, fromString and toJSON.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, Grid, coords } from '../src/index.js';

test('fromRows builds a grid from an array of rows', () => {
  const grid = Grid.fromRows([
    [1, 2, 3],
    [4, 5, 6],
  ]);
  assert.ok(grid instanceof Grid);
  assert.deepEqual([grid.width, grid.height, grid.origin], [3, 2, 'top-left']);
  assert.equal(grid.get(2, 1), 6);
});

test('fromRows accepts an origin', () => {
  const grid = Grid.fromRows(
    [
      ['a', 'b', 'c'],
      ['d', 'e', 'f'],
      ['g', 'h', 'i'],
    ],
    { origin: 'center' },
  );
  assert.equal(grid.get(0, 0), 'e');
  assert.equal(grid.get(-1, 1), 'a');
  assert.equal(grid.get(1, -1), 'i');
});

test('fromRows copies the cells, and keeps function values as they are', () => {
  const fn = () => 'hi';
  const rows = [[1, fn]];
  const grid = Grid.fromRows(rows);
  rows[0][0] = 'changed';
  rows.push([3, 4]);
  assert.equal(grid.get(0, 0), 1);
  assert.equal(grid.get(1, 0), fn);
  assert.equal(grid.height, 1);
  assert.notEqual(grid.rows[0], rows[0]);
});

test('fromRows rejects bad input', () => {
  assert.throws(() => Grid.fromRows('abc'), TypeError);
  assert.throws(() => Grid.fromRows([1, 2]), TypeError);
  assert.throws(() => Grid.fromRows([]), RangeError);
  assert.throws(() => Grid.fromRows([[]]), RangeError);
  assert.throws(() => Grid.fromRows([[1, 2], [3]]), /row 0 has 2 cells but row 1 has 1/);
  assert.throws(() => Grid.fromRows([[1]], { origin: 'middle' }), RangeError);
});

test('fromString makes one cell per character and removes indentation', () => {
  const level = Grid.fromString(`
    #####
    #.@.#
    #####
  `);
  assert.deepEqual([level.width, level.height], [5, 3]);
  assert.deepEqual(level.find((cell) => cell === '@'), { cell: '@', x: 2, y: 1 });
  assert.equal(level.count((cell) => cell === '#'), 12);
});

test('fromString keeps spaces inside rows and handles Windows line endings', () => {
  const grid = Grid.fromString('# #\r\n   \r\n###');
  assert.deepEqual(grid.rows, [
    ['#', ' ', '#'],
    [' ', ' ', ' '],
    ['#', '#', '#'],
  ]);
});

test('fromString keeps emoji as single cells', () => {
  assert.deepEqual(Grid.fromString('🌲🏠🌲').rows, [['🌲', '🏠', '🌲']]);
});

test('fromString drops all-space rows at the edges as blank lines', () => {
  assert.deepEqual(Grid.fromString('   \n#.#\n   ').rows, [['#', '.', '#']]);
});

test('fromString accepts an origin', () => {
  const grid = Grid.fromString('abc\ndef\nghi', { origin: 'center' });
  assert.equal(grid.get(0, 0), 'e');
  assert.equal(grid.get(1, 1), 'c');
});

test('fromString splits lines with a separator', () => {
  assert.deepEqual(Grid.fromString('10,20,30\n40,50,60', { separator: ',' }).rows, [
    ['10', '20', '30'],
    ['40', '50', '60'],
  ]);
  assert.deepEqual(Grid.fromString('  1   2  3\n  4 5     6  ', { separator: /\s+/ }).rows, [
    ['1', '2', '3'],
    ['4', '5', '6'],
  ]);
});

test('fromString turns text into values with a cell function given (text, x, y)', () => {
  const calls = [];
  const grid = Grid.fromString('#.\n.#', {
    origin: 'center',
    cell: (text, x, y) => {
      calls.push([text, x, y]);
      return { wall: text === '#' };
    },
  });
  assert.deepEqual(grid.get(0, 0), { wall: true });
  assert.deepEqual(grid.get(1, 0), { wall: false });
  assert.deepEqual(calls, [['#', 0, 0], ['.', 1, 0], ['.', 0, -1], ['#', 1, -1]]);
  assert.deepEqual(Grid.fromString('1 2', { separator: ' ', cell: Number }).rows, [[1, 2]]);
});

test('fromString rejects empty text, ragged rows and bad options', () => {
  assert.throws(() => Grid.fromString(''), RangeError);
  assert.throws(() => Grid.fromString('  \n \n'), RangeError);
  assert.throws(() => Grid.fromString('###\n##'), /row 0 has 3 cells but row 1 has 2/);
  assert.throws(() => Grid.fromString('##\n\n##'), RangeError);
  assert.throws(() => Grid.fromString(42), TypeError);
  assert.throws(() => Grid.fromString('#', { cell: 'x' }), TypeError);
});

test('toJSON gives width, height, origin and a copy of the rows', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 0 });
  grid.set(0, 0, 5);
  const data = grid.toJSON();
  assert.deepEqual(data, {
    width: 3,
    height: 3,
    origin: 'center',
    rows: [
      [0, 0, 0],
      [0, 5, 0],
      [0, 0, 0],
    ],
  });
  data.rows[1][1] = 'changed';
  assert.equal(grid.get(0, 0), 5);
});

test('a grid round-trips through JSON.stringify and fromRows', () => {
  const grid = createGrid({ width: 4, height: 2, origin: 'center', fill: coords });
  grid.get(0, 0).visited = true;
  const data = JSON.parse(JSON.stringify(grid));
  const restored = Grid.fromRows(data.rows, { origin: data.origin });
  assert.deepEqual(restored.rows, grid.rows);
  assert.deepEqual(restored.toJSON(), grid.toJSON());
  assert.deepEqual(restored.get(0, 0), { x: 0, y: 0, visited: true });
});

test('a grid round-trips through render-free text with fromString', () => {
  const grid = Grid.fromString('ab\ncd');
  const text = grid.rows.map((row) => row.join('')).join('\n');
  assert.deepEqual(Grid.fromString(text).rows, grid.rows);
});
