// Sunset Strikers — audio.js
// One job: every sound in the game, synthesized live with WebAudio.
// No audio files are shipped; the whistle, kick, cheer and clicks are built
// from oscillators and filtered noise, so the game stays fully offline.

let context = null;
let muted = false;
let cheerGain = null;

export function ensureAudio() {
  if (!context) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext();
    // A gentle master bus the crowd cheer rides on.
    cheerGain = context.createGain();
    cheerGain.gain.value = 0;
    cheerGain.connect(context.destination);
  }
  if (context.state === 'suspended') void context.resume();
}

export function setMuted(value) {
  muted = value;
  if (cheerGain && context) cheerGain.gain.setTargetAtTime(value ? 0 : 0.05, context.currentTime, 0.1);
}

export function isMuted() {
  return muted;
}

function tone({ frequency, frequencyEnd, duration, type = 'sine', volume = 0.2, when = 0 }) {
  if (!context || muted) return;
  const t0 = context.currentTime + when;
  const osc = context.createOscillator();
  const gain = context.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, t0);
  if (frequencyEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, frequencyEnd), t0 + duration);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(volume, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  osc.connect(gain);
  gain.connect(context.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.05);
}

function noiseBurst({ duration, volume = 0.25, filterFreq = 1200, when = 0, toCheer = false }) {
  if (!context || muted) return;
  const t0 = context.currentTime + when;
  const length = Math.max(1, Math.floor(context.sampleRate * duration));
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.6;
  const gain = context.createGain();
  gain.gain.setValueAtTime(volume, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(toCheer ? cheerGain : context.destination);
  source.start(t0);
}

/** A short referee whistle: two peeps, the second longer. */
export function playWhistle(long = false) {
  tone({ frequency: 2350, duration: 0.16, type: 'square', volume: 0.08 });
  tone({ frequency: 2350, duration: long ? 0.55 : 0.16, type: 'square', volume: 0.08, when: 0.22 });
}

/** The thump of a boot on the ball; harder kicks thump lower and louder. */
export function playKick(hard = false) {
  tone({ frequency: hard ? 150 : 210, frequencyEnd: 60, duration: 0.12, type: 'triangle', volume: hard ? 0.5 : 0.3 });
  noiseBurst({ duration: 0.05, volume: 0.12, filterFreq: 900 });
}

/** A soft pass tick. */
export function playPass() {
  tone({ frequency: 420, frequencyEnd: 300, duration: 0.07, type: 'triangle', volume: 0.18 });
}

/** The crowd erupts: a swell of filtered noise that fades over a few seconds. */
export function playCheer() {
  if (!context || muted) return;
  noiseBurst({ duration: 2.6, volume: 0.5, filterFreq: 1000, toCheer: true });
  noiseBurst({ duration: 1.8, volume: 0.3, filterFreq: 1600, when: 0.15, toCheer: true });
  tone({ frequency: 660, frequencyEnd: 880, duration: 0.5, type: 'sine', volume: 0.05, when: 0.1 });
}

/** A disappointed "oooh" from the stands after a near miss. */
export function playGroan() {
  if (!context || muted) return;
  noiseBurst({ duration: 0.9, volume: 0.22, filterFreq: 500, toCheer: true });
  tone({ frequency: 300, frequencyEnd: 210, duration: 0.7, type: 'sine', volume: 0.06 });
}

/** A UI click for buttons and menu moves. */
export function playClick() {
  tone({ frequency: 880, duration: 0.05, type: 'sine', volume: 0.12 });
}
