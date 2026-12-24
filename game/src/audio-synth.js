// LANTERN TIDES — all sound is synthesised live with WebAudio:
// waves, wind, footsteps, sail cloth, beacon chords and relic chimes.
// No audio files, no network. Starts on the first key press or click.

let ctx = null;
let master = null;
let muted = false;
let waveGain = null;

/** Create the audio graph once, after a user gesture. */
export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startWaveLoop();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

/** Looping filtered noise that swells like surf on the beach. */
function startWaveLoop() {
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; last = (last + 0.03 * white) / 1.03; data[i] = last * 3.2; }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = 520;
  waveGain = ctx.createGain(); waveGain.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.028;
  lfo.connect(lfoGain); lfoGain.connect(waveGain.gain);
  src.connect(filter); filter.connect(waveGain); waveGain.connect(master);
  src.start(); lfo.start();
}

/** Surf gets louder near the sea, quieter deep inland. */
export function setWaveLevel(level) {
  if (waveGain) waveGain.gain.setTargetAtTime(0.015 + level * 0.075, ctx.currentTime, 0.4);
}

function tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain); gain.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

export const sfxStep = (onSand) => tone(onSand ? 140 : 190, 0.07, 'triangle', 0.035, 90);
export const sfxSplash = () => tone(420, 0.16, 'sine', 0.05, 180);
export const sfxMount = () => { tone(330, 0.12, 'triangle', 0.1); tone(495, 0.16, 'triangle', 0.1, null, 0.09); };
export const sfxTalk = () => { tone(660, 0.09, 'sine', 0.08); tone(880, 0.12, 'sine', 0.07, null, 0.08); };
export const sfxRelic = () => [1046, 1318, 1568].forEach((f, i) => tone(f, 0.35, 'sine', 0.11, null, i * 0.09));
export const sfxTaskDone = () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.12, null, i * 0.1));
export const sfxBeaconLit = () => [261, 392, 523, 784].forEach((f, i) => tone(f, 1.1, 'sine', 0.13, null, i * 0.14));
export const sfxFeat = () => [784, 988, 1175].forEach((f, i) => tone(f, 0.28, 'square', 0.045, null, i * 0.08));
export const sfxBuy = () => { tone(988, 0.1, 'square', 0.05); tone(1318, 0.18, 'square', 0.05, null, 0.08); };
export const sfxThunder = () => tone(58, 0.9, 'sawtooth', 0.09, 34);
export const sfxDenied = () => tone(196, 0.18, 'square', 0.06, 147);
