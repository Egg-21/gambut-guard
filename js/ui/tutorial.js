/**
 * Guided tutorial, shown on the first visit (re-open with "? Tutorial" or T). A dark overlay with
 * holes (SVG mask) over the parts being explained; the card is placed next to them.
 * The steps are <template class="tour-step-template"> elements in index.html.
 */
import { clamp } from '../core/grid.js';
import { STORAGE_KEYS, readStoredText, writeStoredText } from '../core/storage.js';
import { playSound } from '../audio/sound.js';
import { pauseRun } from '../game.js';
import { byId, queryAll, setCssVariable } from './dom.js';

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const HOLE_PADDING = 6;
const SCREEN_MARGIN = 12;
const CARD_GAP = 16;

const steps = () => queryAll('.tour-step-template');
let stepIndex = 0;

export const isTourOpen = () => byId('tour').open;
export const isFirstVisit = () => readStoredText(STORAGE_KEYS.tutorialDone) !== '1';

/** Highlighted elements of the current step; hidden parts (e.g. "New map" outside Free play) are skipped. */
function stepTargets(step) {
  return step.dataset.targets.split(' ').filter(Boolean)
    .map((selector) => document.querySelector(selector))
    .filter((element) => element && element.offsetParent !== null);
}

function svgElement(tagName, attributes) {
  const element = document.createElementNS(SVG_NAMESPACE, tagName);
  for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, String(value));
  return element;
}

const holeAttributes = (box) => ({
  x: box.left - HOLE_PADDING, y: box.top - HOLE_PADDING, width: box.width + 2 * HOLE_PADDING, height: box.height + 2 * HOLE_PADDING,
});

/** Draws the dark shade with a hole and a gold frame for every highlighted box. */
function drawShade(boxes) {
  const shade = byId('tour-shade');
  const width = window.innerWidth;
  const height = window.innerHeight;
  shade.setAttribute('viewBox', `0 0 ${width} ${height}`);
  const mask = svgElement('mask', { id: 'tour-mask' });
  mask.append(svgElement('rect', { width, height, class: 'tour-mask-visible' }));
  boxes.forEach((box) => mask.append(svgElement('rect', { ...holeAttributes(box), class: 'tour-mask-hole' })));
  const defs = svgElement('defs', {});
  defs.append(mask);
  const dimmer = svgElement('rect', { width, height, class: 'tour-dimmer', mask: 'url(#tour-mask)' });
  const frames = boxes.map((box) => svgElement('rect', { ...holeAttributes(box), class: 'tour-highlight' }));
  shade.replaceChildren(defs, dimmer, ...frames);
}

/** Tries right, below, above and left of the first target; falls back to the bottom (or centre). */
function cardPosition(boxes, cardWidth, cardHeight) {
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (!boxes.length) return [(width - cardWidth) / 2, (height - cardHeight) / 2];
  const first = boxes[0];
  const overlapsTarget = (x, y) => boxes.some((box) => x < box.right + HOLE_PADDING && x + cardWidth > box.left - HOLE_PADDING
    && y < box.bottom + HOLE_PADDING && y + cardHeight > box.top - HOLE_PADDING);
  const fits = (x, y) => x >= SCREEN_MARGIN && y >= SCREEN_MARGIN && x + cardWidth <= width - SCREEN_MARGIN
    && y + cardHeight <= height - SCREEN_MARGIN && !overlapsTarget(x, y);
  const left = clamp(first.left, SCREEN_MARGIN, width - cardWidth - SCREEN_MARGIN);
  const top = clamp(first.top, SCREEN_MARGIN, height - cardHeight - SCREEN_MARGIN);
  const candidates = [
    [first.right + CARD_GAP, first.top], [left, first.bottom + CARD_GAP], [left, first.top - cardHeight - CARD_GAP],
    [first.left - cardWidth - CARD_GAP, first.top], [first.right + CARD_GAP, top], [first.left - cardWidth - CARD_GAP, top],
  ];
  return candidates.find(([x, y]) => fits(x, y)) || [(width - cardWidth) / 2, height - cardHeight - SCREEN_MARGIN];
}

function placeTour(targets) {
  const boxes = targets.map((target) => target.getBoundingClientRect());
  drawShade(boxes);
  const card = byId('tour-card');
  const [x, y] = cardPosition(boxes, card.offsetWidth, card.offsetHeight);
  setCssVariable(card, '--tour-x', `${Math.round(x)}px`);
  setCssVariable(card, '--tour-y', `${Math.round(y)}px`);
}

function showStep(shouldScroll) {
  const allSteps = steps();
  const step = allSteps[stepIndex];
  const targets = stepTargets(step);
  byId('tour-step').textContent = `STEP ${stepIndex + 1} OF ${allSteps.length}`;
  byId('tour-title').textContent = step.dataset.title;
  byId('tour-body').replaceChildren(step.content.cloneNode(true));
  byId('tour-back-button').disabled = stepIndex === 0;
  byId('tour-next-button').textContent = stepIndex === allSteps.length - 1 ? 'Finish' : 'Next';
  if (shouldScroll) {
    if (targets[0]) targets[0].scrollIntoView({ block: 'center' });
    else window.scrollTo(0, 0);
  }
  placeTour(targets);
  if (shouldScroll) byId('tour-next-button').focus();
}

export function openTour() {
  stepIndex = 0;
  pauseRun();
  if (!isTourOpen()) byId('tour').showModal();
  showStep(true);
}

export function closeTour() {
  if (!isTourOpen()) return;
  playSound('close');
  byId('tour').close();
  writeStoredText(STORAGE_KEYS.tutorialDone, '1');
  byId('tutorial-button').focus();
}

function goToStep(newIndex) {
  stepIndex = newIndex;
  showStep(true);
}

function goForward() {
  if (stepIndex < steps().length - 1) goToStep(stepIndex + 1);
  else closeTour();
}

const repositionIfOpen = () => {
  if (isTourOpen()) showStep(false);
};

export function initTutorial() {
  byId('tutorial-button').addEventListener('click', openTour);
  byId('tour-next-button').addEventListener('click', goForward);
  byId('tour-back-button').addEventListener('click', () => { if (stepIndex > 0) goToStep(stepIndex - 1); });
  byId('tour-skip-button').addEventListener('click', closeTour);
  byId('tour').addEventListener('cancel', (event) => {          // Esc
    event.preventDefault();
    closeTour();
  });
  window.addEventListener('resize', repositionIfOpen);
  window.addEventListener('scroll', repositionIfOpen, { passive: true, capture: true });   // capture: also scrolling inside the columns
}
