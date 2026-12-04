// Original bleeps, synthesised with WebAudio — no sound files, no network. The
// audio context is created lazily on the first user gesture, so a silent headless
// load never breaks the game.

let audio = null;
let silenced = false;

export function setSilenced(value) {
  silenced = value;
}

export function isSilenced() {
  return silenced;
}

function audioContext() {
  if (audio) return audio;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    audio = new Ctor();
  } catch {
    audio = null;
  }
  return audio;
}

/** Wake audio from a user gesture (click or keypress). Safe to call any time. */
export function wakeAudio() {
  const ctx = audioContext();
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function beep(freq, seconds, wave = 'sine', loudness = 0.08, delay = 0) {
  if (silenced) return;
  const ctx = audioContext();
  if (!ctx) return;
  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(loudness, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + seconds);
  } catch {
    // Sound is decoration; a failure here never stops the game.
  }
}

function arpeggio(notes, seconds, wave, loudness, gap) {
  notes.forEach((freq, index) => beep(freq, seconds, wave, loudness, index * gap));
}

export const sfx = {
  click() { beep(660, 0.06, 'square', 0.04); },
  pickup() { beep(880, 0.09, 'sine', 0.07); beep(1320, 0.12, 'sine', 0.05, 0.07); },
  scanTick() { beep(520, 0.05, 'sine', 0.03); },
  scanDone() { arpeggio([523, 784, 1047], 0.16, 'sine', 0.07, 0.1); },
  dock() { beep(392, 0.12, 'triangle', 0.07); beep(587, 0.18, 'triangle', 0.06, 0.1); },
  hit() { beep(140, 0.18, 'sawtooth', 0.09); },
  warn() { beep(220, 0.2, 'square', 0.05); },
  win() { arpeggio([523, 659, 784, 1047], 0.22, 'sine', 0.07, 0.13); },
  lose() { arpeggio([392, 330, 262, 196], 0.25, 'triangle', 0.06, 0.15); },
};
