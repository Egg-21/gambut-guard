/**
 * Header art, drawn with code (no image files): the "GAMBUT GUARD" pixel logo from our own bitmap
 * font, and a small peat-swamp scene at dusk behind it.
 */
import { createSeededRandom } from '../core/random.js';
import { hexToRgb, mixRgb } from './pixel-art.js';

/** Every capital letter is a 7×9 grid with 2-pixel strokes. G has a clear inward bar so it never reads as C. */
const LOGO_FONT = {
  G: ['.#####.', '##...##', '##.....', '##.....', '##..###', '##...##', '##...##', '##...##', '.#####.'],
  A: ['..###..', '.##.##.', '##...##', '##...##', '#######', '##...##', '##...##', '##...##', '##...##'],
  M: ['##...##', '###.###', '#######', '##.#.##', '##...##', '##...##', '##...##', '##...##', '##...##'],
  B: ['######.', '##...##', '##...##', '##...##', '######.', '##...##', '##...##', '##...##', '######.'],
  U: ['##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '##...##', '.#####.'],
  T: ['#######', '#######', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..', '..###..'],
  R: ['######.', '##...##', '##...##', '##...##', '######.', '##.##..', '##..##.', '##...##', '##...##'],
  D: ['#####..', '##..##.', '##...##', '##...##', '##...##', '##...##', '##...##', '##..##.', '#####..'],
};
const LOGO_WORDS = [
  { text: 'GAMBUT', gradient: ['#FFE25A', '#FF9A1F', '#E8460A'], highlight: '#FFF6C8' },
  { text: 'GUARD', gradient: ['#B6F05A', '#86CC40', '#4FA82A'], highlight: '#F0FFD0' },
];
const GLYPH_WIDTH = 7;
const GLYPH_HEIGHT = 9;
const LETTER_GAP = 1;
const WORD_GAP = 4;
const LOGO_PADDING = 3;

const wordWidth = (word) => word.text.length * (GLYPH_WIDTH + LETTER_GAP) - LETTER_GAP;

/** Stamps the letters into an on/off mask. */
function buildLetterMask(width, height) {
  const mask = new Uint8Array(width * height);
  let left = LOGO_PADDING;
  LOGO_WORDS.forEach((word, wordIndex) => {
    for (const letter of word.text) {
      LOGO_FONT[letter].forEach((row, y) => {
        for (let x = 0; x < GLYPH_WIDTH; x++) if (row[x] === '#') mask[(LOGO_PADDING + y) * width + left + x] = 1;
      });
      left += GLYPH_WIDTH + LETTER_GAP;
    }
    if (wordIndex === 0) left += WORD_GAP - LETTER_GAP;
  });
  return mask;
}

function gradientColour(word, progress) {
  const [top, middle, bottom] = word.gradient.map(hexToRgb);
  return progress < 0.5 ? mixRgb(top, middle, progress * 2) : mixRgb(middle, bottom, (progress - 0.5) * 2);
}

/** Letters with a vertical gradient, a light top edge, a 2-pixel "3D" extrusion and a dark outline. */
export function drawLogo(canvas) {
  const width = LOGO_PADDING * 2 + wordWidth(LOGO_WORDS[0]) + WORD_GAP + wordWidth(LOGO_WORDS[1]);
  const height = LOGO_PADDING * 2 + GLYPH_HEIGHT + 2;
  const mask = buildLetterMask(width, height);
  const split = LOGO_PADDING + wordWidth(LOGO_WORDS[0]) + WORD_GAP / 2;
  const isLetter = (x, y) => x >= 0 && y >= 0 && x < width && y < height && mask[y * width + x] === 1;
  const isFilled = (x, y) => isLetter(x, y) || isLetter(x, y - 1) || isLetter(x, y - 2);
  const touchesFilled = (x, y) => [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => isFilled(x + dx, y + dy)));
  const extrusion = hexToRgb('#7A2E0A');
  const outline = hexToRgb('#3A1A08');

  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  const put = (x, y, [red, green, blue]) => {
    const offset = (y * width + x) * 4;
    image.data.set([red, green, blue, 255], offset);
  };
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const word = x < split ? LOGO_WORDS[0] : LOGO_WORDS[1];
      if (isLetter(x, y)) {
        const progress = (y - LOGO_PADDING) / (GLYPH_HEIGHT - 1);
        put(x, y, isLetter(x, y - 1) ? gradientColour(word, progress) : hexToRgb(word.highlight));
      } else if (isFilled(x, y)) put(x, y, extrusion);
      else if (touchesFilled(x, y)) put(x, y, outline);
    }
  }
  context.putImageData(image, 0, 0);
}

/* ---------- banner: dusk sky with fire glow, smoke, tropical trees and dark water ---------- */

const SKY_BANDS = ['#1B1830', '#271F3C', '#3E2644', '#62303F', '#8E3E35', '#B9582A'].map(hexToRgb);
const BAYER_2X2 = [[0, 2], [3, 1]];
const BANNER_SCALE = 3;

function createPainter(image, width, height) {
  return (x, y, colour) => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    const [red, green, blue] = typeof colour === 'string' ? hexToRgb(colour) : colour;
    image.data.set([red, green, blue, 255], (y * width + x) * 4);
  };
}

function paintSky(put, width, horizon, random) {
  for (let y = 0; y < horizon; y++) {                                 // dithered colour bands
    const position = (y / horizon) * (SKY_BANDS.length - 1);
    const band = Math.floor(position);
    const fraction = position - band;
    for (let x = 0; x < width; x++) {
      put(x, y, SKY_BANDS[Math.min(SKY_BANDS.length - 1, band + (fraction * 4 > BAYER_2X2[y % 2][x % 2] + 0.5 ? 1 : 0))]);
    }
  }
  for (let k = 0; k < width / 9; k++) put((random() * width) | 0, (random() * horizon * 0.4) | 0, '#E8DCC0');   // stars
}

function paintSmoke(put, width, horizon, random) {
  for (const start of [width * 0.2, width * 0.78, width * 0.55]) {
    for (let k = 0; k < 80; k++) {
      const rise = random();
      const x = start + rise * width * 0.12 + (random() - 0.5) * (3 + rise * 8);
      const y = horizon - 2 - rise * horizon * 0.95;
      if ((x + y) % 2 < 1.2) put(x | 0, y | 0, rise < 0.5 ? '#6E6672' : '#4E4856');
    }
  }
}

function paintTreeLineAndWater(put, width, height, horizon, random) {
  for (let x = 0; x < width; x++) {                                    // distant trees with fire glow
    const treeHeight = 2 + Math.round(Math.sin(x / 3.1) * 1.2 + Math.sin(x / 7.3) * 1.5 + random() * 1.2);
    for (let y = horizon - treeHeight; y < horizon; y++) put(x, y, '#182A20');
    if (random() < 0.07) {
      put(x, horizon - 1, '#FF9A1F');
      put(x, horizon - 2, random() < 0.5 ? '#FFC400' : '#E8460A');
    }
  }
  for (let y = horizon; y < height; y++) {                             // water with waves and reflected glow
    for (let x = 0; x < width; x++) {
      let colour = y < horizon + 2 ? '#1C4E80' : '#173E66';
      if (random() < 0.05) colour = '#2F7FC1';
      if (random() < 0.025) colour = '#7EC8F2';
      if (y < horizon + 3 && random() < 0.06) colour = '#B9582A';
      put(x, y, colour);
    }
  }
}

function paintRoundTree(put, centreX, base, size) {
  for (let y = -size; y <= size; y++) {
    for (let x = -size; x <= size; x++) {
      const distance = x * x + y * y;
      if (distance > size * size + 1) continue;
      const isEdge = distance > (size - 1) * (size - 1);
      put(centreX + x, base - size * 2 + y, isEdge ? '#0B1A0E' : x + y < 0 ? '#3E8A3A' : '#1F5424');
    }
  }
  for (let y = base - size; y <= base + 1; y++) put(centreX, y, '#3A2414');
}

function paintPalm(put, centreX, base, height) {
  for (let y = 0; y < height; y++) put(centreX + (y > height * 0.6 ? 1 : 0), base - y, '#3A2414');
  const top = base - height;
  const leaves = [[-3, 1], [-2, 0], [-1, -1], [0, -1], [1, -1], [2, 0], [3, 1], [-4, 2], [4, 2], [-1, 0], [1, 0]];
  for (const [dx, dy] of leaves) put(centreX + dx, top + dy, dy > 0 ? '#1F5424' : '#4FA82A');
}

/** The banner fills the title plate; it is drawn at 1/3 of the plate size and scaled up. */
export function drawBanner(canvas) {
  const plate = canvas.parentElement;
  const width = Math.max(40, Math.ceil(plate.offsetWidth / BANNER_SCALE));
  const height = Math.max(20, Math.ceil(plate.offsetHeight / BANNER_SCALE));
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  const image = context.createImageData(width, height);
  const put = createPainter(image, width, height);
  const random = createSeededRandom(99);
  const horizon = Math.round(height * 0.66);
  paintSky(put, width, horizon, random);
  paintSmoke(put, width, horizon, random);
  paintTreeLineAndWater(put, width, height, horizon, random);
  paintRoundTree(put, 4, height - 3, 4);
  paintPalm(put, 11, height - 2, (height * 0.55) | 0);
  paintRoundTree(put, 17, height - 2, 3);
  paintRoundTree(put, width - 5, height - 3, 4);
  paintPalm(put, width - 12, height - 2, (height * 0.6) | 0);
  paintRoundTree(put, width - 18, height - 2, 3);
  paintPalm(put, width - 24, height - 3, (height * 0.4) | 0);
  context.putImageData(image, 0, 0);
}
