/**
 * Sharp map scaling. The map is a 220×150 art-pixel picture. We pick the biggest WHOLE-NUMBER scale
 * (in real device pixels) that fits the free space, so every art pixel is exactly N×N screen pixels.
 */
import { MAP_ART_WIDTH, MAP_ART_HEIGHT } from '../render/pixel-art.js';
import { byId, setCssVariable } from './dom.js';
import { isMapFullscreen } from './fullscreen.js';

const FRAME_SIZE = 24;                      // the pixel frame around the map (3 × 3px rings on both sides)
const FULLSCREEN_HUD_SPACE = 96;
const desktopLayout = window.matchMedia('(min-width: 1000px)');   // app-shell layout: the page does not scroll

/** Height left in the middle column after the heading, briefing, view buttons, legend and hint. */
function heightLeftInMapColumn(column, style) {
  let usedHeight = 0;
  let visibleChildren = 0;
  for (const child of column.children) {
    if (child.id === 'map-frame' || getComputedStyle(child).display === 'none') continue;
    usedHeight += child.offsetHeight;
    visibleChildren++;
  }
  const gap = parseFloat(style.rowGap) || 10;
  return column.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom) - usedHeight - visibleChildren * gap - FRAME_SIZE;
}

function availableSpace() {
  if (isMapFullscreen()) return { width: window.innerWidth - 24, height: window.innerHeight - FULLSCREEN_HUD_SPACE };
  const column = byId('map-column');
  const style = getComputedStyle(column);
  const width = column.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - FRAME_SIZE;
  const height = desktopLayout.matches ? heightLeftInMapColumn(column, style) : Math.max(260, window.innerHeight - 150);
  return { width, height };
}

export function fitMap() {
  const canvas = byId('map-canvas');
  const pixelRatio = window.devicePixelRatio || 1;
  const space = availableSpace();
  const width = Math.max(100, space.width);
  const height = Math.max(60, space.height);
  const fittingWidth = Math.min(width, (height * MAP_ART_WIDTH) / MAP_ART_HEIGHT);
  let devicePixelsPerArtPixel = Math.floor((fittingWidth * pixelRatio) / MAP_ART_WIDTH);
  let cssWidth = (MAP_ART_WIDTH * devicePixelsPerArtPixel) / pixelRatio;
  const tooSmallOnPhone = !desktopLayout.matches && width < 700 && cssWidth < width * 0.8;
  if (devicePixelsPerArtPixel < 2 || tooSmallOnPhone) {         // phones: fill the width instead
    devicePixelsPerArtPixel = Math.max(1, Math.ceil((fittingWidth * pixelRatio) / MAP_ART_WIDTH));
    cssWidth = fittingWidth;
  }
  if (canvas.width !== MAP_ART_WIDTH * devicePixelsPerArtPixel) {
    canvas.width = MAP_ART_WIDTH * devicePixelsPerArtPixel;
    canvas.height = MAP_ART_HEIGHT * devicePixelsPerArtPixel;
  }
  setCssVariable(canvas, '--map-width', `${cssWidth}px`);     // the height follows from the 220:150 shape
}

let pendingFrame = 0;
export function fitMapSoon() {
  cancelAnimationFrame(pendingFrame);
  pendingFrame = requestAnimationFrame(fitMap);
}

/** Re-fit when the window or the space around the map changes (briefing card, legend, hint). */
export function initMapFitting() {
  window.addEventListener('resize', fitMapSoon);
  if (window.ResizeObserver) {
    const knownSizes = new Map();
    const observer = new ResizeObserver((entries) => {
      let hasChanged = false;
      for (const entry of entries) {
        const size = `${Math.round(entry.contentRect.width)}x${Math.round(entry.contentRect.height)}`;
        if (knownSizes.get(entry.target) !== size) {
          knownSizes.set(entry.target, size);
          hasChanged = true;
        }
      }
      if (hasChanged) fitMapSoon();
    });
    for (const id of ['briefing', 'legend', 'hint', 'view-buttons', 'map-column']) observer.observe(byId(id));
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitMapSoon);
  fitMap();
}
