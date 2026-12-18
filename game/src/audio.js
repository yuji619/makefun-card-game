// Lanternfall Duel — synthesised sound. No audio files: every effect is
// a few WebAudio oscillators shaped by an envelope. The context is
// created lazily on the first user gesture so browsers never block it.

let ctx = null;
let muted = false;

export function setMuted(value) {
  muted = Boolean(value);
}

export function isMuted() {
  return muted;
}

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// One shaped tone. `slide` bends the pitch toward a second frequency.
function tone(freq, { type = 'sine', dur = 0.18, gain = 0.16, slide = null, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slide), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

// A short burst of filtered noise for hits and card slaps.
function noise({ dur = 0.12, gain = 0.12, freq = 900, delay = 0 } = {}) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ac.createGain();
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, { type: 'triangle', dur: 0.07, gain: 0.07 }); },
  play() {
    noise({ dur: 0.09, gain: 0.14, freq: 1400 });
    tone(392, { type: 'triangle', dur: 0.16, gain: 0.12 });
    tone(587, { type: 'triangle', dur: 0.2, gain: 0.1, delay: 0.06 });
  },
  spell() {
    tone(880, { type: 'sine', dur: 0.32, gain: 0.12, slide: 1560 });
    tone(1320, { type: 'sine', dur: 0.3, gain: 0.07, slide: 2093, delay: 0.07 });
  },
  attack() {
    noise({ dur: 0.14, gain: 0.18, freq: 500 });
    tone(196, { type: 'sawtooth', dur: 0.16, gain: 0.1, slide: 98 });
  },
  hurt() { tone(220, { type: 'square', dur: 0.14, gain: 0.08, slide: 147 }); },
  heal() {
    tone(523, { type: 'sine', dur: 0.24, gain: 0.1 });
    tone(784, { type: 'sine', dur: 0.3, gain: 0.09, delay: 0.09 });
  },
  draw() { noise({ dur: 0.07, gain: 0.08, freq: 2200 }); },
  turn() {
    tone(440, { type: 'triangle', dur: 0.14, gain: 0.1 });
    tone(659, { type: 'triangle', dur: 0.2, gain: 0.1, delay: 0.09 });
  },
  combo(n) {
    const base = 523 * Math.pow(1.122, Math.min(n, 6));
    tone(base, { type: 'triangle', dur: 0.16, gain: 0.13 });
    tone(base * 1.5, { type: 'triangle', dur: 0.22, gain: 0.11, delay: 0.07 });
  },
  error() { tone(160, { type: 'square', dur: 0.12, gain: 0.06 }); },
  win() {
    [523, 659, 784, 1047].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.42, gain: 0.14, delay: i * 0.13 }));
    tone(1319, { type: 'sine', dur: 0.7, gain: 0.1, delay: 0.55 });
  },
  lose() {
    [392, 330, 262, 196].forEach((f, i) =>
      tone(f, { type: 'triangle', dur: 0.45, gain: 0.12, delay: i * 0.16 }));
  },
};
