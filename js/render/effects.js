/**
 * Animated layer, drawn every frame on top of the cached terrain: water ripples, flames, embers,
 * smouldering peat, smoke, fire trucks with water spray, and small effects when a tool is used.
 * Coordinates here are art pixels (1 cell = 5 art pixels).
 */
import { FIRE_TRUCK_RADIUS, SurfaceState, ToolId, WIND_DIRECTIONS, ViewMode } from '../config/constants.js';
import { world } from '../core/simulation.js';
import { cellIndex, cellColumn, cellRow, isInsideGrid } from '../core/grid.js';
import { ART_PIXELS_PER_CELL as CELL, prefersReducedMotion } from './pixel-art.js';
import { FLAME_FRAMES, FIRE_TRUCK_FRAMES, SMOULDER_GLOW_DIM, SMOULDER_GLOW_HOT } from './sprites.js';
import { CELL_NOISE, terrainCells } from './terrain.js';

const MAX_SMOKE_PUFFS = prefersReducedMotion ? 12 : 90;
const MAX_PARTICLES = prefersReducedMotion ? 40 : 240;
const smokePuffs = [];
const particles = [];
let smokeToSpawn = 0;

const cellLeft = (index) => cellColumn(index) * CELL;
const cellTop = (index) => cellRow(index) * CELL;
const hasRoomForParticle = () => particles.length < MAX_PARTICLES;

/** Short water ripples move along canals and rivers (one step every 400 ms). */
export function drawWaterRipples(context, timeMs) {
  const frame = prefersReducedMotion ? 0 : Math.floor(timeMs / 400);
  context.fillStyle = '#7EC8F2';
  for (const index of terrainCells.water) {
    const noise = index * 32;
    context.fillRect(cellLeft(index) + 1 + (((CELL_NOISE[noise + 31] * 3) | 0) + frame) % 3, cellTop(index) + 1 + ((CELL_NOISE[noise + 30] * 3) | 0), 2, 1);
  }
}

/** Embers blink and fade on cells that burned out recently. */
export function drawGlowingEmbers(context, timeMs) {
  for (const index of terrainCells.glowingEmbers) {
    const noise = index * 32;
    const life = Math.min(1, (terrainCells.emberUntilTick[index] - world.tick) / 8);
    context.globalAlpha = life * (prefersReducedMotion ? 0.8 : 0.45 + 0.55 * Math.abs(Math.sin(timeMs / 220 + CELL_NOISE[noise + 28] * 6)));
    context.fillStyle = '#E8460A';
    context.fillRect(cellLeft(index) + ((CELL_NOISE[noise] * 5) | 0), cellTop(index) + ((CELL_NOISE[noise + 1] * 5) | 0), 1, 1);
    context.fillStyle = '#FF9A1F';
    context.fillRect(cellLeft(index) + ((CELL_NOISE[noise + 2] * 5) | 0), cellTop(index) + ((CELL_NOISE[noise + 3] * 5) | 0), 1, 1);
  }
  context.globalAlpha = 1;
}

/** Each burning cell starts at its own animation frame so the flames do not flicker in step. */
export function drawFlames(context, timeMs) {
  const frame = Math.floor(timeMs / 120);
  for (const index of terrainCells.burning) {
    const sprite = FLAME_FRAMES[prefersReducedMotion ? 0 : (frame + ((CELL_NOISE[index * 32 + 28] * 4) | 0)) % 4];
    context.drawImage(sprite, cellLeft(index) - 1, cellTop(index) - 3);
  }
}

/** Underground view: smouldering peat pulses slowly (not a fast blink). */
export function drawSmoulderingPeat(context, timeMs) {
  for (const index of terrainCells.smouldering) {
    context.drawImage(SMOULDER_GLOW_DIM, cellLeft(index), cellTop(index));
    context.globalAlpha = prefersReducedMotion ? 0.6 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(timeMs / 550 + CELL_NOISE[index * 32 + 29] * 6.28));
    context.drawImage(SMOULDER_GLOW_HOT, cellLeft(index), cellTop(index));
    context.globalAlpha = 1;
  }
}

/** New smoke puffs rise from random burning cells and drift with the wind. */
export function spawnSmoke(secondsPassed, conditions) {
  const burning = terrainCells.burning;
  if (!burning.length) return;
  const wind = WIND_DIRECTIONS[conditions.windDirectionIndex];
  const speed = conditions.windSpeed;
  smokeToSpawn = Math.min(5, smokeToSpawn + secondsPassed * Math.min(30, 4 + burning.length * 0.4) * (prefersReducedMotion ? 0.25 : 1));
  while (smokeToSpawn >= 1 && smokePuffs.length < MAX_SMOKE_PUFFS) {
    smokeToSpawn--;
    const index = burning[(Math.random() * burning.length) | 0];
    smokePuffs.push({
      x: cellLeft(index) + 1 + Math.random() * 3,
      y: cellTop(index) - 3,
      vx: wind.dx * speed * 0.7 + (Math.random() - 0.5) * 1.5,
      vy: -3.5 - Math.random() * 2 + wind.dy * speed * 0.7,
      age: 0,
      life: 1.6 + Math.random() * 1.6,
      size: Math.random() < 0.35 ? 2 : 1,
    });
  }
}

function drawTruckWorkArea(context, truck, alpha) {
  const size = (2 * FIRE_TRUCK_RADIUS + 1) * CELL;
  const left = (truck.x - FIRE_TRUCK_RADIUS) * CELL;
  const top = (truck.y - FIRE_TRUCK_RADIUS) * CELL;
  context.globalAlpha = alpha * 0.18;
  context.fillStyle = '#7EC8F2';
  context.fillRect(left, top, size, size);
  context.globalAlpha = alpha;
  context.fillStyle = '#BFE6FF';
  for (let step = 0; step < size; step += 2) {                       // dashed pixel outline
    context.fillRect(left + step, top, 1, 1);
    context.fillRect(left + step, top + size - 1, 1, 1);
    context.fillRect(left, top + step, 1, 1);
    context.fillRect(left + size - 1, top + step, 1, 1);
  }
}

/** Burning cells in or right next to a truck's work area (targets for the water spray). */
function sprayTargets(truck) {
  const targets = [];
  for (let dy = -FIRE_TRUCK_RADIUS - 1; dy <= FIRE_TRUCK_RADIUS + 1; dy++) {
    for (let dx = -FIRE_TRUCK_RADIUS - 1; dx <= FIRE_TRUCK_RADIUS + 1; dx++) {
      const x = truck.x + dx;
      const y = truck.y + dy;
      if (isInsideGrid(x, y) && world.surface[cellIndex(x, y)] === SurfaceState.BURNING) targets.push([x, y]);
    }
  }
  return targets;
}

/** Water drops fly in an arc toward fire near the truck, or sprinkle lightly when there is none. */
function sprayWater(truck, nozzleX, nozzleY, secondsPassed) {
  const targets = sprayTargets(truck);
  truck.sprayToSpawn = (truck.sprayToSpawn || 0) + secondsPassed * (targets.length ? 30 : 6);
  while (truck.sprayToSpawn >= 1 && hasRoomForParticle()) {
    truck.sprayToSpawn--;
    const [x, y] = targets.length
      ? targets[(Math.random() * targets.length) | 0]
      : [truck.x + ((Math.random() * 5) | 0) - 2, truck.y + ((Math.random() * 5) | 0) - 2];
    particles.push({
      isArc: true, startX: nozzleX, startY: nozzleY,
      endX: x * CELL + 1 + Math.random() * 3, endY: y * CELL + 1 + Math.random() * 3,
      age: 0, life: 0.45 + Math.random() * 0.15, colour: Math.random() < 0.3 ? '#FFFFFF' : '#9FD8FF',
    });
  }
  truck.sprayToSpawn = Math.min(truck.sprayToSpawn, 3);
}

/** Fire trucks with a blinking siren; faded in the underground view because they cannot reach the peat. */
export function drawFireTrucks(context, timeMs, secondsPassed, view) {
  const sirenFrame = prefersReducedMotion ? 0 : Math.floor(timeMs / 250) % 2;
  for (const truck of world.fireTrucks) {
    const alpha = (view === ViewMode.SURFACE ? 1 : 0.45) * (0.35 + 0.65 * Math.min(1, truck.ticksLeft / 6));
    drawTruckWorkArea(context, truck, alpha);
    const left = truck.x * CELL + 2 - 8;
    const top = truck.y * CELL + 2 - 5;
    context.drawImage(FIRE_TRUCK_FRAMES[sirenFrame], left, top);
    context.globalAlpha = 1;
    if (view === ViewMode.SURFACE && !prefersReducedMotion) sprayWater(truck, left + 2, top + 2, secondsPassed);
  }
}

/** A burst of small particles from the centre of cell (x, y). */
function burstFrom(x, y, { count, colours, speed, upward, gravity, life }) {
  const centreX = x * CELL + 2;
  const centreY = y * CELL + 2;
  const amount = count * (prefersReducedMotion ? 0.3 : 1);
  for (let k = 0; k < amount && hasRoomForParticle(); k++) {
    const angle = Math.random() * 6.28;
    const velocity = speed * (0.4 + Math.random() * 0.6);
    particles.push({
      x: centreX, y: centreY, vx: Math.cos(angle) * velocity, vy: Math.sin(angle) * velocity - upward,
      gravity, age: 0, life: life * (0.7 + Math.random() * 0.5), colour: colours[(Math.random() * colours.length) | 0], fades: true,
    });
  }
}

/** Small visual feedback when a tool is used: water splash, spark, dust or spray. */
export function spawnToolEffect(toolId, x, y) {
  if (toolId === ToolId.REWET) burstFrom(x, y, { count: 16, colours: ['#FFFFFF', '#7EC8F2', '#2F7FC1'], speed: 20, upward: 10, gravity: 45, life: 0.6 });
  else if (toolId === ToolId.IGNITE) {
    if (hasRoomForParticle()) particles.push({ isFlash: true, x: x * CELL + 2, y: y * CELL + 2, age: 0, life: 0.3 });
    burstFrom(x, y, { count: 6, colours: ['#FFC400', '#FF6A00'], speed: 12, upward: 6, gravity: 25, life: 0.45 });
  } else if (toolId === ToolId.FIREBREAK) burstFrom(x, y, { count: 5, colours: ['#C49A5A', '#8E6A3A', '#D9B477'], speed: 6, upward: 5, gravity: 6, life: 0.7 });
  else if (toolId === ToolId.FIRE_TRUCK) burstFrom(x, y, { count: 8, colours: ['#FFFFFF', '#9FD8FF'], speed: 14, upward: 8, gravity: 40, life: 0.5 });
}

/** Moves smoke and particles and removes the ones whose life is over. */
export function updateParticles(secondsPassed) {
  for (let k = smokePuffs.length - 1; k >= 0; k--) {
    const puff = smokePuffs[k];
    puff.age += secondsPassed;
    if (puff.age >= puff.life) {
      smokePuffs.splice(k, 1);
      continue;
    }
    puff.x += puff.vx * secondsPassed;
    puff.y += puff.vy * secondsPassed;
  }
  for (let k = particles.length - 1; k >= 0; k--) {
    const particle = particles[k];
    particle.age += secondsPassed;
    if (particle.age >= particle.life) {
      particles.splice(k, 1);
      continue;
    }
    if (particle.isArc || particle.isFlash) continue;
    particle.vy += (particle.gravity || 0) * secondsPassed;
    particle.x += particle.vx * secondsPassed;
    particle.y += particle.vy * secondsPassed;
  }
}

function drawFlash(context, particle, progress) {
  const reach = 1 + Math.round(progress * 3);
  const x = Math.round(particle.x);
  const y = Math.round(particle.y);
  context.globalAlpha = 1 - progress;
  context.fillStyle = '#FFF1A8';
  context.fillRect(x - reach, y, 2 * reach + 1, 1);
  context.fillRect(x, y - reach, 1, 2 * reach + 1);
  context.fillStyle = '#FFFFFF';
  context.fillRect(x, y, 1, 1);
}

export function drawParticles(context) {
  for (const puff of smokePuffs) {
    const progress = puff.age / puff.life;
    const grey = Math.round(138 - 48 * progress);                   // #8A8A8A → #5A5A5A while fading out
    context.globalAlpha = 0.75 * (1 - progress);
    context.fillStyle = `rgb(${grey}, ${grey}, ${grey})`;
    context.fillRect(Math.round(puff.x), Math.round(puff.y), puff.size, puff.size);
  }
  for (const particle of particles) {
    const progress = particle.age / particle.life;
    if (particle.isFlash) {
      drawFlash(context, particle, progress);
      continue;
    }
    let { x, y } = particle;
    if (particle.isArc) {                                            // parabola, peak 7 art pixels high
      x = particle.startX + (particle.endX - particle.startX) * progress;
      y = particle.startY + (particle.endY - particle.startY) * progress - 28 * progress * (1 - progress);
    }
    context.globalAlpha = particle.fades ? 1 - progress : 1;
    context.fillStyle = particle.colour;
    context.fillRect(Math.round(x), Math.round(y), 1, 1);
  }
  context.globalAlpha = 1;
}

/** Keyboard cursor: white pixel corner brackets around the selected cell. */
export function drawKeyboardCursor(context, cell) {
  const left = cell.x * CELL;
  const top = cell.y * CELL;
  context.fillStyle = '#FFFFFF';
  const corners = [
    [left - 1, top - 1, 2, 1], [left - 1, top - 1, 1, 2], [left + CELL - 1, top - 1, 2, 1], [left + CELL, top - 1, 1, 2],
    [left - 1, top + CELL, 2, 1], [left - 1, top + CELL - 1, 1, 2], [left + CELL - 1, top + CELL, 2, 1], [left + CELL, top + CELL - 1, 1, 2],
  ];
  for (const [x, y, width, height] of corners) context.fillRect(x, y, width, height);
}
