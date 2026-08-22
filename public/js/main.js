// Entry point: resize handling, MediaPipe setup, render loop, camera start.

import { canvas, state } from './state.js';
import { INSTRUMENT } from './constants.js';
import { CHORDS, THEREMIN_NOTES, strings, guzStrings, DRUM_ZONES, NOTE_FREQ_MAP } from './data.js';
import { THEREMIN_SONGS } from './songs.js';
import { audio, initAudio, initTheremin, updateTheremin, freqToNoteName } from './audio.js';
import {
  drawBackground, drawCamera,
  drawFrets, drawStringSet,
  drawGuzhengBody, drawGuzNoteLabels,
  drawDrums, drawTheremin, drawHands,
} from './render.js';
import { showChord, showThereminNote, advanceThereminLesson, showSongNote, advanceSongNote } from './ui.js';
import {
  processStringInstrumentHands,
  processDrumHands,
  checkStrumForLandmark,
  checkGuzPluckForLandmark,
} from './detection.js';
import { initDraw, resizeDraw, processDrawHands, drawDrawMode, resetDrawTracking } from './draw.js';

// ── BroadcastChannel setup for cross-tab visuals ─────────────────────────────────
const instrumentBroadcastChannel = typeof BroadcastChannel !== 'undefined'
  ? new BroadcastChannel('instrument_visuals')
  : null;

// ── Viewport ───────────────────────────────────────────────────────────────────

function resize() {
  state.W = canvas.width  = window.innerWidth;
  state.H = canvas.height = window.innerHeight;
  state.camLayout            = null;
  state.bgGradient           = null;
  state.bgGradientInstrument = null;
  resizeDraw(state.W, state.H);
}
resize();
window.addEventListener('resize', resize);

// ── Lesson state bootstrap ─────────────────────────────────────────────────────
state.chordProgress         = new Array(CHORDS.length).fill(false);
state.thereminLessonProgress = new Array(THEREMIN_NOTES.length).fill(false);
showChord(0);
showThereminNote(0);
showSongNote(0);

// ── Render loop ────────────────────────────────────────────────────────────────

function render() {
  requestAnimationFrame(render);
  drawBackground();
  drawCamera();

  if (state.appMode === 'draw') {
    drawDrawMode(state.latestLandmarks);
    // Still show hand skeleton so they can see their hands
    drawHands(state.latestLandmarks);
    return;
  }

  switch (state.currentInstrument) {
    case INSTRUMENT.GUITAR:
      drawFrets();
      drawStringSet(strings);
      break;
    case INSTRUMENT.GUZHENG:
      drawGuzhengBody();
      drawStringSet(guzStrings);
      drawGuzNoteLabels();
      break;
    case INSTRUMENT.DRUMS:
      drawDrums();
      break;
    case INSTRUMENT.THEREMIN:
      drawTheremin();
      break;
  }

  // Post real-time instrument telemetry to cross-tab visualizer
  if (instrumentBroadcastChannel) {
    const isGuitar = state.currentInstrument === INSTRUMENT.GUITAR;
    const strArr = isGuitar ? strings : guzStrings;
    instrumentBroadcastChannel.postMessage({
      currentInstrument: state.currentInstrument,
      strings: strArr.map(s => ({
        vibration: s.vibration,
        vibPhase: s.vibPhase,
        thickness: s.thickness,
        color: s.color,
        rgb: s.rgb,
        yFrac: s.yFrac,
        note: s.note,
        segments: s.segments || []
      })),
      drumZones: DRUM_ZONES.map(z => ({
        id: z.id,
        label: z.label,
        xFrac: z.xFrac,
        yFrac: z.yFrac,
        rFrac: z.rFrac,
        color: z.color,
        rgb: z.rgb,
        hitAnim: z.hitAnim || 0
      })),
      theremin: {
        active: audio.thereminActive,
        pitch: audio.thereminPitch,
        pitchY: audio.thereminPitchY,
        volNorm: audio.thereminVolNorm,
        volY: audio.thereminVolY,
        noteName: audio.thereminActive ? freqToNoteName(audio.thereminPitch) : '',
        thereminTime: audio.thereminTime
      },
      landmarks: state.latestLandmarks ? state.latestLandmarks.map(lm => lm.map(pt => ({ x: pt.x, y: pt.y }))) : [],
      timestamp: Date.now()
    });
  }

  drawHands(state.latestLandmarks);
}

// ── Debug panel ────────────────────────────────────────────────────────────────

const debugLog = document.getElementById('debugLog');
document.getElementById('debugHeader').addEventListener('click', () => debugLog.classList.toggle('open'));
document.getElementById('copyLog').addEventListener('click', e => {
  e.stopPropagation();
  navigator.clipboard.writeText(debugLog.innerText).catch(() => {});
});

function logError(msg) {
  debugLog.classList.add('open');
  const d = document.createElement('div');
  d.textContent = `[${new Date().toLocaleTimeString()}] ${msg}`;
  debugLog.appendChild(d);
  debugLog.scrollTop = debugLog.scrollHeight;
}
window.onerror = (msg, src, line) => { logError(`${msg} (${src}:${line})`); };
window.addEventListener('unhandledrejection', e => { logError(`Promise: ${e.reason}`); });

// ── Theremin note detection ────────────────────────────────────────────────────

function checkThereminLesson() {
  const target = THEREMIN_NOTES[state.thereminLessonIdx];
  if (!target) return;
  const ratio  = audio.thereminPitch / target.freq;
  const inTune = ratio > 0.915 && ratio < 1.092 && audio.thereminVolNorm > 0.08;
  const now = Date.now();
  if (inTune) {
    if (!state.thereminHoldStart) state.thereminHoldStart = now;
    state.thereminHoldFrac = Math.min(1, (now - state.thereminHoldStart) / 800);
    if (state.thereminHoldFrac >= 1) {
      advanceThereminLesson();
      state.thereminHoldStart = null;
      state.thereminHoldFrac  = 0;
    }
  } else {
    state.thereminHoldStart = null;
    state.thereminHoldFrac  = 0;
  }
}

function checkThereminSong() {
  const song = THEREMIN_SONGS[state.currentSongId];
  if (!song || state.songNoteIdx >= song.notes.length) return;
  
  const targetNote = song.notes[state.songNoteIdx];
  const targetFreq = NOTE_FREQ_MAP[targetNote.note];
  if (!targetFreq) return;
  
  const ratio  = audio.thereminPitch / targetFreq;
  const inTune = ratio > 0.915 && ratio < 1.092 && audio.thereminVolNorm > 0.08;
  const now = Date.now();
  
  if (inTune) {
    if (!state.songHoldStart) state.songHoldStart = now;
    // Hold time based on beats (60000ms/bpm = ms per beat)
    const holdTimeMs = (targetNote.beats * 60000 / song.bpm) * 0.8; // 80% of beat duration
    state.songHoldFrac = Math.min(1, (now - state.songHoldStart) / holdTimeMs);
    if (state.songHoldFrac >= 1) {
      advanceSongNote();
      state.songHoldStart = null;
      state.songHoldFrac  = 0;
    }
  } else {
    state.songHoldStart = null;
    state.songHoldFrac  = 0;
  }
}

// ── Camera / MediaPipe ─────────────────────────────────────────────────────────

async function startCamera() {
  initAudio();
  initTheremin();  // pre-warm so it's ready when switched to

  const videoEl = document.getElementById('video');

  const hands = new Hands({
    locateFile: f => `https://cdn.jsdelivr.net/npm/@mediapipe/hands@0.4.1646424915/${f}`,
  });
  hands.setOptions({
    maxNumHands: 2,
    modelComplexity: 1,
    minDetectionConfidence: 0.65,
    minTrackingConfidence: 0.55,
  });

  hands.onResults(results => {
    state.camImage        = results.image;
    const lms             = results.multiHandLandmarks || [];
    state.latestLandmarks = lms;

    if (state.appMode === 'draw') {
      processDrawHands(lms);
      return;
    }

    switch (state.currentInstrument) {
      case INSTRUMENT.GUITAR:
        processStringInstrumentHands(lms, checkStrumForLandmark);
        break;
      case INSTRUMENT.GUZHENG:
        processStringInstrumentHands(lms, checkGuzPluckForLandmark);
        break;
      case INSTRUMENT.DRUMS:
        processDrumHands(lms);
        break;
      case INSTRUMENT.THEREMIN:
        updateTheremin(lms);
        if (state.thereminLessonActive && audio.thereminActive) {
          checkThereminLesson();
        } else if (state.thereminSongActive && audio.thereminActive) {
          checkThereminSong();
        } else {
          state.thereminHoldStart = null;
          state.thereminHoldFrac  = 0;
          state.songHoldStart = null;
          state.songHoldFrac  = 0;
        }
        break;
    }
  });

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: 640, height: 480, facingMode: 'user' },
      audio: false,
    });
    videoEl.srcObject = stream;
    await videoEl.play();

    const camera = new Camera(videoEl, {
      onFrame: async () => { await hands.send({ image: videoEl }); },
      width: 640, height: 480,
    });
    await camera.start();

    initDraw();
    const startOverlay = document.getElementById('startScreen');
    if (startOverlay) startOverlay.classList.add('hidden');
    const statusBadge = document.getElementById('status-badge');
    if (statusBadge) statusBadge.classList.add('active');
    document.getElementById('status-text').textContent = 'Camera Active';
    requestAnimationFrame(render);

  } catch (err) {
    logError(`Camera error: ${err.message}`);
    const startCard = document.querySelector('.start-card p');
    if (startCard) startCard.textContent = `Camera error: ${err.message}`;
  }
}

document.getElementById('startBtn').addEventListener('click', startCamera);
