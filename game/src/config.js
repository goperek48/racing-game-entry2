// PADDY RUSH — configuration: track shape, cars, tuning.
// All numbers here are the game's own design; nothing is copied from another game.
export const WORLD = { width: 2400, height: 1600 };

// Closed loop of control points for the track centreline (screen coords, y down).
// A rounded rectangle with a hairpin on the right and an S along the bottom,
// so the shape is recognisable from a single screenshot.
export const TRACK_POINTS = [
  [420, 1240], [380, 820], [420, 480], [700, 320], [1080, 300],
  [1450, 340], [1780, 300], [2050, 460], [2120, 760], [1980, 980],
  [2050, 1180], [1820, 1360], [1480, 1300], [1280, 1420], [980, 1380],
  [760, 1480], [520, 1420],
];

export const TRACK = {
  halfWidth: 58,
  samples: 720,          // spline samples around the loop
  laps: 3,
  gates: 4,              // checkpoints per lap, start line included
  boostPads: [0.16, 0.52, 0.83], // loop fractions where boost pads sit
};

// Tuning: px per second units. Player and AI share the same physics.
export const CAR = {
  length: 34,
  width: 18,
  radius: 15,            // collision circle
  accel: 430,
  brake: 760,
  reverseAccel: 300,
  maxSpeed: 560,
  maxReverse: 190,
  offTrackMax: 250,      // mud slows you down
  offTrackAccel: 0.45,
  steerRate: 2.9,        // rad/s at full lock, scaled by speed
  grip: 8.5,             // lateral velocity damping (lower = more drift)
  boostAdd: 300,         // speed added by a boost pad
  boostTime: 1.1,        // seconds of extra push
};

// The seven drivers. Player is index 0 (the red car). Names are original.
export const DRIVERS = [
  { name: 'YOU',      color: '#e63b2e', dark: '#8f1d12', number: 7,  skill: 1.0,  human: true },
  { name: 'SARI',     color: '#f2a007', dark: '#9a6400', number: 12, skill: 0.97 },
  { name: 'BIMO',     color: '#2e7de6', dark: '#174a94', number: 23, skill: 0.95 },
  { name: 'DEWI',     color: '#7ac74f', dark: '#3f7a24', number: 31, skill: 0.93 },
  { name: 'AGUS',     color: '#b45fe0', dark: '#6d2f92', number: 44, skill: 0.91 },
  { name: 'RINA',     color: '#e06ba8', dark: '#8f3365', number: 56, skill: 0.89 },
  { name: 'JOKO',     color: '#37c8c3', dark: '#17706d', number: 68, skill: 0.87 },
];

export const HUD = {
  canvasWidth: 1280,
  canvasHeight: 720,
};
