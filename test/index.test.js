import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { createGrid, Grid, coords, distance } from '../src/index.js';

// Creating grids

test('createGrid returns a Grid with cells defaulting to null', () => {
  const grid = createGrid({ width: 3, height: 2 });
  assert.ok(grid instanceof Grid);
  assert.equal(grid.width, 3);
  assert.equal(grid.height, 2);
  assert.equal(grid.origin, 'top-left');
  assert.deepEqual(grid.rows, [
    [null, null, null],
    [null, null, null],
  ]);
});

test('size makes a square grid, and height defaults to width', () => {
  assert.deepEqual(createGrid({ size: 2, fill: 0 }).rows, [
    [0, 0],
    [0, 0],
  ]);
  assert.deepEqual(createGrid({ width: 2, fill: 0 }).rows, [
    [0, 0],
    [0, 0],
  ]);
});

test('fill can be a static value', () => {
  assert.deepEqual(createGrid({ width: 2, height: 1, fill: 'a' }).rows, [['a', 'a']]);
});

test('rows are independent arrays', () => {
  const grid = createGrid({ size: 2, fill: 0 });
  grid.rows[0][0] = 1;
  assert.equal(grid.rows[1][0], 0);
});

test('a fill function gets top-left coordinates, y increasing downwards', () => {
  assert.deepEqual(createGrid({ width: 3, height: 2, fill: coords }).rows, [
    [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0 }],
    [{ x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }],
  ]);
});

test('a fill function gets centred coordinates, y increasing upwards', () => {
  assert.deepEqual(createGrid({ size: 3, origin: 'center', fill: coords }).rows, [
    [{ x: -1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 1 }],
    [{ x: -1, y: 0 }, { x: 0, y: 0 }, { x: 1, y: 0 }],
    [{ x: -1, y: -1 }, { x: 0, y: -1 }, { x: 1, y: -1 }],
  ]);
});

test('centred grids can be rectangular', () => {
  const grid = createGrid({ width: 5, height: 3, origin: 'center', fill: coords });
  assert.deepEqual(
    [grid.minX, grid.maxX, grid.minY, grid.maxY],
    [-2, 2, -1, 1],
  );
  assert.deepEqual(grid.rows[0][0], { x: -2, y: 1 });
  assert.deepEqual(grid.rows[2][4], { x: 2, y: -1 });
});

test('bounds of a top-left grid', () => {
  const grid = createGrid({ width: 4, height: 2 });
  assert.deepEqual([grid.minX, grid.maxX, grid.minY, grid.maxY], [0, 3, 0, 1]);
});

// Invalid options

test('createGrid rejects bad sizes', () => {
  for (const options of [
    { width: 0 },
    { width: -1, height: 2 },
    { width: 2, height: 1.5 },
    { width: '3' },
    { size: 0 },
  ]) {
    assert.throws(() => createGrid(options), RangeError, JSON.stringify(options));
  }
});

test('createGrid rejects missing or conflicting sizes', () => {
  assert.throws(() => createGrid(), TypeError);
  assert.throws(() => createGrid({}), TypeError);
  assert.throws(() => createGrid({ height: 3 }), TypeError);
  assert.throws(() => createGrid({ size: 3, width: 3 }), TypeError);
  assert.throws(() => createGrid(3), TypeError);
});

test('createGrid rejects an unknown origin', () => {
  assert.throws(() => createGrid({ size: 3, origin: 'centre' }), RangeError);
});

test('an even centred grid puts (0, 0) just before the middle', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: coords });
  assert.deepEqual(grid.rows[1][1], { x: 0, y: 0 });
  assert.deepEqual([grid.minX, grid.maxX, grid.minY, grid.maxY], [-1, 2, -2, 1]);
  assert.deepEqual(grid.rows.map((row) => row.map(({ x, y }) => `${x},${y}`)), [
    ['-1,1', '0,1', '1,1', '2,1'],
    ['-1,0', '0,0', '1,0', '2,0'],
    ['-1,-1', '0,-1', '1,-1', '2,-1'],
    ['-1,-2', '0,-2', '1,-2', '2,-2'],
  ]);
});

test('centred grids can mix odd and even sides', () => {
  const grid = createGrid({ width: 3, height: 2, origin: 'center', fill: coords });
  assert.deepEqual([grid.minX, grid.maxX, grid.minY, grid.maxY], [-1, 1, -1, 0]);
  assert.deepEqual(grid.rows[0][1], { x: 0, y: 0 });

  const wide = createGrid({ width: 6, height: 5, origin: 'center', fill: coords });
  assert.deepEqual([wide.minX, wide.maxX, wide.minY, wide.maxY], [-2, 3, -2, 2]);
  assert.deepEqual(wide.rows[2][2], { x: 0, y: 0 });
});

test('set, forEach and neighbours work on an even centred grid', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: 0 });
  grid.set(0, 0, 'origin');
  grid.set(2, -2, 'bottom right');
  assert.equal(grid.rows[1][1], 'origin');
  assert.equal(grid.rows[3][3], 'bottom right');

  const visited = [];
  grid.forEach((_, x, y) => visited.push([x, y]));
  assert.equal(visited.length, 16);
  assert.deepEqual(visited[0], [-1, 1]);
  assert.deepEqual(visited[5], [0, 0]);
  assert.deepEqual(visited[15], [2, -2]);

  const around = grid.neighbours(2, -2).map(({ x, y }) => [x, y]);
  assert.deepEqual(around, [[1, -1], [2, -1], [1, -2]]);
});

test('a 2x2 centred grid has (0, 0) at the top left and no -0 bounds', () => {
  const grid = createGrid({ size: 2, origin: 'center', fill: coords });
  assert.deepEqual(grid.rows[0][0], { x: 0, y: 0 });
  assert.deepEqual([grid.minX, grid.maxX, grid.minY, grid.maxY], [0, 1, -1, 0]);
  assert.ok(!Object.is(grid.minX, -0));
  assert.doesNotThrow(() => createGrid({ size: 1, origin: 'center' }));
});

test('grid properties cannot be reassigned', () => {
  const grid = createGrid({ size: 3 });
  assert.throws(() => {
    grid.width = 10;
  }, TypeError);
});

// Reading and writing cells

for (const [origin, width, height] of [
  ['top-left', 5, 3],
  ['center', 5, 3],
  ['center', 4, 4],
  ['center', 6, 3],
]) {
  test(`get finds every cell by its coordinates (${origin} ${width}x${height})`, () => {
    const grid = createGrid({ width, height, origin, fill: coords });
    for (let x = grid.minX; x <= grid.maxX; x++) {
      for (let y = grid.minY; y <= grid.maxY; y++) {
        assert.deepEqual(grid.get(x, y), { x, y });
      }
    }
  });

  test(`get and inBounds reject coordinates outside the grid (${origin} ${width}x${height})`, () => {
    const grid = createGrid({ width, height, origin, fill: coords });
    const outside = [
      [grid.minX - 1, 0],
      [grid.maxX + 1, 0],
      [0, grid.minY - 1],
      [0, grid.maxY + 1],
      [0, -50],
      [0.5, 0],
      [NaN, 0],
      ['0', 0],
    ];
    for (const [x, y] of outside) {
      assert.equal(grid.inBounds(x, y), false, `(${x}, ${y})`);
      assert.equal(grid.get(x, y), undefined, `(${x}, ${y})`);
    }
  });
}

test('set replaces cells on a top-left grid', () => {
  const grid = createGrid({ width: 3, height: 2, fill: 0 });
  assert.equal(grid.set(2, 1, 'bottom right'), 'bottom right');
  assert.deepEqual(grid.rows, [
    [0, 0, 0],
    [0, 0, 'bottom right'],
  ]);
});

test('set replaces cells on a centred grid', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 0 });
  grid.set(1, 1, 'top right');
  grid.set(-1, -1, 'bottom left');
  assert.deepEqual(grid.rows, [
    [0, 0, 'top right'],
    [0, 0, 0],
    ['bottom left', 0, 0],
  ]);
  assert.equal(grid.get(1, 1), 'top right');
});

test('set throws outside the grid and leaves it unchanged', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 0 });
  for (const [x, y] of [[2, 0], [-2, 0], [0, 2], [0, -2], [0.5, 0], [NaN, 0]]) {
    assert.throws(() => grid.set(x, y, 1), RangeError, `(${x}, ${y})`);
  }
  assert.deepEqual(grid.rows, createGrid({ size: 3, origin: 'center', fill: 0 }).rows);
});

test('forEach visits every cell in reading order (top-left)', () => {
  const grid = createGrid({ width: 3, height: 2, fill: (x, y) => `${x},${y}` });
  const visited = [];
  grid.forEach((cell, x, y, g) => {
    assert.equal(cell, `${x},${y}`);
    assert.equal(g, grid);
    visited.push([x, y]);
  });
  assert.deepEqual(visited, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
});

test('forEach visits every cell in reading order (center)', () => {
  const grid = createGrid({ width: 3, height: 3, origin: 'center', fill: coords });
  const visited = [];
  grid.forEach((cell, x, y) => {
    assert.deepEqual(cell, { x, y });
    assert.ok(!Object.is(y, -0) && !Object.is(x, -0));
    visited.push([x, y]);
  });
  assert.deepEqual(visited, [
    [-1, 1], [0, 1], [1, 1],
    [-1, 0], [0, 0], [1, 0],
    [-1, -1], [0, -1], [1, -1],
  ]);
});

test('forEach sees cells changed by set, and can set cells itself', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 0 });
  grid.set(0, 0, 5);
  let total = 0;
  grid.forEach((cell) => {
    total += cell;
  });
  assert.equal(total, 5);

  grid.forEach((_, x, y, g) => g.set(x, y, x + y));
  assert.deepEqual(grid.rows, [
    [0, 1, 2],
    [-1, 0, 1],
    [-2, -1, 0],
  ]);
});

const at = (list) => list.map(({ x, y }) => [x, y]);

test('neighbours returns all 8 surrounding cells in reading order (top-left)', () => {
  const grid = createGrid({ size: 3, fill: coords });
  const result = grid.neighbours(1, 1);
  assert.deepEqual(at(result), [
    [0, 0], [1, 0], [2, 0],
    [0, 1], [2, 1],
    [0, 2], [1, 2], [2, 2],
  ]);
  for (const { cell, x, y } of result) assert.deepEqual(cell, { x, y });
});

test('neighbours uses centred coordinates with y increasing upwards', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: coords });
  const result = grid.neighbours(0, 0);
  assert.deepEqual(at(result), [
    [-1, 1], [0, 1], [1, 1],
    [-1, 0], [1, 0],
    [-1, -1], [0, -1], [1, -1],
  ]);
  for (const { cell, x, y } of result) {
    assert.deepEqual(cell, { x, y });
    assert.ok(!Object.is(y, -0), 'no -0');
  }
});

test('neighbours with diagonals: false returns up, left, right, down', () => {
  assert.deepEqual(at(createGrid({ size: 3 }).neighbours(1, 1, { diagonals: false })), [
    [1, 0], [0, 1], [2, 1], [1, 2],
  ]);
  assert.deepEqual(
    at(createGrid({ size: 3, origin: 'center' }).neighbours(0, 0, { diagonals: false })),
    [[0, 1], [-1, 0], [1, 0], [0, -1]],
  );
});

test('neighbours leaves out cells beyond edges and corners', () => {
  const grid = createGrid({ width: 4, height: 3, origin: 'top-left' });
  assert.deepEqual(at(grid.neighbours(0, 0)), [[1, 0], [0, 1], [1, 1]]);
  assert.deepEqual(at(grid.neighbours(3, 2, { diagonals: false })), [[3, 1], [2, 2]]);
  assert.deepEqual(at(grid.neighbours(1, 0)), [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);

  const centred = createGrid({ size: 3, origin: 'center' });
  assert.deepEqual(at(centred.neighbours(1, 1)), [[0, 1], [0, 0], [1, 0]]);
  assert.deepEqual(at(centred.neighbours(-1, -1)), [[-1, 0], [0, 0], [0, -1]]);
});

test('a 1x1 grid has no neighbours', () => {
  assert.deepEqual(createGrid({ size: 1 }).neighbours(0, 0), []);
});

test('neighbours reflects the current cell values', () => {
  const grid = createGrid({ size: 3, fill: 0 });
  grid.set(0, 0, 'changed');
  assert.equal(grid.neighbours(1, 1)[0].cell, 'changed');
});

test('neighbours throws for coordinates outside the grid', () => {
  const grid = createGrid({ size: 3, origin: 'center' });
  for (const [x, y] of [[2, 0], [0, -2], [0.5, 0]]) {
    assert.throws(() => grid.neighbours(x, y), RangeError, `(${x}, ${y})`);
  }
});

test('map returns a new grid of callback results with the same shape', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: 0 });
  const distances = grid.map((cell, x, y) => cell + Math.abs(x) + Math.abs(y));
  assert.ok(distances instanceof Grid);
  assert.notEqual(distances, grid);
  assert.deepEqual(
    [distances.width, distances.height, distances.origin],
    [3, 3, 'center'],
  );
  assert.deepEqual(distances.rows, [
    [2, 1, 2],
    [1, 0, 1],
    [2, 1, 2],
  ]);
  assert.equal(distances.get(1, 1), 2);
});

test('map calls back in reading order with cell, x, y and the source grid', () => {
  const grid = createGrid({ width: 3, height: 2, fill: coords });
  const calls = [];
  grid.map((cell, x, y, source) => {
    assert.deepEqual(cell, { x, y });
    assert.equal(source, grid);
    calls.push([x, y]);
  });
  assert.deepEqual(calls, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
});

test('map leaves the original grid unchanged', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: 1 });
  const doubled = grid.map((cell) => cell * 2);
  doubled.set(0, 0, 99);
  assert.deepEqual(grid.rows, createGrid({ size: 4, origin: 'center', fill: 1 }).rows);
  assert.equal(doubled.rows[1][1], 99);
  assert.equal(doubled.rows[0][0], 2);
});

test('map keeps coordinates on even centred grids', () => {
  const grid = createGrid({ width: 4, height: 2, origin: 'center', fill: coords });
  const labels = grid.map((_, x, y) => `${x},${y}`);
  assert.deepEqual(labels.rows, [
    ['-1,0', '0,0', '1,0', '2,0'],
    ['-1,-1', '0,-1', '1,-1', '2,-1'],
  ]);
  assert.equal(labels.get(2, -1), '2,-1');
});

test('map can compute a new generation from neighbours', () => {
  // A vertical blinker in Game of Life becomes horizontal.
  const alive = new Set(['0,1', '0,0', '0,-1']);
  const grid = createGrid({ size: 5, origin: 'center', fill: (x, y) => alive.has(`${x},${y}`) });
  const next = grid.map((isAlive, x, y, g) => {
    const count = g.neighbours(x, y).filter((n) => n.cell).length;
    return count === 3 || (isAlive && count === 2);
  });
  const live = [];
  next.forEach((isAlive, x, y) => isAlive && live.push([x, y]));
  assert.deepEqual(live, [[-1, 0], [0, 0], [1, 0]]);
});

test('map can return functions as cell values', () => {
  const fn = () => 'hi';
  const grid = createGrid({ size: 1 }).map(() => fn);
  assert.equal(grid.get(0, 0), fn);
});

test('map rejects a missing callback', () => {
  assert.throws(() => createGrid({ size: 2 }).map(), TypeError);
});

// Searching

function board() {
  // Centred 4x4 grid:  y=1  . . # .
  //                    y=0  . @ . .
  //                   y=-1  # . . .
  //                   y=-2  . . . #
  const grid = createGrid({ size: 4, origin: 'center', fill: '.' });
  grid.set(1, 1, '#');
  grid.set(0, 0, '@');
  grid.set(-1, -1, '#');
  grid.set(2, -2, '#');
  return grid;
}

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

// Iterating

test('for...of yields { cell, x, y } in reading order (top-left)', () => {
  const grid = createGrid({ width: 3, height: 2, fill: (x, y) => `${x},${y}` });
  const seen = [];
  for (const { cell, x, y } of grid) {
    assert.equal(cell, `${x},${y}`);
    seen.push([x, y]);
  }
  assert.deepEqual(seen, [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]]);
});

test('for...of uses centred coordinates, including even grids, without -0', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: coords });
  const seen = [];
  for (const { cell, x, y } of grid) {
    assert.deepEqual(cell, { x, y });
    assert.ok(!Object.is(x, -0) && !Object.is(y, -0));
    seen.push([x, y]);
  }
  assert.equal(seen.length, 16);
  assert.deepEqual(seen[0], [-1, 1]);
  assert.deepEqual(seen[5], [0, 0]);
  assert.deepEqual(seen[15], [2, -2]);
});

test('for...of can stop early with break', () => {
  let visited = 0;
  for (const { cell } of board()) {
    visited++;
    if (cell === '@') break;
  }
  assert.equal(visited, 6);
});

test('the grid works with spread, Array.from and destructuring', () => {
  const grid = createGrid({ size: 2, fill: 0 });
  assert.equal([...grid].length, 4);
  assert.deepEqual(Array.from(grid, ({ x, y }) => [x, y]), [[0, 0], [1, 0], [0, 1], [1, 1]]);
  const [first, second] = grid;
  assert.deepEqual(first, { cell: 0, x: 0, y: 0 });
  assert.deepEqual(second, { cell: 0, x: 1, y: 0 });
});

test('the iterator sees cells changed during the loop', () => {
  const grid = createGrid({ width: 3, height: 1, fill: 0 });
  const seen = [];
  for (const { cell, x, y } of grid) {
    seen.push(cell);
    if (x === 0) grid.set(2, y, 'changed');
  }
  assert.deepEqual(seen, [0, 0, 'changed']);
});

test('each loop gets a fresh iterator', () => {
  const grid = createGrid({ size: 2, fill: 1 });
  assert.equal([...grid].length, 4);
  assert.equal([...grid].length, 4);
});

test('forEach rejects a missing callback', () => {
  assert.throws(() => createGrid({ size: 2 }).forEach(), TypeError);
});

test('cells from get can be modified in place', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: coords });
  grid.get(0, 0).visited = true;
  assert.deepEqual(grid.rows[1][1], { x: 0, y: 0, visited: true });
});

// Rendering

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

// Creating grids from data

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

// Areas and paths

const maze = () =>
  Grid.fromString(`
    #########
    #@..#...#
    #.#.#.#.#
    #.#...#$#
    #########
  `);
const open = (cell) => cell !== '#';
const xy = (entries) => entries.map(({ x, y }) => [x, y]);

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

// Rows, columns and lines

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

// Wrapping around the edges

test('get with wrap continues from the opposite edge (top-left)', () => {
  const grid = createGrid({ width: 4, height: 3, fill: coords });
  assert.deepEqual(grid.get(4, 0, { wrap: true }), { x: 0, y: 0 });
  assert.deepEqual(grid.get(-1, 0, { wrap: true }), { x: 3, y: 0 });
  assert.deepEqual(grid.get(0, -1, { wrap: true }), { x: 0, y: 2 });
  assert.deepEqual(grid.get(0, 3, { wrap: true }), { x: 0, y: 0 });
  assert.deepEqual(grid.get(-9, 10, { wrap: true }), { x: 3, y: 1 });
  assert.deepEqual(grid.get(2, 1, { wrap: true }), { x: 2, y: 1 });
});

test('get with wrap works on centred grids, including even ones', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: coords });
  // x runs -1..2, y runs -2..1.
  assert.deepEqual(grid.get(3, 0, { wrap: true }), { x: -1, y: 0 });
  assert.deepEqual(grid.get(-2, 0, { wrap: true }), { x: 2, y: 0 });
  assert.deepEqual(grid.get(0, 2, { wrap: true }), { x: 0, y: -2 });
  assert.deepEqual(grid.get(0, -3, { wrap: true }), { x: 0, y: 1 });
  for (let x = -10; x <= 10; x++) {
    for (let y = -10; y <= 10; y++) {
      const cell = grid.get(x, y, { wrap: true });
      assert.ok(grid.inBounds(cell.x, cell.y));
      assert.equal((((cell.x - x) % 4) + 4) % 4, 0);
      assert.equal((((cell.y - y) % 4) + 4) % 4, 0);
    }
  }
});

test('get without wrap still returns undefined outside the grid', () => {
  const grid = createGrid({ size: 3, fill: 1 });
  assert.equal(grid.get(3, 0), undefined);
  assert.equal(grid.get(3, 0, {}), undefined);
  assert.equal(grid.get(3, 0, { wrap: false }), undefined);
});

test('get with wrap returns undefined for non-integer coordinates', () => {
  const grid = createGrid({ size: 3, fill: 1 });
  for (const [x, y] of [[0.5, 0], [NaN, 0], [Infinity, 0], ['1', 0]]) {
    assert.equal(grid.get(x, y, { wrap: true }), undefined, `(${x}, ${y})`);
  }
});

test('neighbours with wrap gives corner cells the full set', () => {
  const grid = createGrid({ width: 4, height: 3, fill: coords });
  assert.deepEqual(xy(grid.neighbours(0, 0, { wrap: true })), [
    [3, 2], [0, 2], [1, 2],
    [3, 0], [1, 0],
    [3, 1], [0, 1], [1, 1],
  ]);
  assert.deepEqual(xy(grid.neighbours(3, 2, { wrap: true, diagonals: false })), [
    [3, 1], [2, 2], [0, 2], [3, 0],
  ]);
  for (const { cell, x, y } of grid.neighbours(0, 0, { wrap: true })) {
    assert.deepEqual(cell, { x, y });
  }
});

test('neighbours with wrap matches neighbours without it away from the edges', () => {
  const grid = createGrid({ size: 5, origin: 'center', fill: coords });
  assert.deepEqual(grid.neighbours(0, 0, { wrap: true }), grid.neighbours(0, 0));
});

test('neighbours with wrap works on centred grids', () => {
  const grid = createGrid({ size: 3, origin: 'center', fill: coords });
  assert.deepEqual(xy(grid.neighbours(1, 1, { wrap: true, diagonals: false })), [
    [1, -1], [0, 1], [-1, 1], [1, 0],
  ]);
});

test('neighbours with wrap accepts any integer start and wraps it', () => {
  const grid = createGrid({ size: 3 });
  assert.deepEqual(grid.neighbours(3, 3, { wrap: true }), grid.neighbours(0, 0, { wrap: true }));
  assert.throws(() => grid.neighbours(0.5, 0, { wrap: true }), RangeError);
  assert.throws(() => grid.neighbours(3, 3), RangeError);
});

test('neighbours with wrap lists each cell once and never the cell itself', () => {
  const twoByTwo = createGrid({ size: 2, fill: coords });
  assert.deepEqual(xy(twoByTwo.neighbours(0, 0, { wrap: true })), [[1, 1], [0, 1], [1, 0]]);
  const strip = createGrid({ width: 3, height: 1 });
  assert.deepEqual(xy(strip.neighbours(0, 0, { wrap: true })), [[2, 0], [1, 0]]);
  assert.deepEqual(createGrid({ size: 1 }).neighbours(0, 0, { wrap: true }), []);
});

test('a glider on a wrapped Game of Life board comes back after 4 x size steps', () => {
  const start = Grid.fromString(`
    .#....
    ..#...
    ###...
    ......
    ......
    ......
  `).map((cell) => cell === '#');
  const step = (grid) =>
    grid.map((alive, x, y, g) => {
      const count = g.neighbours(x, y, { wrap: true }).filter((n) => n.cell).length;
      return count === 3 || (alive && count === 2);
    });
  let grid = start;
  for (let i = 0; i < 24; i++) grid = step(grid);
  assert.deepEqual(grid.rows, start.rows);
  assert.equal(step(start).count((alive) => alive), 5);
});

test('set with wrap writes to the wrapped cell (top-left)', () => {
  const grid = createGrid({ width: 4, height: 3, fill: '.' });
  assert.equal(grid.set(-1, 0, 'a', { wrap: true }), 'a');
  grid.set(0, 3, 'b', { wrap: true });
  grid.set(9, -4, 'c', { wrap: true });
  assert.deepEqual(grid.rows, [
    ['b', '.', '.', 'a'],
    ['.', '.', '.', '.'],
    ['.', 'c', '.', '.'],
  ]);
});

test('set with wrap works on centred grids, including even ones', () => {
  const grid = createGrid({ size: 4, origin: 'center', fill: 0 });
  // x runs -1..2, y runs -2..1.
  grid.set(3, 0, 'left', { wrap: true });
  grid.set(0, 2, 'bottom', { wrap: true });
  assert.equal(grid.get(-1, 0), 'left');
  assert.equal(grid.get(0, -2), 'bottom');
});

test('set and get with wrap agree for any integer coordinates', () => {
  const grid = createGrid({ width: 3, height: 5, origin: 'center', fill: 0 });
  for (let x = -7; x <= 7; x++) {
    for (let y = -7; y <= 7; y++) {
      const value = `${x},${y}`;
      grid.set(x, y, value, { wrap: true });
      assert.equal(grid.get(x, y, { wrap: true }), value);
    }
  }
});

test('set without wrap still throws outside the grid', () => {
  const grid = createGrid({ size: 3, fill: 0 });
  assert.throws(() => grid.set(3, 0, 1), RangeError);
  assert.throws(() => grid.set(3, 0, 1, {}), RangeError);
  assert.throws(() => grid.set(3, 0, 1, { wrap: false }), RangeError);
});

test('set with wrap rejects non-integer coordinates and leaves the grid unchanged', () => {
  const grid = createGrid({ size: 3, fill: 0 });
  for (const [x, y] of [[0.5, 0], [NaN, 0], [Infinity, 0], ['1', 0]]) {
    assert.throws(() => grid.set(x, y, 1, { wrap: true }), RangeError, `(${x}, ${y})`);
  }
  assert.equal(grid.count((cell) => cell !== 0), 0);
});

// Rotating, flipping and transposing

const text = (grid) => grid.rows.map((row) => row.join('')).join('/');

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

// Distance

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

// Copying and comparing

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

// Filling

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
