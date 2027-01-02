/* audio.js — every sound is synthesised with the Web Audio API; no audio files. */
import { Store } from './storage.js';

let ctx = null, out = null, music = null, timer = 0, beat = 0;
const set = () => Store.data.settings;
function ensure() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC(); out = ctx.createGain(); out.connect(ctx.destination); music = ctx.createGain(); music.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    out.gain.value = set().volume * set().sfx * 0.5;
    music.gain.value = set().volume * set().music * 0.22;
    return true;
  } catch (e) { return false; }
}
function tone(freq, dur, type, delay, gain, slide, bus) {
  const t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || 'sine'; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain || 0.3, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus || out); o.start(t); o.stop(t + dur + 0.02);
  o.onended = () => { o.disconnect(); g.disconnect(); };
}
const notes = (list, step, type, gain) => list.forEach((f, i) => tone(f, 0.22, type, i * step, gain));
const SOUNDS = {
  click: () => tone(520, 0.07, 'triangle', 0, 0.25, 780),
  move: () => tone(300, 0.08, 'sine', 0, 0.2, 420),
  match: n => { const b = 440 * Math.pow(1.12, Math.min(n || 0, 8)); notes([b, b * 1.5], 0.05, 'sine', 0.25); },
  combo: n => { const b = 520 * Math.pow(1.1, Math.min(n || 0, 8)); notes([b, b * 1.25, b * 1.5, b * 2], 0.045, 'square', 0.1); },
  bomb: () => { tone(160, 0.35, 'sawtooth', 0, 0.3, 40); tone(90, 0.4, 'square', 0.02, 0.2, 30); },
  reward: () => notes([988, 1319, 1568], 0.08, 'triangle', 0.25),
  win: () => notes([523, 659, 784, 1047, 784, 1319], 0.11, 'triangle', 0.3),
  lose: () => notes([392, 330, 262, 196], 0.16, 'sawtooth', 0.12),
  error: () => tone(180, 0.18, 'square', 0, 0.14, 120),
  pad: i => tone([262, 294, 330, 392, 440, 523, 587, 659, 784][i % 9], 0.3, 'sine', 0, 0.35)
};
/* Original generative loop: a slow bass note per bar and a soft arpeggio over four chords. */
const CHORDS = [[220, 261.6, 329.6], [174.6, 220, 261.6], [130.8, 196, 329.6], [196, 246.9, 293.7]];
function step() {
  const chord = CHORDS[Math.floor(beat / 8) % 4];
  if (beat % 8 === 0) tone(chord[0] / 2, 2.2, 'sine', 0, 0.5, 0, music);
  tone(chord[[0, 1, 2, 1, 2, 1, 0, 2][beat % 8]] * 2, 0.45, 'triangle', 0, 0.16, 0, music);
  beat++;
}
function sync() {
  const want = set().sound && set().music > 0 && set().volume > 0 && !document.hidden && ctx;
  if (want && !timer) { ensure(); timer = setInterval(step, 300); }
  else if (!want && timer) { clearInterval(timer); timer = 0; }
  else if (ctx) ensure();
}
export const Audio = {
  unlock() { if (ensure()) sync(); },
  sync,
  playing: () => !!timer,
  vibrate(pattern) { if (set().vibration && navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(pattern); },
  play(name, arg) {
    if (!Store.data.settings.sound || !ensure()) return;
    try { SOUNDS[name](arg); } catch (e) { /* sound is optional */ }
  }
};
