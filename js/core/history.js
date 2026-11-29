/** Comparison history: one record per finished or reset run, saved in localStorage. */
import { STORAGE_KEYS, readStoredJson, writeStoredJson } from './storage.js';

const MAX_SAVED_RUNS = 50;

function isValidHistory(data) {
  return Boolean(data) && Array.isArray(data.rows) && data.seq > 0;
}

/** Returns { seq, rows }: seq is the number the next run will get (it keeps counting up). */
export function loadHistory() {
  const stored = readStoredJson(STORAGE_KEYS.history, null);
  return isValidHistory(stored) ? stored : { seq: 1, rows: [] };
}

export function saveHistory(history) {
  writeStoredJson(STORAGE_KEYS.history, history);
}

/** Adds a run, gives it the next simulation number and keeps only the newest MAX_SAVED_RUNS. */
export function addRunToHistory(history, run) {
  const row = { id: history.seq, ...run };
  history.seq++;
  history.rows.push(row);
  if (history.rows.length > MAX_SAVED_RUNS) history.rows.shift();
  saveHistory(history);
  return row;
}

export function createEmptyHistory() {
  return { seq: 1, rows: [] };
}

/** Best run = lowest % burned; ties are broken by fewer underground cells. O(n) single pass. */
export function findBestRun(rows) {
  if (!rows.length) return null;
  return rows.reduce((best, row) => (
    row.burned < best.burned || (row.burned === best.burned && row.ug < best.ug) ? row : best
  ));
}
