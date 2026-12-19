// Tests for render, toString and console.log.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { createGrid, Grid, coords } from '../src/index.js';

test('render labels a centred grid with its coordinates', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: '.' });
  grid.set(0, 0, '@');
  grid.set(2, -2, '#');
  assert.equal(
    grid.render(),
    [
      '    -1  0  1  2',
      ' 1   .  .  .  .',
      ' 0   .  @  .  .',
      '-1   .  .  .  .',
      '-2   .  .  .  #',
    ].join('\n'),
  );
});

test('render labels a top-left grid and shows null as a dot', () => {
  assert.equal(
    createGrid({ width: 3, height: 2 }).render(),
    ['   0 1 2', '0  · · ·', '1  · · ·'].join('\n'),
  );
});

test('render pads every column to the widest cell or label', () => {
  const grid = createGrid({ width: 11, height: 1, fill: (x) => (x === 3 ? 'abc' : 'z') });
  assert.equal(
    grid.render(),
    [
      '     0   1   2   3   4   5   6   7   8   9  10',
      '0    z   z   z abc   z   z   z   z   z   z   z',
    ].join('\n'),
  );
});

test('render shows objects as JSON by default', () => {
  assert.equal(
    createGrid({ width: 2, height: 1, fill: coords }).render({ axes: false }),
    '{"x":0,"y":0} {"x":1,"y":0}',
  );
});

test('render without axes shows only the cells', () => {
  assert.equal(
    createGrid({ size: 2, fill: 7 }).render({ axes: false }),
    '7 7\n7 7',
  );
});

test('render uses a cell function given (cell, x, y)', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: coords });
  const calls = [];
  const text = grid.render({
    axes: false,
    cell: (cell, x, y) => {
      calls.push([x, y]);
      assert.deepEqual(cell, { x, y });
      return x === 0 && y === 0 ? 'O' : '-';
    },
  });
  assert.equal(text, '- - -\n- O -\n- - -');
  assert.equal(calls.length, 9);
  assert.deepEqual(calls[0], [-1, 1]);
});

test('render rejects a cell option that is not a function', () => {
  assert.throws(() => createGrid({ size: 2 }).render({ cell: 'x' }), TypeError);
});

test('toString and string conversion show the rendered grid', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: '.' });
  grid.set(0, 0, '@');
  const drawing = grid.render();
  assert.equal(grid.toString(), drawing);
  assert.equal(String(grid), drawing);
  assert.equal(`${grid}`, drawing);
  assert.equal('Board:\n' + grid, `Board:\n${drawing}`);
  assert.match(drawing, /@/);
});

test('console.log shows the rendered grid in Node', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: '.' });
  assert.equal(inspect(grid), `Grid 3 x 3, origin center\n${grid.render()}`);
});
