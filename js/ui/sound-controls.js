/** Speaker button, volume slider and the M shortcut. */
import { isSoundOn, playSound, setSoundOn, setSoundVolume, soundVolume } from '../audio/sound.js';
import { byId } from './dom.js';
import { setIcon } from './icons.js';
import { setSliderValue } from './slider-fill.js';

function renderSoundControls() {
  const button = byId('sound-button');
  const isOn = isSoundOn();
  button.setAttribute('aria-pressed', String(isOn));
  button.setAttribute('aria-label', isOn ? 'Sound on – press to mute (M)' : 'Sound off – press to turn on (M)');
  setIcon(button.querySelector('canvas'), isOn ? 'speaker' : 'speaker-off');
  setSliderValue(byId('volume-slider'), Math.round(soundVolume() * 100));
}

export function toggleSound() {
  setSoundOn(!isSoundOn());
  renderSoundControls();
  if (isSoundOn()) playSound('toggle');
}

export function initSoundControls() {
  byId('sound-button').addEventListener('click', toggleSound);
  byId('volume-slider').addEventListener('input', (event) => {
    setSoundVolume(Number(event.target.value) / 100);
    renderSoundControls();
  });
  renderSoundControls();
}
