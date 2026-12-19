// Tests for distance.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGrid, Grid, distance } from '../src/index.js';

test('distance measures manhattan distance by default', () => {
  assert.equal(distance({ x: 0, y: 0 }, { x: 3, y: 4 }), 7);
  assert.equal(distance({ x: 0, y: 0 }, { x: 3, y: 4 }, 'manhattan'), 7);
  assert.equal(distance({ x: -2, y: 5 }, { x: 1, y: -1 }), 9);
});

test('distance measures chebyshev and euclidean distance', () => {
  assert.equal(distance({ x: 0, y: 0 }, { x: 3, y: 4 }, 'chebyshev'), 4);
  assert.equal(distance({ x: 0, y: 0 }, { x: 3, y: 4 }, 'euclidean'), 5);
  assert.equal(distance({ x: 0, y: 0 }, { x: 1, y: 1 }, 'euclidean'), Math.SQRT2);
});

test('distance is zero for the same point and symmetric', () => {
  for (const metric of ['manhattan', 'chebyshev', 'euclidean']) {
    assert.equal(distance({ x: 2, y: -3 }, { x: 2, y: -3 }, metric), 0);
    assert.equal(
      distance({ x: -4, y: 1 }, { x: 3, y: -2 }, metric),
      distance({ x: 3, y: -2 }, { x: -4, y: 1 }, metric),
    );
  }
});

test('distance accepts find results and other objects with x and y', () => {
  const grid = Grid.fromString('@..\n..$');
  const me = grid.find((c) => c === '@');
  const goal = grid.find((c) => c === '$');
  assert.equal(distance(me, goal), 3);
  assert.equal(distance({ x: 0.5, y: 0, label: 'extra' }, { x: 2, y: 2 }), 3.5);
});

test('distance matches the length of paths through an open grid', () => {
  const grid = createGrid({ size: 7, origin: 'center' });
  const from = { x: -3, y: 2 };
  for (const to of [{ x: 3, y: -3 }, { x: 0, y: 0 }, { x: -3, y: -1 }, { x: 2, y: 3 }]) {
    assert.equal(grid.path(from, to).length - 1, distance(from, to));
    assert.equal(grid.path(from, to, { diagonals: true }).length - 1, distance(from, to, 'chebyshev'));
  }
});

test('distance can find the nearest matching cell', () => {
  const grid = Grid.fromString(`
    #....
    .....
    ...@.
    .....
    ....#
  `);
  const me = grid.find((c) => c === '@');
  const walls = grid.filter((c) => c === '#');
  walls.sort((a, b) => distance(me, a) - distance(me, b));
  assert.deepEqual(walls[0], { cell: '#', x: 4, y: 4 });
});

test('distance rejects bad points and unknown metrics', () => {
  const p = { x: 0, y: 0 };
  for (const bad of [null, undefined, 5, {}, { x: 1 }, { x: '1', y: 2 }, { x: NaN, y: 0 }, { x: Infinity, y: 0 }]) {
    assert.throws(() => distance(bad, p), TypeError, JSON.stringify(bad));
    assert.throws(() => distance(p, bad), TypeError, JSON.stringify(bad));
  }
  for (const metric of ['taxicab', 'MANHATTAN', 'toString', '', null]) {
    assert.throws(() => distance(p, p, metric), RangeError, String(metric));
  }
});
