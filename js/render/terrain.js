/**
 * Terrain layer: the ground of the map painted pixel by pixel into an off-screen canvas (a cache).
 * It is only repainted when the simulation changed something (markTerrainDirty), not every frame.
 * Repainting is O(W·H × 25 art pixels).
 */
import { CELL_COUNT, GRID_WIDTH, LandType, SurfaceState, UndergroundState, ViewMode } from '../config/constants.js';
import { world } from '../core/simulation.js';
import { createSeededRandom } from '../core/random.js';
import { cellIndex, cellColumn, cellRow, isInsideGrid } from '../core/grid.js';
import { ART_PIXELS_PER_CELL as CELL, MAP_ART_WIDTH, MAP_ART_HEIGHT, hexToPixel, stampSprite } from './pixel-art.js';
import { TREE_LARGE, TREE_SMALL, OIL_PALM_TREE } from './sprites.js';

const { PEAT, FOREST, OIL_PALM, WATER } = LandType;

const COLOURS = Object.fromEntries(Object.entries({
  peat: '#5A3A22', peatDark: '#3E2716', peatMid: '#4E321D', moss: '#6B7A2A',
  grass: '#3F7F2D', grassDark: '#336A25', grassLight: '#4E9236',
  oilPalm: '#9AA644', oilPalmDark: '#87923A', oilPalmRow: '#727C2E',
  water: '#2F7FC1', waterDark: '#2B75B3', waterEdge: '#1C4E80',
  firebreak: '#C49A5A', gravel: '#8E6A3A', firebreakLight: '#D9B477',
  scorched: '#3A1E10', scorchedDark: '#2A150B', glow: '#8B2A00',
  burnt: '#231C18', burntDark: '#2C2420', ash: '#4A4440',
  peatLayerA: '#3B2616', peatLayerB: '#2F1D10', peatSpeck: '#24150A', peatFibre: '#5A3A20',
  rock: '#57544C', rockDark: '#46433C', rockLight: '#6A665C',
  smoulderEdge: '#5A0A00', smoulderA: '#7A1A06', smoulderB: '#6A1406',
  cavity: '#0E0A08', cavityEdge: '#4A2A16', cavityEdgeDark: '#3A2010',
  puddle: '#5AAEE6', puddleShine: '#A8DCF7', wetPeat: '#2E5A86', firebreakDash: '#E6D3A3',
}).map(([name, hex]) => [name, hexToPixel(hex)]));

/**
 * Stable per-cell randomness: every cell gets 32 random numbers from a generator seeded by its index,
 * so textures never flicker. PUDDLE_ORDER lists each cell's 25 pixels from a random centre outwards,
 * so more water means a bigger puddle.
 */
export const CELL_NOISE = new Float32Array(CELL_COUNT * 32);
const PUDDLE_ORDER = new Uint8Array(CELL_COUNT * 25);
for (let index = 0; index < CELL_COUNT; index++) {
  const random = createSeededRandom(index * 7919 + 17);
  for (let k = 0; k < 32; k++) CELL_NOISE[index * 32 + k] = random();
  const centreX = 1 + CELL_NOISE[index * 32 + 26] * 2;
  const centreY = 1 + CELL_NOISE[index * 32 + 27] * 2;
  [...Array(25).keys()]
    .map((pixel) => [pixel, Math.hypot((pixel % 5) - centreX, ((pixel / 5) | 0) - centreY) + CELL_NOISE[index * 32 + pixel] * 0.6])
    .sort((a, b) => a[1] - b[1])
    .forEach(([pixel], order) => { PUDDLE_ORDER[index * 25 + order] = pixel; });
}

/** Colour of one art pixel of a tile. `noise` is that pixel's stable random number. */
function tilePixelColour(kind, x, y, noise, waterEdges) {
  const onBorder = x === 0 || x === 4 || y === 0 || y === 4;
  switch (kind) {
    case 'peat': return noise < 0.16 ? COLOURS.peatDark : noise < 0.3 ? COLOURS.peatMid : noise > 0.94 ? COLOURS.moss : COLOURS.peat;
    case 'forest': return noise < 0.25 ? COLOURS.grassDark : noise > 0.8 ? COLOURS.grassLight : COLOURS.grass;
    case 'oil-palm': return y === 4 ? COLOURS.oilPalmRow : noise < 0.12 ? COLOURS.oilPalmDark : COLOURS.oilPalm;   // planting rows
    case 'water': {
      const isEdge = ((waterEdges & 1) && y === 0) || ((waterEdges & 2) && x === 4) || ((waterEdges & 4) && y === 4) || ((waterEdges & 8) && x === 0);
      return isEdge ? COLOURS.waterEdge : noise < 0.15 ? COLOURS.waterDark : COLOURS.water;
    }
    case 'firebreak': return noise < 0.18 ? COLOURS.gravel : noise > 0.9 ? COLOURS.firebreakLight : COLOURS.firebreak;
    case 'scorched': return noise < 0.3 ? COLOURS.scorchedDark : noise > 0.85 ? COLOURS.glow : COLOURS.scorched;
    case 'burnt': return noise < 0.25 ? COLOURS.ash : noise < 0.4 ? COLOURS.burntDark : COLOURS.burnt;
    case 'peat-underground': {                                         // horizontal soil layers
      if (noise < 0.1) return COLOURS.peatSpeck;
      if (noise > 0.95) return COLOURS.peatFibre;
      return y % 2 ? COLOURS.peatLayerA : COLOURS.peatLayerB;
    }
    case 'rock': return noise < 0.2 ? COLOURS.rockDark : noise > 0.86 ? COLOURS.rockLight : COLOURS.rock;
    case 'smouldering': return onBorder ? COLOURS.smoulderEdge : noise < 0.5 ? COLOURS.smoulderA : COLOURS.smoulderB;
    case 'burnt-out': return onBorder ? ((x + y) % 2 ? COLOURS.cavityEdge : COLOURS.cavityEdgeDark) : COLOURS.cavity;
    default: return COLOURS.peat;
  }
}

/** Paints one 5×5 tile. `puddlePixels` (0–9) shows moisture as small puddles instead of mixing colours. */
export function paintTerrainTile(buffer, bufferWidth, left, top, kind, cellNumber, puddlePixels, waterEdges) {
  const noiseStart = cellNumber * 32;
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      buffer[(top + y) * bufferWidth + left + x] = tilePixelColour(kind, x, y, CELL_NOISE[noiseStart + y * CELL + x], waterEdges);
    }
  }
  for (let k = 0; k < puddlePixels; k++) {
    const pixel = PUDDLE_ORDER[cellNumber * 25 + k];
    const colour = k === 0 && puddlePixels >= 3 ? COLOURS.puddleShine : kind === 'peat-underground' ? COLOURS.wetPeat : COLOURS.puddle;
    buffer[(top + ((pixel / 5) | 0)) * bufferWidth + left + (pixel % 5)] = colour;
  }
}

/** Firebreaks seen from the underground view: a dashed outline (fire passes beneath them). */
function paintDashedOutline(buffer, left, top) {
  for (let y = 0; y < CELL; y++) {
    for (let x = 0; x < CELL; x++) {
      const onBorder = x === 0 || x === 4 || y === 0 || y === 4;
      if (onBorder && (x + y) % 2 === 0) buffer[(top + y) * MAP_ART_WIDTH + left + x] = COLOURS.firebreakDash;
    }
  }
}

const WETTABLE_KINDS = new Set(['peat', 'forest', 'oil-palm', 'firebreak', 'burnt', 'peat-underground']);
/** 0 puddle pixels below 60% moisture … 9 when soaked. */
export const puddlePixelsFor = (moisture) => Math.max(0, Math.min(9, Math.round(((moisture - 0.6) / 0.4) * 9)));

function surfaceTileKind(index) {
  if (world.landType[index] === WATER) return 'water';
  if (world.surface[index] === SurfaceState.FIREBREAK) return 'firebreak';
  if (world.surface[index] === SurfaceState.BURNING) return 'scorched';
  if (world.surface[index] === SurfaceState.BURNT) return 'burnt';
  if (world.landType[index] === FOREST) return 'forest';
  return world.landType[index] === OIL_PALM ? 'oil-palm' : 'peat';
}

function undergroundTileKind(index) {
  if (world.landType[index] === WATER) return 'water';
  if (world.landType[index] !== PEAT) return 'rock';
  if (world.underground[index] === UndergroundState.SMOULDERING) return 'smouldering';
  return world.underground[index] === UndergroundState.BURNT_OUT ? 'burnt-out' : 'peat-underground';
}

/** Bit mask of the sides of a water cell that touch land (1 = top, 2 = right, 4 = bottom, 8 = left). */
function waterEdgeMask(index) {
  const x = cellColumn(index);
  const y = cellRow(index);
  const isLand = (cx, cy) => isInsideGrid(cx, cy) && world.landType[cellIndex(cx, cy)] !== WATER;
  return (isLand(x, y - 1) ? 1 : 0) | (isLand(x + 1, y) ? 2 : 0) | (isLand(x, y + 1) ? 4 : 0) | (isLand(x - 1, y) ? 8 : 0);
}

const terrainCanvas = document.createElement('canvas');
terrainCanvas.width = MAP_ART_WIDTH;
terrainCanvas.height = MAP_ART_HEIGHT;
const terrainContext = terrainCanvas.getContext('2d');
const terrainImage = terrainContext.createImageData(MAP_ART_WIDTH, MAP_ART_HEIGHT);
const terrainPixels = new Uint32Array(terrainImage.data.buffer);

/** Lists the animation layer needs, refreshed together with the terrain. */
export const terrainCells = {
  burning: [],
  smouldering: [],
  glowingEmbers: [],
  water: [],
  emberUntilTick: new Float32Array(CELL_COUNT),
};

let isDirty = true;
let knownRunId = -1;
let knownLandType = null;
let previousSurface = new Uint8Array(CELL_COUNT);

export function markTerrainDirty() {
  isDirty = true;
}

/** When a new run starts, forget the old embers; when the land changes, find the water cells again. */
function syncWithNewRun() {
  if (world.runId !== knownRunId) {
    knownRunId = world.runId;
    previousSurface = world.surface.slice();
    terrainCells.emberUntilTick.fill(0);
  }
  if (world.landType !== knownLandType) {
    knownLandType = world.landType;
    terrainCells.water = [];
    for (let index = 0; index < CELL_COUNT; index++) if (world.landType[index] === WATER) terrainCells.water.push(index);
  }
}

/** Embers keep glowing for about 8 ticks after a cell burns out. */
function trackCellEvents(index) {
  const surface = world.surface[index];
  if (surface === SurfaceState.BURNT && previousSurface[index] !== SurfaceState.BURNT) terrainCells.emberUntilTick[index] = world.tick + 8;
  previousSurface[index] = surface;
  if (surface === SurfaceState.BURNING) terrainCells.burning.push(index);
  if (world.underground[index] === UndergroundState.SMOULDERING) terrainCells.smouldering.push(index);
  if (surface === SurfaceState.BURNT && terrainCells.emberUntilTick[index] > world.tick) terrainCells.glowingEmbers.push(index);
}

/** Trees and palms overlap their neighbours, so they are drawn after the ground, row by row (back to front). */
function stampVegetation() {
  for (let index = 0; index < CELL_COUNT; index++) {
    if (world.surface[index] !== SurfaceState.UNBURNT) continue;
    const x = cellColumn(index);
    const y = cellRow(index);
    const variation = CELL_NOISE[index * 32 + 25];
    if (world.landType[index] === FOREST) {
      const isBig = variation > 0.45;
      const tree = isBig ? TREE_LARGE : TREE_SMALL;
      const shift = Math.floor(CELL_NOISE[index * 32 + 24] * 3) - 1;
      stampSprite(terrainPixels, MAP_ART_WIDTH, MAP_ART_HEIGHT, x * CELL + (isBig ? -1 : 0) + shift, y * CELL + CELL - tree.height + (variation > 0.8 ? -1 : 0), tree);
    } else if (world.landType[index] === OIL_PALM && (x + y) % 2 === 0) {   // triangular planting pattern
      stampSprite(terrainPixels, MAP_ART_WIDTH, MAP_ART_HEIGHT, x * CELL - 1, y * CELL - 1, OIL_PALM_TREE);
    }
  }
}

function repaintTerrain(view) {
  syncWithNewRun();
  terrainCells.burning = [];
  terrainCells.smouldering = [];
  terrainCells.glowingEmbers = [];
  for (let index = 0; index < CELL_COUNT; index++) {
    trackCellEvents(index);
    const kind = view === ViewMode.SURFACE ? surfaceTileKind(index) : undergroundTileKind(index);
    const left = (index % GRID_WIDTH) * CELL;
    const top = ((index / GRID_WIDTH) | 0) * CELL;
    const puddles = WETTABLE_KINDS.has(kind) ? puddlePixelsFor(world.moisture[index]) : 0;
    paintTerrainTile(terrainPixels, MAP_ART_WIDTH, left, top, kind, index, puddles, kind === 'water' ? waterEdgeMask(index) : 0);
    if (view === ViewMode.UNDERGROUND && world.surface[index] === SurfaceState.FIREBREAK) paintDashedOutline(terrainPixels, left, top);
  }
  if (view === ViewMode.SURFACE) stampVegetation();
  terrainContext.putImageData(terrainImage, 0, 0);
}

/** Returns the cached terrain canvas, repainting it first if something changed. */
export function getTerrainCanvas(view) {
  if (isDirty) {
    repaintTerrain(view);
    isDirty = false;
  }
  return terrainCanvas;
}
