/** Live statistics, the status tile and the hint line under the map. */
import { byId } from './dom.js';

/** stats = { burnedPercent, smoulderingCells, peatIgnited, day } */
export function renderStats(stats) {
  const burnedText = `${stats.burnedPercent}%`;
  byId('burned-value').textContent = burnedText;
  byId('hud-burned-value').textContent = burnedText;
  byId('stat-underground').textContent = String(stats.smoulderingCells);
  byId('stat-peat-ignited').textContent = String(stats.peatIgnited);
  byId('stat-day').textContent = String(stats.day);
}

export const setStatusText = (text) => { byId('stat-status').textContent = text; };
export const statusText = () => byId('stat-status').textContent;
export const setHint = (text) => { byId('hint').textContent = text; };
