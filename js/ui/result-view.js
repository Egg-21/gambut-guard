/** The pixel result screen over the map at the end of a Challenge level (a non-modal <dialog>). */
import { byId } from './dom.js';

const panel = () => byId('result-panel');

export const isResultOpen = () => panel().open;

/** result = { isWin, burnedPercent, target, isLastLevel } */
export function showResult(result) {
  const nextButton = byId('next-level-button');
  const ending = result.isWin && result.isLastLevel ? ' You finished every level!' : result.isWin ? ' The next level is unlocked.' : '';
  panel().classList.toggle('is-win', result.isWin);
  byId('result-title').textContent = result.isWin ? 'LEVEL COMPLETE!' : 'TRY AGAIN';
  byId('result-text').textContent = `${result.burnedPercent}% of the land burned (target: under ${result.target}%).${ending}`;
  nextButton.hidden = !(result.isWin && !result.isLastLevel);
  if (!panel().open) panel().show();
  (nextButton.hidden ? byId('retry-button') : nextButton).focus();
}

export function hideResult() {
  if (panel().open) panel().close();
}
