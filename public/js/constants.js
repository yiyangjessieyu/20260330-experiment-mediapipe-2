export const INSTRUMENT = { GUITAR: 'guitar', GUZHENG: 'guzheng', DRUMS: 'drums', THEREMIN: 'theremin' };
export const MODE = { FREE: 'free', LESSON: 'lesson' };

export const FINGER_COLOR = { 1: '#4a9eff', 2: '#5dd65d', 3: '#ff8c42', 4: '#d966d6' };
export const FINGER_NAME  = { 1: 'Index',   2: 'Middle',  3: 'Ring',    4: 'Pinky'  };

export const FINGERTIP_IDS = [4, 8, 12, 16, 20];

export const HAND_CONNECTIONS = [
  [0,1],[1,2],[2,3],[3,4],
  [0,5],[5,6],[6,7],[7,8],
  [0,9],[9,10],[10,11],[11,12],
  [0,13],[13,14],[14,15],[15,16],
  [0,17],[17,18],[18,19],[19,20],
  [5,9],[9,13],[13,17],
];

export const FRET_MARKERS = [3, 5, 7, 9, 12];

export const BG_COLORS = {
  guitar:   ['#1a0e05', '#12080a', '#0d0a04'],
  guzheng:  ['#180808', '#100508', '#0a0404'],
  drums:    ['#05080e', '#040610', '#030408'],
  theremin: ['#050810', '#040612', '#030408'],
};

export const STRUM_COOLDOWN_MS  = 80;
export const STRUM_WINDOW_MS    = 2000;
export const GUZ_COOLDOWN_MS    = 60;
export const DRUM_COOLDOWN_MS   = 200;
export const DRUM_VEL_THRESHOLD = 12;
