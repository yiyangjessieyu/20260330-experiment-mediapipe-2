// DOM manipulation, lesson panel, feedback, instrument switching, event wiring.

import { state } from './state.js';
import { INSTRUMENT, MODE, FINGER_COLOR, FINGER_NAME } from './constants.js';
import { strings, CHORDS, THEREMIN_NOTES } from './data.js';
import { audio, initTheremin, playKarplusStrong } from './audio.js';
import { buildSegments } from './render.js';
import { clearDraw, resetDrawTracking } from './draw.js';

// ── Cached DOM references ──────────────────────────────────────────────────────
// Queried once at module load so strum/pluck handlers never touch the DOM at 60fps
export const guitarStringLabels = [0,1,2,3,4,5].map(i => document.getElementById(`lbl${i}`));

const feedbackEl    = document.getElementById('feedback');
const chordPanel    = document.getElementById('chordPanel');
const lessonHint    = document.getElementById('lessonHint');
const stringLabels  = document.getElementById('stringLabels');
const guitarSep     = document.getElementById('guitarSep');
const guitarSubs    = document.getElementById('guitarSubModes');
const thereminPanel = document.getElementById('thereminPanel');
const thereminSep   = document.getElementById('thereminSep');
const thereminSubs  = document.getElementById('thereminSubModes');

// ── Feedback flash ─────────────────────────────────────────────────────────────

let feedbackTimer = null;

export function showFeedback(text, duration = 1000) {
  feedbackEl.textContent = text;
  feedbackEl.style.opacity = '1';
  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(() => { feedbackEl.style.opacity = '0'; }, duration);
}

// ── Chord diagram ──────────────────────────────────────────────────────────────

function drawChordDiagram(chordIdx) {
  const dc   = document.getElementById('chordDiagram');
  const dctx = dc.getContext('2d');
  const dw   = dc.width, dh = dc.height;
  const chord = CHORDS[chordIdx];
  dctx.clearRect(0, 0, dw, dh);

  const numStrings = 6, numFrets = 4;
  const marginL = 26, marginR = 10, marginT = 24, marginB = 10;
  const gridW = dw - marginL - marginR;
  const gridH = dh - marginT - marginB;
  const stringSpacing = gridW / (numStrings - 1);
  const fretSpacing   = gridH / numFrets;

  const nonMuted = chord.frets.filter(f => f > 0);
  const startFret = nonMuted.length > 0 ? Math.max(1, Math.min(...nonMuted)) : 1;

  if (startFret === 1) {
    dctx.strokeStyle = 'rgba(224,200,130,0.9)';
    dctx.lineWidth = 4;
    dctx.beginPath();
    dctx.moveTo(marginL, marginT); dctx.lineTo(marginL + gridW, marginT);
    dctx.stroke();
  } else {
    dctx.fillStyle = 'rgba(160,120,50,0.75)';
    dctx.font = 'bold 10px Georgia';
    dctx.textBaseline = 'middle';
    dctx.fillText(`${startFret}fr`, 0, marginT + fretSpacing * 0.5);
  }

  dctx.strokeStyle = 'rgba(120,90,40,0.5)';
  dctx.lineWidth = 1;
  for (let f = 0; f <= numFrets; f++) {
    const y = marginT + f * fretSpacing;
    dctx.beginPath(); dctx.moveTo(marginL, y); dctx.lineTo(marginL + gridW, y); dctx.stroke();
  }

  for (let s = 0; s < numStrings; s++) {
    const x = marginL + s * stringSpacing;
    dctx.strokeStyle = 'rgba(180,140,60,0.65)';
    dctx.lineWidth = (numStrings - s) * 0.45 + 0.6;
    dctx.beginPath(); dctx.moveTo(x, marginT); dctx.lineTo(x, marginT + gridH); dctx.stroke();

    const f = chord.frets[s];
    if (f === -1) {
      dctx.strokeStyle = 'rgba(200,70,70,0.9)'; dctx.lineWidth = 1.8;
      dctx.beginPath();
      dctx.moveTo(x - 5, marginT - 16); dctx.lineTo(x + 5, marginT - 6);
      dctx.moveTo(x + 5, marginT - 16); dctx.lineTo(x - 5, marginT - 6);
      dctx.stroke();
    } else if (f === 0) {
      dctx.strokeStyle = 'rgba(224,200,130,0.8)'; dctx.lineWidth = 1.5;
      dctx.beginPath(); dctx.arc(x, marginT - 10, 5, 0, Math.PI * 2); dctx.stroke();
    }
  }

  for (let s = 0; s < numStrings; s++) {
    const f = chord.frets[s];
    if (f <= 0) continue;
    const relF = f - startFret + 1;
    if (relF < 1 || relF > numFrets) continue;
    const x = marginL + s * stringSpacing;
    const y = marginT + (relF - 0.5) * fretSpacing;
    const fingerNum = chord.fingers[s];
    const color = FINGER_COLOR[fingerNum] || '#e0c882';
    dctx.beginPath(); dctx.arc(x, y, 9, 0, Math.PI * 2);
    dctx.fillStyle = color; dctx.fill();
    dctx.fillStyle = '#111';
    dctx.font = 'bold 9px sans-serif';
    dctx.textAlign = 'center'; dctx.textBaseline = 'middle';
    dctx.fillText(String(fingerNum), x, y);
    dctx.textAlign = 'left';
  }
}

// ── Lesson panel ───────────────────────────────────────────────────────────────

function buildProgressDots() {
  const row = document.getElementById('progressRow');
  row.innerHTML = '';
  CHORDS.forEach((_, i) => {
    const dot = document.createElement('div');
    dot.className = 'progDot' +
      (state.chordProgress[i] ? ' done' : '') +
      (i === state.currentChordIdx && !state.chordProgress[i] ? ' current' : '');
    row.appendChild(dot);
  });
}

export function updateStringHighlights() {
  for (let i = 0; i < 6; i++) {
    const el = guitarStringLabels[i];
    if (!el) continue;
    el.classList.remove('highlight', 'active');
    if (state.currentMode === MODE.LESSON) {
      if (CHORDS[state.currentChordIdx].activeStrings.includes(i)) el.classList.add('highlight');
    }
  }
}

export function showChord(idx) {
  state.currentChordIdx = idx;
  const chord = CHORDS[idx];
  document.getElementById('chordNameDisplay').textContent = chord.name;
  document.getElementById('chordFullName').textContent    = chord.fullName;
  drawChordDiagram(idx);

  const usedFingers = [...new Set(chord.fingers.filter(f => f > 0))].sort();
  const legendEl = document.getElementById('fingerLegend');
  legendEl.innerHTML = '';
  usedFingers.forEach(fn => {
    legendEl.innerHTML += `<div class="fleg"><span class="fdot" style="background:${FINGER_COLOR[fn]}">${fn}</span><span>${FINGER_NAME[fn]}</span></div>`;
  });

  const stepsEl = document.getElementById('chordSteps');
  stepsEl.innerHTML = '';
  chord.steps.forEach(step => {
    const color   = step.finger > 0 ? FINGER_COLOR[step.finger] : 'transparent';
    const numHtml = step.finger > 0
      ? `<span class="fnum" style="background:${color}">${step.finger}</span>`
      : `<span class="fnum" style="background:transparent;border:1px solid rgba(160,120,50,0.4)">→</span>`;
    stepsEl.innerHTML += `<div class="step">${numHtml}<span>${step.text}</span></div>`;
  });

  buildProgressDots();
  updateStringHighlights();
  document.getElementById('lessonHint').textContent = `Strum the highlighted strings to play ${chord.name}`;
  state.strumWindow = [];
}

export function advanceLesson() {
  const next = (state.currentChordIdx + 1) % CHORDS.length;
  if (next === 0) {
    showFeedback('🎸 All chords done!', 2500);
    state.chordProgress.fill(false);
  }
  showChord(next);
}

// ── Chord preview (play all strings of current chord) ─────────────────────────

export function playChordPreview(chordIdx) {
  const chord = CHORDS[chordIdx];
  chord.activeStrings.forEach((si, i) => {
    const semShift = Math.max(0, chord.frets[si]);
    const freq     = strings[si].freq * Math.pow(2, semShift / 12);
    playKarplusStrong(freq, 0.85, i * 0.025);
    setTimeout(() => {
      strings[si].vibration = 0.9;
      strings[si].vibPhase  = 0;
      strings[si].segments  = buildSegments(state.W * 0.5);
    }, i * 25);
  });
}

// ── Instrument switching ───────────────────────────────────────────────────────

export function switchInstrument(instr) {
  state.currentInstrument = instr;

  if (instr !== INSTRUMENT.THEREMIN && audio.thereminGain && audio.ctx) {
    audio.thereminGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.1);
    audio.thereminActive = false;
  }

  const isGuitar   = instr === INSTRUMENT.GUITAR;
  const isTheremin = instr === INSTRUMENT.THEREMIN;

  guitarSubs.style.display    = isGuitar   ? 'flex'  : 'none';
  guitarSep.style.display     = isGuitar   ? 'block' : 'none';
  stringLabels.style.display  = isGuitar   ? 'flex'  : 'none';
  thereminSubs.style.display  = isTheremin ? 'flex'  : 'none';
  thereminSep.style.display   = isTheremin ? 'block' : 'none';

  if (!isGuitar) {
    chordPanel.classList.remove('visible');
    lessonHint.classList.remove('visible');
  } else if (state.currentMode === MODE.LESSON) {
    chordPanel.classList.add('visible');
    lessonHint.classList.add('visible');
  }

  if (!isTheremin) {
    thereminPanel.classList.remove('visible');
    state.thereminLessonActive = false;
    state.thereminHoldStart    = null;
    state.thereminHoldFrac     = 0;
  }

  document.querySelectorAll('.instrBtn').forEach(b => {
    b.classList.toggle('active', b.dataset.instr === instr);
  });

  if (instr === INSTRUMENT.THEREMIN && audio.ctx) initTheremin();
}

// ── Event listeners ────────────────────────────────────────────────────────────

document.querySelectorAll('.instrBtn').forEach(btn => {
  btn.addEventListener('click', () => switchInstrument(btn.dataset.instr));
});

document.getElementById('btnFreePlay').addEventListener('click', () => {
  state.currentMode = MODE.FREE;
  document.getElementById('btnFreePlay').classList.add('active');
  document.getElementById('btnLesson').classList.remove('active');
  chordPanel.classList.remove('visible');
  lessonHint.classList.remove('visible');
  updateStringHighlights();
});

document.getElementById('btnLesson').addEventListener('click', () => {
  state.currentMode = MODE.LESSON;
  document.getElementById('btnLesson').classList.add('active');
  document.getElementById('btnFreePlay').classList.remove('active');
  chordPanel.classList.add('visible');
  lessonHint.classList.add('visible');
  showChord(state.currentChordIdx);
});

document.getElementById('nextChordBtn').addEventListener('click', advanceLesson);

document.getElementById('chordNameDisplay').title  = 'Double-click to hear chord';
document.getElementById('chordNameDisplay').style.cursor = 'pointer';
document.getElementById('chordNameDisplay').addEventListener('dblclick', () => {
  playChordPreview(state.currentChordIdx);
});

document.getElementById('reloadBtn').addEventListener('click', () => location.reload());

// ── App-mode switching (MUSIC ↔ DRAW) ──────────────────────────────────────────

const instrBar    = document.getElementById('topBar');
const drawToolbar = document.getElementById('drawToolbar');

export function switchAppMode(mode) {
  state.appMode = mode;

  document.querySelectorAll('.modeTabBtn').forEach(b => {
    b.classList.toggle('active', b.dataset.appmode === mode);
  });

  const inDrawMode = mode === 'draw';

  // Show/hide instrument controls
  document.querySelectorAll('.instrBtn').forEach(b => {
    b.style.display = inDrawMode ? 'none' : '';
  });
  document.getElementById('guitarSep').style.display     = inDrawMode ? 'none' : '';
  document.getElementById('guitarSubModes').style.display = inDrawMode ? 'none' : '';
  document.getElementById('thereminSep').style.display   = inDrawMode ? 'none' : '';
  document.getElementById('thereminSubModes').style.display = inDrawMode ? 'none' : '';

  // Show/hide draw toolbar
  if (drawToolbar) drawToolbar.style.display = inDrawMode ? 'flex' : 'none';

  // Mute theremin when leaving music mode
  if (inDrawMode && audio.thereminGain && audio.ctx) {
    audio.thereminGain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.1);
    audio.thereminActive = false;
    state.thereminLessonActive = false;
  }

  if (inDrawMode) resetDrawTracking();
}

document.querySelectorAll('.modeTabBtn').forEach(btn => {
  btn.addEventListener('click', () => switchAppMode(btn.dataset.appmode));
});

document.getElementById('clearDrawBtn').addEventListener('click', () => clearDraw());

// ── Theremin lesson ────────────────────────────────────────────────────────────

function buildThereminProgressDots() {
  const row = document.getElementById('thereminProgressRow');
  row.innerHTML = '';
  THEREMIN_NOTES.forEach((_, i) => {
    const dot = document.createElement('div');
    dot.className = 'progDot' +
      (state.thereminLessonProgress[i] ? ' done' : '') +
      (i === state.thereminLessonIdx && !state.thereminLessonProgress[i] ? ' current' : '');
    row.appendChild(dot);
  });
}

export function showThereminNote(idx) {
  state.thereminLessonIdx = idx;
  const note = THEREMIN_NOTES[idx];
  document.getElementById('thereminNoteDisplay').textContent = note.name;
  document.getElementById('thereminNoteLabel').textContent   = note.label;
  document.getElementById('thereminHoldFill').style.width    = '0%';
  buildThereminProgressDots();
}

export function advanceThereminLesson() {
  state.thereminLessonProgress[state.thereminLessonIdx] = true;
  showFeedback('✓ ' + THEREMIN_NOTES[state.thereminLessonIdx].name + '!', 1200);
  const next = (state.thereminLessonIdx + 1) % THEREMIN_NOTES.length;
  if (next === 0) {
    showFeedback('🎶 Scale complete!', 2500);
    state.thereminLessonProgress.fill(false);
  }
  showThereminNote(next);
}

document.getElementById('btnThereminFree').addEventListener('click', () => {
  state.thereminLessonActive = false;
  state.thereminHoldStart    = null;
  state.thereminHoldFrac     = 0;
  document.getElementById('btnThereminFree').classList.add('active');
  document.getElementById('btnThereminLesson').classList.remove('active');
  thereminPanel.classList.remove('visible');
});

document.getElementById('btnThereminLesson').addEventListener('click', () => {
  state.thereminLessonActive = true;
  document.getElementById('btnThereminLesson').classList.add('active');
  document.getElementById('btnThereminFree').classList.remove('active');
  thereminPanel.classList.add('visible');
  showThereminNote(state.thereminLessonIdx);
});

document.getElementById('nextNoteBtn').addEventListener('click', () => {
  state.thereminHoldStart = null;
  state.thereminHoldFrac  = 0;
  advanceThereminLesson();
});
