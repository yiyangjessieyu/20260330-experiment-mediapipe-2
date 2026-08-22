// 1990s / 2000s Windows Media Player Visualizer Engine
// High-fidelity, smooth, hypnotic re-creation of classic WMP visualizations:
// Alchemy, Ambience (Ocean Waves), Bars & Waves (Spike & Fire), and Plenoptic (Spiro Flower)

export const WMP_PRESETS = [
  { id: 'alchemy', name: 'Alchemy — Glowing Tunnel & Fireflies', category: 'Plenoptic 3D' },
  { id: 'ambience', name: 'Ambience — Liquid Ocean Waves', category: 'Color Waves' },
  { id: 'spike', name: 'Bars & Waves — Fire & Spike', category: 'Equalizer' }
];

// ── Synthetic FFT & Smoothed Audio Telemetry ─────────────────────────────────
const BANDS = 32;
const rawSpectrum = new Float32Array(BANDS);
const smoothedSpectrum = new Float32Array(BANDS);
const peakCaps = new Float32Array(BANDS);
const peakVelocity = new Float32Array(BANDS);
const rawWaveform = new Float32Array(128);
const smoothedWaveform = new Float32Array(128);

// ── Audio Telemetry Spectrum Synthesizer with Exponential Smoothing ───────────
function updateSyntheticAudioData(telemetry, dt) {
  // 1. Decay raw spectrum
  for (let i = 0; i < BANDS; i++) {
    rawSpectrum[i] *= 0.86;
    rawSpectrum[i] = Math.max(rawSpectrum[i], 0.03 + Math.sin(Date.now() * 0.002 + i * 0.3) * 0.02);
  }

  let totalEnergy = 0;

  // Theremin audio mapping
  if (telemetry.theremin && telemetry.theremin.active) {
    const pitch = telemetry.theremin.pitch || 440;
    const vol = telemetry.theremin.volNorm || 0;
    const pFrac = Math.max(0, Math.min(1, (pitch - 130) / (1047 - 130)));
    const centerBand = Math.floor(pFrac * (BANDS - 1));

    for (let offset = -5; offset <= 5; offset++) {
      const b = centerBand + offset;
      if (b >= 0 && b < BANDS) {
        const dist = Math.abs(offset);
        const gain = (1 - dist / 6) * vol;
        rawSpectrum[b] = Math.max(rawSpectrum[b], gain);
      }
    }
    const harmonic1 = (centerBand * 2) % BANDS;
    rawSpectrum[harmonic1] = Math.max(rawSpectrum[harmonic1], vol * 0.55);
    totalEnergy += vol;
  }

  // Strings instrument audio mapping
  if (telemetry.strings && telemetry.strings.length > 0) {
    telemetry.strings.forEach((s, idx) => {
      const vib = s.vibration || 0;
      if (vib > 0.02) {
        const band = Math.floor((idx / telemetry.strings.length) * BANDS);
        for (let b = Math.max(0, band - 2); b <= Math.min(BANDS - 1, band + 2); b++) {
          rawSpectrum[b] = Math.max(rawSpectrum[b], vib * 0.85);
        }
        totalEnergy += vib;
      }
    });
  }

  // Drums audio mapping
  if (telemetry.drumZones && telemetry.drumZones.length > 0) {
    telemetry.drumZones.forEach((z, idx) => {
      const hit = z.hitAnim || 0;
      if (hit > 0.05) {
        const startBand = idx === 0 ? 0 : (idx === 1 ? 8 : 18);
        for (let b = startBand; b < startBand + 6 && b < BANDS; b++) {
          rawSpectrum[b] = Math.max(rawSpectrum[b], hit * 0.95);
        }
        totalEnergy += hit;
      }
    });
  }

  // Smooth spectrum values exponentially to eliminate jank/jitter
  for (let i = 0; i < BANDS; i++) {
    smoothedSpectrum[i] += (rawSpectrum[i] - smoothedSpectrum[i]) * 0.22;

    const val = smoothedSpectrum[i];
    if (val >= peakCaps[i]) {
      peakCaps[i] = val;
      peakVelocity[i] = 0;
    } else {
      peakVelocity[i] += 0.006;
      peakCaps[i] = Math.max(val, peakCaps[i] - peakVelocity[i]);
    }
  }

  // Synthesize smooth waveform array for oscilloscope line
  const time = Date.now() * 0.004;
  const baseFreq = 0.04 + totalEnergy * 0.08;
  for (let i = 0; i < 128; i++) {
    const t = time + i * baseFreq;
    let amp = Math.sin(t) * 0.45;
    amp += Math.sin(t * 2.1) * 0.25 * (smoothedSpectrum[Math.floor(i / 4)] || 0.2);
    rawWaveform[i] = amp;
    smoothedWaveform[i] += (rawWaveform[i] - smoothedWaveform[i]) * 0.3;
  }
}

// ── Preset 1: Alchemy — Glowing Tunnel & Fireflies (Iconic WMP 9/10 Visualizer) ────
function drawAlchemyTunnel(ctx, W, H, telemetry, time) {
  // Translucent dark trails overlay for hypnotic liquid motion blur
  ctx.fillStyle = 'rgba(4, 2, 12, 0.16)';
  ctx.fillRect(0, 0, W, H);

  const cx = W / 2;
  const cy = H / 2;

  const pNorm = telemetry.theremin && telemetry.theremin.active
    ? Math.max(0, Math.min(1, (telemetry.theremin.pitch - 130) / 917))
    : (Math.sin(time * 0.1) * 0.5 + 0.5);

  const baseHue = (pNorm * 260 + time * 25) % 360;

  // Smooth Organic Bezier Tunnel Rings
  const rings = 14;
  const pointsPerRing = 12;

  for (let r = 0; r < rings; r++) {
    const ringFrac = (r + (time * 1.2) % 1) / rings;
    const radius = Math.pow(ringFrac, 1.7) * Math.min(W, H) * 0.65 + (smoothedSpectrum[r % BANDS] * 55);

    const hue = (baseHue + r * 20) % 360;
    const alpha = Math.min(1, ringFrac * 1.4);

    const rotAngle = time * 0.5 + r * 0.15;
    const pts = [];

    for (let i = 0; i < pointsPerRing; i++) {
      const a = rotAngle + (i / pointsPerRing) * Math.PI * 2;
      const distortion = Math.sin(a * 3 + time * 2) * (15 * (1 - ringFrac));
      const px = cx + Math.cos(a) * (radius + distortion);
      const py = cy + Math.sin(a) * (radius + distortion);
      pts.push({ x: px, y: py });
    }

    // Smooth Bezier loop through points
    ctx.beginPath();
    ctx.moveTo((pts[0].x + pts[pointsPerRing - 1].x) / 2, (pts[0].y + pts[pointsPerRing - 1].y) / 2);
    for (let i = 0; i < pointsPerRing; i++) {
      const nextPt = pts[(i + 1) % pointsPerRing];
      const midX = (pts[i].x + nextPt.x) / 2;
      const midY = (pts[i].y + nextPt.y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }

    ctx.strokeStyle = `hsla(${hue}, 90%, 65%, ${alpha * 0.75})`;
    ctx.lineWidth = 1.5 + (r === Math.floor(rings / 2) ? 2 : 0);
    ctx.shadowColor = `hsl(${hue}, 90%, 65%)`;
    ctx.shadowBlur = 14 * alpha;
    ctx.stroke();
  }

  // Central Vortex Glow
  const centerPulse = 35 + (smoothedSpectrum[1] || 0.3) * 90;
  const coreGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, centerPulse);
  coreGrad.addColorStop(0, '#ffffff');
  coreGrad.addColorStop(0.35, `hsl(${baseHue}, 100%, 72%)`);
  coreGrad.addColorStop(1, 'transparent');

  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, centerPulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'source-over';
}

// ── Preset 2: Ambience — Liquid Ocean Waves (Smooth Color Waves) ────────────────
function drawAmbienceWaves(ctx, W, H, telemetry, time) {
  // Translucent deep ocean background overlay for liquid trails
  ctx.fillStyle = 'rgba(2, 8, 20, 0.18)';
  ctx.fillRect(0, 0, W, H);

  ctx.globalCompositeOperation = 'lighter';

  const waveCount = 6;
  const pNorm = telemetry.theremin && telemetry.theremin.active
    ? Math.max(0, Math.min(1, (telemetry.theremin.pitch - 130) / 917))
    : (Math.sin(time * 0.15) * 0.5 + 0.5);

  const baseHue = 160 + pNorm * 180; // Emerald -> Aquamarine -> Cyan -> Magenta

  for (let w = 0; w < waveCount; w++) {
    const waveHue = (baseHue + w * 28 + time * 15) % 360;
    const bandVal = smoothedSpectrum[(w * 4) % BANDS] || 0.25;

    const baseY = H * 0.35 + (w * H * 0.08);
    const amplitude = (H * 0.08 + bandVal * H * 0.16);
    const speed = time * (0.8 + w * 0.3);

    ctx.beginPath();
    ctx.moveTo(0, H);

    for (let x = 0; x <= W; x += 15) {
      const normX = x / W;
      const y = baseY +
        Math.sin(normX * Math.PI * 3 + speed) * amplitude +
        Math.cos(normX * Math.PI * 5 - speed * 1.3) * (amplitude * 0.4);

      if (x === 0) ctx.lineTo(0, y);
      else ctx.lineTo(x, y);
    }

    ctx.lineTo(W, H);
    ctx.closePath();

    const waveGrad = ctx.createLinearGradient(0, baseY - amplitude, 0, H);
    waveGrad.addColorStop(0, `hsla(${waveHue}, 90%, 65%, 0.45)`);
    waveGrad.addColorStop(0.5, `hsla(${(waveHue + 30) % 360}, 85%, 50%, 0.2)`);
    waveGrad.addColorStop(1, 'transparent');

    ctx.fillStyle = waveGrad;
    ctx.fill();

    // Wave crest outline glow
    ctx.strokeStyle = `hsla(${waveHue}, 95%, 75%, 0.8)`;
    ctx.lineWidth = 2;
    ctx.shadowColor = `hsl(${waveHue}, 95%, 75%)`;
    ctx.shadowBlur = 16;
    ctx.stroke();
  }

  ctx.shadowBlur = 0;
  ctx.globalCompositeOperation = 'source-over';
}

// ── Preset 3: Bars & Waves — Fire & Spike (Classic WMP Equalizer) ──────────────
function drawSpikeAndSpectrum(ctx, W, H, telemetry, time) {
  // Deep dark vignette overlay
  ctx.fillStyle = 'rgba(5, 6, 12, 0.22)';
  ctx.fillRect(0, 0, W, H);

  // Equalizer Bars Layout
  const barMargin = 6;
  const totalW = Math.min(W * 0.86, 920);
  const startX = (W - totalW) / 2;
  const barWidth = (totalW / BANDS) - barMargin;
  const maxBarH = H * 0.44;
  const baseY = H * 0.72;

  // Baseline Glow
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(startX - 15, baseY);
  ctx.lineTo(startX + totalW + 15, baseY);
  ctx.stroke();

  for (let i = 0; i < BANDS; i++) {
    const x = startX + i * (barWidth + barMargin);
    const h = smoothedSpectrum[i] * maxBarH;
    const barY = baseY - h;

    // Classic WMP Green-Yellow-Red Gradient
    const barGrad = ctx.createLinearGradient(0, baseY, 0, baseY - maxBarH);
    barGrad.addColorStop(0.0, '#00ff66'); // Bright WMP Green
    barGrad.addColorStop(0.5, '#ffff00'); // Yellow
    barGrad.addColorStop(0.82, '#ff3300'); // Fire Orange-Red
    barGrad.addColorStop(1.0, '#ff0066'); // Magenta tip

    ctx.fillStyle = barGrad;
    ctx.fillRect(x, barY, barWidth, h);

    // Segmented block scan lines
    ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
    for (let segY = baseY - 4; segY > barY; segY -= 6) {
      ctx.fillRect(x, segY, barWidth, 2);
    }

    // Floating Peak Cap (Spike)
    const capH = peakCaps[i] * maxBarH;
    const capY = baseY - capH - 4;
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#00ffff';
    ctx.shadowBlur = 10;
    ctx.fillRect(x, capY, barWidth, 3);
    ctx.shadowBlur = 0;
  }

  // Center Smooth Bezier Oscilloscope Wave Line
  const waveY = H * 0.30;
  const waveAmp = H * 0.14;

  ctx.beginPath();
  ctx.lineWidth = 3;

  for (let i = 0; i < 128; i += 2) {
    const wx1 = (i / 127) * W;
    const wy1 = waveY + smoothedWaveform[i] * waveAmp;
    const wx2 = ((i + 1) / 127) * W;
    const wy2 = waveY + smoothedWaveform[i + 1] * waveAmp;
    const midX = (wx1 + wx2) / 2;
    const midY = (wy1 + wy2) / 2;

    if (i === 0) ctx.moveTo(wx1, wy1);
    else ctx.quadraticCurveTo(wx1, wy1, midX, midY);
  }

  ctx.strokeStyle = '#00ffaa';
  ctx.shadowColor = '#00ffaa';
  ctx.shadowBlur = 18;
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Stereo VU dB Meters
  drawVUMeter(ctx, 35, H * 0.25, 20, H * 0.5, smoothedSpectrum[2] || 0.3, 'L');
  drawVUMeter(ctx, W - 55, H * 0.25, 20, H * 0.5, smoothedSpectrum[5] || 0.3, 'R');

  // Frequency scale markings
  ctx.font = '10px sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.textAlign = 'center';
  const freqLabels = ['60Hz', '170Hz', '310Hz', '600Hz', '1kHz', '3kHz', '6kHz', '14kHz'];
  freqLabels.forEach((lbl, idx) => {
    const lx = startX + (idx / (freqLabels.length - 1)) * totalW;
    ctx.fillText(lbl, lx, baseY + 18);
  });
  ctx.textAlign = 'left';
}

function drawVUMeter(ctx, x, y, w, h, level, channelLabel) {
  ctx.fillStyle = 'rgba(10, 20, 35, 0.85)';
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.3)';
  ctx.lineWidth = 1;
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);

  const fillH = Math.min(h, level * h * 1.25);
  const vuGrad = ctx.createLinearGradient(0, y + h, 0, y);
  vuGrad.addColorStop(0, '#00ff66');
  vuGrad.addColorStop(0.7, '#ffff00');
  vuGrad.addColorStop(1, '#ff0044');

  ctx.fillStyle = vuGrad;
  ctx.fillRect(x + 2, y + h - fillH, w - 4, fillH);

  ctx.font = '10px sans-serif';
  ctx.fillStyle = '#9ca3af';
  ctx.textAlign = 'center';
  ctx.fillText(channelLabel, x + w / 2, y + h + 15);
  ctx.textAlign = 'left';
}

// ── CRT Monitor Scanlines & Vignette Effect (Enabled by default) ─────────────
export function drawCRTOverlay(ctx, W, H) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.10)';
  for (let y = 0; y < H; y += 4) {
    ctx.fillRect(0, y, W, 1.2);
  }

  const vigGrad = ctx.createRadialGradient(W / 2, H / 2, Math.max(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.75);
  vigGrad.addColorStop(0, 'transparent');
  vigGrad.addColorStop(1, 'rgba(0, 5, 15, 0.6)');

  ctx.fillStyle = vigGrad;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ── Main Render Entry Point for WMP Visualizer ─────────────────────────────────
export function renderWMPVisualizer(ctx, W, H, telemetry, presetIdx = 0, options = {}) {
  const dt = 0.016;
  const time = Date.now() * 0.001;

  // Synthesize smoothed audio FFT & waveform from telemetry inputs
  updateSyntheticAudioData(telemetry, dt);

  // Render selected high-fidelity WMP preset
  switch (presetIdx) {
    case 0:
      drawAlchemyTunnel(ctx, W, H, telemetry, time);
      break;
    case 1:
      drawAmbienceWaves(ctx, W, H, telemetry, time);
      break;
    case 2:
      drawSpikeAndSpectrum(ctx, W, H, telemetry, time);
      break;
    default:
      drawAlchemyTunnel(ctx, W, H, telemetry, time);
      break;
  }

  // CRT scanlines enabled by default
  if (options.showCRT !== false) {
    drawCRTOverlay(ctx, W, H);
  }
}
