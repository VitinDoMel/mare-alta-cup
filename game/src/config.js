// Every tuning number of Maré Alta Cup lives here: pitch size, physics, player speeds, kicks,
// camera, teams and formation. World units are metres: x runs along the pitch (goal to goal),
// y across it (+y is the far touchline, away from the camera) and z is height.

export const PITCH = {
  length: 92,
  width: 58,
  goalWidth: 7.32,
  goalHeight: 2.44,
  goalDepth: 2.2,
  boxDepth: 15,
  boxWidth: 34,
  smallDepth: 5,
  smallWidth: 16,
  circleRadius: 8.5,
  penaltySpot: 11,
  apron: 7,
};

export const SIM = { dt: 1 / 60 };

export const MATCH = {
  realSecondsPerHalf: 150,
  minutesPerHalf: 45,
  kickoffDelay: 1.1,
  restartDelay: 1.0,
  goalCelebration: 2.8,
  replaySeconds: 5.2,
  replaySpeed: 0.6,
  halftimePause: 3.2,
  fulltimePause: 3.0,
};

export const PHYS = {
  gravity: 9.81,
  ballRadius: 0.11,
  bounce: 0.55,
  rollDecel: 2.4,
  rollDrag: 0.07,
  airDrag: 0.012,
  postRadius: 0.07,
};

export const PLAYER = {
  jog: 5.4,
  sprint: 8.1,
  accel: 26,
  carrySlow: 0.9,
  reach: 0.9,
  staminaDrain: 0.085,
  staminaRegenWalk: 0.06,
  staminaRegenJog: 0.028,
  tackleRange: 1.15,
  slideSpeed: 10.5,
  radius: 0.45,
};

export const KICK = {
  arriveSpeed: 9,
  passMax: 27,
  shotMin: 17,
  shotMax: 33,
  chargeTime: 0.95,
  tapTime: 0.2,
};

export const CAMERA = {
  height: 15.5,
  back: 35,
  focal: 1.9,
  replayHeight: 7.5,
  replayBack: 24,
  replayFocal: 1.75,
};

export const ART = {
  playerScale: 1.28,
  ballScale: 2.1,
  outline: '#141823',
  skin: ['#f1c7a3', '#d9a07a', '#a8714d', '#7b4a2e', '#5c3a24'],
  hair: ['#1d1410', '#3b2414', '#6b4423', '#c9a25a', '#151515'],
  grassA: '#3f9a4a',
  grassB: '#378c42',
  line: 'rgba(250,252,240,0.92)',
  sand: '#e8cf97',
  sandDark: '#d4b47a',
};

export const TEAMS = [
  {
    name: 'Corsários do Cais',
    short: 'COR',
    shirt: '#ff6a3d',
    trim: '#1c2448',
    shorts: '#1c2448',
    socks: '#ff6a3d',
    number: '#ffffff',
    pattern: 'sash',
    keeper: '#ffd23f',
    radar: '#ff7a4d',
    players: ['Brito', 'Tainá', 'Juca', 'Moana', 'Ravi', 'Iara', 'Caíque'],
  },
  {
    name: 'Gaivotas FC',
    short: 'GAV',
    shirt: '#f3f1e7',
    trim: '#0f8c99',
    shorts: '#0f8c99',
    socks: '#f3f1e7',
    number: '#0b5f69',
    pattern: 'stripes',
    keeper: '#9b6cff',
    radar: '#35d0de',
    players: ['Lobo', 'Nuno', 'Selva', 'Amaro', 'Duda', 'Kael', 'Bento'],
  },
];

// Slots in team-relative space: x is a fraction of the half length (negative = own half),
// y a fraction of the half width.
export const FORMATION = [
  { role: 'GK', x: -0.95, y: 0, number: 1 },
  { role: 'DEF', x: -0.64, y: -0.42, number: 4 },
  { role: 'DEF', x: -0.64, y: 0.42, number: 3 },
  { role: 'MID', x: -0.34, y: -0.66, number: 7 },
  { role: 'MID', x: -0.4, y: 0, number: 8 },
  { role: 'MID', x: -0.34, y: 0.66, number: 11 },
  { role: 'FWD', x: -0.08, y: 0.05, number: 9 },
];
