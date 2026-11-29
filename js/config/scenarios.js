/**
 * Scenario data. Every scenario is a plain object:
 *   mapBuilder       – name of the function in map-builders.js that draws the land
 *   seed             – seed for the random generator, so the same map comes back every time
 *   preset           – wind / moisture / season the scenario starts with
 *   budget           – tool supplies (null = unlimited)
 *   startingFires    – [x, y] cells that burn at the start
 *   startingSmoulder – [x, y] cells already burning inside the peat
 *   locked           – true when the player may not change the conditions
 */

export const ScenarioKind = Object.freeze({ FREE_PLAY: 'free', CHALLENGE: 'challenge', CASE: 'case' });

const NORMAL = 'normal';
const EL_NINO = 'elnino';

export const CLASSIC_FREE_PLAY = Object.freeze({
  label: 'Free play · Classic map',
  mapBuilder: 'classicFreePlay',
  seed: 7,
  budget: null,
  locked: false,
  preset: { windDirectionIndex: 2, windSpeed: 5, moisturePercent: 45, season: NORMAL },
  startingFires: [[8, 15], [9, 15], [8, 16]],
});

/** Builds the scenario object for a randomly generated Free-play map ("Map #48213"). */
export function createGeneratedFreePlay(seed) {
  return {
    label: `Free play · Map #${seed}`,
    mapBuilder: 'generatedLandscape',
    seed,
    budget: null,
    locked: false,
    preset: CLASSIC_FREE_PLAY.preset,
    startingFires: [],
  };
}

/** Challenge: 5 levels that get harder. Each was tested by script to be winnable, but not without a strategy. */
export const CHALLENGE_LEVELS = Object.freeze([
  {
    number: 1, name: 'First smoke', mapBuilder: 'levelFirstSmoke', seed: 101, maxBurnedPercent: 35,
    preset: { windDirectionIndex: 2, windSpeed: 3, moisturePercent: 50, season: NORMAL },
    budget: { ignite: 0, firebreak: 45, rewet: 20, fireTruck: 4 },
    startingFires: [[6, 12], [7, 12], [6, 18], [7, 18]],
    tip: 'Fire runs fastest downwind (east). Surround the plantation with a firebreak before you press Start.',
  },
  {
    number: 2, name: 'Drained edge', mapBuilder: 'levelDrainedEdge', seed: 202, maxBurnedPercent: 35,
    preset: { windDirectionIndex: 2, windSpeed: 5, moisturePercent: 40, season: NORMAL },
    budget: { ignite: 0, firebreak: 40, rewet: 20, fireTruck: 1 },
    startingFires: [[4, 9], [5, 9], [10, 12], [11, 12], [4, 17], [5, 17]],
    tip: 'The peat beside the drainage canal is very dry. Fire that reaches it sinks underground and passes beneath firebreaks – keep it out, or rewet it.',
  },
  {
    number: 3, name: 'Hidden fire', mapBuilder: 'levelHiddenFire', seed: 21, maxBurnedPercent: 30,
    preset: { windDirectionIndex: 2, windSpeed: 5, moisturePercent: 35, season: EL_NINO },
    budget: { ignite: 0, firebreak: 45, rewet: 25, fireTruck: 3 },
    startingFires: [[8, 11], [9, 11], [8, 12], [9, 18], [8, 19], [14, 15]],
    startingSmoulder: [[14, 15], [14, 16]],
    tip: 'One fire is already smouldering inside the peat. Firebreaks cannot stop it – rewet the ground around it.',
  },
  {
    number: 4, name: 'Wind storm', mapBuilder: 'levelWindStorm', seed: 404, maxBurnedPercent: 35,
    preset: { windDirectionIndex: 2, windSpeed: 8, moisturePercent: 35, season: NORMAL },
    budget: { ignite: 0, firebreak: 34, rewet: 14, fireTruck: 2 },
    startingFires: [[3, 5], [4, 5], [3, 15], [4, 16], [5, 25], [6, 25]],
    tip: 'Three fires and a strong wind. Two trucks are not enough – build one long line downwind and rewet behind it. Rewetting dries out after a few days: watch the Underground view and rewet again where the peat smoulders.',
  },
  {
    number: 5, name: 'El Niño inferno', mapBuilder: 'levelElNinoInferno', seed: 505, maxBurnedPercent: 25,
    preset: { windDirectionIndex: 2, windSpeed: 8, moisturePercent: 35, season: EL_NINO },
    budget: { ignite: 0, firebreak: 22, rewet: 10, fireTruck: 1 },
    startingFires: [[4, 23], [5, 23], [4, 24], [15, 22]],
    startingSmoulder: [[15, 22], [15, 23]],
    tip: 'Very few supplies. Oil palm here grows on mineral soil, so its fire cannot go underground – stop it at the plantation edge, using the river, and deal with the peat that is already burning.',
  },
].map((level) => Object.freeze({ ...level, label: `Challenge L${level.number}: ${level.name}`, locked: true })));

/** Real-world cases: illustrative maps inspired by typical conditions – NOT real map data. */
export const REAL_WORLD_CASES = Object.freeze([
  {
    name: 'Drained peat dome', mapBuilder: 'caseDrainedDome', seed: 42,
    preset: { windDirectionIndex: 1, windSpeed: 6, moisturePercent: 30, season: EL_NINO },
    startingFires: [[11, 23], [10, 23], [11, 24], [30, 19], [31, 19]],
    description: 'Kalimantan-style lowland peat: a large peat dome cut by straight drainage canals, bordered by oil palm and a river with remnant forest. Peat next to the canals is extra dry because the canals lower the water table.',
  },
  {
    name: 'Peat beside oil palm', mapBuilder: 'caseOilPalmEstate', seed: 57,
    preset: { windDirectionIndex: 6, windSpeed: 5, moisturePercent: 30, season: NORMAL },
    startingFires: [[22, 8], [22, 9], [22, 21], [22, 22]],
    description: 'Sumatra-style landscape: oil palm estates on drained land, divided by drainage canals, next to a remaining peat area with forest. Land-clearing fires start at the estate edge and the wind pushes them into the peat.',
  },
  {
    name: 'Riverside peat forest', mapBuilder: 'caseRiversideForest', seed: 63,
    preset: { windDirectionIndex: 1, windSpeed: 4, moisturePercent: 35, season: EL_NINO },
    startingFires: [[8, 4], [9, 4], [30, 26], [31, 26]],
    description: 'A meandering river with swamp forest along its banks during an El Niño drought. Fires start in dry peat away from the river.',
  },
  {
    name: 'Village edge', mapBuilder: 'caseVillageEdge', seed: 71,
    preset: { windDirectionIndex: 2, windSpeed: 4, moisturePercent: 35, season: NORMAL },
    startingFires: [[13, 11], [13, 15], [13, 18], [8, 21]],
    description: 'Cleared farmland (bare soil) around a village at the edge of a peatland. Small land-clearing fires at the field edges escape into the peat.',
  },
].map((realCase) => Object.freeze({ ...realCase, label: `Case: ${realCase.name} (illustrative)`, locked: true, budget: null })));
