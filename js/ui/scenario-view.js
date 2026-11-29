/** Level buttons (1–5), real-world case buttons and the Free-play map number. */
import { CHALLENGE_LEVELS, REAL_WORLD_CASES, ScenarioKind } from '../config/scenarios.js';
import { byId, createElement, queryAll, setPressed } from './dom.js';
import { paintIcon } from './icons.js';

function createLevelButton(level, levelIndex, onSelect) {
  const button = createElement('button', { className: 'button level-button', attributes: { type: 'button', 'data-level': String(levelIndex) } });
  button.append(
    createElement('span', { className: 'level-number', text: String(level.number) }),
    createElement('canvas', { className: 'lock-badge', attributes: { 'data-icon': 'lock', width: '9', height: '10', 'aria-hidden': 'true' } }),
  );
  button.addEventListener('click', () => onSelect(levelIndex));
  return button;
}

function createCaseButton(realCase, caseIndex, onSelect) {
  const button = createElement('button', {
    className: 'button toggle-button case-button',
    text: `${caseIndex + 1}. ${realCase.name}`,
    attributes: { type: 'button', 'data-case': String(caseIndex) },
  });
  button.addEventListener('click', () => onSelect(caseIndex));
  return button;
}

export function buildScenarioPickers({ onSelectLevel, onSelectCase }) {
  const levelButtons = CHALLENGE_LEVELS.map((level, index) => createLevelButton(level, index, onSelectLevel));
  byId('level-buttons').replaceChildren(...levelButtons);
  levelButtons.forEach((button) => paintIcon(button.querySelector('canvas')));
  byId('case-buttons').replaceChildren(...REAL_WORLD_CASES.map((realCase, index) => createCaseButton(realCase, index, onSelectCase)));
}

function levelLabel(levelIndex, isWon, isUnlocked) {
  const status = isWon ? ' (completed)' : isUnlocked ? '' : ' (locked)';
  return `Level ${levelIndex + 1}: ${CHALLENGE_LEVELS[levelIndex].name}${status}`;
}

/** picker = { kind, levelIndex, caseIndex, mapLabel, isLevelUnlocked(i), isLevelWon(i) } */
export function renderScenarioPickers(picker) {
  byId('level-picker').hidden = picker.kind !== ScenarioKind.CHALLENGE;
  byId('case-picker').hidden = picker.kind !== ScenarioKind.CASE;
  byId('free-play-picker').hidden = picker.kind !== ScenarioKind.FREE_PLAY;
  for (const button of queryAll('[data-level]')) {
    const levelIndex = Number(button.dataset.level);
    const isUnlocked = picker.isLevelUnlocked(levelIndex);
    const isWon = picker.isLevelWon(levelIndex);
    button.disabled = !isUnlocked;
    button.classList.toggle('is-completed', isWon);
    button.setAttribute('aria-pressed', String(picker.kind === ScenarioKind.CHALLENGE && levelIndex === picker.levelIndex));
    button.setAttribute('aria-label', levelLabel(levelIndex, isWon, isUnlocked));
  }
  setPressed(queryAll('[data-case]'), (button) => picker.kind === ScenarioKind.CASE && Number(button.dataset.case) === picker.caseIndex);
  byId('map-id').textContent = picker.mapLabel;
}
