// Sunset Strikers — config.js
// One job: every tunable number, colour and name of the game, in one place.
// The game is "Sunset Strikers", a 5-a-side Golden Hour Cup match played top-down
// on a floodlit pitch at sunset: Ember Foxes (orange) vs Azure Waves (blue).

export const VIEW = { width: 1280, height: 720 };

// The pitch sits inside the stadium bowl; the bands around it hold the crowd.
export const PITCH = {
  x: 64, y: 96, width: 1152, height: 552,
  stripeWidth: 96,
  lineColor: '#f4f7ee',
  grassA: '#3f9e4d',
  grassB: '#379245',
  borderColor: '#2c7a38',
};
export const GOAL = {
  depth: 26,      // how far the goal mouth sticks out past the pitch line
  halfHeight: 62, // half the height of the mouth
  postColor: '#ffffff',
  netColor: 'rgba(255,255,255,0.55)',
};

export const TEAMS = {
  home: {
    key: 'home',
    name: 'Ember Foxes',
    short: 'FOX',
    shirt: '#ff6b35',
    shirtDark: '#d14e1d',
    trim: '#ffd166',
    sock: '#ffffff',
  },
  away: {
    key: 'away',
    name: 'Azure Waves',
    short: 'WAV',
    shirt: '#2e86de',
    shirtDark: '#1c5ea8',
    trim: '#9fd8ff',
    sock: '#ffffff',
  },
};

// 5-a-side formations: [goalkeeper, defender, defender, midfielder, forward].
// Slots are fractions of the pitch, measured from the team's own goal line.
export const FORMATIONS = {
  home: [
    { x: 0.03, y: 0.50, role: 'goalkeeper' },
    { x: 0.28, y: 0.24, role: 'defender' },
    { x: 0.28, y: 0.76, role: 'defender' },
    { x: 0.55, y: 0.50, role: 'midfielder' },
    { x: 0.78, y: 0.50, role: 'forward' },
  ],
  away: [
    { x: 0.97, y: 0.50, role: 'goalkeeper' },
    { x: 0.72, y: 0.24, role: 'defender' },
    { x: 0.72, y: 0.76, role: 'defender' },
    { x: 0.45, y: 0.50, role: 'midfielder' },
    { x: 0.22, y: 0.50, role: 'forward' },
  ],
};

export const MATCH = {
  durationSeconds: 120,   // a two-minute Golden Hour Cup match
  kickoffCountdown: 1.2,  // seconds of "KICK OFF" before play starts
  goalCelebration: 3.0,   // seconds the GOAL banner stays up
  playerRadius: 13,
  ballRadius: 8,
  numbers: [1, 4, 5, 8, 9], // shirt numbers: GK, DF, DF, MF, FW
  names: {
    home: ['Ash', 'Bram', 'Cinder', 'Dusk', 'Ember'],
    away: ['Marina', 'Tide', 'Coral', 'Reef', 'Surf'],
  },
};

export const TUNING = {
  walkSpeed: 215,        // px/s
  sprintSpeed: 315,      // px/s while sprinting
  accel: 1500,           // px/s^2
  staminaMax: 100,
  staminaDrain: 26,      // per second of sprinting
  staminaRegen: 16,      // per second while not sprinting
  staminaTiredBelow: 25, // below this, sprint is refused
  ballFriction: 1.35,    // exponential damping per second
  ballStopSpeed: 12,
  dribbleOffset: 20,     // ball sits this far ahead of its carrier
  dribbleSpeed: 0.92,    // carrier keeps this fraction of top speed
  passSpeed: 560,
  passLead: 0.35,        // seconds of target motion led by a pass
  shootSpeed: 820,
  shootRise: 0.55,       // seconds the ball looks airborne on a shot
  tackleRange: 24,
  tackleCooldown: 0.9,   // seconds between tackles for one player
  stealChance: 0.55,     // a tackle this close always wins the ball back
  aiShootRange: 300,     // px from goal where the AI starts shooting
  aiShootCooldown: 1.6,
  keeperReach: 90,       // px the keeper roams along the line
  keeperDiveSpeed: 430,
};

export const SUNSET = {
  skyTop: '#2b1a4e',
  skyMid: '#c94b6d',
  skyLow: '#ff9e57',
  sunColor: '#ffd166',
  standBase: '#241a33',
  standRow: '#2e2142',
  floodlight: '#fff7d6',
};
