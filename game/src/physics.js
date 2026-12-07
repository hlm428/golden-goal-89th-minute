// Ball and body physics: dribbling, passes, shots, tackles, keeper saves.
// Every frame the main loop calls stepPhysics(match, dt, audio).
import {
  BALL_FRICTION,
  BALL_R,
  CENTER,
  DRIBBLE_OFFSET,
  GK_R,
  GK_REACT,
  GK_SAVE_RADIUS,
  GOAL_DEPTH,
  GOAL_MOUTH,
  GOLDEN_GOAL_CAP,
  PASS_SPEED,
  PHASES,
  PITCH,
  PLAYER_R,
  SHOT_SPEED,
  TACKLE_CHANCE,
  TACKLE_RADIUS,
} from './config.js';
import { ballInGoal, containBall, endGoldenGoal, endRegulation, registerGoal, tickClock } from './state.js';
import { clamp, dist } from './random.js';

function nearestPlayer(match, x, y, team, excludeGk) {
  let best = null;
  let bestD = Infinity;
  for (const player of match.players) {
    if (team && player.team !== team) continue;
    if (excludeGk && player.role === 'gk') continue;
    const d = dist(player.x, player.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = player;
    }
  }
  return best;
}

// The ball sticks a step ahead of its owner while dribbling.
function glueBallToOwner(match) {
  const ball = match.ball;
  const owner = ball.owner;
  if (!owner) return;
  const fx = owner.face >= 0 ? 1 : -1;
  ball.x = owner.x + fx * DRIBBLE_OFFSET;
  ball.y = owner.y + 6;
  ball.vx = 0;
  ball.vy = 0;
}

// A loose ball can be picked up by the first player who reaches it —
// unless it has just been struck, when it is too hot to control.
function tryPickup(match) {
  const ball = match.ball;
  if (ball.owner) return;
  if (ball.hotFrames > 0) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 620) return; // too hot to control
  const player = nearestPlayer(match, ball.x, ball.y, null, false);
  if (player && dist(player.x, player.y, ball.x, ball.y) < PLAYER_R + BALL_R + 4) {
    ball.owner = player;
    ball.lastTouch = player.team;
    glueBallToOwner(match);
  }
}

// Defenders standing on the ball carrier try to nick it away.
function tryTackles(match, audio) {
  const ball = match.ball;
  const owner = ball.owner;
  if (!owner || owner.role === 'gk') return;
  const now = match.random();
  for (const player of match.players) {
    if (player.team === owner.team || player.role === 'gk') continue;
    if (dist(player.x, player.y, owner.x, owner.y) < TACKLE_RADIUS) {
      if (now < TACKLE_CHANCE) {
        ball.owner = player;
        ball.lastTouch = player.team;
        glueBallToOwner(match);
        audio.kick(0.3);
        return;
      }
    }
  }
}

// A shot on goal: the keeper reads it late, guesses the corner with a
// little error, and dives at 200px/s. A close, well-placed shot beats him;
// a long central one does not.
function keeperSaveCheck(match, audio) {
  const ball = match.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 420) return;
  const defending = ball.vx > 0 ? 'away' : 'home'; // ball flying right: away keeper defends
  const gk = match.players.find((p) => p.team === defending && p.role === 'gk');
  if (!gk || gk.dive > 0) return;
  const goalX = defending === 'away' ? PITCH.x + PITCH.w : PITCH.x;
  const timeToLine = Math.abs((goalX - ball.x) / ball.vx);
  if (timeToLine < GK_REACT) return; // too fast to react: it is in
  // Where the ball will cross the line.
  const crossY = ball.y + ball.vy * timeToLine;
  const mouthTop = CENTER.y - GOAL_MOUTH / 2;
  const mouthBottom = CENTER.y + GOAL_MOUTH / 2;
  if (crossY < mouthTop - 10 || crossY > mouthBottom + 10) return;
  // The keeper misreads the corner a little, then dives toward his guess.
  const diveTarget = crossY + (match.random() - 0.5) * 80;
  const diveDistance = 200 * (timeToLine - GK_REACT);
  const finalY = gk.y + clamp(diveTarget - gk.y, -diveDistance, diveDistance);
  if (Math.abs(finalY - crossY) > 40) return; // beaten — the ball goes in
  gk.dive = 0.55;
  gk.diveDir = finalY > gk.y ? 1 : -1;
  gk.y = finalY;
  ball.vx = -ball.vx * 0.45;
  ball.vy = (match.random() - 0.5) * 420;
  ball.x = goalX + (defending === 'away' ? -BALL_R - 2 : BALL_R + 2);
  audio.bounce();
}

export function stepPhysics(match, dt, audio) {
  const ball = match.ball;
  // Ball trail for the renderer's speed lines.
  ball.trail.push({ x: ball.x, y: ball.y });
  if (ball.trail.length > 14) ball.trail.shift();

  if (ball.owner) {
    glueBallToOwner(match);
  } else {
    const step = dt * 60;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    if (ball.hotFrames > 0) ball.hotFrames -= step;
    const friction = Math.pow(BALL_FRICTION, step);
    ball.vx *= friction;
    ball.vy *= friction;
    if (Math.hypot(ball.vx, ball.vy) < 8) {
      ball.vx = 0;
      ball.vy = 0;
    }
    containBall(match);
    keeperSaveCheck(match, audio);
    tryPickup(match);
  }

  tryTackles(match, audio);

  // Goal? Only a loose ball can cross the line — a dribble glued to its
  // owner never counts, however far the carrier runs.
  const scorer = ball.owner ? null : ballInGoal(ball);
  if (scorer) {
    const onTarget = scorer === 'home' ? 'homeOnTarget' : 'awayOnTarget';
    match.stats[onTarget]++;
    const wasGolden = match.phase === PHASES.GOLDEN_GOAL;
    registerGoal(match, scorer);
    if (wasGolden) {
      // A golden goal ends the match outright after the banner.
      match.winner = scorer;
    }
    if (scorer === 'home') audio.cheer();
    else audio.groan();
    audio.whistle(false);
    return;
  }

  // Clock only runs while the ball is live.
  if (match.phase === PHASES.PLAYING || match.phase === PHASES.GOLDEN_GOAL) {
    if (tickClock(match, dt) === 'fulltime') {
      endRegulation(match);
      audio.whistle(true);
    }
    if (match.phase === PHASES.GOLDEN_GOAL && match.extraTime >= GOLDEN_GOAL_CAP) {
      endGoldenGoal(match, null);
    }
  }
}

// --- Player actions (called from input.js) ---

export function shoot(match, player, charge, audio) {
  const ball = match.ball;
  if (ball.owner !== player) return false;
  const targetGoalX = player.team === 'home' ? PITCH.x + PITCH.w : PITCH.x;
  const mouthTop = CENTER.y - GOAL_MOUTH / 2 + 12;
  const mouthBottom = CENTER.y + GOAL_MOUTH / 2 - 12;
  // Aim at the far corner from the keeper, with a little error when rushed.
  const gk = match.players.find((p) => p.team !== player.team && p.role === 'gk');
  const farCorner = gk.y > CENTER.y ? mouthTop : mouthBottom;
  const aimY = clamp(
    farCorner + (match.random() - 0.5) * (60 - charge * 40),
    mouthTop,
    mouthBottom,
  );
  const dx = targetGoalX - ball.x;
  const dy = aimY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const power = 0.55 + charge * 0.45;
  ball.owner = null;
  ball.hotFrames = 21; // a struck ball cannot be smothered at the shooter's feet
  ball.vx = (dx / len) * SHOT_SPEED * power;
  ball.vy = (dy / len) * SHOT_SPEED * power;
  ball.lastTouch = player.team;
  match.stats[player.team === 'home' ? 'homeShots' : 'awayShots']++;
  audio.kick(power);
  return true;
}

export function passBall(match, player, dx, dy, audio) {
  const ball = match.ball;
  if (ball.owner !== player) return false;
  // Best team-mate roughly in the chosen direction.
  let best = null;
  let bestScore = -Infinity;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dx / len;
  const ny = dy / len;
  for (const mate of match.players) {
    if (mate.team !== player.team || mate === player) continue;
    const mx = mate.x - player.x;
    const my = mate.y - player.y;
    const mLen = Math.hypot(mx, my) || 1;
    const align = (mx / mLen) * nx + (my / mLen) * ny;
    if (align < 0.1) continue;
    const score = align * 2 - mLen / 900 + (mate.role === 'fw' ? 0.25 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return false;
  const tx = best.x - ball.x;
  const ty = best.y - ball.y;
  const tLen = Math.hypot(tx, ty) || 1;
  ball.owner = null;
  ball.vx = (tx / tLen) * PASS_SPEED;
  ball.vy = (ty / tLen) * PASS_SPEED;
  ball.lastTouch = player.team;
  match.stats[player.team === 'home' ? 'homePasses' : 'awayPasses']++;
  audio.pass();
  return true;
}

// Move a player by a direction vector, with stamina and sprint.
export function movePlayer(match, player, dx, dy, dt, sprint) {
  const len = Math.hypot(dx, dy);
  if (len < 0.01) {
    player.vx = 0;
    player.vy = 0;
    player.sprinting = false;
    player.stamina = Math.min(100, player.stamina + 18 * dt);
    return;
  }
  const wantSprint = sprint && player.stamina > 5 && player.role !== 'gk';
  const speed = wantSprint ? 330 : 235;
  player.vx = (dx / len) * speed;
  player.vy = (dy / len) * speed;
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.face = dx >= 0 ? 1 : -1;
  player.sprinting = wantSprint;
  player.stamina = wantSprint
    ? Math.max(0, player.stamina - 34 * dt)
    : Math.min(100, player.stamina + 18 * dt);
  if (player.dive > 0) player.dive = Math.max(0, player.dive - dt);
}

// Keep two bodies from overlapping.
export function separatePlayers(match) {
  const players = match.players;
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_R * 2 - 2;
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
