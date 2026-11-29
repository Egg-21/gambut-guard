/**
 * Random map generator for Free play ("New map").
 * Inspired by the general pattern of lowland peat landscapes – a river with riverside forest,
 * a peat dome between, oil palm estates with straight drainage canals. It is NOT real map data.
 */
import { GRID_WIDTH, GRID_HEIGHT, CELL_COUNT, LandType, NEIGHBOURS_4, NEIGHBOURS_8 } from '../config/constants.js';
import { createSeededRandom, createValueNoise, randomInteger } from './random.js';
import { cellIndex, cellColumn, cellRow, isInsideGrid, clamp, carveVerticalWater, carveHorizontalWater, dryPeatNearCanals } from './grid.js';

const { PEAT, FOREST, OIL_PALM, WATER } = LandType;
const MAX_ATTEMPTS = 40;

/** Accepted share of each land type, so every generated map looks like a plausible peat landscape. */
const COMPOSITION_LIMITS = Object.freeze({
  [PEAT]: [0.45, 0.65],
  [FOREST]: [0.15, 0.30],
  [OIL_PALM]: [0.10, 0.25],
  [WATER]: [0, 0.08],
});

/**
 * ALGORITHM – multi-source breadth-first search (BFS) distance field.
 * Gives every cell its distance (in 4-neighbour steps) to the nearest water cell.
 * All water cells start in the queue at distance 0; each cell is added to the queue exactly once,
 * when it is first reached, so the first distance found is the shortest one.
 * Data structure: a FIFO queue stored in a fixed-size Int32Array with a moving head pointer
 * (no Array.shift(), which would cost O(n) per removal).
 * Time complexity: O(W·H) – every cell is enqueued once and checks 4 neighbours.
 * Space complexity: O(W·H) for the distance array and the queue.
 * Unreachable cells keep the distance -1.
 */
export function computeDistanceToWater(landType) {
  const distance = new Int16Array(CELL_COUNT).fill(-1);
  const queue = new Int32Array(CELL_COUNT);
  let head = 0;
  let tail = 0;
  for (let index = 0; index < CELL_COUNT; index++) {
    if (landType[index] === WATER) {
      distance[index] = 0;
      queue[tail++] = index;
    }
  }
  while (head < tail) {
    const index = queue[head++];
    const x = cellColumn(index);
    const y = cellRow(index);
    for (const [dx, dy] of NEIGHBOURS_4) {
      const neighbourX = x + dx;
      const neighbourY = y + dy;
      if (!isInsideGrid(neighbourX, neighbourY)) continue;
      const neighbour = cellIndex(neighbourX, neighbourY);
      if (distance[neighbour] < 0) {
        distance[neighbour] = distance[index] + 1;
        queue[tail++] = neighbour;
      }
    }
  }
  return distance;
}

/** 1) River from one map edge to the other: base line + two sine waves + a smoothed random walk. */
function carveRiver(landType, random) {
  const isHorizontal = random() < 0.6;
  const length = isHorizontal ? GRID_WIDTH : GRID_HEIGHT;
  const span = isHorizontal ? GRID_HEIGHT : GRID_WIDTH;
  const nearStartEdge = random() < 0.5;
  const basePosition = nearStartEdge
    ? randomInteger(random, 4, Math.floor(span * 0.3))
    : randomInteger(random, Math.ceil(span * 0.7), span - 5);
  const amplitude1 = 1 + random() * 2;
  const period1 = 4 + random() * 4;
  const phase1 = random() * 6;
  const amplitude2 = 0.5 + random() * 1.2;
  const period2 = 1.8 + random() * 1.5;
  const phase2 = random() * 6;

  let walk = 0;
  const centreLine = [];
  for (let t = 0; t < length; t++) {
    walk = walk * 0.85 + (random() - 0.5) * 1.2;
    centreLine.push(Math.round(basePosition + amplitude1 * Math.sin(t / period1 + phase1)
      + amplitude2 * Math.sin(t / period2 + phase2) + walk));
  }
  const positionAt = (t) => clamp(centreLine[t], 1, span - 2);
  const widthNoise = createValueNoise(random, 6, GRID_WIDTH, GRID_HEIGHT);
  const wideThreshold = isHorizontal ? 0.75 : 0.62;   // long rivers get fewer wide stretches

  if (isHorizontal) {
    carveHorizontalWater(landType, 0, GRID_WIDTH - 1, positionAt);
    for (let x = 0; x < GRID_WIDTH; x++) {
      if (widthNoise(x, positionAt(x)) > wideThreshold) landType[cellIndex(x, positionAt(x) + 1)] = WATER;
    }
  } else {
    carveVerticalWater(landType, 0, GRID_HEIGHT - 1, positionAt);
    for (let y = 0; y < GRID_HEIGHT; y++) {
      if (widthNoise(positionAt(y), y) > wideThreshold) landType[cellIndex(positionAt(y) + 1, y)] = WATER;
    }
  }
  return { isHorizontal, nearStartEdge };
}

/** 2) Riverside forest: a band along the river, 1–4 cells wide (width follows value noise). */
function growRiversideForest(landType, distance, random) {
  const bandNoise = createValueNoise(random, 5, GRID_WIDTH, GRID_HEIGHT);
  for (let index = 0; index < CELL_COUNT; index++) {
    const bandWidth = 1 + Math.round(bandNoise(cellColumn(index), cellRow(index)) * 3);
    if (distance[index] > 0 && distance[index] <= bandWidth) landType[index] = FOREST;
  }
}

/** 3) Peat dome: far from the river stays peat, with irregular patches of remnant swamp forest near its centre. */
function growPeatSwampPatches(landType, distance, random) {
  const patchNoise = createValueNoise(random, 4, GRID_WIDTH, GRID_HEIGHT);
  let maxDistance = 1;
  for (let index = 0; index < CELL_COUNT; index++) maxDistance = Math.max(maxDistance, distance[index]);
  for (let index = 0; index < CELL_COUNT; index++) {
    if (landType[index] !== PEAT) continue;
    const towardsDomeCentre = distance[index] / maxDistance;
    if (patchNoise(cellColumn(index), cellRow(index)) > 0.8 - 0.2 * towardsDomeCentre) landType[index] = FOREST;
  }
}

/** Maps estate coordinates (u along the map edge, v away from it) to grid cells for the chosen edge. */
function edgeMapper(edge) {
  if (edge === 'top') return (u, v) => [u, v];
  if (edge === 'bottom') return (u, v) => [u, GRID_HEIGHT - 1 - v];
  if (edge === 'left') return (u, v) => [v, u];
  return (u, v) => [GRID_WIDTH - 1 - v, u];
}

/**
 * 4) Oil palm: 1–3 neat rectangular blocks side by side along the edge away from the river.
 * 5) Drainage canals: straight lines between the blocks and along the estate; sometimes one cuts into the dome.
 * Returns the canal cells (they dry the peat next to them later).
 */
function layOutPlantation(landType, random, river) {
  const edge = river.isHorizontal ? (river.nearStartEdge ? 'bottom' : 'top') : (river.nearStartEdge ? 'right' : 'left');
  const edgeLength = edge === 'top' || edge === 'bottom' ? GRID_WIDTH : GRID_HEIGHT;
  const toCell = edgeMapper(edge);
  const blockCount = random() < 0.2 ? 1 : randomInteger(random, 2, 3);
  const blockWidth = randomInteger(random, 7, 10);
  const blockDepth = randomInteger(random, 7, 10);
  const estateWidth = blockCount * blockWidth + (blockCount - 1);
  const estateStart = randomInteger(random, 1, Math.max(1, edgeLength - estateWidth - 1));
  const canalCells = [];
  const addCanal = (u, v) => {
    const [x, y] = toCell(u, v);
    if (!isInsideGrid(x, y)) return;
    landType[cellIndex(x, y)] = WATER;
    canalCells.push([x, y]);
  };

  for (let block = 0; block < blockCount; block++) {
    for (let du = 0; du < blockWidth; du++) {
      for (let v = 0; v < blockDepth; v++) {
        const [x, y] = toCell(estateStart + block * (blockWidth + 1) + du, v);
        if (isInsideGrid(x, y) && landType[cellIndex(x, y)] !== WATER) landType[cellIndex(x, y)] = OIL_PALM;
      }
    }
  }
  for (let block = 1; block < blockCount; block++) {
    for (let v = 0; v <= blockDepth; v++) addCanal(estateStart + block * (blockWidth + 1) - 1, v);
  }
  for (let u = estateStart - 1; u <= estateStart + estateWidth; u++) addCanal(u, blockDepth);
  if (random() < 0.5) {
    const canalStart = estateStart + randomInteger(random, 0, estateWidth - 1);
    const canalLength = randomInteger(random, 5, 10);
    for (let v = blockDepth + 1; v <= blockDepth + canalLength; v++) addCanal(canalStart, v);
  }
  return canalCells;
}

/**
 * 6) Smoothing in cellular-automaton style: a peat or forest cell with at most one neighbour of its
 * own type is isolated, so it takes the type most of its neighbours have. Water and oil palm stay.
 * O(W·H) per pass.
 */
function smoothIsolatedCells(landType, passes) {
  for (let pass = 0; pass < passes; pass++) {
    const next = landType.slice();
    for (let index = 0; index < CELL_COUNT; index++) {
      if (landType[index] === WATER || landType[index] === OIL_PALM) continue;
      const neighbourCounts = [0, 0, 0, 0];
      for (const [dx, dy] of NEIGHBOURS_8) {
        const x = cellColumn(index) + dx;
        const y = cellRow(index) + dy;
        if (isInsideGrid(x, y)) neighbourCounts[landType[cellIndex(x, y)]]++;
      }
      if (neighbourCounts[landType[index]] <= 1) next[index] = neighbourCounts[FOREST] > neighbourCounts[PEAT] ? FOREST : PEAT;
    }
    landType.set(next);
  }
}

function landTypeShares(landType) {
  const counts = [0, 0, 0, 0];
  for (let index = 0; index < CELL_COUNT; index++) counts[landType[index]]++;
  return counts.map((count) => count / CELL_COUNT);
}

/** 7) Composition rule: the mix of land types must look like a real lowland peat landscape. */
function hasRealisticComposition(shares) {
  return Object.entries(COMPOSITION_LIMITS).every(([type, [min, max]]) => {
    const share = shares[type];
    return type === String(WATER) ? share < max : share >= min && share <= max;
  });
}

/** The starting fire is always on a peat cell that does not touch water. */
function isGoodFireStart(landType, index) {
  if (landType[index] !== PEAT) return false;
  const x = cellColumn(index);
  const y = cellRow(index);
  if (x < 2 || y < 2 || x > GRID_WIDTH - 3 || y > GRID_HEIGHT - 3) return false;
  return NEIGHBOURS_8.every(([dx, dy]) => landType[cellIndex(x + dx, y + dy)] !== WATER);
}

function pickStartingFire(landType, random) {
  const candidates = [];
  for (let index = 0; index < CELL_COUNT; index++) if (isGoodFireStart(landType, index)) candidates.push(index);
  if (!candidates.length) return [[GRID_WIDTH >> 1, GRID_HEIGHT >> 1]];
  const chosen = candidates[Math.floor(random() * candidates.length)];
  const x = cellColumn(chosen);
  const y = cellRow(chosen);
  return [[x, y], ...[[x + 1, y], [x, y + 1]].filter(([cx, cy]) => isGoodFireStart(landType, cellIndex(cx, cy)))];
}

function generateOneAttempt(landType, random) {
  const river = carveRiver(landType, random);
  const distance = computeDistanceToWater(landType);
  growRiversideForest(landType, distance, random);
  growPeatSwampPatches(landType, distance, random);
  const canalCells = layOutPlantation(landType, random, river);
  smoothIsolatedCells(landType, 2);
  return { river, canalCells };
}

/**
 * Builds a generated landscape. If the mix of land types is unrealistic, it tries again with the
 * next seed (still deterministic, so Reset rebuilds exactly the same map from the same map number).
 */
export function buildGeneratedLandscape(landscape, firstRandom, seed) {
  const baseMoisture = landscape.moistureOffset.slice();
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const random = attempt === 0 ? firstRandom : createSeededRandom(seed + attempt * 7919);
    landscape.landType.fill(PEAT);
    landscape.moistureOffset.set(baseMoisture);
    const { river, canalCells } = generateOneAttempt(landscape.landType, random);
    const shares = landTypeShares(landscape.landType);
    if (hasRealisticComposition(shares) || attempt === MAX_ATTEMPTS - 1) {
      dryPeatNearCanals(landscape, canalCells, 2, 0.1);
      return {
        startingFires: pickStartingFire(landscape.landType, random),
        generatorAttempts: attempt + 1,
        landShares: shares,
        riverOrientation: river.isHorizontal ? 'horizontal' : 'vertical',
      };
    }
  }
  return {};
}
