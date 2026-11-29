/**
 * Pixel sliders show a coloured fill up to the thumb. CSS draws it from the custom property --fill,
 * which is kept in step with the slider value here.
 */
import { queryAll, setCssVariable } from './dom.js';

export function updateSliderFill(slider) {
  const share = (Number(slider.value) - Number(slider.min)) / (Number(slider.max) - Number(slider.min));
  setCssVariable(slider, '--fill', `${(share * 100).toFixed(1)}%`);
}

export function updateAllSliderFills() {
  queryAll('input[type="range"]').forEach(updateSliderFill);
}

/** Sets a slider's value from code and updates its fill (the input event only fires for the user). */
export function setSliderValue(slider, value) {
  slider.value = String(value);
  updateSliderFill(slider);
}

export function initSliderFills() {
  document.addEventListener('input', (event) => {
    if (event.target.matches('input[type="range"]')) updateSliderFill(event.target);
  });
  updateAllSliderFills();
}
