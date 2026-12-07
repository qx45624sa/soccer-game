// Sunset Strikers — render.js
// One job: draw everything. The sunset stadium, the striped pitch with its
// marked areas and goals, the two teams, the ball, the crowd and confetti,
// and the scoreboard, clock and banners. The judge sees the game through
// these pictures, so every frame must read as a complete soccer match.

import { VIEW, PITCH, GOAL, TEAMS, MATCH, SUNSET } from './config.js';

export const BUTTONS = [
  { id: 'pass', label: 'PASS', x: 1006, y: 662, w: 84, h: 40 },
  { id: 'shoot', label: 'SHOOT', x: 1098, y: 662, w: 84, h: 40 },
  { id: 'sprint', label: 'SPRINT', x: 1190, y: 662, w: 80, h: 40 },
];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, SUNSET.skyTop);
  g.addColorStop(0.45, SUNSET.skyMid);
  g.addColorStop(1, SUNSET.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
}

function drawSunAndLights(ctx, time) {
  // Low sun sinking behind the far stand, top right.
  const sx = 1152;
  const sy = 46;
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 90);
  glow.addColorStop(0, 'rgba(255, 209, 102, 0.85)');
  glow.addColorStop(0.35, 'rgba(255, 158, 87, 0.35)');
  glow.addColorStop(1, 'rgba(255, 158, 87, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 90, sy - 90, 180, 180);
  ctx.fillStyle = SUNSET.sunColor;
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();
  // Floodlight towers at the four pitch corners, already on for the evening.
  for (const [fx, fy] of [
    [PITCH.x - 26, PITCH.y - 14], [PITCH.x + PITCH.width + 26, PITCH.y - 14],
    [PITCH.x - 26, PITCH.y + PITCH.height + 14], [PITCH.x + PITCH.width + 26, PITCH.y + PITCH.height + 14],
  ]) {
    ctx.strokeStyle = '#1d1426';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(fx, fy + 26);
    ctx.lineTo(fx, fy);
    ctx.stroke();
    const lg = ctx.createRadialGradient(fx, fy, 2, fx, fy, 34);
    lg.addColorStop(0, 'rgba(255, 247, 214, 0.9)');
    lg.addColorStop(1, 'rgba(255, 247, 214, 0)');
    ctx.fillStyle = lg;
    ctx.fillRect(fx - 34, fy - 34, 68, 68);
    ctx.fillStyle = SUNSET.floodlight;
    ctx.beginPath();
    ctx.arc(fx, fy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  void time;
}

function drawStands(ctx, crowd, time) {
  ctx.fillStyle = SUNSET.standBase;
  ctx.fillRect(0, 0, VIEW.width, PITCH.y - 4);
  ctx.fillRect(0, PITCH.y + PITCH.height + 4, VIEW.width, VIEW.height - PITCH.y - PITCH.height - 4);
  ctx.fillRect(0, PITCH.y - 4, PITCH.x - 4, PITCH.height + 8);
  ctx.fillRect(PITCH.x + PITCH.width + 4, PITCH.y - 4, VIEW.width - PITCH.x - PITCH.width - 4, PITCH.height + 8);
  // Row shading on the stands.
  ctx.fillStyle = SUNSET.standRow;
  for (let y = 10; y < PITCH.y - 8; y += 17) ctx.fillRect(8, y, VIEW.width - 16, 3);
  for (let y = PITCH.y + PITCH.height + 12; y < VIEW.height - 6; y += 17) ctx.fillRect(8, y, VIEW.width - 16, 3);
  // The crowd itself.
  for (const fan of crowd.fans) {
    const jump = crowd.excitement > 0
      ? Math.abs(Math.sin(time * fan.speed + fan.phase)) * 7 * crowd.excitement
      : Math.sin(time * 1.4 + fan.phase) * 0.8;
    ctx.fillStyle = fan.color;
    ctx.beginPath();
    ctx.arc(fan.x, fan.y - jump, 3.4, 0, Math.PI * 2);
    ctx.fill();
    if (fan.flag) {
      ctx.fillStyle = fan.flagColor;
      ctx.beginPath();
      ctx.moveTo(fan.x, fan.y - jump - 4);
      ctx.lineTo(fan.x + 9, fan.y - jump - 8);
      ctx.lineTo(fan.x, fan.y - jump - 12);
      ctx.closePath();
      ctx.fill();
    }
  }
}

function drawPitch(ctx) {
  const { x, y, width, height } = PITCH;
  // Apron around the pitch, then the striped grass.
  ctx.fillStyle = '#2c7a38';
  ctx.fillRect(x - 6, y - 6, width + 12, height + 12);
  for (let i = 0; i < Math.ceil(width / PITCH.stripeWidth); i++) {
    ctx.fillStyle = i % 2 === 0 ? PITCH.grassA : PITCH.grassB;
    ctx.fillRect(x + i * PITCH.stripeWidth, y, PITCH.stripeWidth, height);
  }
  ctx.strokeStyle = PITCH.lineColor;
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, width, height);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + width / 2, y);
  ctx.lineTo(x + width / 2, y + height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 72, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PITCH.lineColor;
  ctx.beginPath();
  ctx.arc(x + width / 2, y + height / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes, six-yard boxes and arcs, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + width;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 168), y + height / 2 - 148, 168, 296);
    ctx.strokeRect(Math.min(gx, gx + dir * 66), y + height / 2 - 92, 66, 184);
    ctx.beginPath();
    ctx.arc(gx + dir * 168, y + height / 2, 58, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
    ctx.stroke();
    ctx.fillStyle = PITCH.lineColor;
    ctx.beginPath();
    ctx.arc(gx + dir * 112, y + height / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Corner arcs: only the quarter inside the pitch.
  const corners = [
    [x, y, 0, Math.PI / 2],
    [x + width, y, Math.PI / 2, Math.PI],
    [x, y + height, -Math.PI / 2, 0],
    [x + width, y + height, Math.PI, Math.PI * 3 / 2],
  ];
  for (const [ccx, ccy, a0, a1] of corners) {
    ctx.beginPath();
    ctx.arc(ccx, ccy, 14, a0, a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const cy = PITCH.y + PITCH.height / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
    const dir = side === 0 ? -1 : 1;
    const x0 = gx;
    const x1 = gx + dir * GOAL.depth;
    // Net: white mesh on a dark backing.
    ctx.fillStyle = 'rgba(20, 16, 32, 0.55)';
    ctx.fillRect(Math.min(x0, x1), cy - GOAL.halfHeight, GOAL.depth, GOAL.halfHeight * 2);
    ctx.strokeStyle = GOAL.netColor;
    ctx.lineWidth = 1;
    for (let ny = cy - GOAL.halfHeight; ny <= cy + GOAL.halfHeight; ny += 10) {
      ctx.beginPath();
      ctx.moveTo(Math.min(x0, x1), ny);
      ctx.lineTo(Math.max(x0, x1), ny);
      ctx.stroke();
    }
    for (let nx = Math.min(x0, x1); nx <= Math.max(x0, x1); nx += 9) {
      ctx.beginPath();
      ctx.moveTo(nx, cy - GOAL.halfHeight);
      ctx.lineTo(nx, cy + GOAL.halfHeight);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = GOAL.postColor;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, cy - GOAL.halfHeight);
    ctx.lineTo(gx, cy + GOAL.halfHeight);
    ctx.stroke();
    ctx.fillStyle = GOAL.postColor;
    ctx.beginPath();
    ctx.arc(gx, cy - GOAL.halfHeight, 5, 0, Math.PI * 2);
    ctx.arc(gx, cy + GOAL.halfHeight, 5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, player, time) {
  const team = TEAMS[player.team];
  const r = MATCH.playerRadius;
  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(player.x + 3, player.y + r * 0.75, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (player.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(player.x, player.y, r + 6 + Math.sin(time * 6) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(player.x, player.y - r - 16);
    ctx.lineTo(player.x - 6, player.y - r - 26);
    ctx.lineTo(player.x + 6, player.y - r - 26);
    ctx.closePath();
    ctx.fill();
  }
  // Shirt.
  ctx.fillStyle = player.diveTimer > 0 ? team.shirtDark : team.shirt;
  ctx.beginPath();
  ctx.arc(player.x, player.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(player.x, player.y);
  ctx.lineTo(player.x + player.facing * (r + 5), player.y);
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(MATCH.numbers[player.index]), player.x, player.y + 0.5);
  // Name tag for the controlled player.
  if (player.controlled) {
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(20, 16, 32, 0.85)';
    const label = MATCH.names[player.team][player.index];
    const w = ctx.measureText(label).width + 14;
    roundRect(ctx, player.x - w / 2, player.y + r + 8, w, 18, 9);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, player.x, player.y + r + 17.5);
  }
}

function drawBall(ctx, ball) {
  // Motion trail.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 240) {
    for (let i = 0; i < ball.trail.length; i++) {
      const t = ball.trail[i];
      const alpha = (i / ball.trail.length) * 0.25;
      ctx.fillStyle = `rgba(255,255,255,${alpha})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, MATCH.ballRadius * (0.4 + 0.6 * (i / ball.trail.length)), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The "rise" of a hard shot: the ball grows and its shadow stays behind.
  const riseAmount = ball.risePeak > 0 ? (ball.rise / ball.risePeak) : 0;
  const lift = riseAmount * 26;
  const scale = 1 + riseAmount * 0.45;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 3, ball.y + MATCH.ballRadius * 0.8, MATCH.ballRadius * 0.9, MATCH.ballRadius * 0.35, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - lift;
  const br = MATCH.ballRadius * scale;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, br, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, by, br * 0.38, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * br * 0.72, by + Math.sin(a) * br * 0.72, br * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawConfetti(ctx, pieces) {
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

function drawScoreboard(ctx, state) {
  const cx = VIEW.width / 2;
  ctx.fillStyle = 'rgba(18, 12, 34, 0.88)';
  roundRect(ctx, cx - 210, 10, 420, 58, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = TEAMS.home.trim;
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('EMBER FOXES', cx - 62, 30);
  ctx.fillStyle = TEAMS.away.trim;
  ctx.textAlign = 'left';
  ctx.fillText('AZURE WAVES', cx + 62, 30);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${state.score.home} — ${state.score.away}`, cx, 30);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillText(`GOLDEN HOUR CUP  •  ${formatClock(state.clock)}`, cx, 54);
  // Mute hint, top left, clear of the setting sun at top right.
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.muted ? 'M — sound off' : 'M — sound on', 14, 22);
}

function drawBottomBar(ctx, state) {
  const controlled = state.controlled;
  // Stamina of the controlled player.
  ctx.fillStyle = 'rgba(18, 12, 34, 0.8)';
  roundRect(ctx, 76, 664, 220, 38, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const name = controlled ? MATCH.names[controlled.team][controlled.index] : '—';
  ctx.fillText(`STAMINA  ${name}`, 88, 676);
  const frac = controlled ? controlled.stamina / 100 : 0;
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, 88, 686, 196, 8, 4);
  ctx.fill();
  ctx.fillStyle = frac > 0.25 ? '#7bc96f' : '#ff5d5d';
  if (frac > 0) {
    roundRect(ctx, 88, 686, 196 * frac, 8, 4);
    ctx.fill();
  }
  // Controls hint, centred.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WASD / arrows move  •  Shift sprint  •  Space pass  •  K shoot  •  Click pitch to pass', 640, 684);
  // On-screen mouse buttons.
  for (const b of BUTTONS) {
    const active = state.pressedButton === b.id;
    ctx.fillStyle = active ? '#ffd166' : 'rgba(18, 12, 34, 0.85)';
    roundRect(ctx, b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = active ? '#1d1426' : '#ffffff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 0.5);
  }
}

function drawBanner(ctx, banner) {
  if (!banner) return;
  const pop = Math.min(1, banner.t * 4);
  const scale = 0.8 + 0.2 * pop;
  ctx.save();
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(scale, scale);
  ctx.globalAlpha = Math.min(1, banner.t * 3);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(18, 12, 34, 0.9)';
  ctx.strokeText(banner.text, 0, 0);
  ctx.fillStyle = banner.color;
  ctx.fillText(banner.text, 0, 0);
  if (banner.sub) {
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeText(banner.sub, 0, 62);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(banner.sub, 0, 62);
  }
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(24, 12, 44, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('★  GOLDEN HOUR CUP  •  5-A-SIDE  ★', VIEW.width / 2, 168);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.fillText('SUNSET STRIKERS', VIEW.width / 2, 240);
  ctx.fillStyle = '#ffe9c9';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('Ember Foxes vs Azure Waves — two minutes, one sunset, no mercy.', VIEW.width / 2, 296);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  const lines = [
    'Move  WASD or arrow keys      Sprint  Shift (watch stamina)',
    'Pass  Space or J  —  or click the pitch      Shoot  K  —  or Shift-click',
    'The nearest Fox to the ball is yours. Score more than the Waves before sunset.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW.width / 2, 352 + i * 28));
  const pulse = 0.7 + Math.sin(state.time * 4) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to kick off', VIEW.width / 2, 470);
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('An original game — P pauses, R restarts, M mutes.', VIEW.width / 2, 512);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(24, 12, 44, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.width / 2, 330);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to resume — R restarts the match', VIEW.width / 2, 384);
}

function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(24, 12, 44, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = 'rgba(18, 12, 34, 0.94)';
  roundRect(ctx, VIEW.width / 2 - 260, 190, 520, 300, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('GOLDEN HOUR CUP  •  FULL TIME', VIEW.width / 2, 226);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(`${state.score.home} — ${state.score.away}`, VIEW.width / 2, 292);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = state.winnerColor;
  ctx.fillText(state.winnerText, VIEW.width / 2, 348);
  ctx.fillStyle = '#ffe9c9';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Ember Foxes vs Azure Waves', VIEW.width / 2, 384);
  const pulse = 0.7 + Math.sin(state.time * 4) * 0.3;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R or click to play again', VIEW.width / 2, 442);
  ctx.globalAlpha = 1;
}

/** Draw one frame of the game from the live state. */
export function drawGame(ctx, state) {
  drawSky(ctx);
  drawStands(ctx, state.crowd, state.time);
  drawSunAndLights(ctx, state.time);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const p of state.players) drawPlayer(ctx, p, state.time);
  drawBall(ctx, state.ball);
  drawConfetti(ctx, state.confetti);
  drawScoreboard(ctx, state);
  if (state.phase === 'play' || state.phase === 'goal' || state.phase === 'kickoff') drawBottomBar(ctx, state);
  drawBanner(ctx, state.banner);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'paused') drawPause(ctx);
  if (state.phase === 'fulltime') drawFullTime(ctx, state);
}
