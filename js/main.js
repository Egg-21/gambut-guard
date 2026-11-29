/**
 * GambutGuard – entry point. Paints the pixel art, connects every control, starts the first
 * scenario and the render loop, and opens the tutorial on the first visit.
 */
import { appState } from './state.js';
import { initGame } from './game.js';
import { startRenderLoop } from './render/renderer.js';
import { drawBanner, drawLogo } from './render/header-art.js';
import { initSound } from './audio/sound.js';
import { byId } from './ui/dom.js';
import { paintAllIcons } from './ui/icons.js';
import { initSliderFills } from './ui/slider-fill.js';
import { initControls } from './ui/controls.js';
import { initMapInput } from './ui/map-input.js';
import { fitMapSoon, initMapFitting } from './ui/map-fit.js';
import { initFullscreen } from './ui/fullscreen.js';
import { initEducation } from './ui/education.js';
import { initTutorial, isFirstVisit, openTour } from './ui/tutorial.js';
import { initShortcutsDialog } from './ui/shortcuts-dialog.js';
import { initSoundControls } from './ui/sound-controls.js';
import { initButtonSounds } from './ui/button-sounds.js';
import { initKeyboardShortcuts } from './ui/keyboard-shortcuts.js';

function drawHeaderArt() {
  drawLogo(byId('title-logo'));
  drawBanner(byId('title-banner'));
}

/** The banner depends on the size of the title plate, which changes when the font has loaded. */
function initHeaderArt() {
  drawHeaderArt();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(drawHeaderArt);
  window.addEventListener('resize', () => drawBanner(byId('title-banner')));
}

function initInterface() {
  initSound();
  initSoundControls();
  initButtonSounds();
  initSliderFills();
  initEducation();
  initControls();
  initMapInput();
  initFullscreen(fitMapSoon);
  initShortcutsDialog();
  initTutorial();
  initKeyboardShortcuts();
}

function start() {
  initHeaderArt();
  initInterface();
  initGame();
  paintAllIcons();                                   // after the buttons have their final colours
  initMapFitting();
  startRenderLoop({
    mapCanvas: byId('map-canvas'),
    getView: () => appState.view,
    getConditions: () => appState.conditions,
    getKeyboardCursor: () => appState.keyboardCursor,
  });
  if (isFirstVisit()) openTour();
}

start();
