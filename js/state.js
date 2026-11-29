/**
 * The interface state in one object (the map itself lives in core/simulation.js → world).
 * Only game.js changes it; the view modules read it to draw the page.
 */
import { DEFAULT_SPEED_INDEX, GRID_WIDTH, GRID_HEIGHT, ToolId, ViewMode } from './config/constants.js';
import { ScenarioKind, CLASSIC_FREE_PLAY } from './config/scenarios.js';

export const appState = {
  scenarioKind: ScenarioKind.FREE_PLAY,
  levelIndex: 0,
  caseIndex: 0,
  generatedFreePlay: null,          // scenario object after "New map", null = classic map
  conditions: {
    windDirectionIndex: CLASSIC_FREE_PLAY.preset.windDirectionIndex,
    windSpeed: CLASSIC_FREE_PLAY.preset.windSpeed,
    moisturePercent: CLASSIC_FREE_PLAY.preset.moisturePercent,
    isElNino: false,
  },
  selectedTool: ToolId.IGNITE,
  view: ViewMode.SURFACE,
  speedIndex: DEFAULT_SPEED_INDEX,
  isRunning: false,
  budget: null,                     // remaining supplies, null = unlimited
  runRecorded: false,               // the run is in the history; a new one starts on the next Start
  runFinished: false,               // the fire went out by itself (not stopped early)
  educationSeen: new Set(),         // each explanation appears once per run
  keyboardCursor: { x: GRID_WIDTH >> 1, y: GRID_HEIGHT >> 1, isVisible: false },
};
