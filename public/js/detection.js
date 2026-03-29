// Hand-tracking detection: crossing detection for guitar/guzheng strings,
// downward-velocity detection for drums. Calls into audio and ui on hit.

import { state } from './state.js';
import { INSTRUMENT, MODE, FINGERTIP_IDS, STRUM_COOLDOWN_MS, STRUM_WINDOW_MS, GUZ_COOLDOWN_MS, DRUM_COOLDOWN_MS, DRUM_VEL_THRESHOLD } from './constants.js';
import { strings, guzStrings, DRUM_ZONES, CHORDS } from './data.js';
import { playKarplusStrong, playGuzheng, triggerDrum } from './audio.js';
import { buildSegments } from './render.js';
import { guitarStringLabels, showFeedback, advanceLesson, updateStringHighlights } from './ui.js';

// ── Per-frame tracking state (internal to this module) ────────────────────────
const prevHandY    = {};
const prevGuzY     = {};
const prevWristPos = {};
const drumLastHit  = {};

// ── Guitar ─────────────────────────────────────────────────────────────────────

function checkChordSuccess() {
  const chord      = CHORDS[state.currentChordIdx];
  const strummedSet = new Set(state.strumWindow.map(e => e.si));
  const hits       = chord.activeStrings.filter(si => strummedSet.has(si));
  if (hits.length >= Math.max(2, Math.ceil(chord.activeStrings.length * 0.75))) {
    state.chordProgress[state.currentChordIdx] = true;
    showFeedback('Nice! ' + chord.name + ' ✓', 1200);
    state.strumWindow = [];
    setTimeout(advanceLesson, 1400);
  }
}

function triggerGuitarString(si, canvasX, dy) {
  const s        = strings[si];
  const semShift = Math.round((canvasX / state.W) * 12);
  const freq     = s.freq * Math.pow(2, semShift / 12);
  const velocity = Math.min(1.0, Math.abs(dy) / 30);
  playKarplusStrong(freq, 0.5 + velocity * 0.5);
  s.vibration = 1.0; s.vibPhase = 0;
  s.segments  = buildSegments(canvasX);

  const lbl = guitarStringLabels[si];
  if (lbl) { lbl.classList.add('active'); setTimeout(() => lbl.classList.remove('active'), 400); }

  if (state.currentMode === MODE.LESSON) {
    const now = performance.now();
    state.strumWindow.push({ si, time: now });
    state.strumWindow = state.strumWindow.filter(e => now - e.time < STRUM_WINDOW_MS);
    checkChordSuccess();
  }
}

export function checkStrumForLandmark(handIdx, landmarkId, curY, curX) {
  const key  = `${handIdx}_${landmarkId}`;
  const prev = prevHandY[key];
  prevHandY[key] = curY;
  if (prev === undefined) return;
  const dy = curY - prev;
  if (Math.abs(dy) < 2) return;
  strings.forEach((s, si) => {
    const sy      = s.yFrac * state.H;
    const crossed = (prev < sy && curY >= sy) || (prev > sy && curY <= sy);
    if (!crossed) return;
    const now = performance.now();
    if (now - s.lastTriggerTime < STRUM_COOLDOWN_MS) return;
    s.lastTriggerTime = now;
    if (state.currentMode === MODE.LESSON && !CHORDS[state.currentChordIdx].activeStrings.includes(si)) return;
    triggerGuitarString(si, curX, dy);
  });
}

// ── Guzheng ────────────────────────────────────────────────────────────────────

export function checkGuzPluckForLandmark(handIdx, landmarkId, curY, curX) {
  const key  = `${handIdx}_${landmarkId}`;
  const prev = prevGuzY[key];
  prevGuzY[key] = curY;
  if (prev === undefined) return;
  const dy = curY - prev;
  if (Math.abs(dy) < 2) return;
  guzStrings.forEach((s, si) => {
    const sy      = s.yFrac * state.H;
    const crossed = (prev < sy && curY >= sy) || (prev > sy && curY <= sy);
    if (!crossed) return;
    const now = performance.now();
    if (now - s.lastTriggerTime < GUZ_COOLDOWN_MS) return;
    s.lastTriggerTime = now;
    const velocity = Math.min(1.0, Math.abs(dy) / 25);
    playGuzheng(s.freq, 0.6 + velocity * 0.4);
    s.vibration = 1.0; s.vibPhase = 0;
    s.segments  = buildSegments(curX);
  });
}

// ── Drums ──────────────────────────────────────────────────────────────────────

export function processDrumHands(landmarks) {
  landmarks.forEach((hand, hi) => {
    const wrist = hand[0];
    const wx    = (1 - wrist.x) * state.W;
    const wy    = wrist.y * state.H;
    const prev  = prevWristPos[hi];
    prevWristPos[hi] = { x: wx, y: wy };
    if (!prev) return;
    const dy = wy - prev.y;
    if (dy < DRUM_VEL_THRESHOLD) return;
    const now = performance.now();
    DRUM_ZONES.forEach(zone => {
      const zx = zone.xFrac * state.W, zy = zone.yFrac * state.H;
      const r  = zone.rFrac * Math.min(state.W, state.H);
      if (Math.sqrt((wx - zx) ** 2 + (wy - zy) ** 2) > r) return;
      if (drumLastHit[zone.id] && now - drumLastHit[zone.id] < DRUM_COOLDOWN_MS) return;
      drumLastHit[zone.id] = now;
      triggerDrum(zone, Math.min(1.0, dy / 50));
    });
  });
}

// ── Shared dispatcher ──────────────────────────────────────────────────────────
// Iterates all detected fingertips and calls the provided check function.

export function processStringInstrumentHands(lms, checkFn) {
  lms.forEach((hand, hi) => {
    FINGERTIP_IDS.forEach(id => {
      checkFn(hi, id, hand[id].y * state.H, (1 - hand[id].x) * state.W);
    });
  });
}
