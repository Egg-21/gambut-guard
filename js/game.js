/**
 * The game controller: connects the fire model (core/) with the page (ui/). Every user action ends up
 * here – choose a scenario, start / pause, use a tool – and this module updates the state and the views.
 */
import { SPEED_STEPS, STRATEGY_TOOL_ORDER, TICKS_PER_DAY, TOOLS, ToolId, ViewMode, WIND_DIRECTIONS } from './config/constants.js';
import { CHALLENGE_LEVELS, CLASSIC_FREE_PLAY, REAL_WORLD_CASES, ScenarioKind, createGeneratedFreePlay } from './config/scenarios.js';
import { advanceOneTick, applyTool, burnedPercentage, countSmoulderingCells, resetWorld, world } from './core/simulation.js';
import { buildLandscape } from './core/map-builders.js';
import { addRunToHistory, createEmptyHistory, findBestRun, loadHistory, saveHistory } from './core/history.js';
import { firstUnfinishedLevel, isLevelUnlocked, isLevelWon, markLevelWon } from './core/level-progress.js';
import { clamp } from './core/grid.js';
import { appState } from './state.js';
import { markTerrainDirty, terrainCells } from './render/terrain.js';
import { spawnToolEffect } from './render/effects.js';
import { playIgniteSound, playSirenSound, playSound, updateAmbience } from './audio/sound.js';
import { renderStats, setHint, setStatusText, statusText } from './ui/status-view.js';
import {
  renderRunButtons, renderScenarioButtons, renderSpeed, renderToolAvailability, renderToolCounts,
  renderToolSelection, renderViewButtons,
} from './ui/controls-view.js';
import { renderConditionLocks, renderConditions, renderWind } from './ui/conditions-view.js';
import { renderScenarioPickers } from './ui/scenario-view.js';
import { renderBriefing, renderGoals, renderSupplies } from './ui/briefing-view.js';
import { renderHistory } from './ui/history-view.js';
import { renderLegend } from './ui/legend-view.js';
import { EducationTopic, explain, resetEducationForNewRun } from './ui/education.js';
import { hideResult, showResult } from './ui/result-view.js';

const AMBIENCE_INTERVAL_MS = 150;
const EDUCATION_TOPIC_FOR_TOOL = {
  [ToolId.FIREBREAK]: EducationTopic.FIREBREAK, [ToolId.REWET]: EducationTopic.REWET, [ToolId.FIRE_TRUCK]: EducationTopic.FIRE_TRUCK,
};

let history = loadHistory();
let tickTimer = null;

/* ---------- which scenario is active ---------- */

export function currentScenario() {
  if (appState.scenarioKind === ScenarioKind.CHALLENGE) return CHALLENGE_LEVELS[appState.levelIndex];
  if (appState.scenarioKind === ScenarioKind.CASE) return REAL_WORLD_CASES[appState.caseIndex];
  return appState.generatedFreePlay || CLASSIC_FREE_PLAY;
}

const isChallenge = () => appState.scenarioKind === ScenarioKind.CHALLENGE;

/** In Challenge the player may not light fires: the puzzle is to stop the ones that are already burning. */
export const isToolAvailable = (toolId) => !(isChallenge() && toolId === ToolId.IGNITE);

/* ---------- refreshing the views ---------- */

function liveStats() {
  return {
    burnedPercent: burnedPercentage(),
    smoulderingCells: countSmoulderingCells(),
    peatIgnited: world.peatIgnitedTotal,
    day: Math.floor(world.tick / TICKS_PER_DAY) + 1,
  };
}

function refreshGoals(stats) {
  if (!isChallenge()) return;
  renderGoals({
    burnedPercent: stats.burnedPercent,
    target: currentScenario().maxBurnedPercent,
    isDone: appState.runRecorded && appState.runFinished,
    smoulderingCells: stats.smoulderingCells,
  });
}

function refreshStats() {
  const stats = liveStats();
  renderStats(stats);
  refreshGoals(stats);
}

function refreshRunButtons() {
  renderRunButtons({ isRunning: appState.isRunning, canResume: !appState.isRunning && world.tick > 0 && !appState.runRecorded });
}

function refreshSupplies() {
  renderToolCounts(appState.budget);
  renderSupplies(appState.budget);
}

function refreshPickers() {
  renderScenarioPickers({
    kind: appState.scenarioKind,
    levelIndex: appState.levelIndex,
    caseIndex: appState.caseIndex,
    mapLabel: appState.generatedFreePlay ? `Map #${appState.generatedFreePlay.seed}` : 'Classic map',
    isLevelUnlocked,
    isLevelWon,
  });
}

function refreshHistory() {
  renderHistory(history, findBestRun(history.rows));
}

function refreshMapAndStats() {
  markTerrainDirty();
  refreshStats();
}

/* ---------- history ---------- */

/** "Firebreak + Rewetting", or "No intervention" when no tool except Ignite was used. */
function strategyName() {
  const names = STRATEGY_TOOL_ORDER.filter((toolId) => world.toolsUsed.has(toolId)).map((toolId) => TOOLS[toolId].strategyName);
  return names.join(' + ') || 'No intervention';
}

function windLabel() {
  const { windSpeed, windDirectionIndex } = appState.conditions;
  return windSpeed ? `${WIND_DIRECTIONS[windDirectionIndex].label} ${windSpeed}` : 'calm';
}

/** The short field names are kept from the single-file version, so saved histories still load. */
function createRunRecord(finished) {
  return {
    strat: strategyName(),
    scn: currentScenario().label,
    wind: windLabel(),
    moist: appState.conditions.moisturePercent,
    season: appState.conditions.isElNino ? 'El Niño' : 'Normal',
    burned: burnedPercentage(),
    ug: world.peatIgnitedTotal,
    days: Math.round((world.tick / TICKS_PER_DAY) * 10) / 10,
    finished,
  };
}

/** A level is won when the fire is completely out (surface AND underground) and burned land is under the target. */
function finishChallengeRun(run, finished) {
  const level = currentScenario();
  const isWin = finished && run.burned < level.maxBurnedPercent;
  if (isWin) {
    markLevelWon(appState.levelIndex);
    refreshPickers();
  }
  setHint(isWin
    ? `Level ${level.number} complete! ${run.burned}% burned – under the ${level.maxBurnedPercent}% target.`
    : `Not yet: ${run.burned}% burned${finished ? '' : ' (stopped early)'}. Target is under ${level.maxBurnedPercent}%. Try another strategy.`);
  if (!finished) return;
  showResult({ isWin, burnedPercent: run.burned, target: level.maxBurnedPercent, isLastLevel: appState.levelIndex === CHALLENGE_LEVELS.length - 1 });
  playSound(isWin ? 'win' : 'lose');
}

function recordRun(finished) {
  if (appState.runRecorded || world.tick === 0) return;
  appState.runRecorded = true;
  const run = addRunToHistory(history, createRunRecord(finished));
  refreshHistory();
  refreshRunButtons();
  appState.runFinished = finished;
  if (isChallenge()) finishChallengeRun(run, finished);
  else setHint(finished ? 'Fire is out. Result saved to the history. Press Reset for a new run.' : 'Run saved to the history.');
  refreshGoals(liveStats());
}

/** A run that was going on is saved (as "stopped early") before the map changes. */
function saveRunInProgress() {
  if (world.tick > 0) recordRun(false);
}

export function clearHistory() {
  history = createEmptyHistory();
  saveHistory(history);
  refreshHistory();
}

/* ---------- running the simulation ---------- */

function runOneTick() {
  const events = advanceOneTick(appState.conditions);
  if (events.surpriseReEmergence) explain(EducationTopic.RE_EMERGENCE);
  else if (events.newUndergroundFire) explain(EducationTopic.UNDERGROUND);
  if (events.fireIsOut) {
    pauseRun();
    setStatusText('Extinguished');
    recordRun(true);
  }
  refreshMapAndStats();
}

function scheduleTicks() {
  clearInterval(tickTimer);
  tickTimer = setInterval(runOneTick, SPEED_STEPS[appState.speedIndex].intervalMs);
}

/** Builds the map of the current scenario again and starts a fresh run on it. */
function startNewRun() {
  const scenario = currentScenario();
  resetWorld(scenario, buildLandscape(scenario), appState.conditions);
  appState.runRecorded = false;
  appState.runFinished = false;
  appState.budget = scenario.budget ? { ...scenario.budget } : null;
  resetEducationForNewRun();
  hideResult();
  refreshSupplies();
  setStatusText('Ready');
  setHint('Pick a tool, then click or drag on the map. Press Start to run.');
  refreshMapAndStats();
  refreshRunButtons();
}

export function startRun() {
  if (appState.isRunning) return;
  if (appState.runRecorded) {                                   // the last run ended: Start gives a fresh map
    startNewRun();
    setHint('Fresh map ready. Place your tools, then press Start.');
    return;
  }
  appState.isRunning = true;
  setStatusText('Running');
  scheduleTicks();
  refreshRunButtons();
}

export function pauseRun() {
  appState.isRunning = false;
  clearInterval(tickTimer);
  if (statusText() === 'Running') setStatusText('Paused');
  refreshRunButtons();
}

/** Space bar: start or pause, and play the matching sound. */
export function toggleRun() {
  if (appState.isRunning) {
    pauseRun();
    playSound('pause');
  } else {
    startRun();
    playSound('start');
  }
}

export function resetRun() {
  saveRunInProgress();
  pauseRun();
  startNewRun();
}

export function retryLevel() {
  pauseRun();
  startNewRun();
}

/** Only the time between ticks changes; the animation keeps its normal speed. */
export function setSpeed(speedIndex) {
  appState.speedIndex = clamp(Math.round(speedIndex), 0, SPEED_STEPS.length - 1);
  renderSpeed(appState.speedIndex);
  if (appState.isRunning) scheduleTicks();
}

export const changeSpeedBy = (step) => setSpeed(appState.speedIndex + step);

/* ---------- scenarios ---------- */

function applyPreset(preset) {
  appState.conditions = {
    windDirectionIndex: preset.windDirectionIndex,
    windSpeed: preset.windSpeed,
    moisturePercent: preset.moisturePercent,
    isElNino: preset.season === 'elnino',
  };
  renderConditions(appState.conditions);
}

function applyLocks() {
  const isLocked = Boolean(currentScenario().locked);
  renderConditionLocks(isLocked, isChallenge() ? 'Locked in Challenge' : 'Locked in this case');
  renderToolAvailability(isToolAvailable);
  if (!isToolAvailable(appState.selectedTool)) selectTool(ToolId.FIREBREAK);
}

export function selectScenario(kind) {
  saveRunInProgress();
  pauseRun();
  appState.scenarioKind = kind;
  applyPreset(currentScenario().preset);
  renderScenarioButtons(kind);
  renderBriefing(kind, currentScenario(), appState.caseIndex);
  applyLocks();
  refreshPickers();
  startNewRun();
}

export function selectLevel(levelIndex) {
  if (!isLevelUnlocked(levelIndex)) return;
  saveRunInProgress();
  appState.levelIndex = levelIndex;
  selectScenario(ScenarioKind.CHALLENGE);
}

export function selectNextLevel() {
  selectLevel(appState.levelIndex + 1);
}

export function selectCase(caseIndex) {
  saveRunInProgress();
  appState.caseIndex = caseIndex;
  selectScenario(ScenarioKind.CASE);
}

/** Free play: a random map with a visible number. Reset rebuilds the SAME map from that number. */
export function createNewMap() {
  if (appState.scenarioKind !== ScenarioKind.FREE_PLAY) return;
  saveRunInProgress();
  pauseRun();
  const seed = 10000 + Math.floor(Math.random() * 90000);
  appState.generatedFreePlay = createGeneratedFreePlay(seed);
  renderBriefing(appState.scenarioKind, currentScenario(), appState.caseIndex);
  refreshPickers();
  startNewRun();
  setHint(`New map #${seed}. Reset keeps this map so you can compare strategies on it.`);
}

/* ---------- conditions (Free play only; locked elsewhere) ---------- */

export function setWindDirection(directionIndex) {
  appState.conditions.windDirectionIndex = directionIndex;
  renderWind(appState.conditions);
}

export function setWindSpeed(speed) {
  appState.conditions.windSpeed = speed;
  renderWind(appState.conditions);
}

export function setMoisture(moisturePercent) {
  appState.conditions.moisturePercent = moisturePercent;
}

export function setElNino(isElNino) {
  appState.conditions.isElNino = isElNino;
}

/* ---------- tools and view ---------- */

export function selectTool(toolId) {
  appState.selectedTool = toolId;
  renderToolSelection(toolId);
}

/** Returns false when the tool is locked in this scenario. */
export function selectToolIfAvailable(toolId) {
  if (!isToolAvailable(toolId)) return false;
  selectTool(toolId);
  return true;
}

export function setView(view) {
  appState.view = view;
  renderViewButtons(view);
  renderLegend(view);
  markTerrainDirty();
}

export const toggleView = () => setView(appState.view === ViewMode.SURFACE ? ViewMode.UNDERGROUND : ViewMode.SURFACE);

function playToolSound(toolId) {
  if (toolId === ToolId.REWET) playSound('rewet');
  else if (toolId === ToolId.IGNITE) playIgniteSound();
  else if (toolId === ToolId.FIREBREAK) playSound('firebreak', 90);
  else if (toolId === ToolId.FIRE_TRUCK) playSirenSound();
}

function spendSupplies(toolId, firebreakCellsBuilt) {
  if (!appState.budget) return;
  if (toolId === ToolId.FIREBREAK) appState.budget.firebreak -= firebreakCellsBuilt;
  else appState.budget[toolId]--;
  refreshSupplies();
}

function explainEmptySupply(toolId) {
  setHint(toolId === ToolId.IGNITE ? 'Ignite is disabled in this scenario.' : `No ${TOOLS[toolId].strategyName.toLowerCase()} left in this scenario.`);
  playSound('error', 250);
}

/** Uses the selected tool on cell (x, y) of the map. */
export function useToolAt(x, y) {
  if (appState.runRecorded) {
    setHint('This run has ended. Press Reset to start a new one.');
    return;
  }
  const toolId = appState.selectedTool;
  if (appState.budget && appState.budget[toolId] <= 0) {
    explainEmptySupply(toolId);
    return;
  }
  const result = applyTool(toolId, x, y);
  if (!result.changed) return;
  spawnToolEffect(toolId, x, y);
  playToolSound(toolId);
  if (toolId !== ToolId.IGNITE) explain(EDUCATION_TOPIC_FOR_TOOL[toolId]);
  spendSupplies(toolId, result.firebreakCellsBuilt);
  refreshMapAndStats();
}

/* ---------- start-up ---------- */

/** The fire hiss follows the burning cells (surface view), the hum the smouldering cells (underground view). */
function updateFireAmbience() {
  const isSurface = appState.view === ViewMode.SURFACE;
  const burning = appState.isRunning && isSurface ? terrainCells.burning.length : 0;
  const smouldering = appState.isRunning && !isSurface ? terrainCells.smouldering.length : 0;
  updateAmbience(burning, smouldering);
}

export function initGame() {
  appState.levelIndex = firstUnfinishedLevel();
  refreshHistory();
  renderLegend(appState.view);
  renderSpeed(appState.speedIndex);
  selectTool(ToolId.IGNITE);
  selectScenario(ScenarioKind.FREE_PLAY);
  setInterval(updateFireAmbience, AMBIENCE_INTERVAL_MS);
}
