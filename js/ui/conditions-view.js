/** The CONDITIONS panel: wind compass, wind speed, moisture and season, and the "locked" state. */
import { WIND_DIRECTIONS } from '../config/constants.js';
import { drawCompass } from '../render/compass-art.js';
import { byId, queryAll } from './dom.js';
import { setSliderValue } from './slider-fill.js';

const MAIN_COMPASS_SIZE = 56;

export const compassInputs = () => queryAll('.compass-input');

export function describeWind(directionIndex, speed) {
  return speed ? `Blowing toward ${WIND_DIRECTIONS[directionIndex].name} · speed ${speed}` : 'Calm (no wind)';
}

export function renderWind(conditions) {
  for (const input of compassInputs()) input.checked = Number(input.value) === conditions.windDirectionIndex;
  byId('wind-reading').textContent = describeWind(conditions.windDirectionIndex, conditions.windSpeed);
  drawCompass(byId('compass-art').getContext('2d'), MAIN_COMPASS_SIZE, conditions.windDirectionIndex, conditions.windSpeed, false);
}

/** Puts the values of a scenario preset into the controls. */
export function renderConditions(conditions) {
  setSliderValue(byId('wind-speed-slider'), conditions.windSpeed);
  byId('wind-speed-value').textContent = String(conditions.windSpeed);
  setSliderValue(byId('moisture-slider'), conditions.moisturePercent);
  byId('moisture-value').textContent = String(conditions.moisturePercent);
  byId('season-select').value = conditions.isElNino ? 'elnino' : 'normal';
  renderWind(conditions);
}

/** In Challenge and real-world cases the conditions are part of the puzzle, so they are locked. */
export function renderConditionLocks(isLocked, lockText) {
  byId('compass-field').disabled = isLocked;
  for (const id of ['wind-speed-slider', 'moisture-slider', 'season-select']) byId(id).disabled = isLocked;
  byId('lock-message').hidden = !isLocked;
  byId('lock-text').textContent = lockText;
  byId('conditions-section').classList.toggle('is-locked', isLocked);
}
