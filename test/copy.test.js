// Tests for clone and equals.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, Grid, coords } from '../src/index.js';

test('clone copies the size, origin and cells into new rows', () => {
  const grid = Grid.fromString('abc\ndef', { origin: 'center' });
  const copy = grid.clone();
  assert.ok(copy instanceof Grid);
  assert.notEqual(copy, grid);
  assert.deepEqual([copy.width, copy.height, copy.origin], [3, 2, 'center']);
  assert.deepEqual(copy.rows, grid.rows);
  assert.ok(copy.rows.every((row, i) => row !== grid.rows[i]));
});

test('set on a clone does not affect the original, or the other way round', () => {
  const grid = createGrid({ size: 3, fill: 0 });
  const copy = grid.clone();
  copy.set(0, 0, 1);
  grid.set(2, 2, 2);
  assert.equal(grid.get(0, 0), 0);
  assert.equal(copy.get(2, 2), 0);
});

test('clone shares object cells by default', () => {
  const grid = createGrid({ size: 2, fill: coords });
  const copy = grid.clone();
  assert.equal(copy.get(0, 0), grid.get(0, 0));
  copy.get(0, 0).visited = true;
  assert.equal(grid.get(0, 0).visited, true);
});

test('clone with deep copies object cells', () => {
  const grid = createGrid({ size: 2, fill: (x, y) => ({ x, y, tags: ['a'], seen: new Date(0) }) });
  const copy = grid.clone({ deep: true });
  assert.deepEqual(copy.rows, grid.rows);
  assert.notEqual(copy.get(0, 0), grid.get(0, 0));
  copy.get(0, 0).tags.push('b');
  assert.deepEqual(grid.get(0, 0).tags, ['a']);
  assert.ok(copy.get(1, 1).seen instanceof Date);
});

test('clone with deep throws for function cells', () => {
  const grid = Grid.fromRows([[() => 1]]);
  assert.throws(() => grid.clone({ deep: true }));
  assert.doesNotThrow(() => grid.clone());
});

test('equals compares size, origin and every cell', () => {
  const grid = Grid.fromString('abc\ndef');
  assert.equal(grid.equals(grid), true);
  assert.equal(grid.equals(Grid.fromString('abc\ndef')), true);
  assert.equal(grid.equals(grid.clone()), true);
  assert.equal(grid.equals(Grid.fromString('abc\ndeX')), false);
  assert.equal(grid.equals(Grid.fromString('Xbc\ndef')), false);
  assert.equal(grid.equals(Grid.fromString('abc\ndef', { origin: 'center' })), false);
  assert.equal(grid.equals(Grid.fromString('ab\nde')), false);
  assert.equal(grid.equals(Grid.fromString('abc\ndef\nghi')), false);
  assert.equal(grid.equals(grid.transpose()), false);
});

test('equals returns false for things that are not grids', () => {
  const grid = Grid.fromString('ab');
  for (const other of [null, undefined, 'ab', [['a', 'b']], grid.toJSON(), { rows: grid.rows }]) {
    assert.equal(grid.equals(other), false);
  }
});

test('equals treats NaN as equal to NaN and compares objects by identity', () => {
  assert.equal(Grid.fromRows([[NaN, 1]]).equals(Grid.fromRows([[NaN, 1]])), true);
  assert.equal(Grid.fromRows([[0]]).equals(Grid.fromRows([['0']])), false);
  const a = createGrid({ size: 2, fill: coords });
  const b = createGrid({ size: 2, fill: coords });
  assert.equal(a.equals(b), false);
  assert.equal(a.equals(a.clone()), true);
});

test('equals accepts a compare function given (a, b, x, y)', () => {
  const a = createGrid({ size: 2, origin: 'center', fill: coords });
  const b = createGrid({ size: 2, origin: 'center', fill: coords });
  const calls = [];
  const same = a.equals(b, (cellA, cellB, x, y) => {
    calls.push([x, y]);
    return cellA.x === cellB.x && cellA.y === cellB.y;
  });
  assert.equal(same, true);
  assert.deepEqual(calls, [[0, 0], [1, 0], [0, -1], [1, -1]]);
  assert.equal(Grid.fromString('aB').equals(Grid.fromString('Ab'), (x, y) => x.toLowerCase() === y.toLowerCase()), true);
});

test('equals stops comparing at the first difference', () => {
  let calls = 0;
  Grid.fromString('abcd').equals(Grid.fromString('aXcd'), (x, y) => {
    calls++;
    return x === y;
  });
  assert.equal(calls, 2);
});

test('equals rejects a compare option that is not a function', () => {
  assert.throws(() => Grid.fromString('a').equals(Grid.fromString('a'), 'x'), TypeError);
});

test('clone and equals detect when a simulation stops changing', () => {
  // A 2x2 block is stable in Game of Life.
  let grid = Grid.fromString('....\n.##.\n.##.\n....').map((c) => c === '#');
  const step = (g) =>
    g.map((alive, x, y) => {
      const n = g.neighbours(x, y).filter((e) => e.cell).length;
      return n === 3 || (alive && n === 2);
    });
  const before = grid.clone();
  grid = step(grid);
  assert.equal(grid.equals(before), true);
});
