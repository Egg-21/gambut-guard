/** Shows the state of the buttons: selected tool, supplies, view, speed, scenario and Start / Pause. */
import { SPEED_STEPS, TOOLS, ToolId } from '../config/constants.js';
import { byId, queryAll, setPressed } from './dom.js';
import { setSliderValue } from './slider-fill.js';

const toolButtons = () => queryAll('[data-tool]');                  // the tool list and the fullscreen HUD

export function renderToolSelection(selectedTool) {
  setPressed(toolButtons(), (button) => button.dataset.tool === selectedTool);
  byId('tool-description').textContent = TOOLS[selectedTool].description;
}

export function renderToolAvailability(isToolAvailable) {
  for (const button of toolButtons()) button.disabled = !isToolAvailable(button.dataset.tool);
}

/** "(45)" after each tool when supplies are limited; "(off)" for Ignite when it has none. */
function supplyLabel(toolId, budget) {
  if (!budget) return '';
  if (toolId === ToolId.IGNITE && !budget.ignite) return '(off)';
  return `(${budget[toolId]})`;
}

export function renderToolCounts(budget) {
  for (const button of queryAll('.tool-button')) {
    button.querySelector('.tool-count').textContent = supplyLabel(button.dataset.tool, budget);
  }
}

export function renderViewButtons(view) {
  setPressed(queryAll('[data-view]'), (button) => button.dataset.view === view);
}

export function renderScenarioButtons(scenarioKind) {
  setPressed(queryAll('[data-scenario]'), (button) => button.dataset.scenario === scenarioKind);
}

export function renderSpeed(speedIndex) {
  const { label } = SPEED_STEPS[speedIndex];
  for (const [sliderId, outputId] of [['speed-slider', 'speed-value'], ['hud-speed-slider', 'hud-speed-value']]) {
    const slider = byId(sliderId);
    setSliderValue(slider, speedIndex);
    slider.setAttribute('aria-valuetext', label);
    byId(outputId).textContent = label;
  }
}

/** Start and Pause can only be pressed when it makes sense; Start becomes "Resume" after a pause. */
export function renderRunButtons({ isRunning, canResume }) {
  byId('start-button').textContent = canResume ? '▶ Resume' : '▶ Start';
  for (const id of ['start-button', 'hud-start-button']) byId(id).disabled = isRunning;
  for (const id of ['pause-button', 'hud-pause-button']) byId(id).disabled = !isRunning;
}
