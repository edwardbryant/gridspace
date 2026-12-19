// Turning grids into text, and text into rows.

/**
 * Draw a grid as text, one line per row with the top row first. Uses only the
 * grid's public `forEach`, `minX` and `maxX`.
 *
 * @param {import('./grid.js').Grid<any>} grid
 * @param {{ cell?: (cell: any, x: number, y: number) => string, axes?: boolean }} [options]
 * @returns {string}
 */
export function renderGrid(grid, { cell = defaultCellText, axes = true } = {}) {
  if (typeof cell !== 'function') {
    throw new TypeError('render expects cell to be a function');
  }

  const lines = [];
  grid.forEach((value, x, y) => {
    if (x === grid.minX) lines.push({ y, cells: [] });
    lines[lines.length - 1].cells.push(String(cell(value, x, y)));
  });

  const xLabels = [];
  for (let x = grid.minX; x <= grid.maxX; x++) xLabels.push(String(x));

  let cellWidth = 1;
  for (const { cells } of lines) {
    for (const text of cells) cellWidth = Math.max(cellWidth, text.length);
  }
  if (axes) {
    for (const label of xLabels) cellWidth = Math.max(cellWidth, label.length);
  }
  const row = (texts) => texts.map((text) => text.padStart(cellWidth)).join(' ');

  if (!axes) return lines.map(({ cells }) => row(cells)).join('\n');

  const yWidth = Math.max(...lines.map(({ y }) => String(y).length));
  return [
    `${' '.repeat(yWidth)}  ${row(xLabels)}`,
    ...lines.map(({ y, cells }) => `${String(y).padStart(yWidth)}  ${row(cells)}`),
  ].join('\n');
}

/**
 * How `render` shows a cell by default: `·` for `null` and `undefined`, JSON
 * for objects and `String()` for anything else.
 *
 * @param {unknown} value
 * @returns {string}
 */
export function defaultCellText(value) {
  if (value === null || value === undefined) return '·';
  if (typeof value === 'object') {
    try {
      return JSON.stringify(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

/**
 * Split text into rows of cell strings, one row per line. Blank lines at the
 * start and end, and indentation shared by every line, are removed. Each
 * character is a cell unless `separator` is given, in which case each line is
 * trimmed and split by it. The rows are not checked for equal length.
 *
 * @param {string} text
 * @param {string | RegExp} [separator]
 * @returns {string[][]}
 */
export function textToRows(text, separator) {
  const lines = text.split(/\r?\n/);
  while (lines.length > 0 && lines[0].trim() === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1].trim() === '') lines.pop();

  const indent = Math.min(
    ...lines.filter((line) => line.trim() !== '').map((line) => /^[ \t]*/.exec(line)[0].length),
  );
  return lines.map((line) => {
    const content = line.slice(indent);
    // Array.from splits by character, keeping emoji and other symbols whole.
    return separator === undefined ? Array.from(content) : content.trim().split(separator);
  });
}
