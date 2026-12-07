// Team-mate runs, opponent pressing and goalkeeper positioning.
// The keyboard moves one Harbor Town player; everyone else is driven here.
import {
  CENTER,
  GK_R,
  GOAL_MOUTH,
  PASS_SPEED,
  PITCH,
  PLAYER_R,
  PRESS_RADIUS,
} from './config.js';
import { movePlayer, passBall, shoot } from './physics.js';
import { clamp, dist } from './random.js';

function moveToward(match, player, x, y, dt, sprint) {
  const dx = x - player.x;
  const dy = y - player.y;
  if (Math.hypot(dx, dy) < 6) {
    movePlayer(match, player, 0, 0, dt, false);
    return;
  }
  movePlayer(match, player, dx, dy, dt, sprint);
}

function goalkeeperPosition(match, gk, dt) {
  const ball = match.ball;
  const ownGoalX = gk.team === 'home' ? PITCH.x : PITCH.x + PITCH.w;
  // Stand a step off the line, tracking the ball's height.
  const targetX = ownGoalX + (gk.team === 'home' ? 26 : -26);
  const targetY = clamp(CENTER.y + (ball.y - CENTER.y) * 0.35, CENTER.y - GOAL_MOUTH / 2 + 10, CENTER.y + GOAL_MOUTH / 2 - 10);
  if (gk.dive > 0) {
    gk.dive = Math.max(0, gk.dive - dt);
    gk.y += gk.diveDir * 260 * dt;
    return;
  }
  // If the ball is loose and close, the keeper comes to claim it.
  if (!ball.owner && dist(gk.x, gk.y, ball.x, ball.y) < 130 && Math.abs(ball.x - ownGoalX) < 200) {
    moveToward(match, gk, ball.x, ball.y, dt, false);
    return;
  }
  moveToward(match, gk, targetX, targetY, dt, false);
}

function teammateRun(match, player, dt) {
  const ball = match.ball;
  const attackDir = player.team === 'home' ? 1 : -1;
  // The ball carrier's team-mates push up into space; without the ball they
  // drop back toward their own half and mark the nearest opponent.
  if (ball.owner && ball.owner.team === player.team) {
    const aheadX = clamp(player.home.x + attackDir * 150, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    const laneY = player.home.y + (ball.y - CENTER.y) * 0.25;
    moveToward(match, player, aheadX, laneY, dt, false);
    return;
  }
  if (ball.owner && ball.owner.team !== player.team) {
    // Press: the two nearest outfielders close the carrier down, the rest
    // hold a goal-side line between ball and goal.
    const carrier = ball.owner;
    const mates = match.players.filter((p) => p.team === player.team && p.role !== 'gk');
    const sorted = [...mates].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    if (sorted[0] === player || sorted[1] === player) {
      const d = dist(player.x, player.y, carrier.x, carrier.y);
      if (d < PRESS_RADIUS) moveToward(match, player, carrier.x, carrier.y, dt, d > 120);
      else moveToward(match, player, player.home.x, player.home.y, dt, false);
    } else {
      const guardX = clamp(ball.x - attackDir * 90, PITCH.x + 40, PITCH.x + PITCH.w - 40);
      moveToward(match, player, guardX, player.home.y * 0.6 + ball.y * 0.4, dt, false);
    }
    return;
  }
  // Loose ball: the closest team-mate goes for it, the rest hold shape.
  const mates = match.players.filter((p) => p.team === player.team && p.role !== 'gk');
  const closest = mates.reduce((best, p) => (dist(p.x, p.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? p : best), mates[0]);
  if (closest === player) moveToward(match, player, ball.x, ball.y, dt, true);
  else moveToward(match, player, player.home.x, player.home.y, dt, false);
}

function opponentPlay(match, player, dt, audio) {
  const ball = match.ball;
  const attackDir = -1; // Royal Oaks attack the left-hand goal
  if (ball.owner === player) {
    // Carry it at the goal, shoot when close, pass when pressed.
    const goalX = PITCH.x;
    const goalY = CENTER.y;
    const dGoal = dist(player.x, player.y, goalX, goalY);
    const nearestHarbor = match.players
      .filter((p) => p.team === 'home')
      .reduce((best, p) => (dist(p.x, p.y, player.x, player.y) < dist(best.x, best.y, player.x, player.y) ? p : best));
    const pressure = dist(nearestHarbor.x, nearestHarbor.y, player.x, player.y);
    if (dGoal < 260 && match.random() < 0.02) {
      shoot(match, player, 0.5 + match.random() * 0.4, audio);
      return;
    }
    if (pressure < 34 && match.random() < 0.05) {
      passBall(match, player, attackDir, (match.random() - 0.5) * 2, audio);
      return;
    }
    // Dribble toward goal, veering away from the nearest defender.
    let mx = goalX - player.x;
    let my = goalY - player.y;
    if (pressure < 60) {
      mx += (player.x - nearestHarbor.x) * 0.8;
      my += (player.y - nearestHarbor.y) * 0.8;
    }
    movePlayer(match, player, mx, my, dt, dGoal > 300);
    return;
  }
  if (ball.owner && ball.owner.team === 'away') {
    // Support the carrier: run into the space ahead of them.
    const aheadX = clamp(player.home.x + attackDir * 130, PITCH.x + 40, PITCH.x + PITCH.w - 40);
    moveToward(match, player, aheadX, player.home.y, dt, false);
    return;
  }
  if (ball.owner && ball.owner.team === 'home') {
    // Press: the two nearest outfielders close the carrier down.
    const carrier = ball.owner;
    const d = dist(player.x, player.y, carrier.x, carrier.y);
    const mates = match.players.filter((p) => p.team === 'away' && p.role !== 'gk');
    const sorted = [...mates].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    if (sorted[0] === player || sorted[1] === player) {
      if (d < PRESS_RADIUS) moveToward(match, player, carrier.x, carrier.y, dt, d > 120);
      else moveToward(match, player, player.home.x, player.home.y, dt, false);
    } else {
      // The rest hold a goal-side line between ball and goal.
      const guardX = clamp(ball.x + 90, PITCH.x + 40, PITCH.x + PITCH.w - 40);
      moveToward(match, player, guardX, player.home.y * 0.6 + ball.y * 0.4, dt, false);
    }
    return;
  }
  // Loose ball: nearest chases, the rest hold shape.
  const mates = match.players.filter((p) => p.team === 'away' && p.role !== 'gk');
  const closest = mates.reduce((best, p) => (dist(p.x, p.y, ball.x, ball.y) < dist(best.x, best.y, ball.x, ball.y) ? p : best), mates[0]);
  if (closest === player) moveToward(match, player, ball.x, ball.y, dt, true);
  else moveToward(match, player, player.home.x, player.home.y, dt, false);
}

// One AI step for every player the keyboard is not moving.
export function stepAI(match, dt, audio) {
  for (const player of match.players) {
    if (player === match.controlled) continue;
    if (player.role === 'gk') goalkeeperPosition(match, player, dt);
    else if (player.team === 'home') teammateRun(match, player, dt);
    else opponentPlay(match, player, dt, audio);
  }
}

// After the ball changes hands, the keyboard follows the nearest home
// outfielder to the ball — never the keeper.
export function retargetControlled(match) {
  const ball = match.ball;
  let best = null;
  let bestD = Infinity;
  for (const player of match.players) {
    if (player.team !== 'home' || player.role === 'gk') continue;
    const d = dist(player.x, player.y, ball.x, ball.y);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  if (best) match.controlled = best;
}

export { PASS_SPEED, GK_R, PLAYER_R };
