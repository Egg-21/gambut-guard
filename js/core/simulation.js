/**
 * The fire model: a stochastic two-layer cellular automaton. This module has no DOM access –
 * it only reads the world arrays and the current conditions, so it can be tested on its own.
 *
 * conditions = { windDirectionIndex, windSpeed, moisturePercent, isElNino }
 */
import {
  CELL_COUNT, LandType, LAND_PROPERTIES, SurfaceState, UndergroundState, FIRE_MODEL,
  WIND_DIRECTIONS, NEIGHBOURS_8, NEIGHBOURS_4, ToolId, FIRE_TRUCK_ACTIVE_TICKS, FIRE_TRUCK_RADIUS,
} from '../config/constants.js';
import { cellIndex, cellColumn, cellRow, isInsideGrid, clamp } from './grid.js';

const { PEAT, WATER } = LandType;
const { UNBURNT, BURNING, BURNT, FIREBREAK } = SurfaceState;
const { NONE, SMOULDERING, BURNT_OUT } = UndergroundState;

/** The whole state of the map. New arrays are created for every run (runId tells observers a new run began). */
export const world = {
  runId: 0,
  landType: new Uint8Array(CELL_COUNT),
  moistureOffset: new Float32Array(CELL_COUNT),
  moisture: new Float32Array(CELL_COUNT),
  surface: new Uint8Array(CELL_COUNT),
  surfaceAge: new Uint8Array(CELL_COUNT),
  underground: new Uint8Array(CELL_COUNT),
  undergroundAge: new Uint8Array(CELL_COUNT),
  tick: 0,
  fireTrucks: [],              // { x, y, ticksLeft }
  toolsUsed: new Set(),
  peatIgnitedTotal: 0,
};

/** Ambient moisture from the slider; El Niño makes everything drier. */
export function ambientMoisture(conditions) {
  return (conditions.moisturePercent / 100) * (conditions.isElNino ? FIRE_MODEL.elNinoMoistureFactor : 1);
}

/** Each cell relaxes toward its own target moisture (ambient + local offset). Water is always wet. */
function targetMoisture(index, ambient) {
  return world.landType[index] === WATER ? 1 : clamp(ambient + world.moistureOffset[index], 0, 1);
}

function placeCells(cells, onCell) {
  for (const [x, y] of cells || []) onCell(cellIndex(x, y));
}

/** Starts a new run on the given landscape (from buildLandscape) and scenario. O(W·H). */
export function resetWorld(scenario, landscape, conditions) {
  world.runId++;
  world.landType = landscape.landType;
  world.moistureOffset = landscape.moistureOffset;
  world.moisture = new Float32Array(CELL_COUNT);
  world.surface = new Uint8Array(CELL_COUNT);
  world.surfaceAge = new Uint8Array(CELL_COUNT);
  world.underground = new Uint8Array(CELL_COUNT);
  world.undergroundAge = new Uint8Array(CELL_COUNT);
  const ambient = ambientMoisture(conditions);
  for (let index = 0; index < CELL_COUNT; index++) world.moisture[index] = targetMoisture(index, ambient);
  world.tick = 0;
  world.fireTrucks = [];
  world.toolsUsed = new Set();
  world.peatIgnitedTotal = 0;
  placeCells(landscape.clearedCells, (index) => { world.surface[index] = FIREBREAK; });
  placeCells(landscape.startingFires || scenario.startingFires, (index) => {
    if (world.landType[index] !== WATER) world.surface[index] = BURNING;
  });
  placeCells(scenario.startingSmoulder, (index) => {
    if (world.landType[index] !== PEAT) return;
    world.underground[index] = SMOULDERING;
    world.peatIgnitedTotal++;
  });
}

/** Step 1 of a tick: moisture slowly returns toward its target, so rewetting wears off over time. */
function relaxMoisture(conditions) {
  const ambient = ambientMoisture(conditions);
  for (let index = 0; index < CELL_COUNT; index++) {
    if (world.landType[index] === WATER) {
      world.moisture[index] = 1;
      continue;
    }
    world.moisture[index] += (targetMoisture(index, ambient) - world.moisture[index]) * FIRE_MODEL.moistureRecoveryRate;
  }
}

/** Chance that fire jumps from a burning cell to the neighbour at (dx, dy). */
function surfaceSpreadChance(neighbour, dx, dy, wind) {
  const distance = Math.hypot(dx, dy);
  const alignment = (dx * wind.dx + dy * wind.dy) / (distance * wind.length);   // 1 = downwind, -1 = upwind
  const windFactor = Math.max(FIRE_MODEL.minimumWindFactor, 1 + wind.speed * FIRE_MODEL.windEffect * alignment);
  return FIRE_MODEL.surfaceSpreadChance * (1 - world.moisture[neighbour]) * LAND_PROPERTIES[world.landType[neighbour]].ignitability
    * windFactor * (wind.isElNino ? FIRE_MODEL.elNinoSurfaceFactor : 1) / (distance > 1 ? FIRE_MODEL.diagonalPenalty : 1);
}

/** Surface fire spreads to the 8 neighbours. */
function spreadSurfaceFire(index, next, wind) {
  const x = cellColumn(index);
  const y = cellRow(index);
  for (const [dx, dy] of NEIGHBOURS_8) {
    if (!isInsideGrid(x + dx, y + dy)) continue;
    const neighbour = cellIndex(x + dx, y + dy);
    if (world.surface[neighbour] !== UNBURNT || next.surface[neighbour] !== UNBURNT || world.landType[neighbour] === WATER) continue;
    if (Math.random() < surfaceSpreadChance(neighbour, dx, dy, wind)) {
      next.surface[neighbour] = BURNING;
      world.surfaceAge[neighbour] = 0;
    }
  }
}

/** A burning cell may burn out, and on peat it may sink into the ground. Returns true if the peat caught fire. */
function burnSurfaceCell(index, next, isElNino) {
  world.surfaceAge[index]++;
  if (world.surfaceAge[index] > LAND_PROPERTIES[world.landType[index]].minBurnTicks && Math.random() < FIRE_MODEL.burnOutChance) {
    next.surface[index] = BURNT;
  }
  const dryness = 1 - world.moisture[index];
  const canSink = world.landType[index] === PEAT && world.underground[index] === NONE && next.underground[index] === NONE;
  if (canSink && Math.random() < FIRE_MODEL.peatIgnitionChance * dryness * dryness * (isElNino ? FIRE_MODEL.elNinoPeatIgnitionFactor : 1)) {
    next.underground[index] = SMOULDERING;
    world.undergroundAge[index] = 0;
    world.peatIgnitedTotal++;
    return true;
  }
  return false;
}

/** Underground fire creeps slowly to its 4 neighbours, and only into peat. */
function spreadUndergroundFire(index, next, isElNino) {
  const x = cellColumn(index);
  const y = cellRow(index);
  for (const [dx, dy] of NEIGHBOURS_4) {
    if (!isInsideGrid(x + dx, y + dy)) continue;
    const neighbour = cellIndex(x + dx, y + dy);
    if (world.landType[neighbour] !== PEAT || world.underground[neighbour] !== NONE || next.underground[neighbour] !== NONE) continue;
    const dryness = 1 - world.moisture[neighbour];
    if (Math.random() < FIRE_MODEL.undergroundSpreadChance * dryness * dryness * (isElNino ? FIRE_MODEL.elNinoUndergroundFactor : 1)) {
      next.underground[neighbour] = SMOULDERING;
      world.undergroundAge[neighbour] = 0;
      world.peatIgnitedTotal++;
    }
  }
}

function isSurfaceFireNear(x, y, radius) {
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (isInsideGrid(x + dx, y + dy) && world.surface[cellIndex(x + dx, y + dy)] === BURNING) return true;
    }
  }
  return false;
}

/**
 * One smouldering cell: wet peat goes out, old fire uses the peat up, otherwise it spreads and may
 * relight the surface above it (re-emergence). Returns true for a "surprise" re-emergence far from flames.
 */
function updateSmoulderingCell(index, next, isElNino) {
  world.undergroundAge[index]++;
  if (world.moisture[index] > FIRE_MODEL.wetPeatLimit) {
    next.underground[index] = NONE;
    return false;
  }
  if (world.undergroundAge[index] > FIRE_MODEL.smoulderLifetimeTicks) {
    next.underground[index] = BURNT_OUT;
    return false;
  }
  spreadUndergroundFire(index, next, isElNino);
  const surfaceIsUnburnt = world.surface[index] === UNBURNT && next.surface[index] === UNBURNT;
  if (surfaceIsUnburnt && Math.random() < FIRE_MODEL.reEmergenceChance * (1 - world.moisture[index])) {
    next.surface[index] = BURNING;
    world.surfaceAge[index] = 0;
    return !isSurfaceFireNear(cellColumn(index), cellRow(index), 2);
  }
  return false;
}

/** Fire trucks put out SURFACE flames in a 5×5 area. The underground layer is not touched. */
function sprayAroundTruck(truck) {
  for (let dy = -FIRE_TRUCK_RADIUS; dy <= FIRE_TRUCK_RADIUS; dy++) {
    for (let dx = -FIRE_TRUCK_RADIUS; dx <= FIRE_TRUCK_RADIUS; dx++) {
      if (!isInsideGrid(truck.x + dx, truck.y + dy)) continue;
      const index = cellIndex(truck.x + dx, truck.y + dy);
      if (world.surface[index] === BURNING) world.surface[index] = UNBURNT;   // flames out, can burn again later
    }
  }
}

function runFireTrucks() {
  for (const truck of world.fireTrucks) {
    sprayAroundTruck(truck);
    truck.ticksLeft--;
  }
  world.fireTrucks = world.fireTrucks.filter((truck) => truck.ticksLeft > 0);
}

function windFromConditions(conditions) {
  const direction = WIND_DIRECTIONS[conditions.windDirectionIndex];
  return { dx: direction.dx, dy: direction.dy, length: Math.hypot(direction.dx, direction.dy), speed: conditions.windSpeed, isElNino: conditions.isElNino };
}

export function countCells(states, state) {
  let count = 0;
  for (let index = 0; index < CELL_COUNT; index++) if (states[index] === state) count++;
  return count;
}

/**
 * Advances the model by one tick (4 hours). Synchronous update: the next state is computed from a copy
 * of the current one, so the order in which cells are visited does not matter.
 * Time complexity: O(W·H) per tick (every cell looks at a fixed number of neighbours).
 * Returns events for the interface: { newUndergroundFire, surpriseReEmergence, fireIsOut }.
 */
export function advanceOneTick(conditions) {
  const wind = windFromConditions(conditions);
  relaxMoisture(conditions);
  const next = { surface: world.surface.slice(), underground: world.underground.slice() };
  let newUndergroundFire = false;
  let surpriseReEmergence = false;

  for (let index = 0; index < CELL_COUNT; index++) {
    if (world.surface[index] === BURNING) {
      spreadSurfaceFire(index, next, wind);
      if (burnSurfaceCell(index, next, wind.isElNino)) newUndergroundFire = true;
    }
    if (world.underground[index] === SMOULDERING && updateSmoulderingCell(index, next, wind.isElNino)) surpriseReEmergence = true;
  }

  world.surface.set(next.surface);
  world.underground.set(next.underground);
  world.tick++;
  runFireTrucks();
  const fireIsOut = countCells(world.surface, BURNING) === 0 && countCells(world.underground, SMOULDERING) === 0;
  return { newUndergroundFire, surpriseReEmergence, fireIsOut };
}

/** Changes the cells of a rewet (3×3) or ignite / firebreak (1 cell) action. */
function applyAreaTool(toolId, x, y) {
  const radius = toolId === ToolId.REWET ? 1 : 0;
  let changed = false;
  let firebreakCellsBuilt = 0;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      if (!isInsideGrid(x + dx, y + dy)) continue;
      const index = cellIndex(x + dx, y + dy);
      if (world.landType[index] === WATER) continue;
      if (toolId === ToolId.IGNITE && world.surface[index] === UNBURNT) {
        world.surface[index] = BURNING;
        world.surfaceAge[index] = 0;
        changed = true;
      } else if (toolId === ToolId.FIREBREAK && world.surface[index] === UNBURNT) {   // only on unburnt land
        world.surface[index] = FIREBREAK;
        firebreakCellsBuilt++;
        changed = true;
      } else if (toolId === ToolId.REWET) {
        world.moisture[index] = 1;
        changed = true;
      }
    }
  }
  return { changed, firebreakCellsBuilt };
}

/** Uses a tool on cell (x, y). Returns { changed, firebreakCellsBuilt }. */
export function applyTool(toolId, x, y) {
  let result;
  if (toolId === ToolId.FIRE_TRUCK) {          // a truck is an object on the map, not a change to the soil
    const truck = { x, y, ticksLeft: FIRE_TRUCK_ACTIVE_TICKS };
    world.fireTrucks.push(truck);
    sprayAroundTruck(truck);
    result = { changed: true, firebreakCellsBuilt: 0 };
  } else {
    result = applyAreaTool(toolId, x, y);
  }
  if (result.changed && toolId !== ToolId.IGNITE) world.toolsUsed.add(toolId);
  return result;
}

/** Share of burnable land that has burned, in whole percent (water and firebreaks are not counted). */
export function burnedPercentage() {
  let burned = 0;
  let burnable = 0;
  for (let index = 0; index < CELL_COUNT; index++) {
    if (world.surface[index] === FIREBREAK || world.landType[index] === WATER) continue;
    burnable++;
    if (world.surface[index] === BURNING || world.surface[index] === BURNT) burned++;
  }
  return burnable ? Math.round((burned / burnable) * 100) : 0;
}

export const countSmoulderingCells = () => countCells(world.underground, SMOULDERING);
