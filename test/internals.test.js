// Tests for the internal helper modules, used directly rather than through Grid.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { linePoints } from '../src/geometry.js';
import { floodFillIndexes, shortestPathIndexes } from '../src/search.js';
import { defaultCellText, textToRows } from '../src/text.js';
import { copyRows, flipRows, rotateRows, transposeRows } from '../src/transform.js';
import { assertPoints, resolveOptions, sameValue } from '../src/validate.js';

const rows = [
  ['a', 'b', 'c'],
  ['d', 'e', 'f'],
];

test('transform helpers return new rows and share the cells', () => {
  assert.deepEqual(rotateRows(rows, 1), [['d', 'a'], ['e', 'b'], ['f', 'c']]);
  assert.deepEqual(rotateRows(rows, -1), [['c', 'f'], ['b', 'e'], ['a', 'd']]);
  assert.deepEqual(flipRows(rows, 'vertical'), [['d', 'e', 'f'], ['a', 'b', 'c']]);
  assert.deepEqual(transposeRows(rows), [['a', 'd'], ['b', 'e'], ['c', 'f']]);
  const copy = copyRows(rows);
  assert.deepEqual(copy, rows);
  assert.notEqual(copy[0], rows[0]);
  assert.deepEqual(rows, [['a', 'b', 'c'], ['d', 'e', 'f']], 'input unchanged');
});

test('linePoints draws gap-free, symmetric lines between points', () => {
  assert.deepEqual(linePoints({ x: 0, y: 0 }, { x: 3, y: 1 }), [
    { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 1 }, { x: 3, y: 1 },
  ]);
  assert.deepEqual(
    linePoints({ x: 3, y: 1 }, { x: 0, y: 0 }),
    linePoints({ x: 0, y: 0 }, { x: 3, y: 1 }).reverse(),
  );
  assert.deepEqual(linePoints({ x: -2, y: 5 }, { x: -2, y: 5 }), [{ x: -2, y: 5 }]);
});

// A 3x3 grid of flat indexes:  0 1 2
//                              3 4 5
//                              6 7 8
const step = (index, right, down) => {
  const col = (index % 3) + right;
  const row = Math.floor(index / 3) + down;
  return col < 0 || col > 2 || row < 0 || row > 2 ? -1 : row * 3 + col;
};

test('floodFillIndexes returns connected indexes in ascending order', () => {
  const open = new Set([0, 1, 4, 6, 8]);
  const accepts = (index) => open.has(index);
  // 4 reaches 1 directly above it, and 0 to the left of 1.
  assert.deepEqual(floodFillIndexes({ start: 4, size: 9, step, diagonals: false, accepts }), [0, 1, 4]);
  assert.deepEqual(floodFillIndexes({ start: 4, size: 9, step, diagonals: true, accepts }), [0, 1, 4, 6, 8]);
  assert.deepEqual(floodFillIndexes({ start: 2, size: 9, step, diagonals: false, accepts }), []);
});

test('shortestPathIndexes finds routes, avoids corner cutting and caches canEnter', () => {
  const calls = new Map();
  const blocked = new Set([1, 3]);
  const canEnter = (index) => {
    calls.set(index, (calls.get(index) ?? 0) + 1);
    return !blocked.has(index);
  };
  // 0 is boxed in by 1 and 3, and can't slip diagonally to 4.
  assert.equal(shortestPathIndexes({ start: 0, goal: 8, size: 9, step, diagonals: true, canEnter }), undefined);
  assert.ok([...calls.values()].every((n) => n === 1));
  assert.deepEqual(
    shortestPathIndexes({ start: 2, goal: 6, size: 9, step, diagonals: true, canEnter: () => true }),
    [2, 4, 6],
  );
  assert.deepEqual(
    shortestPathIndexes({ start: 5, goal: 5, size: 9, step, diagonals: false, canEnter: () => false }),
    [5],
  );
});

test('textToRows trims edges and indentation, and splits by separator', () => {
  assert.deepEqual(textToRows('\n    ab\n    cd\n  '), [['a', 'b'], ['c', 'd']]);
  assert.deepEqual(textToRows(' 1, 2 \n3,4', ','), [['1', ' 2'], ['3', '4']]);
  assert.deepEqual(textToRows('ab\nc'), [['a', 'b'], ['c']], 'rows are not checked for length');
});

test('defaultCellText shows null as a dot, objects as JSON and the rest as strings', () => {
  assert.equal(defaultCellText(null), '·');
  assert.equal(defaultCellText(undefined), '·');
  assert.equal(defaultCellText({ a: 1 }), '{"a":1}');
  assert.equal(defaultCellText(12), '12');
  const circular = {};
  circular.self = circular;
  assert.equal(defaultCellText(circular), '[object Object]');
});

test('validate helpers', () => {
  assert.deepEqual(resolveOptions({ size: 3 }), { width: 3, height: 3, origin: 'top-left' });
  assert.deepEqual(resolveOptions({ width: 4, origin: 'center' }), { width: 4, height: 4, origin: 'center' });
  assert.throws(() => assertPoints('bad point', { x: 0, y: 0 }, null), { name: 'TypeError', message: 'bad point' });
  assert.doesNotThrow(() => assertPoints('bad point', { x: 0, y: 0 }, {}));
  assert.equal(sameValue(NaN, NaN), true);
  assert.equal(sameValue(0, -0), true);
  assert.equal(sameValue(1, '1'), false);
});
