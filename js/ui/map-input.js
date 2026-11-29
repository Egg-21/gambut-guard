/**
 * Using tools on the map with a mouse, finger or keyboard.
 * Pointer: click to use the tool; firebreaks can also be dragged. Keyboard: arrow keys move a cursor,
 * Enter uses the tool. The cursor brackets appear only for keyboard users.
 */
import { GRID_WIDTH, GRID_HEIGHT, ToolId } from '../config/constants.js';
import { clamp, isInsideGrid } from '../core/grid.js';
import { appState } from '../state.js';
import { useToolAt } from '../game.js';
import { byId } from './dom.js';

const ARROW_STEPS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/**
 * Bresenham's line algorithm, changed to give a 4-connected line: on a diagonal step an extra cell is
 * added, so a dragged firebreak has no diagonal gap that fire (which spreads to 8 neighbours) could slip
 * through. Visits every cell between `from` (exclusive) and `to` (inclusive) using integers only.
 * Time complexity: O(max(|dx|, |dy|)) – one loop step per cell of the line.
 */
export function cellsOnFourConnectedLine(from, to) {
  const cells = [];
  let { x, y } = from;
  const dx = Math.abs(to.x - x);
  const dy = -Math.abs(to.y - y);
  const stepX = x < to.x ? 1 : -1;
  const stepY = y < to.y ? 1 : -1;
  let error = dx + dy;
  while (x !== to.x || y !== to.y) {
    const doubled = 2 * error;
    if (doubled >= dy && doubled <= dx && x !== to.x) cells.push({ x: x + stepX, y });   // diagonal move: fill the corner
    if (doubled >= dy) {
      error += dy;
      x += stepX;
    }
    if (doubled <= dx) {
      error += dx;
      y += stepY;
    }
    cells.push({ x, y });
  }
  return cells;
}

/** Map cell under the pointer, or null outside the map. */
function cellUnderPointer(canvas, event) {
  const box = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - box.left) / box.width) * GRID_WIDTH);
  const y = Math.floor(((event.clientY - box.top) / box.height) * GRID_HEIGHT);
  return isInsideGrid(x, y) ? { x, y } : null;
}

function bindPointer(canvas) {
  let lastCell = null;
  canvas.addEventListener('pointerdown', (event) => {
    appState.keyboardCursor.isVisible = false;
    const cell = cellUnderPointer(canvas, event);
    if (!cell) return;
    lastCell = cell;
    canvas.setPointerCapture(event.pointerId);
    useToolAt(cell.x, cell.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    appState.keyboardCursor.isVisible = false;
    if (!lastCell || appState.selectedTool !== ToolId.FIREBREAK) return;   // only firebreaks can be dragged
    const cell = cellUnderPointer(canvas, event);
    if (!cell || (cell.x === lastCell.x && cell.y === lastCell.y)) return;
    for (const lineCell of cellsOnFourConnectedLine(lastCell, cell)) useToolAt(lineCell.x, lineCell.y);
    lastCell = cell;
  });
  for (const eventName of ['pointerup', 'pointercancel']) canvas.addEventListener(eventName, () => { lastCell = null; });
}

function moveKeyboardCursor([stepX, stepY]) {
  const cursor = appState.keyboardCursor;
  cursor.isVisible = true;
  cursor.x = clamp(cursor.x + stepX, 0, GRID_WIDTH - 1);
  cursor.y = clamp(cursor.y + stepY, 0, GRID_HEIGHT - 1);
}

function bindKeyboard(canvas) {
  // brackets only when focus arrives by keyboard (:focus-visible, e.g. Tab), not after a mouse click
  canvas.addEventListener('focus', () => { appState.keyboardCursor.isVisible = canvas.matches(':focus-visible'); });
  canvas.addEventListener('blur', () => { appState.keyboardCursor.isVisible = false; });
  canvas.addEventListener('keydown', (event) => {
    const step = ARROW_STEPS[event.key];
    if (step) {
      event.preventDefault();
      moveKeyboardCursor(step);
    } else if (event.key === 'Enter') {                               // Space is the global Start / Pause key
      event.preventDefault();
      useToolAt(appState.keyboardCursor.x, appState.keyboardCursor.y);
    }
  });
}

export function initMapInput() {
  const canvas = byId('map-canvas');
  bindPointer(canvas);
  bindKeyboard(canvas);
}
