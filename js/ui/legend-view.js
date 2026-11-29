/** Map legend: every entry is a tiny version of the real map tiles (2×2 tiles of 5×5 art pixels). */
import { ViewMode } from '../config/constants.js';
import { paintTerrainTile } from '../render/terrain.js';
import { stampSprite } from '../render/pixel-art.js';
import { FLAME_FRAMES, OIL_PALM_TREE, SMOULDER_GLOW_DIM, SMOULDER_GLOW_HOT, TREE_LARGE } from '../render/sprites.js';
import { byId, createElement } from './dom.js';

const SWATCH_SIZE = 10;
const LEGEND_ENTRIES = {
  [ViewMode.SURFACE]: [
    ['peat', 'Peat'], ['forest', 'Forest'], ['oil-palm', 'Oil palm'], ['water', 'Canal / river'],
    ['firebreak', 'Firebreak'], ['burning', 'Burning'], ['burnt', 'Burnt'], ['wet-ground', 'Wet ground'],
  ],
  [ViewMode.UNDERGROUND]: [
    ['peat-underground', 'Peat'], ['wet-peat', 'Wet peat'], ['rock', 'No peat below'], ['water', 'Canal / river'],
    ['smouldering', 'Smouldering'], ['burnt-out', 'Burnt-out peat'],
  ],
};
/** Entries that are drawn with another tile kind underneath. */
const BASE_TILE = { burning: 'scorched', 'wet-ground': 'peat', 'wet-peat': 'peat-underground' };
const WET_ENTRIES = new Set(['wet-ground', 'wet-peat']);

function paintSwatch(canvas, entry) {
  const context = canvas.getContext('2d');
  const image = context.createImageData(SWATCH_SIZE, SWATCH_SIZE);
  const pixels = new Uint32Array(image.data.buffer);
  const kind = BASE_TILE[entry] || entry;
  for (let tile = 0; tile < 4; tile++) {
    paintTerrainTile(pixels, SWATCH_SIZE, (tile % 2) * 5, (tile >> 1) * 5, kind, 300 + tile * 41, WET_ENTRIES.has(entry) ? 7 : 0, 0);
  }
  if (entry === 'forest') stampSprite(pixels, SWATCH_SIZE, SWATCH_SIZE, 1, 2, TREE_LARGE);
  if (entry === 'oil-palm') stampSprite(pixels, SWATCH_SIZE, SWATCH_SIZE, 1, 3, OIL_PALM_TREE);
  context.putImageData(image, 0, 0);
  if (entry === 'burning') context.drawImage(FLAME_FRAMES[0], 1, 1);
  if (entry === 'smouldering') {
    context.drawImage(SMOULDER_GLOW_DIM, 2, 2);
    context.drawImage(SMOULDER_GLOW_HOT, 2, 2);
  }
}

function createLegendItem([entry, label]) {
  const item = createElement('li', { className: 'legend-item' });
  const swatch = createElement('canvas', {
    className: 'legend-swatch',
    attributes: { width: String(SWATCH_SIZE), height: String(SWATCH_SIZE), 'aria-hidden': 'true' },
  });
  paintSwatch(swatch, entry);
  item.append(swatch, label);
  return item;
}

export function renderLegend(view) {
  byId('legend').replaceChildren(...LEGEND_ENTRIES[view].map(createLegendItem));
}
