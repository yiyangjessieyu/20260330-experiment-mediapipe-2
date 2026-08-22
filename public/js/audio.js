// All Web Audio API synthesis. This module owns the AudioContext and all
// oscillator/node graphs. Other modules call the exported play* functions.

export const audio = {
  ctx: null,
  masterGain: null,

  // Theremin oscillator state
  thereminOsc: null,
  thereminOsc2: null,
  thereminGain: null,
  thereminPitch: 440,
  thereminVolNorm: 0,
  thereminActive: false,
  thereminPitchY: 0.5,
  thereminVolY: 0.5,
  thereminTime: 0,    // incremented by render.js each frame for wave animation
};

// ── Init ───────────────────────────────────────────────────────────────────────

export function initAudio() {
  if (audio.ctx) return;
  audio.ctx = new (window.AudioContext || window.webkitAudioContext)();
  audio.masterGain = audio.ctx.createGain();
  audio.masterGain.gain.value = 0.8;

  // Reverb send
  const convolver = audio.ctx.createConvolver();
  const impulseLen = audio.ctx.sampleRate * 2;
  const impulse = audio.ctx.createBuffer(2, impulseLen, audio.ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    for (let i = 0; i < impulseLen; i++)
      d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / impulseLen, 2.8);
  }
  convolver.buffer = impulse;
  const reverbGain = audio.ctx.createGain();
  reverbGain.gain.value = 0.22;
  audio.masterGain.connect(audio.ctx.destination);
  audio.masterGain.connect(reverbGain);
  reverbGain.connect(convolver);
  convolver.connect(audio.ctx.destination);
}

// ── Guitar / Guzheng (Karplus-Strong plucked string) ──────────────────────────

export function playKarplusStrong(freq, velocity = 1.0, startDelay = 0) {
  if (!audio.ctx) return;
  const sr = audio.ctx.sampleRate;
  const numSamples = Math.ceil(sr * 3.5);
  const N = Math.round(sr / freq);
  const buf = audio.ctx.createBuffer(1, numSamples, sr);
  const data = buf.getChannelData(0);
  const ring = new Float32Array(N);
  for (let i = 0; i < N; i++) ring[i] = (Math.random() * 2 - 1) * velocity;
  const decay = 0.996 + (freq / 20000) * 0.002;
  for (let i = 0; i < numSamples; i++) {
    const idx = i % N, next = (i + 1) % N;
    data[i] = ring[idx];
    ring[idx] = decay * 0.5 * (ring[idx] + ring[next]);
  }
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'highshelf';
  filter.frequency.value = 3000;
  filter.gain.value = -4;
  src.connect(filter);
  filter.connect(audio.masterGain);
  src.start(audio.ctx.currentTime + startDelay);
}

// Brighter Karplus-Strong variant for guzheng (concentrated attack excitation)
export function playGuzheng(freq, velocity = 1.0) {
  if (!audio.ctx) return;
  const sr = audio.ctx.sampleRate;
  const numSamples = Math.ceil(sr * 4.5);
  const N = Math.round(sr / freq);
  const buf = audio.ctx.createBuffer(1, numSamples, sr);
  const data = buf.getChannelData(0);
  const ring = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const env = i < N * 0.25 ? 1.0 : Math.max(0, 1 - (i - N * 0.25) / (N * 0.75));
    ring[i] = (Math.random() * 2 - 1) * velocity * env;
  }
  const decay = 0.9985;
  for (let i = 0; i < numSamples; i++) {
    const idx = i % N, next = (i + 1) % N;
    data[i] = ring[idx];
    ring[idx] = decay * 0.5 * (ring[idx] + ring[next]);
  }
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'peaking';
  filter.frequency.value = 2800;
  filter.gain.value = 7;
  src.connect(filter);
  filter.connect(audio.masterGain);
  src.start(audio.ctx.currentTime);
}

// ── Drums ──────────────────────────────────────────────────────────────────────

export function playKick(velocity = 1.0) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);
  g.gain.setValueAtTime(velocity * 1.2, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
  osc.connect(g); g.connect(audio.masterGain);
  osc.start(t); osc.stop(t + 0.6);

  const clickBuf = audio.ctx.createBuffer(1, 512, audio.ctx.sampleRate);
  const cd = clickBuf.getChannelData(0);
  for (let i = 0; i < 512; i++) cd[i] = (Math.random() * 2 - 1) * (1 - i / 512);
  const click = audio.ctx.createBufferSource();
  const cg = audio.ctx.createGain();
  cg.gain.value = velocity * 0.4;
  click.buffer = clickBuf;
  click.connect(cg); cg.connect(audio.masterGain);
  click.start(t);
}

export function playSnare(velocity = 1.0) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  const sr = audio.ctx.sampleRate;

  const nBuf = audio.ctx.createBuffer(1, Math.ceil(sr * 0.22), sr);
  const nd = nBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  const noise = audio.ctx.createBufferSource();
  noise.buffer = nBuf;
  const nf = audio.ctx.createBiquadFilter();
  nf.type = 'bandpass'; nf.frequency.value = 1200; nf.Q.value = 0.8;
  const ng = audio.ctx.createGain();
  ng.gain.setValueAtTime(velocity * 0.7, t);
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  noise.connect(nf); nf.connect(ng); ng.connect(audio.masterGain);
  noise.start(t);

  const osc = audio.ctx.createOscillator();
  const og = audio.ctx.createGain();
  osc.frequency.value = 185;
  og.gain.setValueAtTime(velocity * 0.5, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
  osc.connect(og); og.connect(audio.masterGain);
  osc.start(t); osc.stop(t + 0.1);
}

export function playHiHat(velocity = 1.0) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  const sr = audio.ctx.sampleRate;
  const len = Math.ceil(sr * 0.1);
  const buf = audio.ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const hpf = audio.ctx.createBiquadFilter();
  hpf.type = 'highpass'; hpf.frequency.value = 8000;
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(velocity * 0.35, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
  src.connect(hpf); hpf.connect(g); g.connect(audio.masterGain);
  src.start(t);
}

export function playCrash(velocity = 1.0) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  const sr = audio.ctx.sampleRate;
  const len = Math.ceil(sr * 1.6);
  const buf = audio.ctx.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = audio.ctx.createBufferSource();
  src.buffer = buf;
  const bpf = audio.ctx.createBiquadFilter();
  bpf.type = 'bandpass'; bpf.frequency.value = 4500; bpf.Q.value = 0.4;
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(velocity * 0.5, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.6);
  src.connect(bpf); bpf.connect(g); g.connect(audio.masterGain);
  src.start(t);
}

export function playTom(velocity = 1.0) {
  if (!audio.ctx) return;
  const t = audio.ctx.currentTime;
  const osc = audio.ctx.createOscillator();
  const g = audio.ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(220, t);
  osc.frequency.exponentialRampToValueAtTime(100, t + 0.25);
  g.gain.setValueAtTime(velocity, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
  osc.connect(g); g.connect(audio.masterGain);
  osc.start(t); osc.stop(t + 0.45);
}

// Accepts the zone object directly to avoid a secondary lookup in DRUM_ZONES
export function triggerDrum(zone, velocity) {
  switch (zone.id) {
    case 'kick':  playKick(velocity);  break;
    case 'snare': playSnare(velocity); break;
    case 'hihat': playHiHat(velocity); break;
    case 'crash': playCrash(velocity); break;
    case 'tom':   playTom(velocity);   break;
  }
  zone.hitAnim = 1.0;
}

// ── Theremin ───────────────────────────────────────────────────────────────────

export function initTheremin() {
  if (audio.thereminOsc || !audio.ctx) return;

  audio.thereminGain = audio.ctx.createGain();
  audio.thereminGain.gain.value = 0;

  const filter = audio.ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 3000;

  audio.thereminOsc = audio.ctx.createOscillator();
  audio.thereminOsc.type = 'sine';
  audio.thereminOsc.frequency.value = 440;

  audio.thereminOsc2 = audio.ctx.createOscillator();
  audio.thereminOsc2.type = 'sine';
  audio.thereminOsc2.frequency.value = 880;

  const blend = audio.ctx.createGain();
  blend.gain.value = 0.12;

  // Subtle vibrato via LFO
  const lfo = audio.ctx.createOscillator();
  lfo.frequency.value = 5.2;
  const lfoGain = audio.ctx.createGain();
  lfoGain.gain.value = 3.5;
  lfo.connect(lfoGain);
  lfoGain.connect(audio.thereminOsc.frequency);
  lfoGain.connect(audio.thereminOsc2.frequency);

  audio.thereminOsc.connect(filter);
  audio.thereminOsc2.connect(blend);
  blend.connect(filter);
  filter.connect(audio.thereminGain);
  audio.thereminGain.connect(audio.masterGain);

  audio.thereminOsc.start(); audio.thereminOsc2.start(); lfo.start();
}

export function updateTheremin(landmarks) {
  if (!audio.thereminOsc || !audio.ctx) return;
  const now = audio.ctx.currentTime;
  const tau = 0.05;

  if (!landmarks || landmarks.length === 0) {
    audio.thereminGain.gain.setTargetAtTime(0, now, 0.08);
    audio.thereminActive = false;
    return;
  }

  // Need at least 2 hands for theremin: one for pitch, one for volume
  if (landmarks.length < 2) {
    audio.thereminGain.gain.setTargetAtTime(0, now, 0.08);
    audio.thereminActive = false;
    return;
  }

  audio.thereminActive = true;

  // Sort hands by screen x: leftmost = pitch, rightmost = volume
  const sorted = [...landmarks].sort((a, b) => (1 - a[9].x) - (1 - b[9].x));
  const pitchHand = sorted[0];
  const volHand   = sorted[sorted.length - 1];

  // Pitch hand Y → frequency (top = high pitch)
  const pY = pitchHand[9].y;
  const minFreq = 130.81, maxFreq = 1046.50;
  const freq = minFreq * Math.pow(maxFreq / minFreq, 1 - pY);
  audio.thereminOsc.frequency.setTargetAtTime(freq, now, tau);
  audio.thereminOsc2.frequency.setTargetAtTime(freq * 2, now, tau);
  audio.thereminPitch  = freq;
  audio.thereminPitchY = pY;

  // Volume hand Y → gain (top = loud)
  const vY = volHand[9].y;
  const volNorm = Math.max(0, Math.min(1, (0.85 - vY) / 0.85));
  audio.thereminGain.gain.setTargetAtTime(volNorm * 0.55, now, tau);
  audio.thereminVolNorm = volNorm;
  audio.thereminVolY    = vY;
}

export function freqToNoteName(freq) {
  const names = ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'];
  const midi   = Math.round(12 * Math.log2(freq / 440) + 69);
  const octave = Math.floor(midi / 12) - 1;
  return names[((midi % 12) + 12) % 12] + octave;
}
