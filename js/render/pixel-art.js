/**
 * Pixel-art helpers. Sprites are written as text grids: every character is one pixel and a palette
 * says which colour each character means ('.' or a missing key = transparent).
 */
import { GRID_WIDTH, GRID_HEIGHT } from '../config/constants.js';

/** One map cell is drawn as 5×5 "art pixels"; the whole map is a 220×150 picture. */
export const ART_PIXELS_PER_CELL = 5;
export const MAP_ART_WIDTH = GRID_WIDTH * ART_PIXELS_PER_CELL;
export const MAP_ART_HEIGHT = GRID_HEIGHT * ART_PIXELS_PER_CELL;

export const prefersReducedMotion = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

/** '#RRGGBB' → one 32-bit pixel for ImageData (stored as A, B, G, R in little-endian memory). */
export function hexToPixel(hex) {
  const value = parseInt(hex.slice(1), 16);
  return (0xff000000 | ((value & 255) << 16) | (value & 0xff00) | (value >> 16)) >>> 0;
}

export function hexToRgb(hex) {
  const value = parseInt(hex.slice(1), 16);
  return [value >> 16, (value >> 8) & 255, value & 255];
}

export function mixRgb(from, to, amount) {
  return from.map((channel, i) => Math.round(channel + (to[i] - channel) * amount));
}

/** 'rgb(12, 34, 56)' → '#0c2238' (used to paint icons in the text colour of their button). */
export function cssColorToHex(cssColor) {
  const channels = cssColor.match(/\d+/g) || [0, 0, 0];
  return `#${channels.slice(0, 3).map((channel) => Number(channel).toString(16).padStart(2, '0')).join('')}`;
}

/** Turns a text grid and palette into { width, height, pixels }. */
export function createSprite(rows, palette) {
  const height = rows.length;
  const width = rows[0].length;
  const pixels = new Uint32Array(width * height);
  rows.forEach((row, y) => {
    for (let x = 0; x < width; x++) {
      const colour = palette[row[x]];
      pixels[y * width + x] = colour ? hexToPixel(colour) : 0;
    }
  });
  return { width, height, pixels };
}

/** Copies a sprite's pixels into a canvas (resized to the sprite). */
export function paintSpriteOnCanvas(canvas, sprite) {
  canvas.width = sprite.width;
  canvas.height = sprite.height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(sprite.width, sprite.height);
  new Uint32Array(image.data.buffer).set(sprite.pixels);
  context.putImageData(image, 0, 0);
  return canvas;
}

export const spriteToCanvas = (sprite) => paintSpriteOnCanvas(document.createElement('canvas'), sprite);

/** Draws a sprite into a pixel buffer, skipping transparent pixels and anything outside the buffer. */
export function stampSprite(buffer, bufferWidth, bufferHeight, left, top, sprite) {
  for (let y = 0; y < sprite.height; y++) {
    const bufferY = top + y;
    if (bufferY < 0 || bufferY >= bufferHeight) continue;
    for (let x = 0; x < sprite.width; x++) {
      const bufferX = left + x;
      const colour = sprite.pixels[y * sprite.width + x];
      if (colour && bufferX >= 0 && bufferX < bufferWidth) buffer[bufferY * bufferWidth + bufferX] = colour;
    }
  }
}
