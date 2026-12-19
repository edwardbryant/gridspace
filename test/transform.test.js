// Tests for rotate, flip and transpose.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, Grid, coords } from '../src/index.js';
import { text } from './helpers.js';

test('rotate turns a quarter turn clockwise by default', () => {
  const grid = Grid.fromString('abc\ndef');
  const turned = grid.rotate();
  assert.equal(text(turned), 'da/eb/fc');
  assert.deepEqual([turned.width, turned.height], [2, 3]);
});

test('rotate handles 180°, anticlockwise and full turns', () => {
  const grid = Grid.fromString('abc\ndef');
  assert.equal(text(grid.rotate(2)), 'fed/cba');
  assert.equal(text(grid.rotate(-1)), 'cf/be/ad');
  assert.equal(text(grid.rotate(3)), text(grid.rotate(-1)));
  assert.equal(text(grid.rotate(-2)), text(grid.rotate(2)));
  assert.equal(text(grid.rotate(0)), 'abc/def');
  assert.equal(text(grid.rotate(4)), 'abc/def');
  assert.equal(text(grid.rotate(5)), text(grid.rotate(1)));
});

test('four quarter turns get back to the start', () => {
  const grid = Grid.fromString('abcd\nefgh\nijkl');
  assert.equal(text(grid.rotate().rotate().rotate().rotate()), text(grid));
  assert.equal(text(grid.rotate().rotate(-1)), text(grid));
});

test('rotate rejects non-integer turns', () => {
  const grid = createGrid({ size: 2 });
  for (const turns of [0.5, NaN, '1', Infinity]) {
    assert.throws(() => grid.rotate(turns), RangeError, `${turns}`);
  }
});

test('flip mirrors horizontally and vertically', () => {
  const grid = Grid.fromString('abc\ndef');
  assert.equal(text(grid.flip('horizontal')), 'cba/fed');
  assert.equal(text(grid.flip('vertical')), 'def/abc');
  assert.equal(text(grid.flip('horizontal').flip('horizontal')), 'abc/def');
  assert.equal(text(grid.flip('horizontal').flip('vertical')), text(grid.rotate(2)));
});

test('flip requires a direction', () => {
  const grid = createGrid({ size: 2 });
  for (const direction of [undefined, 'sideways', 'x']) {
    assert.throws(() => grid.flip(direction), RangeError, `${direction}`);
  }
});

test('transpose swaps rows and columns', () => {
  const grid = Grid.fromString('abc\ndef');
  const swapped = grid.transpose();
  assert.equal(text(swapped), 'ad/be/cf');
  assert.deepEqual([swapped.width, swapped.height], [2, 3]);
  assert.equal(text(swapped.transpose()), 'abc/def');
  assert.equal(text(grid.transpose().flip('horizontal')), text(grid.rotate()));
});

test('transforms return new grids and leave the original unchanged', () => {
  const grid = Grid.fromString('abc\ndef');
  for (const result of [grid.rotate(), grid.rotate(0), grid.flip('horizontal'), grid.flip('vertical'), grid.transpose()]) {
    assert.ok(result instanceof Grid);
    assert.notEqual(result, grid);
    assert.ok(result.rows.every((row) => !grid.rows.includes(row)));
  }
  assert.equal(text(grid), 'abc/def');
  const copy = grid.rotate(0);
  copy.set(0, 0, 'z');
  assert.equal(grid.get(0, 0), 'a');
});

test('transforms keep the same cell objects rather than copying them', () => {
  const grid = createGrid({ size: 2, fill: coords });
  const turned = grid.rotate();
  assert.ok(turned.some((cell) => cell === grid.get(0, 0)));
});

test('transforms keep the origin; an odd centred grid keeps its middle at (0, 0)', () => {
  const grid = Grid.fromString('abc\ndef\nghi', { origin: 'center' });
  for (const result of [grid.rotate(), grid.rotate(2), grid.flip('horizontal'), grid.flip('vertical'), grid.transpose()]) {
    assert.equal(result.origin, 'center');
    assert.equal(result.get(0, 0), 'e');
  }
  const turned = grid.rotate();
  assert.equal(turned.get(-1, 1), 'g');
  assert.equal(turned.get(1, 1), 'a');
});

test('a non-square centred grid gets new bounds after rotating', () => {
  const grid = createGrid({ width: 5, height: 3, origin: 'center', fill: coords });
  const turned = grid.rotate();
  assert.deepEqual([turned.minX, turned.maxX, turned.minY, turned.maxY], [-1, 1, -2, 2]);
  assert.deepEqual(turned.get(0, 0), { x: 0, y: 0 });
});

test('rotating an even centred grid places (0, 0) by the usual rule', () => {
  const grid = Grid.fromString('ab\ncd', { origin: 'center' });
  assert.equal(grid.get(0, 0), 'a');
  assert.equal(grid.rotate().get(0, 0), 'c');
});
