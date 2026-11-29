/** Small helpers for working with the cell grid. Cells are stored row by row in flat typed arrays. */
import { GRID_WIDTH, GRID_HEIGHT, LandType } from '../config/constants.js';

export const cellIndex = (x, y) => y * GRID_WIDTH + x;
export const cellColumn = (index) => index % GRID_WIDTH;
export const cellRow = (index) => (index / GRID_WIDTH) | 0;
export const isInsideGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_WIDTH && y < GRID_HEIGHT;
export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

/** Marks every cell between two values (inclusive) on one row or column as water. */
function fillWaterSpan(landType, from, to, toCell) {
  for (let position = from; position <= to; position++) {
    const [x, y] = toCell(position);
    if (isInsideGrid(x, y)) landType[cellIndex(x, y)] = LandType.WATER;
  }
}

/**
 * Draws a river or canal that runs top-to-bottom. `columnAtRow(y)` gives its x position.
 * Gaps between rows are filled so the line is 4-connected: fire that spreads to 8 neighbours
 * can never slip through it diagonally.
 */
export function carveVerticalWater(landType, firstRow, lastRow, columnAtRow) {
  let previousColumn = null;
  for (let y = firstRow; y <= lastRow; y++) {
    const column = columnAtRow(y);
    const from = previousColumn === null ? column : Math.min(previousColumn, column);
    const to = previousColumn === null ? column : Math.max(previousColumn, column);
    fillWaterSpan(landType, from, to, (x) => [x, y]);
    previousColumn = column;
  }
}

/** Same as carveVerticalWater, for a river or canal that runs left-to-right. */
export function carveHorizontalWater(landType, firstColumn, lastColumn, rowAtColumn) {
  let previousRow = null;
  for (let x = firstColumn; x <= lastColumn; x++) {
    const row = rowAtColumn(x);
    const from = previousRow === null ? row : Math.min(previousRow, row);
    const to = previousRow === null ? row : Math.max(previousRow, row);
    fillWaterSpan(landType, from, to, (y) => [x, y]);
    previousRow = row;
  }
}

/** Drainage canals dry out the peat next to them – that is what they are built for. */
export function dryPeatNearCanals(landscape, canalCells, distance, dryness) {
  const { landType, moistureOffset } = landscape;
  for (const [canalX, canalY] of canalCells) {
    for (let dy = -distance; dy <= distance; dy++) {
      for (let dx = -distance; dx <= distance; dx++) {
        const x = canalX + dx;
        const y = canalY + dy;
        const index = cellIndex(x, y);
        if (isInsideGrid(x, y) && landType[index] === LandType.PEAT) {
          moistureOffset[index] = Math.min(moistureOffset[index], -dryness);
        }
      }
    }
  }
}
