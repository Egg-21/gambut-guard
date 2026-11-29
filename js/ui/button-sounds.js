/**
 * Button sounds: one click listener on the whole document chooses the sound from what the button is.
 * It runs after the button has done its job, so e.g. the Shortcuts button knows whether it opened or closed.
 */
import { playSound } from '../audio/sound.js';
import { isShortcutsOpen } from './shortcuts-dialog.js';
import { isTourOpen } from './tutorial.js';

const SOUND_BY_ID = {
  'new-map-button': 'scenario', 'next-level-button': 'scenario',
  'start-button': 'start', 'hud-start-button': 'start',
  'pause-button': 'pause', 'hud-pause-button': 'pause',
  'reset-button': 'reset', 'retry-button': 'reset',
  'tutorial-button': 'open', 'fullscreen-button': 'open',
  'shortcuts-close-button': 'close', 'tour-skip-button': 'close',
  'fullscreen-exit-button': 'close', 'education-close-button': 'close',
};
/** Buttons that play their own sound (sound button, Got it). */
const SILENT_IDS = new Set(['sound-button', 'education-dialog-close-button']);

function soundForButton(button) {
  const { id, dataset } = button;
  if (dataset.tool) return 'tool';
  if (dataset.scenario || dataset.level || dataset.case) return 'scenario';
  if (dataset.view) return 'toggle';
  if (id === 'shortcuts-button') return isShortcutsOpen() ? 'open' : 'close';
  if (id === 'tour-next-button' && !isTourOpen()) return 'close';
  return SOUND_BY_ID[id] || 'click';
}

export function initButtonSounds() {
  document.addEventListener('click', (event) => {
    const button = event.target.closest && event.target.closest('button');
    if (!button || button.disabled || SILENT_IDS.has(button.id)) return;
    playSound(soundForButton(button));
  });
}
