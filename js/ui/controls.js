/** Connects the buttons, sliders and the compass to the game controller (addEventListener only). */
import {
  clearHistory, createNewMap, pauseRun, resetRun, retryLevel, selectCase, selectLevel, selectNextLevel,
  selectScenario, selectToolIfAvailable, setElNino, setMoisture, setSpeed, setView, setWindDirection, setWindSpeed, startRun,
} from '../game.js';
import { byId, queryAll } from './dom.js';
import { compassInputs } from './conditions-view.js';
import { buildScenarioPickers } from './scenario-view.js';
import { bindClearHistoryButton } from './history-view.js';
import { toggleFullscreen } from './fullscreen.js';

const onClick = (id, handler) => byId(id).addEventListener('click', handler);
const sliderNumber = (event) => Number(event.target.value);

function bindScenarioControls() {
  for (const button of queryAll('[data-scenario]')) button.addEventListener('click', () => selectScenario(button.dataset.scenario));
  buildScenarioPickers({ onSelectLevel: selectLevel, onSelectCase: selectCase });
  onClick('new-map-button', createNewMap);
}

function bindConditionControls() {
  for (const input of compassInputs()) input.addEventListener('change', () => setWindDirection(Number(input.value)));
  byId('wind-speed-slider').addEventListener('input', (event) => {
    byId('wind-speed-value').textContent = event.target.value;
    setWindSpeed(sliderNumber(event));
  });
  byId('moisture-slider').addEventListener('input', (event) => {
    byId('moisture-value').textContent = event.target.value;
    setMoisture(sliderNumber(event));
  });
  byId('season-select').addEventListener('change', (event) => setElNino(event.target.value === 'elnino'));
}

/** The fullscreen HUD has its own copies of some buttons; they call the same functions. */
function bindRunControls() {
  for (const id of ['start-button', 'hud-start-button']) onClick(id, startRun);
  for (const id of ['pause-button', 'hud-pause-button']) onClick(id, pauseRun);
  onClick('reset-button', resetRun);
  for (const id of ['speed-slider', 'hud-speed-slider']) byId(id).addEventListener('input', (event) => setSpeed(sliderNumber(event)));
  onClick('retry-button', retryLevel);
  onClick('next-level-button', selectNextLevel);
}

function bindToolAndViewControls() {
  for (const button of queryAll('[data-tool]')) button.addEventListener('click', () => selectToolIfAvailable(button.dataset.tool));
  for (const button of queryAll('[data-view]')) button.addEventListener('click', () => setView(button.dataset.view));
  onClick('fullscreen-button', toggleFullscreen);
  onClick('fullscreen-exit-button', toggleFullscreen);
}

export function initControls() {
  bindScenarioControls();
  bindConditionControls();
  bindRunControls();
  bindToolAndViewControls();
  bindClearHistoryButton(clearHistory);
}
