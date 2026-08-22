// Static instrument data — string definitions, drum zones, chord shapes.
// Mutable fields (vibration, segments, hitAnim) are initialised here but
// written at runtime by audio.js / detection.js / render.js.

function hexToRgb(hex) {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

// ── Guitar strings ─────────────────────────────────────────────────────────────
const GUITAR_STRING_DEF = [
  { name: 'E', octave: 2, freq: 82.41,  color: '#d4a843', thickness: 4.5 },
  { name: 'A', octave: 2, freq: 110.00, color: '#c8a040', thickness: 3.8 },
  { name: 'D', octave: 3, freq: 146.83, color: '#c09838', thickness: 3.2 },
  { name: 'G', octave: 3, freq: 196.00, color: '#b89035', thickness: 2.6 },
  { name: 'B', octave: 3, freq: 246.94, color: '#b08830', thickness: 2.0 },
  { name: 'E', octave: 4, freq: 329.63, color: '#a87f2a', thickness: 1.4 },
];

export const strings = GUITAR_STRING_DEF.map((s, i) => ({
  ...s,
  yFrac: 0.335 + i * (0.33 / 5),
  rgb: hexToRgb(s.color),   // precomputed so drawStringSet never parses at 60fps
  vibration: 0, vibPhase: 0,
  lastTriggerTime: 0, segments: [],
}));

// ── Guzheng strings (D pentatonic, 7 strings, F#3–F#5) ────────────────────────
const GUZHENG_DEF = [
  { note: 'F#3', freq: 185.00 }, { note: 'A3',  freq: 220.00 },
  { note: 'D4',  freq: 293.66 }, { note: 'F#4', freq: 369.99 },
  { note: 'A4',  freq: 440.00 }, { note: 'B4',  freq: 493.88 },
  { note: 'D5',  freq: 587.33 }, { note: 'E5',  freq: 659.25 },
  { note: 'F#5', freq: 739.99 },
];

export const guzStrings = GUZHENG_DEF.map((s, i) => {
  const t = i / 8;  // Updated from i/12 to i/8 for 9 strings
  // Color gradient: dark red (low) → bright gold (high)
  const r = Math.round(180 + t * 60);
  const g = Math.round(40  + t * 160);
  const b = Math.round(20  + t * 20);
  return {
    ...s,
    yFrac: 0.14 + i * (0.72 / 8),  // Updated from 0.72/12 to 0.72/8 for 9 strings
    thickness: 3.8 - i * 0.30,      // Updated from 0.18 to 0.30 for better thickness distribution
    color: `#${r.toString(16).padStart(2,'0')}${g.toString(16).padStart(2,'0')}${b.toString(16).padStart(2,'0')}`,
    rgb: [r, g, b],   // precomputed so drawStringSet never parses at 60fps
    vibration: 0, vibPhase: 0,
    lastTriggerTime: 0, segments: [],
  };
});

// ── Drum zones ─────────────────────────────────────────────────────────────────
export const DRUM_ZONES = [
  { id: 'hihat', label: 'HI-HAT', xFrac: 0.22, yFrac: 0.33, rFrac: 0.10, color: '#4a9eff', rgb: [74,  158, 255], hitAnim: 0 },
  { id: 'crash', label: 'CRASH',  xFrac: 0.22, yFrac: 0.62, rFrac: 0.10, color: '#e8c040', rgb: [232, 192, 64],  hitAnim: 0 },
  { id: 'tom',   label: 'TOM',    xFrac: 0.50, yFrac: 0.42, rFrac: 0.10, color: '#ff8040', rgb: [255, 128, 64],  hitAnim: 0 },
  { id: 'snare', label: 'SNARE',  xFrac: 0.78, yFrac: 0.42, rFrac: 0.11, color: '#ff5050', rgb: [255, 80,  80],  hitAnim: 0 },
  { id: 'kick',  label: 'KICK',   xFrac: 0.50, yFrac: 0.68, rFrac: 0.12, color: '#50cc80', rgb: [80,  204, 128], hitAnim: 0 },
];

// ── Theremin note lesson sequence ─────────────────────────────────────────────
export const THEREMIN_NOTES = [
  { name: 'B5', label: '',           freq: 987.77 },
  { name: 'A5', label: '',           freq: 880.00 },
  { name: 'G5', label: '',           freq: 783.99 },
  { name: 'E5', label: '',           freq: 659.25 },
  { name: 'D5', label: '',           freq: 587.33 },
  { name: 'B4', label: '',           freq: 493.88 },
  { name: 'A4', label: 'Concert A',  freq: 440.00 },
  { name: 'G4', label: '',           freq: 392.00 },
  { name: 'E4', label: '',           freq: 329.63 },
  { name: 'D4', label: '',           freq: 293.66 },
  { name: 'B3', label: '',           freq: 246.94 },
  { name: 'A3', label: '',           freq: 220.00 },
  { name: 'G3', label: '',           freq: 196.00 },
];

// ── Note to frequency map (for song lessons) ──────────────────────────────────
export const NOTE_FREQ_MAP = {
  'B3': 246.94,
  'C4': 261.63,
  'D4': 293.66,
  'E4': 329.63,
  'F4': 349.23,
  'G4': 392.00,
  'A4': 440.00,
  'B4': 493.88,
  'C5': 523.25,
};

// ── Chord shapes (guitar lesson) ───────────────────────────────────────────────
export const CHORDS = [
  {
    name: 'Em', fullName: 'E Minor',
    frets:   [0,  2,  2,  0,  0,  0],
    fingers: [0,  3,  2,  0,  0,  0],
    activeStrings: [0,1,2,3,4,5],
    steps: [
      { finger: 2, text: 'Middle finger → D string, fret 2' },
      { finger: 3, text: 'Ring finger → A string, fret 2' },
      { finger: 0, text: 'Strum all 6 strings' },
    ],
  },
  {
    name: 'Am', fullName: 'A Minor',
    frets:   [-1, 0,  2,  2,  1,  0],
    fingers: [-1, 0,  2,  3,  1,  0],
    activeStrings: [1,2,3,4,5],
    steps: [
      { finger: 1, text: 'Index finger → B string, fret 1' },
      { finger: 2, text: 'Middle finger → D string, fret 2' },
      { finger: 3, text: 'Ring finger → G string, fret 2' },
      { finger: 0, text: 'Strum strings A through high e' },
    ],
  },
  {
    name: 'G', fullName: 'G Major',
    frets:   [3,  2,  0,  0,  0,  3],
    fingers: [2,  1,  0,  0,  0,  4],
    activeStrings: [0,1,2,3,4,5],
    steps: [
      { finger: 1, text: 'Index finger → A string, fret 2' },
      { finger: 2, text: 'Middle finger → low E string, fret 3' },
      { finger: 4, text: 'Pinky → high e string, fret 3' },
      { finger: 0, text: 'Strum all 6 strings' },
    ],
  },
  {
    name: 'C', fullName: 'C Major',
    frets:   [-1, 3,  2,  0,  1,  0],
    fingers: [-1, 3,  2,  0,  1,  0],
    activeStrings: [1,2,3,4,5],
    steps: [
      { finger: 1, text: 'Index finger → B string, fret 1' },
      { finger: 2, text: 'Middle finger → D string, fret 2' },
      { finger: 3, text: 'Ring finger → A string, fret 3' },
      { finger: 0, text: 'Strum strings A through high e' },
    ],
  },
  {
    name: 'D', fullName: 'D Major',
    frets:   [-1, -1, 0,  2,  3,  2],
    fingers: [-1, -1, 0,  1,  3,  2],
    activeStrings: [2,3,4,5],
    steps: [
      { finger: 1, text: 'Index finger → G string, fret 2' },
      { finger: 2, text: 'Middle finger → high e string, fret 2' },
      { finger: 3, text: 'Ring finger → B string, fret 3' },
      { finger: 0, text: 'Strum top 4 strings only' },
    ],
  },
];
