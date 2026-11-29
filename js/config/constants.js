/**
 * Fixed numbers and lookup tables shared by the whole app.
 * GambutGuard is a two-layer cellular automaton:
 *   - surface layer: vegetation that burns quickly (spreads to 8 neighbours)
 *   - underground layer: peat that smoulders slowly (spreads to 4 neighbours)
 * One simulation tick represents 4 hours, so 6 ticks make one day.
 */

export const GRID_WIDTH = 44;
export const GRID_HEIGHT = 30;
export const CELL_COUNT = GRID_WIDTH * GRID_HEIGHT;
export const TICKS_PER_DAY = 6;

export const LandType = Object.freeze({ PEAT: 0, FOREST: 1, OIL_PALM: 2, WATER: 3 });

/**
 * ignitability  – how easily the surface catches fire (multiplier)
 * minBurnTicks  – minimum number of ticks a surface cell keeps burning
 * moistureBias  – forest shade keeps soil wetter, drained plantations are drier
 */
export const LAND_PROPERTIES = Object.freeze([
  { name: 'Peat', ignitability: 1.0, minBurnTicks: 4, moistureBias: 0 },
  { name: 'Forest', ignitability: 0.7, minBurnTicks: 7, moistureBias: 0.08 },
  { name: 'Oil palm plantation', ignitability: 1.25, minBurnTicks: 3, moistureBias: -0.08 },
  { name: 'Canal / river', ignitability: 0, minBurnTicks: 0, moistureBias: 0 },
]);

export const SurfaceState = Object.freeze({ UNBURNT: 0, BURNING: 1, BURNT: 2, FIREBREAK: 3 });
export const UndergroundState = Object.freeze({ NONE: 0, SMOULDERING: 1, BURNT_OUT: 2 });

/** The numbers of the fire model, in one place so they are easy to explain and to find. */
export const FIRE_MODEL = Object.freeze({
  moistureRecoveryRate: 0.012,      // share of the gap to the target moisture closed every tick
  elNinoMoistureFactor: 0.6,        // El Niño makes the land 40% drier
  surfaceSpreadChance: 0.2,         // base chance that fire jumps to a neighbouring cell
  windEffect: 0.17,                 // how much each step of wind speed matters
  minimumWindFactor: 0.2,           // fire still creeps slowly against the wind
  diagonalPenalty: 1.4,             // diagonal neighbours are farther away
  elNinoSurfaceFactor: 1.3,
  burnOutChance: 0.5,               // chance per tick to burn out once minBurnTicks has passed
  peatIgnitionChance: 0.2,          // surface fire sinking into the peat below
  elNinoPeatIgnitionFactor: 1.5,
  wetPeatLimit: 0.8,                // peat wetter than this cannot smoulder
  smoulderLifetimeTicks: 45,        // about 7.5 days until the peat in a cell is used up
  undergroundSpreadChance: 0.035,
  elNinoUndergroundFactor: 1.6,
  reEmergenceChance: 0.006,         // smouldering peat relighting the surface above it
});

/** Wind directions, clockwise from north. The arrow means "the wind blows TOWARD this way". */
export const WIND_DIRECTIONS = Object.freeze([
  { label: 'N', name: 'north', dx: 0, dy: -1 },
  { label: 'NE', name: 'north-east', dx: 1, dy: -1 },
  { label: 'E', name: 'east', dx: 1, dy: 0 },
  { label: 'SE', name: 'south-east', dx: 1, dy: 1 },
  { label: 'S', name: 'south', dx: 0, dy: 1 },
  { label: 'SW', name: 'south-west', dx: -1, dy: 1 },
  { label: 'W', name: 'west', dx: -1, dy: 0 },
  { label: 'NW', name: 'north-west', dx: -1, dy: -1 },
]);

export const NEIGHBOURS_8 = Object.freeze([[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]);
export const NEIGHBOURS_4 = Object.freeze([[0, -1], [-1, 0], [1, 0], [0, 1]]);

export const ToolId = Object.freeze({ IGNITE: 'ignite', FIREBREAK: 'firebreak', REWET: 'rewet', FIRE_TRUCK: 'fireTruck' });

export const TOOLS = Object.freeze({
  ignite: { strategyName: null, description: 'Click to start a fire on the surface.' },
  firebreak: {
    strategyName: 'Firebreak',
    description: 'Click or drag to clear a strip of vegetation. Stops SURFACE fire only – fire in the peat passes beneath it.',
  },
  rewet: {
    strategyName: 'Rewetting',
    description: 'Click to soak a 3×3 area. Wet peat cannot burn, so this also puts out UNDERGROUND fire.',
  },
  fireTruck: {
    strategyName: 'Fire truck',
    description: 'Click to send a fire truck. It sprays a 5×5 area for 4 days and stops SURFACE flames only.',
  },
});
/** Order in which tools are listed as a strategy in the history ("Firebreak + Rewetting"). */
export const STRATEGY_TOOL_ORDER = Object.freeze([ToolId.FIREBREAK, ToolId.REWET, ToolId.FIRE_TRUCK]);

export const FIRE_TRUCK_ACTIVE_TICKS = 4 * TICKS_PER_DAY;
export const FIRE_TRUCK_RADIUS = 2;

export const ViewMode = Object.freeze({ SURFACE: 'surface', UNDERGROUND: 'underground' });

/** Simulation speed steps: only the time between ticks changes. */
export const SPEED_STEPS = Object.freeze([
  { intervalMs: 260, label: '0.5×' },
  { intervalMs: 130, label: '1×' },
  { intervalMs: 65, label: '2×' },
  { intervalMs: 33, label: '4×' },
]);
export const DEFAULT_SPEED_INDEX = 1;
