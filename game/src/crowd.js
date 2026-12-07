// Sunset Strikers — crowd.js
// One job: the stadium crowd. A deterministic field of coloured dots in the
// stands around the pitch, waving flags, that jumps and cheers when a goal
// goes in and settles again after. Deterministic on purpose: the same seed
// always builds the same crowd, so replays and screenshots match.

import { VIEW, PITCH } from './config.js';

/** A tiny deterministic PRNG (mulberry32) so the crowd never changes run to run. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CROWD_SHIRTS = [
  '#ff6b35', '#ffd166', '#2e86de', '#9fd8ff', '#f4f7ee',
  '#e94f64', '#7bc96f', '#c77dff', '#ffafcc', '#ffe066',
];

export function createCrowd() {
  const random = mulberry32(20261207);
  const fans = [];
  const rows = (x0, x1, y0, y1, stepX, stepY) => {
    for (let y = y0; y <= y1; y += stepY) {
      for (let x = x0; x <= x1; x += stepX) {
        if (random() < 0.14) continue; // a few empty seats
        fans.push({
          x: x + (random() - 0.5) * 6,
          y: y + (random() - 0.5) * 4,
          color: CROWD_SHIRTS[Math.floor(random() * CROWD_SHIRTS.length)],
          phase: random() * Math.PI * 2,
          speed: 5 + random() * 4,
          flag: random() < 0.06,
          flagColor: random() < 0.5 ? '#ff6b35' : '#2e86de',
        });
      }
    }
  };
  // Top and bottom stands, and the two end stands.
  rows(PITCH.x - 40, PITCH.x + PITCH.width + 40, 14, 82, 15, 17);
  rows(PITCH.x - 40, PITCH.x + PITCH.width + 40, PITCH.y + PITCH.height + 12, VIEW.height - 12, 15, 17);
  rows(10, 48, PITCH.y + 10, PITCH.y + PITCH.height - 10, 15, 17);
  rows(VIEW.width - 48, VIEW.width - 10, PITCH.y + 10, PITCH.y + PITCH.height - 10, 15, 17);
  return { fans, excitement: 0 };
}

/** Call on a goal: the crowd erupts, then calms over a few seconds. */
export function exciteCrowd(crowd) {
  crowd.excitement = 1;
}

export function updateCrowd(crowd, dt) {
  crowd.excitement = Math.max(0, crowd.excitement - dt * 0.28);
}

/** Confetti pieces thrown on a goal, in the scoring team's colours. */
export function createConfetti(x, y, colors, count = 160) {
  const random = mulberry32(777);
  const pieces = [];
  for (let i = 0; i < count; i++) {
    const angle = random() * Math.PI * 2;
    const speed = 120 + random() * 320;
    pieces.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 140,
      size: 4 + random() * 5,
      color: colors[Math.floor(random() * colors.length)],
      spin: (random() - 0.5) * 12,
      rotation: random() * Math.PI,
      life: 1.6 + random() * 1.2,
    });
  }
  return pieces;
}

export function updateConfetti(pieces, dt) {
  for (const p of pieces) {
    p.vy += 420 * dt;
    p.vx *= 1 - 0.6 * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rotation += p.spin * dt;
    p.life -= dt;
  }
  return pieces.filter((p) => p.life > 0 && p.y < VIEW.height + 20);
}
