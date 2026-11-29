/** Which Challenge levels have been won. Level n+1 unlocks after level n is won. */
import { CHALLENGE_LEVELS } from '../config/scenarios.js';
import { STORAGE_KEYS, readStoredJson, writeStoredJson } from './storage.js';

function loadWonLevels() {
  const stored = readStoredJson(STORAGE_KEYS.levelProgress, []);
  const valid = Array.isArray(stored) ? stored.filter((level) => level >= 0 && level < CHALLENGE_LEVELS.length) : [];
  return new Set(valid);
}

const wonLevels = loadWonLevels();

export const isLevelWon = (levelIndex) => wonLevels.has(levelIndex);
export const isLevelUnlocked = (levelIndex) => levelIndex === 0 || wonLevels.has(levelIndex - 1);

export function markLevelWon(levelIndex) {
  wonLevels.add(levelIndex);
  writeStoredJson(STORAGE_KEYS.levelProgress, [...wonLevels]);
}

export function resetLevelProgress() {
  wonLevels.clear();
  writeStoredJson(STORAGE_KEYS.levelProgress, []);
}

/** The level a player should start at: the first one not yet won. */
export function firstUnfinishedLevel() {
  let levelIndex = 0;
  while (levelIndex < CHALLENGE_LEVELS.length - 1 && wonLevels.has(levelIndex)) levelIndex++;
  return levelIndex;
}
