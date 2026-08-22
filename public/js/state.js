import { INSTRUMENT, MODE } from './constants.js';

export const canvas = document.getElementById('canvas');
export const ctx = canvas.getContext('2d');

// Single mutable state object — mutate properties directly, never reassign the reference
export const state = {
  W: 0,
  H: 0,

  // Camera feed
  camImage: null,
  camLayout: null,         // cover-fit dimensions; null = needs recompute

  // Background gradient cache; invalidated on instrument switch or resize
  bgGradient: null,
  bgGradientInstrument: null,

  // Top-level app mode: 'music' | 'draw'
  appMode: 'music',

  // Instrument / mode
  currentInstrument: INSTRUMENT.GUITAR,
  currentMode: MODE.FREE,

  // Guitar lesson
  currentChordIdx: 0,
  chordProgress: [],       // populated in main.js once CHORDS length is known
  strumWindow: [],         // { si, time } entries within STRUM_WINDOW_MS

  // MediaPipe results consumed by the render loop
  latestLandmarks: [],

  // Theremin lesson
  thereminLessonActive: false,
  thereminLessonIdx: 0,
  thereminHoldStart: null,
  thereminLessonProgress: [],
  thereminHoldFrac: 0,

  // Theremin song lesson
  thereminSongActive: false,
  currentSongId: 'twinkle',
  songNoteIdx: 0,
  songHoldStart: null,
  songHoldFrac: 0,
};
