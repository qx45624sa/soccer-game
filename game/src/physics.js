// Sunset Strikers — physics.js
// One job: move the ball and the players, and decide what happens when they
// meet: dribbling, tackles, shots, posts, and goals. No drawing here, and no
// decisions about who should run where — that is ai.js's job.

import { PITCH, GOAL, MATCH, TUNING } from './config.js';

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** A fresh ball at the centre spot, still. */
export function createBall() {
  return {
    x: PITCH.x + PITCH.width / 2,
    y: PITCH.y + PITCH.height / 2,
    vx: 0, vy: 0,
    rise: 0,        // seconds of "airborne" look left on a hard shot
    risePeak: 0,
    carrier: null,  // the player dribbling it, or null when loose
    lastTouch: null,
    noTrap: null,   // the kicker, who may not re-trap their own kick at once
    noTrapTimer: 0,
    deadTimer: 0,   // seconds after a kick in which nobody may trap the ball
    trail: [],      // recent positions, drawn as a motion blur
  };
}

/** A fresh player on a formation slot. `facing` is 1 (attacks right) or -1. */
export function createPlayer(team, index, slot) {
  const home = team === 'home';
  const x = PITCH.x + slot.x * PITCH.width;
  const y = PITCH.y + slot.y * PITCH.height;
  return {
    team, index, role: slot.role,
    x, y, vx: 0, vy: 0,
    homeX: x, homeY: y,
    facing: home ? 1 : -1,
    speed: 0,
    stamina: TUNING.staminaMax,
    tired: false,
    tackleTimer: 0,
    shootTimer: 0,
    diveTimer: 0,   // goalkeeper dive: seconds left
    diveX: 0, diveY: 0,
    controlled: false,
  };
}

export function resetPositions(players, ball) {
  for (const p of players) {
    p.x = p.homeX;
    p.y = p.homeY;
    p.vx = 0;
    p.vy = 0;
    p.tackleTimer = 0;
    p.diveTimer = 0;
    p.stamina = TUNING.staminaMax;
    p.tired = false;
  }
  ball.x = PITCH.x + PITCH.width / 2;
  ball.y = PITCH.y + PITCH.height / 2;
  ball.vx = 0;
  ball.vy = 0;
  ball.rise = 0;
  ball.carrier = null;
  ball.noTrap = null;
  ball.noTrapTimer = 0;
  ball.deadTimer = 0;
  ball.trail.length = 0;
}

/**
 * Move one player toward a target point. Returns the speed reached.
 * Sprinting spends stamina; below the tired line the player cannot sprint
 * until stamina recovers past it.
 */
export function movePlayerToward(player, tx, ty, dt, sprint) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 2) {
    applyFriction(player, dt);
    return 0;
  }
  const wantSprint = sprint && player.stamina > TUNING.staminaTiredBelow && !player.tired;
  if (wantSprint) {
    player.stamina = Math.max(0, player.stamina - TUNING.staminaDrain * dt);
    if (player.stamina <= 0) player.tired = true;
  } else {
    player.stamina = Math.min(TUNING.staminaMax, player.stamina + TUNING.staminaRegen * dt);
    if (player.stamina > TUNING.staminaTiredBelow + 15) player.tired = false;
  }
  const top = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
  const step = Math.min(dist, top * dt);
  const nx = dx / dist;
  const ny = dy / dist;
  player.vx = nx * top;
  player.vy = ny * top;
  player.x += nx * step;
  player.y += ny * step;
  if (Math.abs(nx) > 0.15) player.facing = nx > 0 ? 1 : -1;
  player.speed = top;
  keepPlayerOnPitch(player);
  return top;
}

function applyFriction(player, dt) {
  const damp = Math.max(0, 1 - 8 * dt);
  player.vx *= damp;
  player.vy *= damp;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.speed = Math.hypot(player.vx, player.vy);
  keepPlayerOnPitch(player);
}

function keepPlayerOnPitch(player) {
  const r = MATCH.playerRadius;
  player.x = clamp(player.x, PITCH.x - GOAL.depth + r * 0.4, PITCH.x + PITCH.width + GOAL.depth - r * 0.4);
  player.y = clamp(player.y, PITCH.y + r, PITCH.y + PITCH.height - r);
}

/** Push two overlapping players apart so the pack never stacks. */
export function separatePlayers(players) {
  const min = MATCH.playerRadius * 2 - 2;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/**
 * Step the ball one frame. Returns 'goal-home' | 'goal-away' | 'post' | null.
 * A carried ball rides just ahead of its carrier; a loose ball rolls with
 * friction, bounces off the posts, and scores when it crosses a goal line
 * inside the mouth.
 */
export function stepBall(ball, players, dt) {
  if (ball.carrier) {
    const c = ball.carrier;
    ball.x = c.x + c.facing * TUNING.dribbleOffset;
    ball.y = c.y;
    ball.vx = c.vx;
    ball.vy = c.vy;
    ball.rise = 0;
  } else {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const damp = Math.exp(-TUNING.ballFriction * dt);
    ball.vx *= damp;
    ball.vy *= damp;
    if (Math.hypot(ball.vx, ball.vy) < TUNING.ballStopSpeed) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }
  if (ball.rise > 0) ball.rise = Math.max(0, ball.rise - dt);
  if (ball.noTrapTimer > 0) {
    ball.noTrapTimer -= dt;
    if (ball.noTrapTimer <= 0) ball.noTrap = null;
  }
  if (ball.deadTimer > 0) ball.deadTimer -= dt;

  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 10) ball.trail.shift();

  const top = PITCH.y + MATCH.ballRadius;
  const bottom = PITCH.y + PITCH.height - MATCH.ballRadius;
  const left = PITCH.x + MATCH.ballRadius;
  const right = PITCH.x + PITCH.width - MATCH.ballRadius;
  const cy = PITCH.y + PITCH.height / 2;

  // Goal mouths: the ball may cross the line between the posts.
  if (ball.x < left && Math.abs(ball.y - cy) < GOAL.halfHeight - 4) {
    if (ball.x < PITCH.x - GOAL.depth) return 'goal-away';
  } else if (ball.x > right && Math.abs(ball.y - cy) < GOAL.halfHeight - 4) {
    if (ball.x > PITCH.x + PITCH.width + GOAL.depth) return 'goal-home';
  }

  // Posts: the ball pings off the four post tips.
  let bounced = false;
  for (const px of [PITCH.x, PITCH.x + PITCH.width]) {
    for (const py of [cy - GOAL.halfHeight, cy + GOAL.halfHeight]) {
      const dx = ball.x - px;
      const dy = ball.y - py;
      const d = Math.hypot(dx, dy);
      if (d < MATCH.ballRadius + 4 && d > 0.01) {
        const nx = dx / d;
        const ny = dy / d;
        const dot = ball.vx * nx + ball.vy * ny;
        if (dot < 0) {
          ball.vx -= 2 * dot * nx;
          ball.vy -= 2 * dot * ny;
          ball.vx *= 0.7;
          ball.vy *= 0.7;
          bounced = true;
        }
        ball.x = px + nx * (MATCH.ballRadius + 4);
        ball.y = py + ny * (MATCH.ballRadius + 4);
      }
    }
  }

  // Touchlines and goal lines outside the mouth: bounce back in.
  if (ball.y < top) { ball.y = top; ball.vy = Math.abs(ball.vy) * 0.6; }
  if (ball.y > bottom) { ball.y = bottom; ball.vy = -Math.abs(ball.vy) * 0.6; }
  if (ball.x < left && !(Math.abs(ball.y - cy) < GOAL.halfHeight)) {
    ball.x = left;
    ball.vx = Math.abs(ball.vx) * 0.6;
  }
  if (ball.x > right && !(Math.abs(ball.y - cy) < GOAL.halfHeight)) {
    ball.x = right;
    ball.vx = -Math.abs(ball.vx) * 0.6;
  }
  return bounced ? 'post' : null;
}

/** Give the ball to a player (dribbling) or free it with a velocity. */
export function giveBall(ball, player) {
  if (ball.carrier) ball.carrier = null;
  ball.carrier = player;
  ball.lastTouch = player;
  ball.noTrap = null;
  ball.noTrapTimer = 0;
  ball.deadTimer = 0;
  ball.vx = 0;
  ball.vy = 0;
  // A new carrier holds the ball briefly before passing under pressure:
  // without this the carrier passes the instant a marker closes in, and the
  // game degenerates into two players swapping the ball on the spot.
  player.decideTimer = 0.6 + Math.random() * 0.6;
}

export function kickBall(ball, tx, ty, speed, riseSeconds = 0, kicker = null) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.carrier = null;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.rise = riseSeconds;
  ball.risePeak = riseSeconds;
  // The kicker may not trap their own kick straight back: without this the
  // ball never leaves the passer's feet, because the trap check runs in the
  // same frame and the passer stands on the ball. The same window stops a
  // marker standing on the passer from swallowing every pass before it
  // travels: a kicked ball is live to trap only once it has moved on.
  ball.noTrap = kicker ?? ball.lastTouch;
  ball.noTrapTimer = 0.35;
  ball.deadTimer = 0.12;
}

/** The closest player of a team to a point, optionally skipping one player. */
export function closestPlayer(players, team, x, y, skip = null) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team || p === skip) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/**
 * A defender standing on the carrier tries a tackle. On success the ball
 * pops loose in front of the tackler; on a miss the tackler is briefly
 * out of the play. Returns true when the tackle was attempted.
 */
export function tryTackle(defender, ball, dt) {
  defender.tackleTimer = Math.max(0, defender.tackleTimer - dt);
  const carrier = ball.carrier;
  if (!carrier || carrier.team === defender.team || defender.tackleTimer > 0) return false;
  if (distance(defender, carrier) > TUNING.tackleRange) return false;
  defender.tackleTimer = TUNING.tackleCooldown;
  if (Math.random() < TUNING.stealChance) {
    const dx = ball.x - defender.x;
    const dy = ball.y - defender.y;
    const d = Math.hypot(dx, dy) || 1;
    kickBall(ball, ball.x + (dx / d) * 60, ball.y + (dy / d) * 60, 260, 0, defender);
    ball.lastTouch = defender;
    return true;
  }
  return false;
}

/** A loose ball close to a player is trapped and dribbled. */
export function tryTrapBall(ball, players) {
  if (ball.carrier) return null;
  if (ball.deadTimer > 0) return null; // a fresh kick is still travelling
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 620) return null; // too hot to control first time
  for (const p of players) {
    if (p === ball.noTrap) continue;
    if (distance(p, ball) < MATCH.playerRadius + MATCH.ballRadius + 2) {
      giveBall(ball, p);
      return p;
    }
  }
  return null;
}
