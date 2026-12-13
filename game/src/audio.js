// Sunward Orchard — every sound synthesised in WebAudio, no files, no network.
// Short pitched blips with envelopes: selection ticks, footsteps in grass, shears,
// sun chimes, thuds, a little dawn arpeggio for victory. M toggles mute.

let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function ensure() {
  if (muted) return null;
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, when = 0, slideTo = null) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

function noise(dur, gain = 0.08, when = 0, freq = 1200) {
  const ac = ensure();
  if (!ac) return;
  const t = ac.currentTime + when;
  const buffer = ac.createBuffer(1, Math.max(1, ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  move() { noise(0.12, 0.05, 0, 700); tone(330, 0.08, 'sine', 0.04); },
  confirm() { tone(523, 0.09, 'triangle', 0.1); tone(784, 0.12, 'triangle', 0.1, 0.07); },
  cancel() { tone(392, 0.1, 'triangle', 0.07, 0, 262); },
  hit() { noise(0.15, 0.14, 0, 500); tone(140, 0.18, 'square', 0.08, 0, 70); },
  miss() { noise(0.2, 0.07, 0, 2400); tone(880, 0.16, 'sine', 0.05, 0, 440); },
  prune() { noise(0.08, 0.12, 0, 3200); noise(0.08, 0.12, 0.12, 2800); tone(1046, 0.14, 'triangle', 0.07, 0.2); },
  heal() { tone(523, 0.16, 'sine', 0.09); tone(659, 0.16, 'sine', 0.09, 0.1); tone(784, 0.22, 'sine', 0.09, 0.2); },
  sun() { tone(784, 0.25, 'sine', 0.08); tone(1175, 0.35, 'sine', 0.07, 0.12); },
  scorch() { noise(0.3, 0.1, 0, 1800); tone(220, 0.3, 'sawtooth', 0.05, 0, 110); },
  fall() { tone(392, 0.4, 'triangle', 0.1, 0, 98); },
  enemy() { tone(196, 0.2, 'sawtooth', 0.05); tone(185, 0.25, 'sawtooth', 0.05, 0.16); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.3, 'triangle', 0.11, i * 0.14)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.35, 'triangle', 0.1, i * 0.18)); },
};
