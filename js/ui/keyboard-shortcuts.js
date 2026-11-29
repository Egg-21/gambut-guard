/**
 * Keyboard shortcuts – one listener on the whole document.
 * Shortcuts are ignored while typing in a field or using a slider, while a dialog is open, and when
 * Ctrl / Cmd / Alt is held (so browser shortcuts keep working).
 */
import { ScenarioKind } from '../config/scenarios.js';
import { appState } from '../state.js';
import { changeSpeedBy, createNewMap, resetRun, selectToolIfAvailable, toggleRun, toggleView } from '../game.js';
import { playSound } from '../audio/sound.js';
import { closeShortcuts, isShortcutsOpen, toggleShortcuts } from './shortcuts-dialog.js';
import { closeEducationDialog, hideEducationBox, isEducationBoxVisible, isEducationDialogOpen } from './education.js';
import { closeTour, isTourOpen, openTour } from './tutorial.js';
import { hideResult, isResultOpen } from './result-view.js';
import { canUseFullscreen, toggleFullscreen } from './fullscreen.js';
import { toggleSound } from './sound-controls.js';

const TOOL_KEYS = { 1: 'ignite', 2: 'firebreak', 3: 'rewet', 4: 'fireTruck' };
const NON_TEXT_INPUT_TYPES = new Set(['checkbox', 'radio', 'button', 'submit', 'reset']);

let spaceWasUsed = false;

const isDialogOpen = () => isTourOpen() || isEducationDialogOpen() || isShortcutsOpen();

/** A text field, select or slider uses the keys itself. */
function isTypingField(element) {
  if (!element) return false;
  if (element.tagName === 'TEXTAREA' || element.tagName === 'SELECT' || element.isContentEditable) return true;
  return element.tagName === 'INPUT' && !NON_TEXT_INPUT_TYPES.has(element.type);
}

/** Esc closes whatever is open, the top one first. */
function closeTopLayer(event) {
  if (isShortcutsOpen() || isTourOpen() || isResultOpen()) playSound('close');
  if (isShortcutsOpen()) closeShortcuts();
  else if (isEducationDialogOpen()) closeEducationDialog();
  else if (isTourOpen()) closeTour();
  else if (isResultOpen()) hideResult();
  else if (isEducationBoxVisible()) hideEducationBox();
  else return;
  event.preventDefault();
}

/** Space starts or pauses. The focused button must NOT be clicked as well (see the keyup listener). */
function handleSpace(event) {
  if (document.activeElement && document.activeElement.type === 'checkbox') return;   // Space still ticks a checkbox
  event.preventDefault();
  spaceWasUsed = true;
  if (!event.repeat) toggleRun();
}

function handleToolKey(event, toolId) {
  event.preventDefault();
  if (selectToolIfAvailable(toolId)) playSound('tool');
  else playSound('error');                                          // locked tools stay locked
}

/** Single-letter shortcuts. Returns true when the key was used. */
function handleLetterKey(key) {
  switch (key) {
    case 'm': toggleSound(); return true;
    case 'r': resetRun(); playSound('reset'); return true;
    case 'v': toggleView(); playSound('toggle'); return true;
    case '[': changeSpeedBy(-1); playSound('click'); return true;
    case ']': changeSpeedBy(1); playSound('click'); return true;
    case 't': openTour(); playSound('open'); return true;
    case 'f':
      if (!canUseFullscreen()) return false;
      toggleFullscreen();
      playSound('open');
      return true;
    case 'n':
      if (appState.scenarioKind !== ScenarioKind.FREE_PLAY) return false;
      createNewMap();
      playSound('scenario');
      return true;
    default: return false;
  }
}

function handleKeyDown(event) {
  if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
  if (event.key === 'Escape') {
    closeTopLayer(event);
    return;
  }
  if (event.key === '?' && !isTourOpen() && !isEducationDialogOpen()) {
    event.preventDefault();
    playSound(isShortcutsOpen() ? 'close' : 'open');
    toggleShortcuts();
    return;
  }
  if (isDialogOpen() || isTypingField(document.activeElement)) return;
  if (event.key === ' ') {
    handleSpace(event);
    return;
  }
  if (event.repeat) return;
  if (TOOL_KEYS[event.key]) {
    handleToolKey(event, TOOL_KEYS[event.key]);
    return;
  }
  if (handleLetterKey(event.key.toLowerCase())) event.preventDefault();
}

/** A button "clicks" on key-up for Space, so that is swallowed too when Space was used as Start / Pause. */
function handleKeyUp(event) {
  if (event.key === ' ' && spaceWasUsed) {
    event.preventDefault();
    spaceWasUsed = false;
  }
}

export function initKeyboardShortcuts() {
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);
}
