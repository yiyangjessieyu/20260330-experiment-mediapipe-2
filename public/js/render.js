// All canvas drawing. Reads state and data; never writes to either.
// Exception: string/zone vibration fields are mutable and updated here
// as a natural part of animation decay.

import { state, ctx } from './state.js';
import { INSTRUMENT, FINGERTIP_IDS, HAND_CONNECTIONS, FRET_MARKERS, BG_COLORS } from './constants.js';
import { strings, guzStrings, DRUM_ZONES, THEREMIN_NOTES, NOTE_FREQ_MAP } from './data.js';
import { THEREMIN_SONGS } from './songs.js';
import { audio, freqToNoteName } from './audio.js';

const THEREMIN_MIN_FREQ = 130.81;
const THEREMIN_MAX_FREQ = 1046.50;
function freqToPitchY(freq) {
  return 1 - Math.log(freq / THEREMIN_MIN_FREQ) / Math.log(THEREMIN_MAX_FREQ / THEREMIN_MIN_FREQ);
}

let _thereminHoldFill = null;

// ── Segment shape for plucked string vibration ─────────────────────────────────
// Returns an array of amplitude weights (0..1) per segment.
// The peak is at the pluck point; amplitude tapers linearly to each end.
export function buildSegments(pluckX) {
  const numSeg = 80;
  return Array.from({ length: numSeg }, (_, k) => {
    const normX     = k / numSeg;
    const normPluck = pluckX / state.W;
    return normX <= normPluck
      ? normX / Math.max(0.01, normPluck)
      : (1 - normX) / Math.max(0.01, 1 - normPluck);
  });
}

// ── Background ─────────────────────────────────────────────────────────────────

export function drawBackground() {
  if (state.bgGradientInstrument !== state.currentInstrument) {
    state.bgGradientInstrument = state.currentInstrument;
    const [c1, c2, c3] = BG_COLORS[state.currentInstrument] || ['#0a0a0a', '#0a0a0a', '#0a0a0a'];
    state.bgGradient = ctx.createLinearGradient(0, 0, state.W, state.H);
    state.bgGradient.addColorStop(0,   c1);
    state.bgGradient.addColorStop(0.5, c2);
    state.bgGradient.addColorStop(1,   c3);
  }
  ctx.fillStyle = state.bgGradient;
  ctx.fillRect(0, 0, state.W, state.H);
}

// ── Camera mirror ──────────────────────────────────────────────────────────────

export function drawCamera() {
  if (!state.camImage) return;
  if (!state.camLayout) {
    const vAspect = 640 / 480, cAspect = state.W / state.H;
    if (cAspect > vAspect) {
      state.camLayout = { dw: state.W, dh: state.W / vAspect, dx: 0, dy: (state.H - state.W / vAspect) / 2 };
    } else {
      state.camLayout = { dw: state.H * vAspect, dh: state.H, dx: (state.W - state.H * vAspect) / 2, dy: 0 };
    }
  }
  const { dx, dy, dw, dh } = state.camLayout;
  ctx.save();
  ctx.globalAlpha = 0.40;
  ctx.translate(state.W, 0); ctx.scale(-1, 1);
  ctx.drawImage(state.camImage, dx, dy, dw, dh);
  ctx.restore();
}

// ── Guitar ─────────────────────────────────────────────────────────────────────

export function drawFrets() {
  const { W, H } = state;
  const numFrets = 14, margin = W * 0.06, usableW = W - margin * 2;
  const topY = strings[0].yFrac * H - 29, botY = strings[5].yFrac * H + 29;
  for (let f = 0; f <= numFrets; f++) {
    const x = margin + (f / numFrets) * usableW;
    if (f === 0) { ctx.strokeStyle = 'rgba(220,190,100,0.9)'; ctx.lineWidth = 5; }
    else { const a = 0.2 + (1 - f / numFrets) * 0.3; ctx.strokeStyle = `rgba(140,110,60,${a})`; ctx.lineWidth = 1.5; }
    ctx.beginPath(); ctx.moveTo(x, topY); ctx.lineTo(x, botY); ctx.stroke();
  }
  ctx.font = '10px Georgia';
  ctx.textAlign = 'center';
  FRET_MARKERS.forEach(f => {
    const x = margin + (f / numFrets) * usableW;
    ctx.fillStyle = 'rgba(160,120,50,0.25)';
    ctx.beginPath(); ctx.arc(x, H * 0.5, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,90,40,0.4)';
    ctx.fillText(f, x, botY + 14);
  });
  ctx.textAlign = 'left';
}

function getStringDy(s, k, steps, vibAmp) {
  if (s.vibration <= 0 || s.segments.length === 0) return 0;
  const segAmp = s.segments[Math.min(k, s.segments.length - 1)] || 0;
  return vibAmp * segAmp * (
    Math.sin(s.vibPhase * 2 + k * 0.25) * 0.7 +
    Math.sin(s.vibPhase * 4 + k * 0.5)  * 0.2 +
    Math.sin(s.vibPhase * 8 + k * 1.0)  * 0.1
  );
}

export function drawStringSet(strArr) {
  const { W } = state;
  strArr.forEach((s, si) => {
    const sy     = s.yFrac * state.H;
    const vibAmp = s.vibration * 18 * (s.thickness / 4.5);
    if (s.vibration > 0) {
      s.vibration *= 0.976; s.vibPhase += 0.18 + si * 0.04;
      if (s.vibration < 0.001) s.vibration = 0;
    }
    if (s.vibration > 0.05) { ctx.shadowColor = s.color; ctx.shadowBlur = 14 * s.vibration; }
    else ctx.shadowBlur = 0;

    const steps  = s.segments.length || 1;
    const [r, g, b] = s.rgb;  // precomputed at init — no parsing at 60fps
    ctx.beginPath();
    ctx.strokeStyle = `rgba(${r},${g},${b},1)`;
    ctx.lineWidth = s.thickness; ctx.lineCap = 'round';
    for (let k = 0; k <= steps; k++) {
      const x  = (k / steps) * W;
      const dy = getStringDy(s, k, steps, vibAmp);
      k === 0 ? ctx.moveTo(x, sy + dy) : ctx.lineTo(x, sy + dy);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Highlight sheen along the top edge of the string
    ctx.beginPath();
    ctx.strokeStyle = 'rgba(255,240,180,0.2)'; ctx.lineWidth = 0.8;
    for (let k = 0; k <= steps; k++) {
      const x  = (k / steps) * W;
      const dy = getStringDy(s, k, steps, vibAmp);
      k === 0 ? ctx.moveTo(x, sy + dy - s.thickness * 0.4) : ctx.lineTo(x, sy + dy - s.thickness * 0.4);
    }
    ctx.stroke();
  });
}

// ── Guzheng ────────────────────────────────────────────────────────────────────

export function drawGuzhengBody() {
  const { W, H } = state;
  const margin = W * 0.03;
  const topY   = guzStrings[0].yFrac * H - 22;
  const botY   = guzStrings[guzStrings.length - 1].yFrac * H + 22;
  const grad   = ctx.createLinearGradient(margin, 0, W - margin, 0);
  grad.addColorStop(0,   'rgba(80,15,10,0.55)');
  grad.addColorStop(0.5, 'rgba(120,30,15,0.35)');
  grad.addColorStop(1,   'rgba(80,15,10,0.55)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(margin, topY, W - margin * 2, botY - topY, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,100,40,0.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawGuzNoteLabels() {
  ctx.font = '11px Georgia';
  ctx.textAlign = 'right';
  guzStrings.forEach(s => {
    ctx.fillStyle = s.vibration > 0.1 ? 'rgba(255,240,200,0.95)' : 'rgba(180,100,60,0.55)';
    ctx.fillText(s.note, 52, s.yFrac * state.H + 4);
  });
  ctx.textAlign = 'left';
}

// ── Drums ──────────────────────────────────────────────────────────────────────

export function drawDrums() {
  const { W, H } = state;
  DRUM_ZONES.forEach(zone => {
    if (zone.hitAnim > 0) zone.hitAnim *= 0.88;

    const zx = zone.xFrac * W, zy = zone.yFrac * H;
    const r  = zone.rFrac * Math.min(W, H);
    const [cr, cg, cb] = zone.rgb;
    const hit = zone.hitAnim;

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
    if (hit > 0.1) { ctx.shadowColor = zone.color; ctx.shadowBlur = 20 * hit; }
    ctx.stroke();
    ctx.shadowBlur = 0;

    ctx.font = `bold ${13 + hit * 4}px Georgia`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(${cr},${cg},${cb},${0.8 + hit * 0.2})`;
    ctx.fillText(zone.label, zx, zy + 5);
    ctx.textAlign = 'left';
  });

  ctx.font = '13px Georgia';
  ctx.fillStyle = 'rgba(100,120,180,0.5)';
  ctx.textAlign = 'center';
  ctx.fillText('Strike downward into each zone', W / 2, H - 50);
  ctx.textAlign = 'left';
}

// ── Theremin ───────────────────────────────────────────────────────────────────

export function drawTheremin() {
  audio.thereminTime += 0.03;
  const { W, H } = state;

  const pNorm = Math.max(0, Math.min(1, (audio.thereminPitch - 130) / (1047 - 130)));
  const r     = Math.round(pNorm * 255);
  const g     = Math.round(Math.sin(pNorm * Math.PI) * 200);
  const b     = Math.round((1 - pNorm) * 255);
  const waveColor = `rgb(${r},${g},${b})`;

  const volNorm  = audio.thereminVolNorm;
  const amp      = audio.thereminActive ? (30 + volNorm * 80) : 5;
  const waveFreq = 0.04 + pNorm * 0.14;

  // Dynamic Center Volume Glow Sphere (grows bigger when volume is higher)
  if (audio.thereminActive && volNorm > 0.01) {
    const centerGlowR = 40 + volNorm * 240;
    const centerGrad = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, centerGlowR);
    centerGrad.addColorStop(0, `rgba(${r},${g},${b},${Math.min(0.85, 0.25 + volNorm * 0.6)})`);
    centerGrad.addColorStop(0.35, `rgba(${r},${g},${b},${0.35 * volNorm})`);
    centerGrad.addColorStop(0.7, `rgba(${r},${g},${b},${0.12 * volNorm})`);
    centerGrad.addColorStop(1, 'transparent');

    ctx.fillStyle = centerGrad;
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, centerGlowR, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.beginPath();
  ctx.lineWidth = 2.5;
  for (let x = 0; x <= W; x += 3) {
    const t = audio.thereminTime + x * waveFreq;
    const y = H / 2 + amp * Math.sin(t) + amp * 0.3 * Math.sin(t * 2.1 + 0.5);
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = waveColor;
  if (audio.thereminActive) { ctx.shadowColor = waveColor; ctx.shadowBlur = 18 * volNorm; }
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.beginPath();
  ctx.lineWidth = 1.2; ctx.globalAlpha = 0.3;
  for (let x = 0; x <= W; x += 4) {
    const t = audio.thereminTime * 2 + x * waveFreq * 2;
    const y = H / 2 + amp * 0.4 * Math.sin(t);
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = waveColor; ctx.stroke();
  ctx.globalAlpha = 1.0;

  const pitchBarH = H * 0.6;
  const pitchBarX = 80, pitchBarY = H * 0.2;
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(pitchBarX - 8, pitchBarY, 16, pitchBarH);

  // Draw vertical spine line for note indicators on the right side
  const axisX = W - 50;
  ctx.beginPath();
  ctx.moveTo(axisX, 0);
  ctx.lineTo(axisX, H);
  ctx.strokeStyle = 'rgba(148,163,184,0.3)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Draw note indicators with horizontal guide lines (inspired by note ladder design)
  THEREMIN_NOTES.forEach(note => {
    const noteY = pitchBarY + freqToPitchY(note.freq) * pitchBarH;
    
    // Determine if current pitch matches this note
    const isCurrentNote = audio.thereminActive && 
                          Math.abs(audio.thereminPitch - note.freq) < note.freq * 0.05;
    
    // Draw horizontal note lane line across screen
    ctx.beginPath();
    ctx.moveTo(0, noteY);
    ctx.lineTo(W - 60, noteY);
    if (isCurrentNote) {
      ctx.strokeStyle = 'rgba(80,220,140,0.7)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([]);
      ctx.shadowColor = 'rgba(80,220,140,0.6)';
      ctx.shadowBlur = 12;
    } else {
      ctx.strokeStyle = 'rgba(148,163,184,0.28)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([3, 5]);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.setLineDash([]);
    
    // Note Tag Badge on right edge (larger and more visible)
    const badgeWidth = 44;
    const badgeHeight = 24;
    const badgeX = axisX - badgeWidth / 2;
    const badgeY = noteY - badgeHeight / 2;

    ctx.save();
    if (isCurrentNote) {
      ctx.shadowColor = 'rgba(80,220,140,0.8)';
      ctx.shadowBlur = 15;
      ctx.fillStyle = 'rgba(80,220,140,1)';
      ctx.fillRect(badgeX, badgeY, badgeWidth, badgeHeight);
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 13px Georgia';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.strokeStyle = 'rgba(203,213,225,0.8)';
      ctx.lineWidth = 1;
      ctx.fillRect(badgeX, badgeY, badgeWidth, badgeHeight);
      ctx.strokeRect(badgeX, badgeY, badgeWidth, badgeHeight);
      ctx.fillStyle = '#334155';
      ctx.font = '600 13px Georgia';
    }
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(note.name, badgeX + badgeWidth / 2, badgeY + badgeHeight / 2);
    ctx.restore();
  });

  // Left side pitch target guide for song lesson mode
  if (state.thereminSongActive) {
    const currentSong = THEREMIN_SONGS[state.currentSongId];
    if (currentSong && currentSong.notes[state.songNoteIdx]) {
      const targetNote = currentSong.notes[state.songNoteIdx];
      const targetNoteName = targetNote.note;
      const targetFreq = NOTE_FREQ_MAP[targetNoteName];
      
      if (targetFreq) {
        // Draw left-side pitch target indicator (YELLOW THEME)
        const targetIndicatorX = 130;
        const targetY = pitchBarY + freqToPitchY(targetFreq) * pitchBarH;
        const semFactor = Math.pow(2, 1.5 / 12);
        const hiTargetY = pitchBarY + freqToPitchY(targetFreq * semFactor) * pitchBarH;
        const loTargetY = pitchBarY + freqToPitchY(targetFreq / semFactor) * pitchBarH;
        
        // Check if user is in the target zone
        const isInZone = audio.thereminActive && 
                        Math.abs(audio.thereminPitch - targetFreq) < targetFreq * 0.05;
        
        // Draw target zone band
        ctx.save();
        const zonePulse = isInZone ? (0.5 + 0.5 * Math.sin(audio.thereminTime * 8)) : 1;
        ctx.fillStyle = isInZone
          ? `rgba(80,220,140,${0.18 + state.songHoldFrac * 0.32 * zonePulse})`
          : 'rgba(255,200,50,0.15)'; // Yellow
        ctx.fillRect(targetIndicatorX - 45, hiTargetY, 90, loTargetY - hiTargetY);
        
        ctx.strokeStyle = isInZone
          ? `rgba(80,240,160,${0.7 + state.songHoldFrac * 0.3})`
          : 'rgba(255,200,50,0.7)'; // Yellow
        ctx.lineWidth = isInZone ? 2.5 : 2;
        if (isInZone) { 
          ctx.shadowColor = '#50f0a0'; 
          ctx.shadowBlur = 10 * state.songHoldFrac; 
        }
        ctx.strokeRect(targetIndicatorX - 45, hiTargetY, 90, loTargetY - hiTargetY);
        ctx.shadowBlur = 0;
        
        // Draw horizontal target line
        ctx.beginPath();
        ctx.moveTo(targetIndicatorX - 45, targetY);
        ctx.lineTo(targetIndicatorX + 45, targetY);
        ctx.strokeStyle = isInZone ? 'rgba(80,240,160,0.9)' : 'rgba(255,200,50,0.9)'; // Yellow
        ctx.lineWidth = 2.5;
        ctx.setLineDash(isInZone ? [] : [6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // Draw target note badge
        ctx.fillStyle = isInZone ? 'rgba(80,220,140,1)' : 'rgba(255,200,50,1)'; // Yellow
        ctx.fillRect(targetIndicatorX - 30, targetY - 14, 60, 28);
        ctx.fillStyle = isInZone ? '#FFFFFF' : '#000000'; // Black text on yellow
        ctx.font = 'bold 14px Georgia';
        ctx.textAlign = 'center';
        ctx.fillText(targetNoteName, targetIndicatorX, targetY + 5);
        
        // Draw label above
        ctx.font = '11px Georgia';
        ctx.fillStyle = 'rgba(255,200,50,0.8)'; // Yellow
        ctx.fillText('PITCH TARGET', targetIndicatorX, pitchBarY - 20);
        
        // Arrow hint when not in zone
        if (!isInZone && audio.thereminActive) {
          const curPY = audio.thereminPitchY;
          const targetPY = freqToPitchY(targetFreq);
          const arrow = curPY > targetPY ? '↑' : '↓';
          ctx.font = '20px Georgia';
          ctx.fillStyle = 'rgba(255,200,50,0.8)'; // Yellow
          ctx.fillText(arrow, targetIndicatorX, targetY - 25);
        }
        
        ctx.restore();
        
        // Draw volume hand target guide on the RIGHT side (BLUE THEME)
        const volIndicatorX = W - 130;
        
        // Parse volume tip to get target volume percentage
        const volTip = targetNote.volTip || '';
        const volMatch = volTip.match(/(\d+)%/);
        const targetVolPercent = volMatch ? parseInt(volMatch[1]) : 50;
        
        // Convert volume percentage to Y position (remember: top = high volume, bottom = low)
        // Volume of 100% should be at top (yRatio = 0), 0% at bottom (yRatio = 1)
        const targetVolYRatio = 1 - (targetVolPercent / 100);
        const targetVolY = pitchBarY + targetVolYRatio * pitchBarH;
        
        // Create target zone (±15% tolerance)
        const volTolerance = 0.15;
        const hiVolY = pitchBarY + Math.max(0, targetVolYRatio - volTolerance) * pitchBarH;
        const loVolY = pitchBarY + Math.min(1, targetVolYRatio + volTolerance) * pitchBarH;
        
        // Check if user's volume is in the target zone
        const isVolInZone = audio.thereminActive &&
                           Math.abs(audio.thereminVolY - targetVolYRatio) < volTolerance;
        
        ctx.save();
        
        // Draw volume target zone band
        const volZonePulse = isVolInZone ? (0.5 + 0.5 * Math.sin(audio.thereminTime * 8)) : 1;
        ctx.fillStyle = isVolInZone
          ? `rgba(80,220,140,${0.18 + 0.32 * volZonePulse})`
          : 'rgba(70,150,255,0.15)'; // Blue
        ctx.fillRect(volIndicatorX - 45, hiVolY, 90, loVolY - hiVolY);
        
        ctx.strokeStyle = isVolInZone
          ? `rgba(80,240,160,${0.7 + 0.3})`
          : 'rgba(70,150,255,0.7)'; // Blue
        ctx.lineWidth = isVolInZone ? 2.5 : 2;
        if (isVolInZone) { 
          ctx.shadowColor = '#50f0a0'; 
          ctx.shadowBlur = 10; 
        }
        ctx.strokeRect(volIndicatorX - 45, hiVolY, 90, loVolY - hiVolY);
        ctx.shadowBlur = 0;
        
        // Draw horizontal target line at exact volume
        ctx.beginPath();
        ctx.moveTo(volIndicatorX - 45, targetVolY);
        ctx.lineTo(volIndicatorX + 45, targetVolY);
        ctx.strokeStyle = isVolInZone ? 'rgba(80,240,160,0.9)' : 'rgba(70,150,255,0.9)'; // Blue
        ctx.lineWidth = 2.5;
        ctx.setLineDash(isVolInZone ? [] : [6, 4]);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // Draw volume percentage badge
        ctx.fillStyle = isVolInZone ? 'rgba(80,220,140,1)' : 'rgba(70,150,255,1)'; // Blue
        ctx.fillRect(volIndicatorX - 22, targetVolY - 12, 44, 24);
        ctx.fillStyle = '#FFFFFF';
        ctx.font = 'bold 11px Georgia';
        ctx.textAlign = 'center';
        ctx.fillText(`${targetVolPercent}%`, volIndicatorX, targetVolY + 4);
        
        // Draw label above
        ctx.font = '11px Georgia';
        ctx.fillStyle = 'rgba(70,150,255,0.8)'; // Blue
        ctx.fillText('VOL TARGET', volIndicatorX, pitchBarY - 20);
        
        // Arrow hint when not in zone
        if (!isVolInZone && audio.thereminActive) {
          const curVolY = audio.thereminVolY;
          const arrow = curVolY > targetVolYRatio ? '↑' : '↓';
          ctx.font = '20px Georgia';
          ctx.fillStyle = 'rgba(70,150,255,0.8)'; // Blue
          ctx.fillText(arrow, volIndicatorX, targetVolY - 20);
        }
        
        // Show current volume position indicator (BLUE)
        if (audio.thereminActive) {
          const currentVolY = pitchBarY + audio.thereminVolY * pitchBarH;
          ctx.beginPath();
          ctx.arc(volIndicatorX, currentVolY, 9, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(70,150,255,0.9)'; // Blue to match volume guide
          ctx.fill();
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }
        
        ctx.restore();
      }
    }
  }

  // Theremin lesson target zone
  if (state.thereminLessonActive && THEREMIN_NOTES[state.thereminLessonIdx]) {
    const tNote = THEREMIN_NOTES[state.thereminLessonIdx];
    const semFactor = Math.pow(2, 1.5 / 12);
    const hiPY = freqToPitchY(tNote.freq * semFactor);
    const loPY = freqToPitchY(tNote.freq / semFactor);
    const zTop = pitchBarY + hiPY * pitchBarH;
    const zBot = pitchBarY + loPY * pitchBarH;
    const inZone = state.thereminHoldFrac > 0;
    const zonePulse = inZone ? (0.5 + 0.5 * Math.sin(audio.thereminTime * 8)) : 1;
    ctx.fillStyle = inZone
      ? `rgba(80,220,140,${0.18 + state.thereminHoldFrac * 0.32 * zonePulse})`
      : 'rgba(100,160,255,0.12)';
    ctx.fillRect(pitchBarX - 10, zTop, 20, zBot - zTop);
    ctx.strokeStyle = inZone
      ? `rgba(80,240,160,${0.7 + state.thereminHoldFrac * 0.3})`
      : 'rgba(100,160,255,0.55)';
    ctx.lineWidth = inZone ? 2 : 1.5;
    if (inZone) { ctx.shadowColor = '#50f0a0'; ctx.shadowBlur = 10 * state.thereminHoldFrac; }
    ctx.strokeRect(pitchBarX - 10, zTop, 20, zBot - zTop);
    ctx.shadowBlur = 0;
    const tY = pitchBarY + freqToPitchY(tNote.freq) * pitchBarH;
    ctx.font = 'bold 12px Georgia';
    ctx.textAlign = 'left';
    ctx.fillStyle = inZone ? 'rgba(80,240,160,0.95)' : 'rgba(100,180,255,0.85)';
    ctx.fillText(tNote.name, pitchBarX + 14, tY + 4);
    // Arrow hint when not in zone
    if (!inZone && audio.thereminActive) {
      const curPY = audio.thereminPitchY;
      const arrow = curPY > freqToPitchY(tNote.freq) ? '↑' : '↓';
      ctx.font = '18px Georgia';
      ctx.fillStyle = 'rgba(100,160,255,0.5)';
      ctx.fillText(arrow, pitchBarX - 7, tY + 5);
    }
    // Update DOM hold bar
    if (!_thereminHoldFill) _thereminHoldFill = document.getElementById('thereminHoldFill');
    if (_thereminHoldFill) _thereminHoldFill.style.width = `${state.thereminHoldFrac * 100}%`;
  }

  // Update song lesson hold bar if active
  if (state.thereminSongActive && state.songHoldFrac > 0) {
    let _songHoldFill = document.getElementById('songHoldFill');
    if (_songHoldFill) _songHoldFill.style.width = `${state.songHoldFrac * 100}%`;
  }

  // Pitch tracker on LEFT (YELLOW in song mode, original color in other modes)
  ctx.beginPath(); 
  ctx.arc(pitchBarX, pitchBarY + audio.thereminPitchY * pitchBarH, 9, 0, Math.PI * 2);
  if (state.thereminSongActive) {
    // Yellow pitch tracker in song mode
    ctx.fillStyle = 'rgba(255,200,50,0.9)';
    ctx.shadowColor = 'rgba(255,200,50,0.8)';
    ctx.shadowBlur = 12;
  } else {
    // Original waveform color in other modes
    ctx.fillStyle = waveColor;
    ctx.shadowColor = waveColor;
    ctx.shadowBlur = 12;
  }
  ctx.fill(); 
  ctx.shadowBlur = 0;
  ctx.font = '11px Georgia'; 
  ctx.fillStyle = state.thereminSongActive ? 'rgba(255,200,50,0.8)' : 'rgba(200,200,200,0.5)';
  ctx.textAlign = 'center'; 
  ctx.fillText('PITCH', pitchBarX, pitchBarY - 8);

  // Volume bar on RIGHT (BLUE in song mode, white in other modes)
  const volBarX = W - 130;
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  ctx.fillRect(volBarX - 8, pitchBarY, 16, pitchBarH);
  ctx.beginPath(); 
  ctx.arc(volBarX, pitchBarY + audio.thereminVolY * pitchBarH, 9, 0, Math.PI * 2);
  if (state.thereminSongActive) {
    // Blue volume tracker in song mode
    ctx.fillStyle = 'rgba(70,150,255,0.9)';
    ctx.shadowColor = 'rgba(70,150,255,0.8)';
    ctx.shadowBlur = 12;
  } else {
    // White volume tracker in other modes
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 10;
  }
  ctx.fill(); 
  ctx.shadowBlur = 0;
  ctx.fillStyle = state.thereminSongActive ? 'rgba(70,150,255,0.8)' : 'rgba(200,200,200,0.5)';
  ctx.fillText('VOL', volBarX, pitchBarY - 8);
  ctx.textAlign = 'left';

  if (audio.thereminActive) {
    ctx.font = `bold ${70 + volNorm * 30}px Georgia`;
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(${r},${g},${b},${0.25 + volNorm * 0.55})`;
    ctx.shadowColor = waveColor; ctx.shadowBlur = 30 * volNorm;
    ctx.fillText(freqToNoteName(audio.thereminPitch), W / 2, H / 2 + 25);
    ctx.shadowBlur = 0;
    ctx.textAlign = 'left';
  } else {
    ctx.font = '14px Georgia';
    ctx.fillStyle = 'rgba(100,130,180,0.45)';
    ctx.textAlign = 'center';
    ctx.fillText('Raise your hands to play', W / 2, H / 2 + 60);
    ctx.fillText('Left hand = pitch  ·  Right hand = volume', W / 2, H / 2 + 84);
    ctx.textAlign = 'left';
  }
}

// ── Hand skeleton ──────────────────────────────────────────────────────────────

export function drawHands(landmarks2d) {
  if (!landmarks2d || landmarks2d.length === 0) return;
  const { W, H } = state;
  landmarks2d.forEach(lms => {
    HAND_CONNECTIONS.forEach(([a, b]) => {
      const ax = (1 - lms[a].x) * W, ay = lms[a].y * H;
      const bx = (1 - lms[b].x) * W, by = lms[b].y * H;
      ctx.beginPath(); ctx.strokeStyle = 'rgba(255,200,80,0.28)'; ctx.lineWidth = 1.5;
      ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    });
    FINGERTIP_IDS.forEach(id => {
      const x = (1 - lms[id].x) * W, y = lms[id].y * H;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,210,60,0.85)'; ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,120,0.9)'; ctx.lineWidth = 1.5; ctx.stroke();
    });
  });
}
