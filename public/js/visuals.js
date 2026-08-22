// Fullscreen Instrument Visuals Engine
// Renders pure instrument stage visuals without chord indicators or lesson boxes

import { INSTRUMENT, FINGERTIP_IDS, HAND_CONNECTIONS, BG_COLORS } from './constants.js';
import { renderWMPVisualizer, WMP_PRESETS } from './wmpVisualizer.js';

const canvas = document.getElementById('visualsCanvas');
const ctx = canvas.getContext('2d');

let W = (canvas.width = window.innerWidth);
let H = (canvas.height = window.innerHeight);

window.addEventListener('resize', () => {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
});

// ── State Telemetry Received via BroadcastChannel ──────────────────────────────
const telemetry = {
  currentInstrument: INSTRUMENT.GUITAR,
  strings: [],
  drumZones: [],
  theremin: {
    active: false,
    pitch: 440,
    pitchY: 0.5,
    volNorm: 0,
    volY: 0.5,
    noteName: '',
    thereminTime: 0,
  },
  landmarks: [],
  lastReceived: 0,
};

// ── Visualizer Modes & Preset State ────────────────────────────────────────────
let visualMode = 'wmp';
let wmpPresetIdx = 0;
let showCRT = true;

let audioEnabled = false;
let audioCtx = null;
let synthOsc = null;
let synthGain = null;

const channel = new BroadcastChannel('instrument_visuals');

const statusBadge = document.getElementById('statusBadge');
const statusText = document.getElementById('statusText');
const visualsInstrumentName = document.getElementById('visualsInstrumentName');
const noteBig = document.getElementById('noteBig');
const pitchFreq = document.getElementById('pitchFreq');

channel.onmessage = (e) => {
  const data = e.data;
  if (!data) return;

  telemetry.currentInstrument = data.currentInstrument || INSTRUMENT.GUITAR;
  telemetry.strings = data.strings || [];
  telemetry.drumZones = data.drumZones || [];
  if (data.theremin) telemetry.theremin = data.theremin;
  telemetry.landmarks = data.landmarks || [];
  telemetry.lastReceived = Date.now();

  updateStatusUI(true);
  updateAudioSynth();
};

function updateStatusUI(connected) {
  if (connected) {
    statusBadge.classList.add('connected');
    const name = (telemetry.currentInstrument || 'INSTRUMENT').toUpperCase();
    statusText.textContent = `${name} Connected`;
    visualsInstrumentName.textContent = `${name} VISUALS`;
  } else {
    statusBadge.classList.remove('connected');
    statusText.textContent = 'Waiting for Instrument...';
  }
}

setInterval(() => {
  if (Date.now() - telemetry.lastReceived > 2000) {
    updateStatusUI(false);
  }
}, 1000);

// ── Background & Camera Mirror ──────────────────────────────────────────────────
const visualsVideo = document.getElementById('visualsVideo');

async function initCamera() {
  if (!visualsVideo || visualsVideo.srcObject) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false
    });
    visualsVideo.srcObject = stream;
    await visualsVideo.play();
  } catch (e) {
    // Silent fallback if camera unavailable in tab
  }
}
initCamera();

function drawBackground() {
  const instr = telemetry.currentInstrument || INSTRUMENT.GUITAR;
  const [c1, c2, c3] = BG_COLORS[instr] || ['#0a0a0a', '#0a0a0a', '#0a0a0a'];
  const grad = ctx.createLinearGradient(0, 0, W, H);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.5, c2);
  grad.addColorStop(1, c3);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);
}

function drawCamera() {
  if (!visualsVideo || visualsVideo.readyState < 2) return;
  const vAspect = 640 / 480, cAspect = W / H;
  let dw, dh, dx, dy;
  if (cAspect > vAspect) {
    dw = W; dh = W / vAspect; dx = 0; dy = (H - dh) / 2;
  } else {
    dw = H * vAspect; dh = H; dx = (W - dw) / 2; dy = 0;
  }
  ctx.save();
  ctx.globalAlpha = 0.40;
  ctx.translate(W, 0); ctx.scale(-1, 1);
  ctx.drawImage(visualsVideo, dx, dy, dw, dh);
  ctx.restore();
}

// ── Guitar Frets (Pure, No markers/indicators) ─────────────────────────────────
function drawGuitarFrets() {
  const numFrets = 14, margin = W * 0.06, usableW = W - margin * 2;
  if (!telemetry.strings || telemetry.strings.length < 6) return;
  const topY = telemetry.strings[0].yFrac * H - 29;
  const botY = telemetry.strings[5].yFrac * H + 29;

  for (let f = 0; f <= numFrets; f++) {
    const x = margin + (f / numFrets) * usableW;
    if (f === 0) {
      ctx.strokeStyle = 'rgba(220,190,100,0.9)';
      ctx.lineWidth = 5;
    } else {
      const a = 0.2 + (1 - f / numFrets) * 0.3;
      ctx.strokeStyle = `rgba(140,110,60,${a})`;
      ctx.lineWidth = 1.5;
    }
    ctx.beginPath();
    ctx.moveTo(x, topY);
    ctx.lineTo(x, botY);
    ctx.stroke();
  }
}

// ── String Set (Guitar / Guzheng) ──────────────────────────────────────────────
function getStringDy(s, k, steps, vibAmp) {
  if (!s.vibration || s.vibration <= 0 || !s.segments || s.segments.length === 0) return 0;
  const segAmp = s.segments[Math.min(k, s.segments.length - 1)] || 0;
  return vibAmp * segAmp * (
    Math.sin((s.vibPhase || 0) * 2 + k * 0.25) * 0.7 +
    Math.sin((s.vibPhase || 0) * 4 + k * 0.5) * 0.2 +
    Math.sin((s.vibPhase || 0) * 8 + k * 1.0) * 0.1
  );
}

function drawStringSet() {
  if (!telemetry.strings || telemetry.strings.length === 0) return;
  telemetry.strings.forEach((s, si) => {
    const sy = s.yFrac * H;
    const vibAmp = (s.vibration || 0) * 18 * (s.thickness / 4.5);

    if (s.vibration > 0.05) {
      ctx.shadowColor = s.color || '#fff';
      ctx.shadowBlur = 14 * s.vibration;
    } else {
      ctx.shadowBlur = 0;
    }

    const steps = (s.segments && s.segments.length) ? s.segments.length : 80;
    const [r, g, b] = s.rgb || [255, 255, 255];

    ctx.beginPath();
    ctx.strokeStyle = `rgba(${r},${g},${b},1)`;
    ctx.lineWidth = s.thickness || 2;
    ctx.lineCap = 'round';

    for (let k = 0; k <= steps; k++) {
      const x = (k / steps) * W;
      const dy = getStringDy(s, k, steps, vibAmp);
      k === 0 ? ctx.moveTo(x, sy + dy) : ctx.lineTo(x, sy + dy);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Highlight sheen along string
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,240,180,0.2)';
    ctx.lineWidth = 0.8;
    for (let k = 0; k <= steps; k++) {
      const x = (k / steps) * W;
      const dy = getStringDy(s, k, steps, vibAmp);
      k === 0 ? ctx.moveTo(x, sy + dy - s.thickness * 0.4) : ctx.lineTo(x, sy + dy - s.thickness * 0.4);
    }
    ctx.stroke();
  });
}

// ── Guzheng Body & Labels ──────────────────────────────────────────────────────
function drawGuzhengBody() {
  if (!telemetry.strings || telemetry.strings.length === 0) return;
  const margin = W * 0.03;
  const topY = telemetry.strings[0].yFrac * H - 22;
  const botY = telemetry.strings[telemetry.strings.length - 1].yFrac * H + 22;
  const grad = ctx.createLinearGradient(margin, 0, W - margin, 0);
  grad.addColorStop(0, 'rgba(80,15,10,0.55)');
  grad.addColorStop(0.5, 'rgba(120,30,15,0.35)');
  grad.addColorStop(1, 'rgba(80,15,10,0.55)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(margin, topY, W - margin * 2, botY - topY, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,100,40,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function drawGuzNoteLabels() {
  if (!telemetry.strings) return;
  ctx.font = '11px Georgia';
  ctx.textAlign = 'right';
  telemetry.strings.forEach(s => {
    ctx.fillStyle = (s.vibration > 0.1) ? 'rgba(255,240,200,0.95)' : 'rgba(180,100,60,0.55)';
    ctx.fillText(s.note || '', 52, s.yFrac * H + 4);
  });
  ctx.textAlign = 'left';
}

// ── Drums Visuals ──────────────────────────────────────────────────────────────
function drawDrumsVisuals() {
  if (!telemetry.drumZones || telemetry.drumZones.length === 0) return;
  telemetry.drumZones.forEach(zone => {
    const zx = zone.xFrac * W, zy = zone.yFrac * H;
    const r = zone.rFrac * Math.min(W, H);
    const [cr, cg, cb] = zone.rgb || [100, 150, 255];
    const hit = zone.hitAnim || 0;

    if (hit > 0.1) {
      ctx.beginPath();
      ctx.arc(zx, zy, r * (1 + hit * 0.6), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${hit * 0.5})`;
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    const padGrad = ctx.createRadialGradient(zx - r * 0.2, zy - r * 0.2, 0, zx, zy, r);
    padGrad.addColorStop(0, `rgba(${cr},${cg},${cb},${0.25 + hit * 0.5})`);
    padGrad.addColorStop(1, `rgba(${cr},${cg},${cb},${0.06 + hit * 0.2})`);
    ctx.beginPath();
    ctx.arc(zx, zy, r, 0, Math.PI * 2);
    ctx.fillStyle = padGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(zx, zy, r, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(${cr},${cg},${cb},${0.5 + hit * 0.5})`;
    ctx.lineWidth = 2 + hit * 3;
    if (hit > 0.1) {
      ctx.shadowColor = zone.color || '#fff';
      ctx.shadowBlur = 20 * hit;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.font = `bold ${13 + hit * 4}px Georgia`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(${cr},${cg},${cb},${0.8 + hit * 0.2})`;
    ctx.fillText(zone.label, zx, zy + 5);
    ctx.textAlign = 'left';
  });
}

// ── Theremin Visuals (Pure Wave & Trackers, No Lesson Targets) ─────────────────
function drawThereminVisuals() {
  const th = telemetry.theremin || {};
  const active = th.active || false;
  const pitch = th.pitch || 440;
  const volNorm = th.volNorm || 0;
  const pY = th.pitchY || 0.5;
  const vY = th.volY || 0.5;
  const time = th.thereminTime || 0;

  const pNorm = Math.max(0, Math.min(1, (pitch - 130) / (1047 - 130)));
  const r = Math.round(pNorm * 255);
  const g = Math.round(Math.sin(pNorm * Math.PI) * 200);
  const b = Math.round((1 - pNorm) * 255);
  const waveColor = `rgb(${r},${g},${b})`;

  const amp = active ? (30 + volNorm * 80) : 5;
  const waveFreq = 0.04 + pNorm * 0.14;

  // Dynamic Center Volume Glow Sphere (grows bigger when volume is higher)
  if (active && volNorm > 0.01) {
    const centerGlowR = 50 + volNorm * 280;
    const centerGrad = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, centerGlowR);
    centerGrad.addColorStop(0, `rgba(${r},${g},${b},${Math.min(0.9, 0.3 + volNorm * 0.6)})`);
    centerGrad.addColorStop(0.35, `rgba(${r},${g},${b},${0.4 * volNorm})`);
    centerGrad.addColorStop(0.7, `rgba(${r},${g},${b},${0.15 * volNorm})`);
    centerGrad.addColorStop(1, 'transparent');

    ctx.fillStyle = centerGrad;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, centerGlowR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Main Waveform
  ctx.beginPath();
  ctx.lineWidth = 2.5;
  for (let x = 0; x <= W; x += 3) {
    const t = time + x * waveFreq;
    const y = H / 2 + amp * Math.sin(t) + amp * 0.3 * Math.sin(t * 2.1 + 0.5);
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = waveColor;
  if (active) {
    ctx.shadowColor = waveColor;
    ctx.shadowBlur = 18 * volNorm;
  }
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Secondary Waveform
  ctx.beginPath();
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.3;
  for (let x = 0; x <= W; x += 4) {
    const t = time * 2 + x * waveFreq * 2;
    const y = H / 2 + amp * 0.4 * Math.sin(t);
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = waveColor;
  ctx.stroke();
  ctx.globalAlpha = 1.0;

  // Pitch Tracker Dot on Left
  const pitchBarX = 80, pitchBarY = H * 0.2, pitchBarH = H * 0.6;
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(pitchBarX - 8, pitchBarY, 16, pitchBarH);

  ctx.beginPath();
  ctx.arc(pitchBarX, pitchBarY + pY * pitchBarH, 9, 0, Math.PI * 2);
  ctx.fillStyle = waveColor;
  ctx.shadowColor = waveColor;
  ctx.shadowBlur = 12;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.font = '11px Georgia';
  ctx.fillStyle = 'rgba(200,200,200,0.5)';
  ctx.textAlign = 'center';
  ctx.fillText('PITCH', pitchBarX, pitchBarY - 8);

  // Volume Tracker Dot on Right
  const volBarX = W - 130;
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(volBarX - 8, pitchBarY, 16, pitchBarH);

  ctx.beginPath();
  ctx.arc(volBarX, pitchBarY + vY * pitchBarH, 9, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.shadowColor = '#ffffff';
  ctx.shadowBlur = 10;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(200,200,200,0.5)';
  ctx.fillText('VOL', volBarX, pitchBarY - 8);
  ctx.textAlign = 'left';

  // Big Note Text in Center
  if (active && th.noteName) {
    ctx.font = `bold ${70 + volNorm * 30}px Georgia`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(${r},${g},${b},${0.25 + volNorm * 0.55})`;
    ctx.shadowColor = waveColor;
    ctx.shadowBlur = 30 * volNorm;
    ctx.fillText(th.noteName, W / 2, H / 2 + 25);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
  }
}

// ── Hand Skeleton ──────────────────────────────────────────────────────────────
function drawHands(landmarks2d) {
  if (!landmarks2d || landmarks2d.length === 0) return;
  landmarks2d.forEach(lms => {
    HAND_CONNECTIONS.forEach(([a, b]) => {
      const ax = (1 - lms[a].x) * W, ay = lms[a].y * H;
      const bx = (1 - lms[b].x) * W, by = lms[b].y * H;
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(255,200,80,0.28)';
      ctx.lineWidth = 1.5;
      ctx.moveTo(ax, ay);
      ctx.lineTo(bx, by);
      ctx.stroke();
    });
    FINGERTIP_IDS.forEach(id => {
      const x = (1 - lms[id].x) * W, y = lms[id].y * H;
      ctx.beginPath();
      ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,210,60,0.85)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,120,0.9)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    });
  });
}

// ── Main Render Loop ───────────────────────────────────────────────────────────
function render() {
  requestAnimationFrame(render);
  renderWMPVisualizer(ctx, W, H, telemetry, wmpPresetIdx, { showCRT });

  // HUD text updates
  if (telemetry.currentInstrument === INSTRUMENT.THEREMIN && telemetry.theremin.active) {
    noteBig.textContent = telemetry.theremin.noteName || '';
    pitchFreq.textContent = `${Math.round(telemetry.theremin.pitch)} Hz`;
  } else {
    noteBig.textContent = '';
    pitchFreq.textContent = '';
  }
}

requestAnimationFrame(render);

// ── Web Audio Mirror Synth ─────────────────────────────────────────────────────
function initAudioSynth() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  synthGain = audioCtx.createGain();
  synthGain.gain.value = 0;

  synthOsc = audioCtx.createOscillator();
  synthOsc.type = 'sine';
  synthOsc.frequency.value = 440;

  synthOsc.connect(synthGain);
  synthGain.connect(audioCtx.destination);
  synthOsc.start();
}

function updateAudioSynth() {
  if (!audioEnabled || !audioCtx) return;
  const now = audioCtx.currentTime;

  if (telemetry.currentInstrument === INSTRUMENT.THEREMIN && telemetry.theremin.active) {
    synthOsc.frequency.setTargetAtTime(telemetry.theremin.pitch, now, 0.05);
    synthGain.gain.setTargetAtTime(telemetry.theremin.volNorm * 0.4, now, 0.05);
  } else {
    synthGain.gain.setTargetAtTime(0, now, 0.05);
  }
}

// ── Fullscreen & HUD Interaction ───────────────────────────────────────────────
const fullscreenOverlay = document.getElementById('fullscreenOverlay');
const startFullscreenBtn = document.getElementById('startFullscreenBtn');
const fullscreenBtn = document.getElementById('fullscreenBtn');
const audioToggleBtn = document.getElementById('audioToggleBtn');
const audioText = document.getElementById('audioText');

function enterFullscreen() {
  initCamera();
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  }
  fullscreenOverlay.style.opacity = '0';
  fullscreenOverlay.style.visibility = 'hidden';
}

startFullscreenBtn.addEventListener('click', enterFullscreen);
fullscreenOverlay.addEventListener('click', enterFullscreen);
fullscreenBtn.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
});

audioToggleBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  audioEnabled = !audioEnabled;
  if (audioEnabled) {
    initAudioSynth();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    audioText.textContent = 'Audio Mirror Active';
    audioToggleBtn.classList.add('active');
  } else {
    audioText.textContent = 'Audio Muted';
    audioToggleBtn.classList.remove('active');
    if (synthGain && audioCtx) synthGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.05);
  }
});

const hudOverlay = document.getElementById('hudOverlay');
let hudTimer = null;

function resetHudTimer() {
  hudOverlay.style.opacity = '1';
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => {
    hudOverlay.style.opacity = '0';
  }, 4500);
}

window.addEventListener('mousemove', resetHudTimer);
window.addEventListener('click', resetHudTimer);
resetHudTimer();

// ── WMP Preset Event Wire-up ──────────────────────────────────
const wmpPresetSelect = document.getElementById('wmpPresetSelect');
const prevPresetBtn = document.getElementById('prevPresetBtn');
const nextPresetBtn = document.getElementById('nextPresetBtn');
const crtToggleBtn = document.getElementById('crtToggleBtn');

function setWmpPreset(idx) {
  wmpPresetIdx = (idx + WMP_PRESETS.length) % WMP_PRESETS.length;
  if (wmpPresetSelect) wmpPresetSelect.value = String(wmpPresetIdx);
}

if (wmpPresetSelect) {
  wmpPresetSelect.addEventListener('change', (e) => setWmpPreset(parseInt(e.target.value, 10)));
}
if (prevPresetBtn) {
  prevPresetBtn.addEventListener('click', () => setWmpPreset(wmpPresetIdx - 1));
}
if (nextPresetBtn) {
  nextPresetBtn.addEventListener('click', () => setWmpPreset(wmpPresetIdx + 1));
}

if (crtToggleBtn) {
  crtToggleBtn.addEventListener('click', () => {
    showCRT = !showCRT;
    crtToggleBtn.classList.toggle('active', showCRT);
  });
}

// Check URL query parameters for initial mode (e.g. ?mode=wmp)
const urlParams = new URLSearchParams(window.location.search);
if (urlParams.get('mode') === 'wmp') {
  setVisualMode('wmp');
}
if (urlParams.has('preset')) {
  const p = parseInt(urlParams.get('preset'), 10);
  if (!isNaN(p)) setWmpPreset(p);
}
