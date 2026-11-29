/**
 * Education mode: a short explanation appears on the map when something important happens.
 * Each message is shown once per run, types itself out like an NPC dialog and hides after 10 seconds.
 * Switching the mode ON opens a small dialog explaining it (unless "Don't show again" was ticked).
 */
import { prefersReducedMotion } from '../render/pixel-art.js';
import { playSound } from '../audio/sound.js';
import { STORAGE_KEYS, readStoredText, writeStoredText } from '../core/storage.js';
import { byId, createElement } from './dom.js';

export const EducationTopic = Object.freeze({
  UNDERGROUND: 'underground', RE_EMERGENCE: 'reEmergence', FIRE_TRUCK: 'fireTruck', REWET: 'rewet', FIREBREAK: 'firebreak',
});

const MESSAGES = {
  underground: ['The fire has entered the peat.', 'It can smoulder underground for weeks, invisible from the surface. Switch to the Underground view to see it.'],
  reEmergence: ['Re-emergence!', 'The surface looked safe, but the fire was still burning underground.'],
  fireTruck: ['Fire trucks stop surface flames,', 'but cannot reach fire inside the peat.'],
  rewet: ['Wet peat cannot burn.', 'Rewetting is the most effective way to stop underground fire.'],
  firebreak: ['Firebreaks stop surface flames,', 'but fire in the peat can creep beneath them and come up on the other side.'],
};
const VISIBLE_MS = 10000;
const TYPING_STEP_MS = 16;
const LETTERS_PER_STEP = 3;

const seenThisRun = new Set();
let isEducationOn = readStoredText(STORAGE_KEYS.educationMode) !== 'off';
let hideTimer = null;
let typingTimer = null;

export const isEducationDialogOpen = () => byId('education-dialog').open;

/** Wraps every letter in a hidden span and reveals 3 letters every 16 ms. Screen readers get the full text at once. */
function typeOut(paragraph, fullText) {
  clearInterval(typingTimer);
  if (prefersReducedMotion) return;
  const letters = [];
  for (const textNode of [...paragraph.childNodes].flatMap((node) => (node.nodeType === Node.TEXT_NODE ? [node] : [...node.childNodes]))) {
    const fragment = document.createDocumentFragment();
    for (const character of textNode.textContent) {
      const letter = createElement('span', { className: 'typing-letter is-hidden', text: character, attributes: { 'aria-hidden': 'true' } });
      fragment.append(letter);
      letters.push(letter);
    }
    textNode.replaceWith(fragment);
  }
  paragraph.append(createElement('span', { className: 'sr-only', text: fullText }));
  let shown = 0;
  typingTimer = setInterval(() => {
    for (let k = 0; k < LETTERS_PER_STEP && shown < letters.length; k++) letters[shown++].classList.remove('is-hidden');
    if (shown >= letters.length) clearInterval(typingTimer);
  }, TYPING_STEP_MS);
}

function writeMessage(topic) {
  const [headline, explanation] = MESSAGES[topic];
  const paragraph = byId('education-text');
  paragraph.replaceChildren(createElement('strong', { text: headline }), ` ${explanation}`);
  typeOut(paragraph, `${headline} ${explanation}`);
}

export function hideEducationBox() {
  clearTimeout(hideTimer);
  clearInterval(typingTimer);
  byId('education-box').hidden = true;
}

export const isEducationBoxVisible = () => !byId('education-box').hidden;

/** Shows the message for a topic, once per run. */
export function explain(topic) {
  if (!isEducationOn || !topic || seenThisRun.has(topic)) return;
  seenThisRun.add(topic);
  writeMessage(topic);
  byId('education-box').hidden = false;
  playSound(topic === EducationTopic.RE_EMERGENCE ? 'reEmergence' : 'education');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(hideEducationBox, VISIBLE_MS);
}

export function resetEducationForNewRun() {
  seenThisRun.clear();
  hideEducationBox();
}

/* ---------- the dialog that explains Education mode ---------- */

function openEducationDialog() {
  byId('education-dialog-opt-out').checked = false;
  byId('education-dialog').showModal();
  byId('education-dialog-close-button').focus();
  playSound('open', 0);
}

export function closeEducationDialog() {
  const dialog = byId('education-dialog');
  if (!dialog.open) return;
  if (byId('education-dialog-opt-out').checked) writeStoredText(STORAGE_KEYS.educationDialogOff, '1');
  dialog.close();
  byId('education-toggle').focus();
  playSound('close', 0);
}

function setEducationMode(isOn) {
  isEducationOn = isOn;
  writeStoredText(STORAGE_KEYS.educationMode, isOn ? 'on' : 'off');
  playSound('toggle');
  if (!isOn) hideEducationBox();
  else if (readStoredText(STORAGE_KEYS.educationDialogOff) !== '1') openEducationDialog();
}

export function initEducation() {
  const toggle = byId('education-toggle');
  toggle.checked = isEducationOn;
  toggle.addEventListener('change', () => setEducationMode(toggle.checked));
  byId('education-close-button').addEventListener('click', hideEducationBox);
  byId('education-dialog-close-button').addEventListener('click', closeEducationDialog);
  byId('education-dialog').addEventListener('cancel', (event) => {   // Esc
    event.preventDefault();
    closeEducationDialog();
  });
}
