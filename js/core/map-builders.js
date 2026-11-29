/**
 * Map builders: each one draws the land for one scenario into a landscape
 * { landType, moistureOffset } using a seeded random generator, so the map is identical every run.
 * The real-world case maps are illustrative only – NOT real map data.
 */
import { GRID_WIDTH, GRID_HEIGHT, CELL_COUNT, LandType, LAND_PROPERTIES } from '../config/constants.js';
import { createSeededRandom } from './random.js';
import { cellIndex, carveVerticalWater, carveHorizontalWater, dryPeatNearCanals } from './grid.js';
import { buildGeneratedLandscape } from './map-generator.js';

const { FOREST, OIL_PALM, WATER } = LandType;

/** Calls `visit(x, y, index)` for every cell, row by row. */
function forEachCell(visit) {
  for (let y = 0; y < GRID_HEIGHT; y++) {
    for (let x = 0; x < GRID_WIDTH; x++) visit(x, y, cellIndex(x, y));
  }
}

function setWaterCells(landType, cells) {
  for (const [x, y] of cells) landType[cellIndex(x, y)] = WATER;
}

function verticalLine(x, firstRow, lastRow) {
  const cells = [];
  for (let y = firstRow; y <= lastRow; y++) cells.push([x, y]);
  return cells;
}

function horizontalLine(y, firstColumn, lastColumn) {
  const cells = [];
  for (let x = firstColumn; x <= lastColumn; x++) cells.push([x, y]);
  return cells;
}

/** Each builder may return extras, e.g. { clearedCells } or { startingFires }. */
const MAP_BUILDERS = {
  classicFreePlay({ landType }, random) {
    forEachCell((x, y, index) => {
      if (x >= 28 && x <= 41 && y >= 19 && y <= 27) landType[index] = OIL_PALM;
      const dx = x - 31;
      const dy = y - 7;
      const angle = Math.atan2(dy, dx);
      if (Math.hypot(dx, dy) < 6 + Math.sin(angle * 3) * 1.2 + (random() - 0.5)) landType[index] = FOREST;
    });
    carveVerticalWater(landType, 0, 17, (y) => Math.round(21 + 2.5 * Math.sin(y / 3.5)));   // river ends at row 17
  },

  levelFirstSmoke({ landType }) {
    const riverColumn = (y) => Math.round(30 + 2 * Math.sin(y / 4));
    carveVerticalWater(landType, 0, GRID_HEIGHT - 1, riverColumn);
    forEachCell((x, y, index) => {
      if (landType[index] === WATER) return;
      if (x > riverColumn(y) + 1) landType[index] = FOREST;
      if (x >= 2 && x <= 10 && y >= 10 && y <= 20) landType[index] = OIL_PALM;
    });
  },

  levelDrainedEdge(landscape, random) {
    const { landType } = landscape;
    forEachCell((x, y, index) => {
      if (x <= 12 && y >= 8 && y <= 18) landType[index] = OIL_PALM;
      if (x >= 36 + Math.round(Math.sin(y / 3) * 1.5 + (random() - 0.5) * 2)) landType[index] = FOREST;
    });
    const canal = verticalLine(14, 0, 18);
    setWaterCells(landType, canal);
    dryPeatNearCanals(landscape, canal, 2, 0.12);
  },

  levelHiddenFire(landscape, random) {
    const { landType } = landscape;
    forEachCell((x, y, index) => {
      if (x <= 9 && y >= 5 && y <= 24) landType[index] = OIL_PALM;
      if (x >= 33 + Math.round(2 * Math.sin(y / 3) + (random() - 0.5) * 2)) landType[index] = FOREST;
    });
    const canal = verticalLine(18, 0, 12);
    setWaterCells(landType, canal);
    dryPeatNearCanals(landscape, canal, 2, 0.1);
  },

  levelWindStorm({ landType }, random) {
    forEachCell((x, y, index) => {
      if (x >= 36 + Math.round(Math.sin(y / 3) * 1.5 + (random() - 0.5) * 2)) landType[index] = FOREST;
      if (x >= 16 && x <= 26 && y >= 2 && y <= 9) landType[index] = OIL_PALM;
    });
  },

  levelElNinoInferno({ landType }, random) {
    const riverRow = (x) => 17 + Math.round(Math.sin(x / 3));
    carveHorizontalWater(landType, 0, 21, riverRow);
    forEachCell((x, y, index) => {
      if (landType[index] === WATER) return;
      if (x <= 13 && y > riverRow(x)) landType[index] = OIL_PALM;
      if (Math.hypot(x - 9, y - 8) < 5 + (random() - 0.5) * 1.5) landType[index] = FOREST;
      if (x >= 35 + Math.round(Math.sin(y / 3) * 1.5 + (random() - 0.5) * 2)) landType[index] = FOREST;
    });
  },

  caseDrainedDome(landscape, random) {
    const { landType } = landscape;
    const riverRow = (x) => Math.round(4 + 1.6 * Math.sin(x / 4.5));
    carveHorizontalWater(landType, 0, GRID_WIDTH - 1, riverRow);
    forEachCell((x, y, index) => {
      if (landType[index] === WATER) return;
      if (Math.abs(y - riverRow(x)) <= 2 + Math.round(random() * 1.4)) landType[index] = FOREST;
      if ((x >= 30 && y >= 18) || (x <= 11 && y >= 23)) landType[index] = OIL_PALM;
    });
    const canals = [...horizontalLine(15, 3, GRID_WIDTH - 1)];
    for (const column of [13, 25, 37]) canals.push(...verticalLine(column, 9, 26));
    setWaterCells(landType, canals);
    dryPeatNearCanals(landscape, canals, 2, 0.12);
  },

  caseOilPalmEstate(landscape, random) {
    const { landType } = landscape;
    forEachCell((x, y, index) => {
      if (x >= 23) landType[index] = OIL_PALM;
    });
    forEachCell((x, y, index) => {
      if (x < 23 && Math.hypot(x - 8, y - 14) < 5.5 + (random() - 0.5) * 1.5) landType[index] = FOREST;
    });
    const canals = [];
    for (const column of [23, 31, 39]) canals.push(...verticalLine(column, 0, GRID_HEIGHT - 1));
    for (const row of [10, 20]) canals.push(...horizontalLine(row, 23, GRID_WIDTH - 1));
    setWaterCells(landType, canals);
    dryPeatNearCanals(landscape, canals, 2, 0.12);
  },

  caseRiversideForest({ landType }, random) {
    const riverRow = (x) => Math.round(15 + 3 * Math.sin(x / 5) + 1.2 * Math.sin(x / 2.3));
    carveHorizontalWater(landType, 0, GRID_WIDTH - 1, riverRow);
    forEachCell((x, y, index) => {
      if (landType[index] === WATER) return;
      if (Math.abs(y - riverRow(x)) <= 3 + Math.round(random() * 1.5)) landType[index] = FOREST;
      if (x >= 36 && y >= 24) landType[index] = OIL_PALM;
    });
  },

  caseVillageEdge({ landType }) {
    const clearedCells = [];
    for (let y = 9; y <= 20; y++) clearedCells.push(...horizontalLine(y, 3, 12));   // fields and houses (bare soil)
    const riverColumn = (y) => Math.round(33 + 1.5 * Math.sin(y / 4));
    carveVerticalWater(landType, 0, GRID_HEIGHT - 1, riverColumn);
    forEachCell((x, y, index) => {
      if (landType[index] === WATER) return;
      if ((x >= 3 && x <= 12 && y >= 22 && y <= 27) || (x >= 15 && x <= 21 && y >= 3 && y <= 7)) landType[index] = OIL_PALM;
      if (x > riverColumn(y) + 2) landType[index] = FOREST;
    });
    return { clearedCells };
  },

  generatedLandscape(landscape, random, scenario) {
    return buildGeneratedLandscape(landscape, random, scenario.seed);
  },
};

/** Smooth moisture pattern plus a little noise – the same every time thanks to the seeded generator. */
function fillBaseMoisture(moistureOffset, random) {
  for (let index = 0; index < CELL_COUNT; index++) {
    const x = index % GRID_WIDTH;
    const y = (index / GRID_WIDTH) | 0;
    moistureOffset[index] = Math.sin(x / 5) * 0.12 + Math.cos(y / 4) * 0.1 + (random() - 0.5) * 0.1;
  }
}

/** Forest shade keeps soil wetter, drained plantations are drier. */
function addLandMoistureBias({ landType, moistureOffset }) {
  for (let index = 0; index < CELL_COUNT; index++) {
    if (landType[index] !== WATER) moistureOffset[index] += LAND_PROPERTIES[landType[index]].moistureBias;
  }
}

/** Builds the land for a scenario. Returns { landType, moistureOffset, clearedCells?, startingFires? }. */
export function buildLandscape(scenario) {
  const landscape = { landType: new Uint8Array(CELL_COUNT), moistureOffset: new Float32Array(CELL_COUNT) };
  const random = createSeededRandom(scenario.seed);
  fillBaseMoisture(landscape.moistureOffset, random);
  const extras = MAP_BUILDERS[scenario.mapBuilder](landscape, random, scenario) || {};
  addLandMoistureBias(landscape);
  return { ...landscape, ...extras };
}
