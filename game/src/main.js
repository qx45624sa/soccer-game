// Sunset Strikers — main.js
// One job: run the match. The state machine (title, kickoff, play, goal,
// full time), the human-controlled Fox, the AI for everyone else, goals and
// the clock, and the staged demo scenes the screenshots are taken from.
// All drawing lives in render.js, all movement in physics.js, all AI in ai.js.

import { VIEW, PITCH, TEAMS, FORMATIONS, MATCH, TUNING } from './config.js';
import { createInput } from './input.js';
import {
  createBall, createPlayer, resetPositions, stepBall, giveBall, kickBall,
  closestPlayer, tryTrapBall, tryTackle, separatePlayers,
} from './physics.js';
import { choosePassTarget, updateOutfieldAI, updateKeeperAI, aiShoot } from './ai.js';
import { createCrowd, exciteCrowd, updateCrowd, createConfetti, updateConfetti } from './crowd.js';
import { drawGame, BUTTONS } from './render.js';
import {
  ensureAudio, setMuted, isMuted, playWhistle, playKick, playPass, playCheer, playGroan, playClick,
} from './audio.js';

const params = new URLSearchParams(window.location.search);
const scene = params.get('scene');

function createPlayers() {
  const players = [];
  for (const team of ['home', 'away']) {
    FORMATIONS[team].forEach((slot, i) => players.push(createPlayer(team, i, slot)));
  }
  return players;
}

function createState() {
  const players = createPlayers();
  return {
    players,
    ball: createBall(),
    crowd: createCrowd(),
    confetti: [],
    score: { home: 0, away: 0 },
    clock: MATCH.durationSeconds,
    phase: 'title',
    phaseTimer: 0,
    banner: null,
    controlled: null,
    time: 0,
    frozen: false,
    pressedButton: null,
    muted: false,
    winnerText: '',
    winnerColor: '#ffffff',
    scorerName: '',
  };
}

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const state = createState();

function goalCenterY() {
  return PITCH.y + PITCH.height / 2;
}

function showBanner(text, sub, color, holdSeconds) {
  state.banner = { text, sub, color, t: 0, hold: holdSeconds };
}

function resetForKickoff(kickingOff) {
  resetPositions(state.players, state.ball);
  const cx = PITCH.x + PITCH.width / 2;
  const cy = goalCenterY();
  // The kicking team attacks to the right (home) or left (away).
  const dir = kickingOff === 'home' ? 1 : -1;
  const kicker = state.players.find((p) => p.team === kickingOff && p.role === 'forward');
  const mate = state.players.find((p) => p.team === kickingOff && p.role === 'midfielder');
  if (kicker && mate) {
    kicker.x = cx - dir * 34;
    kicker.y = cy;
    mate.x = cx - dir * 84;
    mate.y = cy + 40;
  }
  // The other side waits outside the centre circle, on its own half.
  const other = kickingOff === 'home' ? 'away' : 'home';
  const ofw = state.players.find((p) => p.team === other && p.role === 'forward');
  const omf = state.players.find((p) => p.team === other && p.role === 'midfielder');
  if (ofw) { ofw.x = cx + dir * 130; ofw.y = cy - 30; }
  if (omf) { omf.x = cx + dir * 175; omf.y = cy + 55; }
  state.controlled = kicker ?? null;
  if (kicker) kicker.controlled = true;
  state.phase = 'kickoff';
  state.phaseTimer = MATCH.kickoffCountdown;
  showBanner('KICK OFF', 'Ember Foxes vs Azure Waves', '#ffd166', MATCH.kickoffCountdown);
}

function startMatch() {
  ensureAudio();
  state.score = { home: 0, away: 0 };
  state.clock = MATCH.durationSeconds;
  state.confetti = [];
  state.winnerText = '';
  resetForKickoff('home');
  playWhistle();
}

function onGoal(scoringTeam) {
  const team = TEAMS[scoringTeam];
  state.score[scoringTeam] += 1;
  const scorer = state.ball.lastTouch;
  state.scorerName = scorer ? MATCH.names[scorer.team][scorer.index] : team.name;
  state.phase = 'goal';
  state.phaseTimer = MATCH.goalCelebration;
  state.banner = { text: 'GOAL!', sub: `${team.name} — ${state.scorerName} scores!`, color: team.shirt, t: 0, hold: MATCH.goalCelebration };
  state.confetti = createConfetti(
    scoringTeam === 'home' ? PITCH.x + PITCH.width - 40 : PITCH.x + 40,
    goalCenterY(),
    [team.shirt, team.trim, '#ffffff', '#ffd166'],
  );
  exciteCrowd(state.crowd);
  playCheer();
  if (state.ball.carrier) state.ball.carrier = null;
}

function endMatch() {
  state.phase = 'fulltime';
  state.phaseTimer = 0;
  state.banner = null;
  const { home, away } = state.score;
  if (home > away) {
    state.winnerText = 'Ember Foxes win the Golden Hour Cup!';
    state.winnerColor = TEAMS.home.shirt;
  } else if (away > home) {
    state.winnerText = 'Azure Waves win the Golden Hour Cup!';
    state.winnerColor = TEAMS.away.shirt;
  } else {
    state.winnerText = 'A sunset draw — honours even.';
    state.winnerColor = '#ffffff';
  }
  playWhistle(true);
}

function pickControlled() {
  const ball = state.ball;
  if (ball.carrier && ball.carrier.team === 'home') {
    state.controlled = ball.carrier;
  } else {
    const nearest = closestPlayer(state.players, 'home', ball.x, ball.y);
    state.controlled = nearest && nearest.role !== 'goalkeeper' ? nearest : null;
  }
  for (const p of state.players) p.controlled = p === state.controlled;
}

function doPass(targetPoint) {
  const carrier = state.ball.carrier;
  if (!carrier || carrier.team !== 'home' || carrier !== state.controlled) return;
  if (targetPoint) {
    kickBall(state.ball, targetPoint.x, targetPoint.y, TUNING.passSpeed, 0, carrier);
  } else {
    const target = choosePassTarget(state.players, carrier);
    if (target) {
      const leadX = target.x + (target.vx || 0) * TUNING.passLead;
      const leadY = target.y + (target.vy || 0) * TUNING.passLead;
      kickBall(state.ball, leadX, leadY, TUNING.passSpeed, 0, carrier);
    } else {
      kickBall(state.ball, carrier.x + carrier.facing * 300, carrier.y, TUNING.passSpeed, 0, carrier);
    }
  }
  state.ball.lastTouch = carrier;
  playPass();
}

function doShoot() {
  const carrier = state.ball.carrier;
  if (!carrier || carrier.team !== 'home' || carrier !== state.controlled) return;
  const gx = PITCH.x + PITCH.width;
  let aimY = goalCenterY() + (Math.random() * 2 - 1) * 30;
  if (input.pointer.inside) {
    aimY = Math.max(goalCenterY() - 52, Math.min(goalCenterY() + 52, input.pointer.y));
  }
  kickBall(state.ball, gx, aimY, TUNING.shootSpeed, TUNING.shootRise, carrier);
  state.ball.lastTouch = carrier;
  playKick(true);
}

function updateHuman(dt) {
  pickControlled();
  const controlled = state.controlled;
  if (!controlled) return;
  const move = input.moveVector();
  stepHumanPlayer(controlled, move, input.isSprinting(), dt);
  if (input.wasPressed('pass')) doPass(null);
  if (input.wasPressed('shoot')) doShoot();
  const click = input.takeClick();
  if (click) {
    const button = BUTTONS.find((b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h);
    if (button) {
      state.pressedButton = button.id;
      if (button.id === 'pass') doPass(null);
      if (button.id === 'shoot') doShoot();
      if (button.id === 'sprint') input.pressButton('sprint');
      playClick();
    } else if (state.phase === 'play') {
      if (click.shoot) doShoot();
      else doPass({ x: click.x, y: click.y });
    }
  }
}

function stepHumanPlayer(player, move, sprint, dt) {
  // The human moves directly: aim one step ahead and apply the same
  // sprint/stamina rules the AI movement helper uses.
  const tx = player.x + move.x * 80;
  const ty = player.y + move.y * 80;
  if (move.x === 0 && move.y === 0) {
    player.vx *= Math.max(0, 1 - 8 * dt);
    player.vy *= Math.max(0, 1 - 8 * dt);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.speed = Math.hypot(player.vx, player.vy);
    return;
  }
  // Inline the shared movement so the human feels direct, not queued.
  const wantSprint = sprint && player.stamina > TUNING.staminaTiredBelow && !player.tired;
  if (wantSprint) {
    player.stamina = Math.max(0, player.stamina - TUNING.staminaDrain * dt);
    if (player.stamina <= 0) player.tired = true;
  } else {
    player.stamina = Math.min(TUNING.staminaMax, player.stamina + TUNING.staminaRegen * dt);
    if (player.stamina > TUNING.staminaTiredBelow + 15) player.tired = false;
  }
  const top = wantSprint ? TUNING.sprintSpeed : TUNING.walkSpeed;
  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy) || 1;
  player.vx = (dx / d) * top;
  player.vy = (dy / d) * top;
  player.x += (dx / d) * top * dt;
  player.y += (dy / d) * top * dt;
  if (Math.abs(dx) > 0.15) player.facing = dx > 0 ? 1 : -1;
  player.speed = top;
  player.x = Math.max(PITCH.x - 20, Math.min(PITCH.x + PITCH.width + 20, player.x));
  player.y = Math.max(PITCH.y + 13, Math.min(PITCH.y + PITCH.height - 13, player.y));
}

function updateAI(dt) {
  for (const p of state.players) {
    if (p === state.controlled) continue;
    if (p.role === 'goalkeeper') updateKeeperAI(p, state.players, state.ball, dt);
    else updateOutfieldAI(p, state.players, state.ball, dt);
  }
  // The keeper of the human side is AI too, and so is everyone on the title screen.
}

function updatePlay(dt) {
  state.clock -= dt;
  updateHuman(dt);
  updateAI(dt);
  for (const p of state.players) {
    p.tackleTimer = Math.max(0, p.tackleTimer - dt);
    p.shootTimer = Math.max(0, p.shootTimer - dt);
  }
  // AI tackles by the defending side are attempted inside updateOutfieldAI;
  // the human side's nearest defender also presses when the Waves have it.
  if (state.ball.carrier && state.ball.carrier.team === 'away') {
    const hunter = closestPlayer(state.players, 'home', state.ball.carrier.x, state.ball.carrier.y);
    if (hunter && hunter !== state.controlled && hunter.role !== 'goalkeeper') tryTackle(hunter, state.ball, dt);
  }
  tryTrapBall(state.ball, state.players);
  const result = stepBall(state.ball, state.players, dt);
  if (result === 'goal-home') onGoal('home');
  else if (result === 'goal-away') onGoal('away');
  else if (result === 'post') playGroan();
  if (state.phase === 'play' && state.clock <= 0) {
    state.clock = 0;
    endMatch();
  }
}

function update(dt) {
  state.time += dt;
  updateCrowd(state.crowd, dt);
  if (state.confetti.length > 0) state.confetti = updateConfetti(state.confetti, dt);
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.hold) state.banner = null;
  }
  switch (state.phase) {
    case 'title': {
      // Attract mode: both sides play themselves behind the title.
      state.controlled = null;
      for (const p of state.players) {
        if (p.role === 'goalkeeper') updateKeeperAI(p, state.players, state.ball, dt);
        else updateOutfieldAI(p, state.players, state.ball, dt);
      }
      tryTrapBall(state.ball, state.players);
      const result = stepBall(state.ball, state.players, dt);
      if (result === 'goal-home' || result === 'goal-away') resetPositions(state.players, state.ball);
      break;
    }
    case 'kickoff': {
      state.phaseTimer -= dt;
      if (state.phaseTimer <= 0) {
        state.phase = 'play';
        state.banner = null;
        playWhistle();
      }
      break;
    }
    case 'play':
      updatePlay(dt);
      break;
    case 'goal': {
      state.phaseTimer -= dt;
      // Players jog back while the crowd celebrates.
      for (const p of state.players) {
        if (p.role !== 'goalkeeper') {
          const t = { x: p.homeX, y: p.homeY };
          const dx = t.x - p.x;
          const dy = t.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 4) {
            p.x += (dx / d) * 90 * dt;
            p.y += (dy / d) * 90 * dt;
          }
        }
      }
      if (state.phaseTimer <= 0) resetForKickoff(state.score.home >= state.score.away ? 'away' : 'home');
      break;
    }
    case 'fulltime':
      break;
    default:
      break;
  }
  separatePlayers(state.players);
  input.endFrame();
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!state.frozen) update(dt);
  drawGame(ctx, state);
  requestAnimationFrame(frame);
}

// Global keys and mouse that are not per-frame actions.
window.addEventListener('keydown', (event) => {
  if (event.code === 'KeyM') {
    state.muted = !isMuted();
    setMuted(state.muted);
  }
  if (event.code === 'Enter' || event.code === 'NumpadEnter') {
    if (state.phase === 'title') {
      ensureAudio();
      playClick();
      startMatch();
    }
  }
  if (event.code === 'KeyP' || event.code === 'Escape') {
    if (state.phase === 'play') {
      state.phase = 'paused';
      playClick();
    } else if (state.phase === 'paused') {
      state.phase = 'play';
      playClick();
    }
  }
  if (event.code === 'KeyR') {
    if (state.phase !== 'title') {
      ensureAudio();
      startMatch();
    }
  }
});
canvas.addEventListener('pointerup', () => {
  state.pressedButton = null;
  input.releaseButton();
});
canvas.addEventListener('pointerdown', () => {
  ensureAudio();
  if (state.phase === 'title') startMatch();
  else if (state.phase === 'fulltime') startMatch();
});

// ---- Staged demo scenes for the screenshots (same render code, real states) ----
function setupScene(name) {
  startMatch();
  state.muted = true;
  setMuted(true);
  if (name === 'kickoff') {
    state.clock = MATCH.durationSeconds;
    state.phase = 'kickoff';
    state.phaseTimer = 0.5;
    showBanner('KICK OFF', 'Ember Foxes vs Azure Waves', '#ffd166', 1.2);
    state.banner.t = 0.55;
    stepFrames(10);
  } else if (name === 'attack') {
    state.phase = 'play';
    state.banner = null;
    state.clock = 74;
    const byId = (team, role) => state.players.find((p) => p.team === team && p.role === role);
    const fw = byId('home', 'forward');
    const mf = byId('home', 'midfielder');
    const df1 = byId('away', 'defender');
    const gk = byId('away', 'goalkeeper');
    fw.x = 950; fw.y = 330;
    mf.x = 810; mf.y = 430;
    mf.facing = 1;
    if (df1) { df1.x = 1005; df1.y = 265; }
    const df2 = state.players.find((p) => p.team === 'away' && p.index === 2);
    if (df2) { df2.x = 1015; df2.y = 425; }
    // The Waves' midfield and forward drop back to cover, clear of the Foxes.
    const amf = byId('away', 'midfielder');
    const afw = byId('away', 'forward');
    if (amf) { amf.x = 690; amf.y = 290; }
    if (afw) { afw.x = 600; afw.y = 470; }
    if (gk) { gk.x = PITCH.x + PITCH.width - 26; gk.y = goalCenterY() + 18; }
    giveBall(state.ball, fw);
    // The carried ball rides just ahead of its carrier; place it there now
    // so the staged frame shows it at the forward's feet, not the centre spot.
    state.ball.x = fw.x + TUNING.dribbleOffset;
    state.ball.y = fw.y;
    state.controlled = fw;
    fw.controlled = true;
    stepFrames(18);
  } else if (name === 'goal') {
    state.phase = 'goal';
    state.phaseTimer = 2.2;
    state.clock = 48;
    state.score = { home: 1, away: 0 };
    state.ball.x = PITCH.x + PITCH.width + 12;
    state.ball.y = goalCenterY() - 12;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.carrier = null;
    state.ball.trail.length = 0;
    state.banner = { text: 'GOAL!', sub: 'Ember Foxes — Dusk scores!', color: TEAMS.home.shirt, t: 0.8, hold: 3 };
    state.confetti = createConfetti(PITCH.x + PITCH.width - 40, goalCenterY(), [TEAMS.home.shirt, TEAMS.home.trim, '#ffffff', '#ffd166']);
    exciteCrowd(state.crowd);
    stepFrames(42);
  } else if (name === 'fulltime') {
    state.phase = 'fulltime';
    state.clock = 0;
    state.score = { home: 2, away: 1 };
    state.winnerText = 'Ember Foxes win the Golden Hour Cup!';
    state.winnerColor = TEAMS.home.shirt;
    state.banner = null;
    stepFrames(6);
  }
  state.frozen = true;
  drawGame(ctx, state);
}

function stepFrames(n) {
  for (let i = 0; i < n; i++) {
    state.time += 1 / 60;
    updateCrowd(state.crowd, 1 / 60);
    if (state.confetti.length > 0) state.confetti = updateConfetti(state.confetti, 1 / 60);
    if (state.banner) state.banner.t += 1 / 60;
    if (state.phase === 'goal') {
      for (const p of state.players) {
        if (p.role !== 'goalkeeper') {
          const dx = p.homeX - p.x;
          const dy = p.homeY - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 4) {
            p.x += (dx / d) * 90 * (1 / 60);
            p.y += (dy / d) * 90 * (1 / 60);
          }
        }
      }
    }
  }
}

// Test hooks for the local play-test (not part of the game itself).
window.__sunset = {
  state,
  startMatch,
  onGoal,
  setClock(seconds) { state.clock = seconds; },
  phase() { return state.phase; },
};

if (scene) {
  setupScene(scene);
} else {
  requestAnimationFrame(frame);
}
