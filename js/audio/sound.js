/**
 * Sound. Interface sounds are Kenney "Interface Sounds" (CC0) loaded from assets/audio; the ignite
 * "fwoosh", fire truck siren, fire crackle and underground hum are synthesized with the Web Audio API.
 * Everything is optional: if audio cannot start or a file fails to load, the app works the same, silently.
 */
import { STORAGE_KEYS, readStoredJson, writeStoredJson } from '../core/storage.js';

/** Which sound file plays for which event – change a file name here to swap a sound. */
const SOUND_FILES = Object.freeze({
  click: 'click_002',          // ordinary button
  tool: 'select_002',          // choose a tool
  toggle: 'toggle_001',        // Surface / Underground, Education mode
  scenario: 'switch_002',      // scenario, level, case, new map
  start: 'maximize_002',       // Start / Resume
  pause: 'minimize_002',       // Pause
  reset: 'back_002',           // Reset / Retry
  open: 'open_001',            // tutorial, dialogs, shortcuts
  close: 'close_001',          // close a dialog
  error: 'error_004',          // not allowed (no supplies left, tool locked)
  win: 'confirmation_002',     // LEVEL COMPLETE
  lose: 'bong_001',            // TRY AGAIN
  rewet: 'drop_002',           // Rewet used on the map
  firebreak: 'scratch_001',    // Firebreak placed
  education: 'tick_002',       // Education-mode message
  reEmergence: 'question_001', // fire comes back from underground
});
const AUDIO_FOLDER = 'assets/audio/';
const DEFAULT_GAP_MS = 60;

const AudioContextClass = window.AudioContext || window.webkitAudioContext;
const decodedSounds = new Map();
const lastPlayedAt = new Map();
const audio = { context: null, master: null, whiteNoise: null, pinkNoise: null, brownNoise: null, fireGain: null, humGain: null };
const settings = loadSoundSettings();

function loadSoundSettings() {
  const stored = readStoredJson(STORAGE_KEYS.sound, null);
  const volume = stored ? Number(stored.vol) : 0.5;
  return { isOn: !stored || stored.on !== false, volume: volume >= 0 && volume <= 1 ? volume : 0.5 };
}

function saveSoundSettings() {
  writeStoredJson(STORAGE_KEYS.sound, { on: settings.isOn, vol: settings.volume });
}

/** Limits how often one sound can play (dragging a firebreak would otherwise play it 60 times a second). */
function playedTooRecently(name, gapMs) {
  const now = performance.now();
  if (now - (lastPlayedAt.get(name) || 0) < gapMs) return true;
  lastPlayedAt.set(name, now);
  return false;
}

const canPlay = () => Boolean(audio.context) && settings.isOn;

async function loadSoundFile(fileName) {
  try {
    const response = await fetch(`${AUDIO_FOLDER}${fileName}.ogg`);
    if (!response.ok) return;
    const buffer = await audio.context.decodeAudioData(await response.arrayBuffer());
    decodedSounds.set(fileName, buffer);
  } catch {
    /* a missing or undecodable file only means that sound stays silent */
  }
}

/** 2 seconds of white, pink and brown noise: the raw material for fire, crackles and the underground hum. */
function buildNoiseBuffers() {
  const { context } = audio;
  const length = context.sampleRate * 2;
  audio.whiteNoise = context.createBuffer(1, length, context.sampleRate);
  audio.pinkNoise = context.createBuffer(1, length, context.sampleRate);
  audio.brownNoise = context.createBuffer(1, length, context.sampleRate);
  const white = audio.whiteNoise.getChannelData(0);
  const pink = audio.pinkNoise.getChannelData(0);
  const brown = audio.brownNoise.getChannelData(0);
  let pinkA = 0;
  let pinkB = 0;
  let pinkC = 0;
  let lastBrown = 0;
  for (let i = 0; i < length; i++) {
    const sample = Math.random() * 2 - 1;
    white[i] = sample;
    pinkA = 0.99765 * pinkA + sample * 0.099046;                       // pink: softer high tones
    pinkB = 0.963 * pinkB + sample * 0.2965164;
    pinkC = 0.57 * pinkC + sample * 1.0526913;
    pink[i] = (pinkA + pinkB + pinkC + sample * 0.1848) * 0.11;
    lastBrown = (lastBrown + 0.02 * sample) / 1.02;                    // brown: deep rumble
    brown[i] = lastBrown * 3.5;
  }
}

function loopBuffer(buffer) {
  const source = audio.context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.start();
  return source;
}

function createLowPass(frequency) {
  const filter = audio.context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = frequency;
  return filter;
}

/**
 * Fire ambience: looping pink noise through a 1.2 kHz low-pass (a soft hiss).
 * Underground ambience: brown noise plus a 48 Hz tone through a 300 Hz low-pass (a muffled hum).
 */
function buildAmbience() {
  const { context, master } = audio;
  audio.fireGain = context.createGain();
  audio.fireGain.gain.value = 0;
  audio.fireGain.connect(master);
  const fireFilter = createLowPass(1200);
  loopBuffer(audio.pinkNoise).connect(fireFilter);
  fireFilter.connect(audio.fireGain);

  audio.humGain = context.createGain();
  audio.humGain.gain.value = 0;
  audio.humGain.connect(master);
  const humFilter = createLowPass(300);
  loopBuffer(audio.brownNoise).connect(humFilter);
  humFilter.connect(audio.humGain);
  const tone = context.createOscillator();
  const toneGain = context.createGain();
  tone.frequency.value = 48;
  toneGain.gain.value = 0.25;
  tone.connect(toneGain);
  toneGain.connect(humFilter);
  tone.start();
}

function createAudioGraph() {
  audio.context = new AudioContextClass();
  audio.master = audio.context.createGain();
  audio.master.gain.value = settings.isOn ? settings.volume : 0;
  audio.master.connect(audio.context.destination);
  Object.values(SOUND_FILES).forEach(loadSoundFile);
  buildNoiseBuffers();
  buildAmbience();
}

/** Browsers only allow sound after a user action, so the AudioContext is created on the first click or key. */
function startAudioOnFirstAction() {
  if (!AudioContextClass) return;
  try {
    if (!audio.context) createAudioGraph();
    if (audio.context.state === 'suspended' && !document.hidden) audio.context.resume();
  } catch {
    audio.context = null;
  }
}

/** Plays an interface sound with a slightly different pitch each time. */
export function playSound(name, gapMs = DEFAULT_GAP_MS) {
  if (!canPlay()) return;
  const buffer = decodedSounds.get(SOUND_FILES[name]);
  if (!buffer || playedTooRecently(name, gapMs)) return;
  try {
    const source = audio.context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = 0.95 + Math.random() * 0.1;
    source.connect(audio.master);
    source.start();
  } catch {
    /* ignore */
  }
}

/** "Fwoosh": white noise through a band-pass filter whose frequency rises quickly, 0.25 s long. */
export function playIgniteSound() {
  if (!canPlay() || !audio.whiteNoise || playedTooRecently('ignite', DEFAULT_GAP_MS)) return;
  try {
    const { context } = audio;
    const now = context.currentTime;
    const source = context.createBufferSource();
    const bandPass = context.createBiquadFilter();
    const envelope = context.createGain();
    source.buffer = audio.whiteNoise;
    bandPass.type = 'bandpass';
    bandPass.Q.value = 1.2;
    bandPass.frequency.setValueAtTime(300, now);
    bandPass.frequency.exponentialRampToValueAtTime(2600, now + 0.18);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(0.7, now + 0.03);
    envelope.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    source.connect(bandPass);
    bandPass.connect(envelope);
    envelope.connect(audio.master);
    source.start(now, Math.random(), 0.3);
  } catch {
    /* ignore */
  }
}

/** Short two-tone siren for the fire truck: a quiet square wave switching between two notes for 0.6 s. */
export function playSirenSound() {
  if (!canPlay() || playedTooRecently('siren', 200)) return;
  try {
    const { context } = audio;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const lowPass = createLowPass(2200);
    const envelope = context.createGain();
    oscillator.type = 'square';
    for (let k = 0; k < 4; k++) oscillator.frequency.setValueAtTime(k % 2 ? 740 : 990, now + k * 0.15);
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(0.06, now + 0.02);
    envelope.gain.setValueAtTime(0.06, now + 0.55);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);
    oscillator.connect(lowPass);
    lowPass.connect(envelope);
    envelope.connect(audio.master);
    oscillator.start(now);
    oscillator.stop(now + 0.62);
  } catch {
    /* ignore */
  }
}

/** One crackle: a 2–8 ms click of high-passed noise, like a spark. */
function playCrackle(startTime, level) {
  const { context } = audio;
  const duration = 0.002 + Math.random() * 0.006;
  const source = context.createBufferSource();
  const highPass = context.createBiquadFilter();
  const envelope = context.createGain();
  source.buffer = audio.whiteNoise;
  highPass.type = 'highpass';
  highPass.frequency.value = 1800;
  envelope.gain.setValueAtTime(level * (0.3 + Math.random() * 0.7), startTime);
  envelope.gain.exponentialRampToValueAtTime(0.001, startTime + duration);
  source.connect(highPass);
  highPass.connect(envelope);
  envelope.connect(audio.master);
  source.start(startTime, Math.random(), duration + 0.01);
}

/**
 * Called every 150 ms with the number of burning / smouldering cells the player can hear right now
 * (0 when paused, muted or in the other view). The volume follows the square root of the count, is
 * capped, and fades over about 0.5 s.
 */
export function updateAmbience(burningCells, smoulderingCells) {
  if (!audio.context || !audio.fireGain || audio.context.state !== 'running') return;
  try {
    const isAudible = settings.isOn && !document.hidden;
    const fireLevel = isAudible ? Math.min(1, Math.sqrt(burningCells) / 15) : 0;
    const humLevel = isAudible ? Math.min(1, Math.sqrt(smoulderingCells) / 18) : 0;
    const now = audio.context.currentTime;
    audio.fireGain.gain.setTargetAtTime(fireLevel * 0.32, now, 0.17);
    audio.humGain.gain.setTargetAtTime(humLevel * 0.55, now, 0.17);
    if (fireLevel <= 0) return;
    const expected = (3 + fireLevel * 35) * 0.15;
    const crackles = Math.floor(expected) + (Math.random() < expected % 1 ? 1 : 0);
    for (let k = 0; k < crackles; k++) playCrackle(now + 0.02 + Math.random() * 0.15, 0.12 + fireLevel * 0.3);
  } catch {
    /* ignore */
  }
}

function applyMasterVolume() {
  if (!audio.master) return;
  try {
    audio.master.gain.setTargetAtTime(settings.isOn ? settings.volume : 0, audio.context.currentTime, 0.05);
  } catch {
    /* ignore */
  }
}

export const isSoundOn = () => settings.isOn;
export const soundVolume = () => settings.volume;

export function setSoundOn(isOn) {
  settings.isOn = isOn;
  applyMasterVolume();
  saveSoundSettings();
}

/** Moving the volume slider above 0 also turns the sound back on. */
export function setSoundVolume(volume) {
  settings.volume = volume;
  if (!settings.isOn && volume > 0) settings.isOn = true;
  applyMasterVolume();
  saveSoundSettings();
}

function suspendWhenHidden() {
  if (!audio.context) return;
  try {
    if (document.hidden) audio.context.suspend();
    else audio.context.resume();
  } catch {
    /* ignore */
  }
}

export function initSound() {
  for (const eventName of ['pointerdown', 'keydown', 'touchstart']) {
    window.addEventListener(eventName, startAudioOnFirstAction, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', suspendWhenHidden);
}
