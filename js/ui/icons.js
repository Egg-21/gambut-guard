/**
 * Pixel icons. In the HTML an icon is <canvas data-icon="fire">; this module paints it.
 * Coloured icons come from ICON_SPRITES; one-colour icons take the text colour of their button.
 */
import { ICON_SPRITES, SINGLE_COLOUR_ICONS } from '../render/sprites.js';
import { createSprite, cssColorToHex, paintSpriteOnCanvas } from '../render/pixel-art.js';
import { queryAll } from './dom.js';

/** data-icon is kebab-case ("speaker-off"); the sprite tables use camelCase ("speakerOff"). */
const toCamelCase = (name) => name.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());

export function paintIcon(canvas) {
  const name = toCamelCase(canvas.dataset.icon || '');
  if (SINGLE_COLOUR_ICONS[name]) {
    const textColour = cssColorToHex(getComputedStyle(canvas.parentElement).color);
    paintSpriteOnCanvas(canvas, createSprite(SINGLE_COLOUR_ICONS[name], { '#': textColour }));
  } else if (ICON_SPRITES[name]) {
    paintSpriteOnCanvas(canvas, ICON_SPRITES[name]);
  }
}

export function paintAllIcons(root = document) {
  queryAll('canvas[data-icon]', root).forEach(paintIcon);
}

/** Changes which icon a canvas shows (e.g. speaker → speaker-off). */
export function setIcon(canvas, iconName) {
  canvas.dataset.icon = iconName;
  paintIcon(canvas);
}
