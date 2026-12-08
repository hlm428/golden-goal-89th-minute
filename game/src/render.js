// Everything the player sees: the rain-soaked pitch, the stands, the
// players, the ball, the scoreboard, and every screen between the phases.
// The scoreboard and clock are drawn big enough to read at 320px wide.
import {
  AWAY,
  BALL_R,
  CANVAS_H,
  CANVAS_W,
  CENTER,
  CROWD_ROWS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  HOME,
  PHASES,
  PITCH,
  PLAYER_R,
  RAIN_DROPS,
} from './config.js';
import { clockText, phaseLabel, possessionShare } from './state.js';
import { clamp, formatClock } from './random.js';
import { penaltySpot } from './penalties.js';

// Pre-built crowd: coloured dots in the stands, each with a wave phase.
function buildCrowd(random) {
  const crowd = [];
  const colors = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#fb923c'];
  const rows = CROWD_ROWS;
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 260; i++) {
      const t = random();
      let x;
      let y;
      if (side === 0) {
        x = PITCH.x - 58 + t * (PITCH.w + 116);
        y = PITCH.y - 34 - Math.floor(random() * rows) * 12;
      } else if (side === 1) {
        x = PITCH.x - 58 + t * (PITCH.w + 116);
        y = PITCH.y + PITCH.h + 14 + Math.floor(random() * rows) * 12;
      } else if (side === 2) {
        x = PITCH.x - 52 - Math.floor(random() * rows) * 12;
        y = PITCH.y + t * PITCH.h;
      } else {
        x = PITCH.x + PITCH.w + 52 + Math.floor(random() * rows) * 12;
        y = PITCH.y + t * PITCH.h;
      }
      crowd.push({ x, y, color: colors[Math.floor(random() * colors.length)], phase: random() * Math.PI * 2 });
    }
  }
  return crowd;
}

function buildRain(random) {
  const drops = [];
  for (let i = 0; i < RAIN_DROPS; i++) {
    drops.push({
      x: random() * CANVAS_W,
      y: random() * CANVAS_H,
      len: 9 + random() * 14,
      speed: 520 + random() * 260,
    });
  }
  return drops;
}

export function createRenderer(random) {
  const crowd = buildCrowd(random);
  const rain = buildRain(random);
  let confetti = [];

  function burstConfetti(x, y, count) {
    for (let i = 0; i < count; i++) {
      // Start scattered around the burst point so a frozen screenshot
      // still reads as a burst, not one overlapping pile.
      confetti.push({
        x: x + (random() - 0.5) * 520,
        y: y - 40 + (random() - 0.5) * 260,
        vx: (random() - 0.5) * 420,
        vy: -120 - random() * 260,
        color: ['#38bdf8', '#facc15', '#f472b6', '#e2e8f0'][Math.floor(random() * 4)],
        size: 4 + random() * 5,
        life: 1.6 + random(),
      });
    }
  }

  function drawPitch(ctx, time) {
    // Night sky and stands.
    ctx.fillStyle = '#0b1526';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    // Floodlight glow in the four corners.
    for (const [gx, gy] of [[40, 30], [CANVAS_W - 40, 30], [40, CANVAS_H - 30], [CANVAS_W - 40, CANVAS_H - 30]]) {
      const glow = ctx.createRadialGradient(gx, gy, 4, gx, gy, 190);
      glow.addColorStop(0, 'rgba(255, 244, 200, 0.55)');
      glow.addColorStop(1, 'rgba(255, 244, 200, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(gx - 190, gy - 190, 380, 380);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(gx - 14, gy - 4, 28, 8);
    }
    // Stands: dark bowl behind the crowd dots.
    ctx.fillStyle = '#16233a';
    ctx.fillRect(PITCH.x - 66, PITCH.y - 62, PITCH.w + 132, PITCH.h + 124);
    // Crowd dots, waving after a goal.
    const wave = time * 2.2;
    for (const dot of crowd) {
      const jump = Math.max(0, Math.sin(wave + dot.phase)) * 5;
      ctx.fillStyle = dot.color;
      ctx.fillRect(dot.x - 2, dot.y - 2 - jump, 4, 4);
    }
    // Striped grass.
    const stripes = 12;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#15803d' : '#16a34a';
      ctx.fillRect(PITCH.x + (PITCH.w / stripes) * i, PITCH.y, PITCH.w / stripes + 1, PITCH.h);
    }
    // Wet sheen: pale diagonal light across the grass.
    const sheen = ctx.createLinearGradient(PITCH.x, PITCH.y, PITCH.x + PITCH.w, PITCH.y + PITCH.h);
    sheen.addColorStop(0, 'rgba(255,255,255,0.05)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
    sheen.addColorStop(1, 'rgba(255,255,255,0.06)');
    ctx.fillStyle = sheen;
    ctx.fillRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    // Line markings.
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
    ctx.beginPath();
    ctx.moveTo(CENTER.x, PITCH.y);
    ctx.lineTo(CENTER.x, PITCH.y + PITCH.h);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, 5, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and six-yard boxes.
    for (const dir of [1, -1]) {
      const boxX = dir === 1 ? PITCH.x : PITCH.x + PITCH.w - 168;
      ctx.strokeRect(boxX, CENTER.y - 148, 168, 296);
      const sixX = dir === 1 ? PITCH.x : PITCH.x + PITCH.w - 72;
      ctx.strokeRect(sixX, CENTER.y - 84, 72, 168);
      const spotX = dir === 1 ? PITCH.x + 118 : PITCH.x + PITCH.w - 118;
      ctx.beginPath();
      ctx.arc(spotX, CENTER.y, 4, 0, Math.PI * 2);
      ctx.fill();
      // Corner arcs.
      const cx = dir === 1 ? PITCH.x : PITCH.x + PITCH.w;
      for (const cy of [PITCH.y, PITCH.y + PITCH.h]) {
        ctx.beginPath();
        ctx.arc(cx, cy, 14, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    // Goals: red-and-white nets past each line.
    drawGoal(ctx, PITCH.x, -1);
    drawGoal(ctx, PITCH.x + PITCH.w, 1);
  }

  function drawGoal(ctx, lineX, dir) {
    const top = CENTER.y - GOAL_MOUTH / 2;
    const x0 = dir === -1 ? lineX - GOAL_DEPTH : lineX;
    ctx.fillStyle = 'rgba(226,232,240,0.16)';
    ctx.fillRect(x0, top, GOAL_DEPTH, GOAL_MOUTH);
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 4;
    ctx.strokeRect(x0, top, GOAL_DEPTH, GOAL_MOUTH);
    // Net mesh.
    ctx.strokeStyle = 'rgba(248,250,252,0.55)';
    ctx.lineWidth = 1;
    for (let y = top + 13; y < top + GOAL_MOUTH; y += 13) {
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + GOAL_DEPTH, y);
      ctx.stroke();
    }
    for (let x = x0 + 10; x < x0 + GOAL_DEPTH; x += 10) {
      ctx.beginPath();
      ctx.moveTo(x, top);
      ctx.lineTo(x, top + GOAL_MOUTH);
      ctx.stroke();
    }
    // Red-and-white posts.
    ctx.lineWidth = 5;
    for (const y of [top, top + GOAL_MOUTH]) {
      ctx.strokeStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(x0, y);
      ctx.lineTo(x0 + GOAL_DEPTH, y);
      ctx.stroke();
      ctx.strokeStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(lineX, y);
      ctx.lineTo(lineX, y);
      ctx.stroke();
    }
  }

  function drawPlayer(ctx, player, controlled, time) {
    const team = player.team === 'home' ? HOME : AWAY;
    const r = player.role === 'gk' ? 15 : PLAYER_R;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(player.x, player.y + r * 0.8, r, r * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ring under the controlled player, pulsing so the eye finds them.
    if (player === controlled) {
      ctx.strokeStyle = `rgba(250,204,21,${0.65 + 0.35 * Math.sin(time * 6)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(player.x, player.y, r + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Body.
    ctx.fillStyle = player.role === 'gk' ? '#facc15' : team.color;
    ctx.beginPath();
    ctx.arc(player.x, player.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = player.role === 'gk' ? '#a16207' : team.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Sprint puff.
    if (player.sprinting) {
      ctx.fillStyle = 'rgba(255,255,255,0.5)';
      ctx.beginPath();
      ctx.arc(player.x - player.face * r, player.y + r * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    // Number.
    ctx.fillStyle = player.role === 'gk' ? '#422006' : '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(player.num), player.x, player.y + 0.5);
    // Stamina bar under the controlled player.
    if (player === controlled && player.stamina < 99) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(player.x - 16, player.y + r + 6, 32, 5);
      ctx.fillStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
      ctx.fillRect(player.x - 16, player.y + r + 6, 32 * (player.stamina / 100), 5);
    }
  }

  function drawBall(ctx, ball, highlight = false) {
    // Trail: speed lines behind a moving ball.
    ctx.strokeStyle = highlight ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,0.5)';
    ctx.lineWidth = highlight ? 2.5 : 2;
    ctx.beginPath();
    for (let i = 0; i < ball.trail.length; i++) {
      const point = ball.trail[i];
      if (i === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    }
    ctx.stroke();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ball.x, ball.y + BALL_R * 0.9, BALL_R, BALL_R * 0.4, 0, 0, Math.PI * 2);
    ctx.fill();
    if (highlight) {
      ctx.strokeStyle = 'rgba(255,255,255,0.92)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, BALL_R + 4.5, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(ball.x - 2, ball.y - 1, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawScoreboard(ctx, match) {
    // A board big enough to read at 256px and 320px wide: team names, score, clock.
    const bw = 580;
    const bx = (CANVAS_W - bw) / 2;
    const by = 8;
    const bh = 64;
    ctx.fillStyle = 'rgba(2,6,23,0.94)';
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(203,213,225,0.75)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.textBaseline = 'middle';
    // Home name + colour chip.
    ctx.fillStyle = HOME.color;
    ctx.fillRect(bx + 14, by + 20, 18, 18);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '800 22px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Harbor Town', bx + 40, by + 30);
    // Away name.
    ctx.fillStyle = AWAY.color;
    ctx.fillRect(bx + bw - 166, by + 20, 18, 18);
    ctx.textAlign = 'left';
    ctx.fillText('Royal Oaks', bx + bw - 140, by + 30);
    // Score, huge and bold in the middle.
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const flashing = match.goalFlash > 0 && Math.floor(match.goalFlash * 6) % 2 === 0;
    ctx.fillStyle = flashing ? '#facc15' : '#ffffff';
    ctx.fillText(`${match.score.home} – ${match.score.away}`, CANVAS_W / 2, by + 26);
    // Clock under the score.
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.fillStyle = '#fde047';
    ctx.fillText(clockText(match), CANVAS_W / 2, by + 52);
    // Phase label, right of the board.
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(phaseLabel(match), bx + bw + 14, by + 32);
    // Controls hint, left of the board.
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('WASD move · Space shoot · X pass', bx - 14, by + 32);
  }

  function drawRain(ctx, dt) {
    ctx.strokeStyle = 'rgba(186,230,253,0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (const drop of rain) {
      drop.y += drop.speed * dt;
      drop.x -= drop.speed * 0.18 * dt;
      if (drop.y > CANVAS_H) {
        drop.y = -20;
        drop.x = Math.random() * CANVAS_W;
      }
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 3, drop.y + drop.len);
    }
    ctx.stroke();
  }

  function drawConfetti(ctx, dt) {
    confetti = confetti.filter((c) => c.life > 0);
    for (const c of confetti) {
      c.life -= dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 300 * dt;
      ctx.fillStyle = c.color;
      ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
    }
  }

  function drawHint(ctx, match) {
    if (!match.hint || match.phase !== PHASES.PLAYING) return;
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const w = ctx.measureText(match.hint).width + 36;
    ctx.fillStyle = 'rgba(2,6,23,0.75)';
    roundRect(ctx, CENTER.x - w / 2, PITCH.y + PITCH.h - 46, w, 34, 8);
    ctx.fill();
    ctx.fillStyle = '#fde68a';
    ctx.fillText(match.hint, CENTER.x, PITCH.y + PITCH.h - 28);
  }

  function bigBanner(ctx, title, sub) {
    ctx.fillStyle = 'rgba(2,6,23,0.72)';
    ctx.fillRect(0, CANVAS_H / 2 - 92, CANVAS_W, 184);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText(title, CANVAS_W / 2, CANVAS_H / 2 - 22);
    if (sub) {
      ctx.fillStyle = '#f8fafc';
      ctx.font = '24px system-ui, sans-serif';
      ctx.fillText(sub, CANVAS_W / 2, CANVAS_H / 2 + 48);
    }
  }

  function drawTitle(ctx, match) {
    ctx.fillStyle = 'rgba(2,6,23,0.66)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('CUP FINAL · RAINY NIGHT · HARBOR TOWN vs ROYAL OAKS', CANVAS_W / 2, 168);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText('THE 89TH MINUTE', CANVAS_W / 2, 258);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText('It is 1–1 in the cup final. Three minutes left. One goal wins it.', CANVAS_W / 2, 330);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('You are Harbor Town’s No. 10. Draw level? No — win it.', CANVAS_W / 2, 366);
    // Start button.
    ctx.fillStyle = '#0284c7';
    roundRect(ctx, CANVAS_W / 2 - 170, 420, 340, 64, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText('KICK OFF  →', CANVAS_W / 2, 453);
    ctx.font = '18px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('WASD / arrows to move · Space to shoot (hold to charge) · X to pass · Shift to sprint', CANVAS_W / 2, 522);
    ctx.fillText('P pause · M mute · R restart · Click the menus with the mouse', CANVAS_W / 2, 550);
    match.titleButton = { x: CANVAS_W / 2 - 170, y: 420, w: 340, h: 64 };
  }

  function drawPenaltyOverlay(ctx, match) {
    const pen = match.penalties;
    if (!pen) return;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(2,6,23,0.55)';
    ctx.fillRect(0, 84, CANVAS_W, 92);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`PENALTIES — Round ${pen.round}${pen.suddenDeath ? ' (sudden death)' : ''}`, CANVAS_W / 2, 116);
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`Harbor Town ${pen.homeGoals} – ${pen.awayGoals} Royal Oaks`, CANVAS_W / 2, 152);
    if (pen.state === 'aim' && pen.turn === 'home') {
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillStyle = '#fde68a';
      ctx.fillText('Move the mouse to aim inside the goal, then click to shoot', CANVAS_W / 2, 196);
      // Aim target.
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(pen.aim.x, pen.aim.y, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pen.aim.x - 18, pen.aim.y);
      ctx.lineTo(pen.aim.x + 18, pen.aim.y);
      ctx.moveTo(pen.aim.x, pen.aim.y - 18);
      ctx.lineTo(pen.aim.x, pen.aim.y + 18);
      ctx.stroke();
      // Power bar.
      const barW = 260;
      const barX = CANVAS_W / 2 - barW / 2;
      const barY = CANVAS_H - 60;
      ctx.fillStyle = 'rgba(2,6,23,0.8)';
      roundRect(ctx, barX - 6, barY - 6, barW + 12, 26, 8);
      ctx.fill();
      const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      grad.addColorStop(0, '#4ade80');
      grad.addColorStop(0.6, '#facc15');
      grad.addColorStop(1, '#ef4444');
      ctx.fillStyle = grad;
      ctx.fillRect(barX, barY, barW * pen.power, 14);
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.fillText('POWER', barX - 8, barY + 7);
    }
    if (pen.state === 'result' && pen.result) {
      const label = pen.result === 'goal' ? 'GOAL!' : pen.result === 'saved' ? 'SAVED!' : 'WIDE!';
      ctx.fillStyle = pen.result === 'goal' ? '#4ade80' : '#f87171';
      ctx.font = 'bold 64px system-ui, sans-serif';
      ctx.fillText(label, CANVAS_W / 2, CANVAS_H / 2 - 40);
    }
    if (pen.state === 'aiwait') {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '20px system-ui, sans-serif';
      ctx.fillText('Royal Oaks step up…', CANVAS_W / 2, 196);
    }
    // Recent kicks.
    ctx.textAlign = 'left';
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    pen.log.slice(-4).forEach((line, i) => {
      ctx.fillText(line, 24, CANVAS_H - 96 + i * 20);
    });
  }

  function drawEnded(ctx, match) {
    const won = match.winner === 'home';
    const decidedOnPens = match.penalties && match.penalties.homeTaken >= 5;
    ctx.fillStyle = 'rgba(2,6,23,0.78)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = won ? '#facc15' : '#e2e8f0';
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText(won ? 'CHAMPIONS!' : 'ROYAL OAKS WIN', CANVAS_W / 2, 170);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px system-ui, sans-serif';
    const scoreLine = decidedOnPens
      ? `Harbor Town ${match.score.home} – ${match.score.away} Royal Oaks (pens)`
      : `Harbor Town ${match.score.home} – ${match.score.away} Royal Oaks`;
    ctx.fillText(scoreLine, CANVAS_W / 2, 250);
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(
      won
        ? 'The 89th-minute winners lift the cup in the rain.'
        : 'So close — the cup goes to Royal Oaks this time.',
      CANVAS_W / 2,
      300,
    );
    // Trophy, drawn with shapes so it renders the same everywhere.
    if (won) drawTrophy(ctx, CANVAS_W / 2, 400);
    // Stats.
    const s = match.stats;
    const poss = possessionShare(match);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(
      `Shots  ${s.homeShots} – ${s.awayShots}      On target  ${s.homeOnTarget} – ${s.awayOnTarget}      Possession  ${poss}% – ${100 - poss}%      Passes  ${s.homePasses} – ${s.awayPasses}`,
      CANVAS_W / 2,
      500,
    );
    ctx.fillStyle = '#0284c7';
    roundRect(ctx, CANVAS_W / 2 - 150, 548, 300, 56, 12);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('PLAY AGAIN  ↺', CANVAS_W / 2, 577);
    match.againButton = { x: CANVAS_W / 2 - 150, y: 548, w: 300, h: 56 };
  }

  function drawTrophy(ctx, cx, cy) {
    // A gold cup: bowl, handles, stem and base.
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#a16207';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy - 46);
    ctx.lineTo(cx + 42, cy - 46);
    ctx.quadraticCurveTo(cx + 38, cy + 6, cx, cy + 10);
    ctx.quadraticCurveTo(cx - 38, cy + 6, cx - 42, cy - 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx - 48, cy - 26, 16, Math.PI * 0.4, Math.PI * 1.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 48, cy - 26, 16, Math.PI * 1.5, Math.PI * 0.6);
    ctx.stroke();
    ctx.fillRect(cx - 5, cy + 10, 10, 26);
    ctx.fillRect(cx - 26, cy + 36, 52, 10);
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.arc(cx - 14, cy - 30, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return {
    render(ctx, match, time, dt) {
      const cam = match.camera;
      if (cam) {
        ctx.save();
        ctx.translate(CANVAS_W / 2, CANVAS_H / 2);
        ctx.scale(cam.zoom, cam.zoom);
        ctx.translate(-cam.x, -cam.y);
      }
      drawPitch(ctx, time);
      // Players and ball, keepers last so they sit on top near the goal.
      const outfield = match.players.filter((p) => p.role !== 'gk');
      const keepers = match.players.filter((p) => p.role === 'gk');
      for (const player of outfield) drawPlayer(ctx, player, match.controlled, time);
      drawBall(ctx, match.ball, !!cam);
      for (const player of keepers) drawPlayer(ctx, player, match.controlled, time);
      drawConfetti(ctx, dt);
      if (cam) ctx.restore();
      drawRain(ctx, dt);
      drawScoreboard(ctx, match);
      drawHint(ctx, match);

      if (match.phase === PHASES.TITLE) drawTitle(ctx, match);
      if (match.phase === PHASES.KICKOFF) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 30px system-ui, sans-serif';
        ctx.fillText(match.kickoffTeam === 'home' ? 'Harbor Town to kick off' : 'Royal Oaks to kick off', CANVAS_W / 2, PITCH.y + PITCH.h + 34);
      }
      if (match.phase === PHASES.GOAL && match.goalFlash > 0) {
        bigBanner(ctx, 'GOAL!', match.message);
      }
      if (match.phase === PHASES.FULL_TIME) {
        bigBanner(ctx, 'FULL TIME', `Harbor Town ${match.score.home} – ${match.score.away} Royal Oaks`);
      }
      if (match.phase === PHASES.GOLDEN_GOAL) {
        ctx.textAlign = 'center';
        ctx.fillStyle = '#facc15';
        ctx.font = 'bold 26px system-ui, sans-serif';
        ctx.fillText('GOLDEN GOAL — next goal wins the cup', CANVAS_W / 2, PITCH.y + PITCH.h + 34);
      }
      if (match.phase === PHASES.PENALTIES) drawPenaltyOverlay(ctx, match);
      if (match.phase === PHASES.ENDED) drawEnded(ctx, match);
      if (match.paused && match.phase !== PHASES.TITLE) {
        ctx.fillStyle = 'rgba(2,6,23,0.6)';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        ctx.fillStyle = '#f8fafc';
        ctx.font = 'bold 56px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 10);
        ctx.font = '22px system-ui, sans-serif';
        ctx.fillText('Press P to resume · R to restart', CANVAS_W / 2, CANVAS_H / 2 + 40);
      }
    },
    burstConfetti,
    formatClock,
  };
}
