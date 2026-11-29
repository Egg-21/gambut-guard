/**
 * Fullscreen for the MAP only (Fullscreen API on the map frame), with a small floating HUD.
 * The button stays hidden if the browser cannot do fullscreen (for example on iPhone).
 */
import { byId } from './dom.js';

const mapFrame = () => byId('map-frame');
const fullscreenElement = () => document.fullscreenElement || document.webkitFullscreenElement;

export const canUseFullscreen = () => Boolean(document.fullscreenEnabled || document.webkitFullscreenEnabled);
export const isMapFullscreen = () => fullscreenElement() === mapFrame();

/** Calls a Fullscreen API method; some browsers return a promise that may reject, which is ignored. */
function callQuietly(method, target) {
  try {
    const promise = method.call(target);
    if (promise && promise.catch) promise.catch(() => {});
  } catch {
    /* fullscreen refused: nothing to do */
  }
}

export function toggleFullscreen() {
  if (fullscreenElement()) callQuietly(document.exitFullscreen || document.webkitExitFullscreen, document);
  else callQuietly(mapFrame().requestFullscreen || mapFrame().webkitRequestFullscreen, mapFrame());
}

/** onChange runs after entering or leaving fullscreen (also when the user presses Esc). */
export function initFullscreen(onChange) {
  byId('fullscreen-button').hidden = !canUseFullscreen();
  for (const eventName of ['fullscreenchange', 'webkitfullscreenchange']) {
    document.addEventListener(eventName, () => {
      const isOn = isMapFullscreen();
      byId('map-hud').hidden = !isOn;
      byId('fullscreen-label').textContent = isOn ? 'Exit fullscreen' : 'Fullscreen map';
      onChange();
    });
  }
}
