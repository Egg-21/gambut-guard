/**
 * The briefing card above the map: Challenge level (goals, supplies, tip) or real-world case
 * (description). Free play has no card. The cards are <template>s in index.html.
 */
import { WIND_DIRECTIONS } from '../config/constants.js';
import { ScenarioKind } from '../config/scenarios.js';
import { drawCompass } from '../render/compass-art.js';
import { byId, cloneTemplate, queryAll } from './dom.js';
import { paintAllIcons } from './icons.js';

const MINI_COMPASS_SIZE = 32;

const briefing = () => byId('briefing');
const slot = (name) => briefing().querySelector(`[data-slot="${name}"]`);
const fillSlot = (name, text) => { slot(name).textContent = text; };

function fillConditions(preset) {
  fillSlot('speed', `Speed ${preset.windSpeed}`);
  fillSlot('season', preset.season === 'elnino' ? 'El Niño' : 'Normal');
  fillSlot('wind-description', `Wind blowing toward ${WIND_DIRECTIONS[preset.windDirectionIndex].name}, locked.`);
  drawCompass(slot('compass').getContext('2d'), MINI_COMPASS_SIZE, preset.windDirectionIndex, preset.windSpeed, true);
}

function showChallengeCard(level) {
  briefing().replaceChildren(cloneTemplate('challenge-briefing-template'));
  fillSlot('title', `Level ${level.number} · ${level.name}`);
  fillSlot('target', `${level.maxBurnedPercent}%`);
  fillSlot('tip', level.tip);
  fillConditions(level.preset);
}

function showCaseCard(realCase, caseIndex) {
  briefing().replaceChildren(cloneTemplate('case-briefing-template'));
  fillSlot('title', `Case ${caseIndex + 1} · ${realCase.name}`);
  fillSlot('description', realCase.description);
  fillConditions(realCase.preset);
}

export function renderBriefing(kind, scenario, caseIndex) {
  briefing().hidden = kind === ScenarioKind.FREE_PLAY;
  if (kind === ScenarioKind.CHALLENGE) showChallengeCard(scenario);
  else if (kind === ScenarioKind.CASE) showCaseCard(scenario, caseIndex);
  else briefing().replaceChildren();
  paintAllIcons(briefing());
}

/** Remaining supplies on the Challenge card. */
export function renderSupplies(budget) {
  if (!budget) return;
  for (const count of queryAll('[data-supply]', briefing())) count.textContent = String(budget[count.dataset.supply]);
}

/**
 * Live goal checkboxes. The burned goal turns red as soon as the target is passed; both goals get a
 * green tick only when the run has finished with the fire completely out.
 * goals = { burnedPercent, target, isDone, smoulderingCells }
 */
export function renderGoals(goals) {
  const burnedGoal = briefing().querySelector('[data-goal="burned"]');
  const undergroundGoal = briefing().querySelector('[data-goal="underground"]');
  if (!burnedGoal) return;
  const hasFailed = goals.burnedPercent >= goals.target;
  const undergroundDone = goals.isDone && goals.smoulderingCells === 0;
  burnedGoal.classList.toggle('is-failed', hasFailed);
  burnedGoal.classList.toggle('is-done', goals.isDone && !hasFailed);
  undergroundGoal.classList.toggle('is-done', undergroundDone);
  fillSlot('burned-state', hasFailed ? '(failed)' : goals.isDone ? '(done)' : '(in progress)');
  fillSlot('underground-state', undergroundDone ? '(done)' : '(in progress)');
}
