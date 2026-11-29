/**
 * Pixel compass, drawn pixel by pixel. size = 56 art pixels for the main compass (shown 3× bigger)
 * and 32 for the mini compass on the briefing card. The arrow points where the wind blows TOWARD;
 * its length and thickness grow with the wind speed.
 */
import { WIND_DIRECTIONS } from '../config/constants.js';
import { hexToPixel } from './pixel-art.js';

const COLOURS = {
  outline: hexToPixel('#0B0705'), bevelLight: hexToPixel('#7A5A3A'), bevelDark: hexToPixel('#1A120C'),
  faceA: hexToPixel('#3A2A1C'), faceB: hexToPixel('#34251A'), tick: hexToPixel('#8A6A44'),
  arrow: hexToPixel('#FF9A1F'), arrowLight: hexToPixel('#FFD36B'), arrowOutline: hexToPixel('#2A1206'),
  letter: hexToPixel('#F3E6C8'), diagonalMark: hexToPixel('#FFC400'),
};

const MINI_LETTERS = {
  N: ['#..#', '##.#', '#.##', '#..#', '#..#'],
  E: ['####', '#...', '###.', '#...', '####'],
  S: ['.###', '#...', '.##.', '...#', '###.'],
  W: ['#...#', '#...#', '#.#.#', '##.##', '#...#'],
};

/** Round face: dark outline, bevelled ring (light top-left, dark bottom-right) and a dithered centre. */
function paintFace(pixels, size, scale) {
  const centre = size / 2;
  const radius = 27.5 * scale;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - centre;
      const dy = y + 0.5 - centre;
      const distance = Math.hypot(dx, dy);
      if (distance > radius) continue;
      if (distance > radius - 2) pixels[y * size + x] = COLOURS.outline;
      else if (distance > radius - 4.5 * scale) pixels[y * size + x] = dx + dy < 0 ? COLOURS.bevelLight : COLOURS.bevelDark;
      else pixels[y * size + x] = (x + y) % 2 ? COLOURS.faceA : COLOURS.faceB;
    }
  }
}

/** Small marks between the eight directions. */
function paintTicks(pixels, size, scale) {
  const centre = size / 2;
  for (let k = 0; k < 8; k++) {
    const angle = ((k * 45 + 22.5) * Math.PI) / 180;
    for (const radius of [20 * scale, 21 * scale]) {
      pixels[Math.floor(centre - radius * Math.cos(angle)) * size + Math.floor(centre + radius * Math.sin(angle))] = COLOURS.tick;
    }
  }
}

/** Mini compass only: tiny letters N, E, S, W and gold marks for the diagonal directions. */
function paintMiniLetters(pixels, size) {
  const centre = size / 2;
  const middle = Math.floor(centre);
  const stamp = (letter, left, top) => MINI_LETTERS[letter].forEach((row, y) => {
    for (let x = 0; x < row.length; x++) if (row[x] === '#') pixels[(top + y) * size + left + x] = COLOURS.letter;
  });
  stamp('N', middle - 2, 2);
  stamp('S', middle - 2, size - 7);
  stamp('E', size - 6, middle - 2);
  stamp('W', 1, middle - 2);
  for (const [signX, signY] of [[1, -1], [1, 1], [-1, 1], [-1, -1]]) {
    const x = Math.round(centre + signX * 9.5);
    const y = Math.round(centre + signY * 9.5);
    for (const [ox, oy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) pixels[(y + oy) * size + x + ox] = COLOURS.diagonalMark;
  }
}

/**
 * Arrow shape as an on/off mask. It grows with the speed but is capped, so with its outline it always
 * stays inside a radius of 12·scale art pixels (clear of the direction buttons and the mini letters).
 */
function arrowMask(size, scale, directionIndex, speed) {
  const mask = new Uint8Array(size * size);
  const centre = size / 2;
  if (speed <= 0) {                                                   // calm: just a dot
    const start = Math.floor(centre) - 2;
    for (let y = start; y < start + 4; y++) for (let x = start; x < start + 4; x++) mask[y * size + x] = 1;
    return mask;
  }
  const direction = WIND_DIRECTIONS[directionIndex];
  const length = Math.hypot(direction.dx, direction.dy);
  const unitX = direction.dx / length;
  const unitY = direction.dy / length;
  const headScale = Math.max(scale, 0.7);
  const arrowLength = Math.min(24 * scale - 3.5, (8 + speed * 1.4) * scale);
  const shaftHalfWidth = Math.min(1, 0.5 + speed * 0.06);
  const headLength = Math.min(arrowLength * 0.4, (3 + speed * 0.2) * headScale);
  const headHalfWidth = shaftHalfWidth + Math.min(2.2, 1.6 + speed * 0.06) * headScale;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = x + 0.5 - centre;
      const py = y + 0.5 - centre;
      const along = px * unitX + py * unitY;
      const across = Math.abs(-px * unitY + py * unitX);
      const inShaft = along >= -arrowLength / 2 && along <= arrowLength / 2 - headLength && across <= shaftHalfWidth;
      const inHead = along > arrowLength / 2 - headLength && along <= arrowLength / 2
        && across <= (headHalfWidth * (arrowLength / 2 - along)) / headLength;
      if (inShaft || inHead) mask[y * size + x] = 1;
    }
  }
  return mask;
}

/** Arrow with a 1-pixel dark outline; pixels on its upper edge are lighter. */
function paintArrow(pixels, size, mask) {
  for (let y = 1; y < size - 1; y++) {
    for (let x = 1; x < size - 1; x++) {
      const index = y * size + x;
      if (mask[index]) continue;
      const touchesArrow = mask[index - size - 1] | mask[index - size] | mask[index - size + 1] | mask[index - 1]
        | mask[index + 1] | mask[index + size - 1] | mask[index + size] | mask[index + size + 1];
      if (touchesArrow) pixels[index] = COLOURS.arrowOutline;
    }
  }
  for (let index = size; index < size * size; index++) {
    if (mask[index]) pixels[index] = mask[index - size] ? COLOURS.arrow : COLOURS.arrowLight;
  }
}

export function drawCompass(context, size, directionIndex, speed, showLetters) {
  const scale = size / 56;
  const image = context.createImageData(size, size);
  const pixels = new Uint32Array(image.data.buffer);
  paintFace(pixels, size, scale);
  paintTicks(pixels, size, scale);
  if (showLetters) paintMiniLetters(pixels, size);
  paintArrow(pixels, size, arrowMask(size, scale, directionIndex, speed));
  context.putImageData(image, 0, 0);
}
