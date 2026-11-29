/** HISTORY: one card per simulation, newest first; the best run gets a thick gold frame and a BEST tag. */
import { byId, createElement } from './dom.js';

const CONFIRM_TIMEOUT_MS = 3000;

function cardLine(className, ...children) {
  const line = createElement('div', { className: `history-line ${className}` });
  line.append(...children);
  return line;
}

/** "<number> <unit>" with the number highlighted. */
function numberWithUnit(prefix, number, suffix) {
  const text = createElement('span');
  text.append(prefix, createElement('span', { className: 'history-number', text: String(number) }), suffix);
  return text;
}

function burnedBar(burnedPercent) {
  return createElement('progress', {
    className: 'burned-bar',
    text: `${burnedPercent}%`,
    attributes: { max: '100', value: String(burnedPercent), 'aria-hidden': 'true' },
  });
}

function conditionsText(run) {
  return `${run.scn} · wind ${run.wind} · moisture ${run.moist}% · ${run.season}${run.finished ? '' : ' · stopped early'}`;
}

function createHistoryCard(run, isBest) {
  const card = createElement('li', { className: isBest ? 'history-card is-best' : 'history-card' });
  const title = cardLine('history-title', createElement('span', { className: 'history-simulation', text: `Simulation #${run.id}` }));
  if (isBest) title.append(createElement('span', { className: 'best-tag', text: 'BEST' }));
  card.append(
    title,
    cardLine('history-strategy', run.strat),
    cardLine('history-burned', burnedBar(run.burned), numberWithUnit('', `${run.burned}%`, ' burned')),
    cardLine('history-numbers', numberWithUnit('Underground: ', run.ug, ' cells'), numberWithUnit('Lasted: ', run.days, ' days')),
    cardLine('history-conditions', conditionsText(run)),
  );
  return card;
}

/** history = { rows }, bestRun = the row with the lowest % burned (or null). */
export function renderHistory(history, bestRun) {
  const rows = history.rows;
  byId('history-empty').hidden = rows.length > 0;
  byId('clear-history-button').disabled = rows.length === 0;
  const bestLine = byId('best-line');
  bestLine.replaceChildren();
  if (bestRun) bestLine.append('Best so far: ', createElement('strong', { text: `Simulation #${bestRun.id}` }), ` – ${bestRun.burned}% burned.`);
  byId('history-cards').replaceChildren(...rows.slice().reverse().map((run) => createHistoryCard(run, run === bestRun)));
}

/** "Clear history" needs a second click within 3 seconds, so it cannot happen by accident. */
export function bindClearHistoryButton(onConfirmed) {
  const button = byId('clear-history-button');
  let confirmTimer = null;
  const disarm = () => {
    clearTimeout(confirmTimer);
    confirmTimer = null;
    button.textContent = 'Clear history';
  };
  button.addEventListener('click', () => {
    if (!confirmTimer) {
      button.textContent = 'Click again to confirm';
      confirmTimer = setTimeout(disarm, CONFIRM_TIMEOUT_MS);
      return;
    }
    disarm();
    onConfirmed();
  });
}
