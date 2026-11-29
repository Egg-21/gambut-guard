/**
 * The render loop (requestAnimationFrame). Runs separately from the simulation timer, so flames and
 * water keep moving while the simulation is paused. Each frame: copy the cached terrain, draw the
 * animated layer on a 220×150 canvas, then scale it onto the visible canvas without smoothing.
 */
import { ViewMode } from '../config/constants.js';
import { MAP_ART_WIDTH, MAP_ART_HEIGHT } from './pixel-art.js';
import { getTerrainCanvas } from './terrain.js';
import {
  drawWaterRipples, drawGlowingEmbers, drawFlames, drawSmoulderingPeat, spawnSmoke,
  drawFireTrucks, updateParticles, drawParticles, drawKeyboardCursor,
} from './effects.js';

const frameCanvas = document.createElement('canvas');
frameCanvas.width = MAP_ART_WIDTH;
frameCanvas.height = MAP_ART_HEIGHT;
const frameContext = frameCanvas.getContext('2d');

/**
 * options: { mapCanvas, getView(), getConditions(), getKeyboardCursor() → { x, y, isVisible } }
 */
export function startRenderLoop(options) {
  const mapContext = options.mapCanvas.getContext('2d');
  let lastTimeMs = 0;

  function drawFrame(timeMs) {
    const secondsPassed = Math.min(0.05, Math.max(0, (timeMs - lastTimeMs) / 1000));
    lastTimeMs = timeMs;
    const view = options.getView();

    frameContext.clearRect(0, 0, MAP_ART_WIDTH, MAP_ART_HEIGHT);
    frameContext.drawImage(getTerrainCanvas(view), 0, 0);
    drawWaterRipples(frameContext, timeMs);
    if (view === ViewMode.SURFACE) {
      drawGlowingEmbers(frameContext, timeMs);
      drawFlames(frameContext, timeMs);
      spawnSmoke(secondsPassed, options.getConditions());
    } else {
      drawSmoulderingPeat(frameContext, timeMs);
    }
    drawFireTrucks(frameContext, timeMs, secondsPassed, view);
    updateParticles(secondsPassed);
    drawParticles(frameContext);
    const cursor = options.getKeyboardCursor();
    if (cursor.isVisible) drawKeyboardCursor(frameContext, cursor);

    const mapCanvas = options.mapCanvas;
    mapContext.imageSmoothingEnabled = false;
    mapContext.clearRect(0, 0, mapCanvas.width, mapCanvas.height);
    mapContext.drawImage(frameCanvas, 0, 0, mapCanvas.width, mapCanvas.height);
    requestAnimationFrame(drawFrame);
  }

  requestAnimationFrame(drawFrame);
}
