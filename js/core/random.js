/**
 * Seeded random numbers. The same seed always gives the same sequence, so a scenario
 * always produces the same map and strategies can be compared fairly.
 */

/** mulberry32: a tiny, fast 32-bit pseudo-random generator. Returns numbers in [0, 1). */
export function createSeededRandom(seed) {
  let state = seed;
  return function nextRandom() {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random whole number from min to max (both included). */
export function randomInteger(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

const smoothStep = (t) => t * t * (3 - 2 * t);

/**
 * Value noise: random numbers on a coarse grid (one every `cellSize` cells), blended smoothly
 * in between. Gives natural-looking soft patches instead of salt-and-pepper randomness.
 * Building it is O(grid points); each lookup is O(1).
 */
export function createValueNoise(random, cellSize, width, height) {
  const columns = Math.ceil(width / cellSize) + 2;
  const rows = Math.ceil(height / cellSize) + 2;
  const values = Array.from({ length: columns * rows }, () => random());

  return function noiseAt(x, y) {
    const gridX = x / cellSize;
    const gridY = y / cellSize;
    const left = Math.floor(gridX);
    const top = Math.floor(gridY);
    const blendX = smoothStep(gridX - left);
    const blendY = smoothStep(gridY - top);
    const topLeft = values[top * columns + left];
    const topRight = values[top * columns + left + 1];
    const bottomLeft = values[(top + 1) * columns + left];
    const bottomRight = values[(top + 1) * columns + left + 1];
    return topLeft + (topRight - topLeft) * blendX + (bottomLeft - topLeft) * blendY
      + (topLeft - topRight - bottomLeft + bottomRight) * blendX * blendY;
  };
}
