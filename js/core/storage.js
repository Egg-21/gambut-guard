/**
 * Safe wrappers around localStorage. Storage can be unavailable (private mode, blocked cookies),
 * so every access is wrapped in try/catch and falls back to a default value.
 */

export const STORAGE_KEYS = Object.freeze({
  history: 'gambutguard.history.v1',
  levelProgress: 'gambutguard.levels',
  tutorialDone: 'gambutguard.tutorialDone',
  educationMode: 'gambutguard.education',
  educationDialogOff: 'gambutguard.eduDialogOff',
  sound: 'gambutguard.sound',
});

export function readStoredJson(key, fallback) {
  try {
    const text = localStorage.getItem(key);
    return text === null ? fallback : JSON.parse(text);
  } catch {
    return fallback;
  }
}

export function writeStoredJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable: the app still works, it just does not remember */
  }
}

export function readStoredText(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function writeStoredText(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* storage unavailable */
  }
}
