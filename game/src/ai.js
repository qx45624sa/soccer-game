// Sunset Strikers — ai.js
// One job: decide where every player who is not under human control runs,
// and when the AI shoots, passes or tackles. The human side's teammates hold
// a shape and offer for a pass; the Azure Waves press, mark and shoot; both
// goalkeepers guard their line and dive at shots.

import { PITCH, TUNING } from './config.js';
import { clamp, closestPlayer, distance, kickBall, movePlayerToward, tryTackle } from './physics.js';

function goalX(team) {
  return team === 'home' ? PITCH.x : PITCH.x + PITCH.width;
}

function attackX(team) {
  return team === 'home' ? PITCH.x + PITCH.width : PITCH.x;
}

function goalCenterY() {
  return PITCH.y + PITCH.height / 2;
}

/** Where a player stands when the ball is elsewhere: home slot, pulled toward the ball. */
export function formationTarget(player, ball, teamHasBall) {
  const pull = teamHasBall ? 0.42 : 0.3;
  const bx = clamp(ball.x, PITCH.x, PITCH.x + PITCH.width);
  const by = clamp(ball.y, PITCH.y, PITCH.y + PITCH.height);
  const tx = player.homeX + (bx - player.homeX) * pull * 0.55;
  const ty = player.homeY + (by - player.homeY) * pull;
  return { x: tx, y: ty };
}

/** A pass target: the teammate furthest upfield who is not marked tight. */
export function choosePassTarget(players, passer) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of players) {
    if (mate.team !== passer.team || mate === passer || mate.role === 'goalkeeper') continue;
    const forward = passer.team === 'home' ? mate.x - passer.x : passer.x - mate.x;
    const open = nearestOpponentDistance(players, mate);
    const score = forward * 1.4 + open * 0.8 - Math.hypot(mate.x - passer.x, mate.y - passer.y) * 0.25;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return best;
}

function nearestOpponentDistance(players, player) {
  let best = Infinity;
  for (const p of players) {
    if (p.team === player.team) continue;
    best = Math.min(best, distance(p, player));
  }
  return best;
}

/** The AI shoots when it is in range and the lane is roughly open. */
export function aiShoot(ball, shooter, players, dt) {
  shooter.shootTimer = Math.max(0, shooter.shootTimer - dt);
  if (shooter.shootTimer > 0) return false;
  const gx = attackX(shooter.team);
  const distToGoal = Math.hypot(gx - ball.x, goalCenterY() - ball.y);
  if (distToGoal > TUNING.aiShootRange) return false;
  // Do not shoot through a crowd: wait for a lane or a better angle.
  const laneBlocked = players.some(
    (p) => p.team !== shooter.team && p.role !== 'goalkeeper'
      && Math.abs(p.y - ball.y) < 46
      && ((shooter.team === 'home' && p.x > ball.x && p.x < gx)
        || (shooter.team === 'away' && p.x < ball.x && p.x > gx)),
  );
  if (laneBlocked && Math.random() < 0.6) return false;
  const spread = 34;
  const aimY = goalCenterY() + (Math.random() * 2 - 1) * spread;
  kickBall(ball, gx, aimY, TUNING.shootSpeed * (0.9 + Math.random() * 0.15), TUNING.shootRise, shooter);
  ball.lastTouch = shooter;
  shooter.shootTimer = TUNING.aiShootCooldown;
  return true;
}

/** One AI frame for a single outfield player. */
export function updateOutfieldAI(player, players, ball, dt) {
  const carrier = ball.carrier;
  const myBall = carrier && carrier.team === player.team;
  const theirBall = carrier && carrier.team !== player.team;
  const loose = !carrier;

  if (player.role === 'goalkeeper') return; // keepers are handled separately

  if (carrier === player) {
    // I have the ball: dribble upfield, pass if pressed, shoot if in range.
    // A fresh carrier dribbles first; only once the hold runs out does
    // pressure force a pass, so attacks move instead of ping-ponging.
    player.decideTimer = Math.max(0, (player.decideTimer || 0) - dt);
    const pressed = nearestOpponentDistance(players, player) < 52;
    if (pressed && player.decideTimer <= 0) {
      const target = choosePassTarget(players, player);
      if (target) {
        const leadX = target.x + (target.vx || 0) * TUNING.passLead;
        const leadY = target.y + (target.vy || 0) * TUNING.passLead;
        kickBall(ball, leadX, leadY, TUNING.passSpeed, 0, player);
        ball.lastTouch = player;
        return;
      }
    }
    if (aiShoot(ball, player, players, dt)) return;
    const gx = attackX(player.team);
    const gy = goalCenterY() + (player.y < goalCenterY() ? -40 : 40);
    const targetX = player.x + (gx - player.x) * 0.35;
    const targetY = clamp(player.y + (gy - player.y) * 0.2, PITCH.y + 30, PITCH.y + PITCH.height - 30);
    movePlayerToward(player, targetX, targetY, dt, false);
    return;
  }

  if (myBall || loose) {
    // Support the carrier: the nearest outfielder hunts the loose ball,
    // the rest hold a shape and offer for a pass.
    const hunter = closestPlayer(players, player.team, ball.x, ball.y);
    if (hunter === player) {
      movePlayerToward(player, ball.x, ball.y, dt, true);
    } else {
      const t = formationTarget(player, ball, true);
      movePlayerToward(player, t.x, t.y, dt, false);
    }
    return;
  }

  if (theirBall) {
    // Press: the nearest outfielder closes the carrier down, the rest drop
    // into a compact shape between the ball and their own goal.
    const hunter = closestPlayer(players, player.team, carrier.x, carrier.y);
    if (hunter === player) {
      movePlayerToward(player, carrier.x, carrier.y, dt, true);
      tryTackle(player, ball, dt);
    } else {
      const t = formationTarget(player, ball, false);
      const gx = goalX(player.team);
      const dropX = t.x + (gx - t.x) * 0.25;
      movePlayerToward(player, dropX, t.y, dt, false);
    }
  }
}

/** Goalkeeper: shuffle along the line tracking the ball, dive at fast shots. */
export function updateKeeperAI(keeper, players, ball, dt) {
  const gx = goalX(keeper.team);
  const cy = goalCenterY();
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const comingAtMe =
    !ball.carrier && ballSpeed > 420
    && ((keeper.team === 'home' && ball.vx < 0 && ball.x < PITCH.x + 260)
      || (keeper.team === 'away' && ball.vx > 0 && ball.x > PITCH.x + PITCH.width - 260));

  if (keeper.diveTimer > 0) {
    keeper.diveTimer -= dt;
    keeper.x += keeper.diveX * dt;
    keeper.y += keeper.diveY * dt;
    keeper.x = clamp(keeper.x, PITCH.x - 20, PITCH.x + PITCH.width + 20);
    keeper.y = clamp(keeper.y, PITCH.y + 16, PITCH.y + PITCH.height - 16);
    return;
  }

  if (comingAtMe) {
    // Dive at where the ball will cross the line.
    const timeToLine = Math.abs((gx - ball.x) / (ball.vx || 1));
    const meetY = clamp(ball.y + ball.vy * timeToLine, cy - 70, cy + 70);
    keeper.diveTimer = 0.45;
    keeper.diveX = (gx - keeper.x) * 2.2;
    keeper.diveY = (meetY - keeper.y) * 4.5;
    const len = Math.hypot(keeper.diveX, keeper.diveY) || 1;
    keeper.diveX = (keeper.diveX / len) * TUNING.keeperDiveSpeed;
    keeper.diveY = (keeper.diveY / len) * TUNING.keeperDiveSpeed;
    return;
  }

  // Shuffle: stay a step off the line, tracking the ball's height.
  const trackY = cy + (ball.y - cy) * 0.45;
  const homeX = keeper.team === 'home' ? PITCH.x + 26 : PITCH.x + PITCH.width - 26;
  const targetY = clamp(trackY, cy - TUNING.keeperReach, cy + TUNING.keeperReach);
  const ballClose = distance(keeper, ball) < 90;
  if (ballClose && !ball.carrier) {
    movePlayerToward(keeper, ball.x, ball.y, dt, false);
  } else {
    movePlayerToward(keeper, homeX, targetY, dt, false);
  }
}
