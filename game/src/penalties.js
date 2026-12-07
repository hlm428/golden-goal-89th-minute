// The penalty shootout: five rounds a side, then sudden death.
// The player aims with the mouse inside the goal mouth and the power bar
// swings while they aim; one click locks the shot. The keeper reads the
// run-up late and dives — a well-placed shot beats him, a soft central one
// does not. The away kicks are taken by the AI.
import { CENTER, GOAL_MOUTH, PITCH } from './config.js';
import { clamp } from './random.js';

const GOAL_X = PITCH.x + PITCH.w; // penalties are taken at the right-hand goal
const SPOT = { x: GOAL_X - 330, y: CENTER.y };

function mouthTop() {
  return CENTER.y - GOAL_MOUTH / 2;
}
function mouthBottom() {
  return CENTER.y + GOAL_MOUTH / 2;
}

// Where the keeper dives for a player's kick: he guesses, and a hard shot
// to the corner beats a guess the wrong way.
function keeperDiveFor(pen, random) {
  const guess = random();
  if (guess < 0.3) return pen.aim.y; // reads it — but only if the shot is soft
  if (guess < 0.65) return mouthTop() + 24;
  return mouthBottom() - 24;
}

function resolveKick(pen, random) {
  const aim = pen.aim;
  const power = pen.power;
  // Off target: outside the posts or over the bar.
  if (aim.y < mouthTop() + 2 || aim.y > mouthBottom() - 2) return 'miss';
  const diveY = keeperDiveFor(pen, random);
  const saveReach = 34 + (1 - power) * 26; // soft shots are easier to reach
  if (Math.abs(aim.y - diveY) < saveReach && power < 0.85) return 'saved';
  return 'goal';
}

function resolveAiKick(pen, random) {
  // Royal Oaks pick a corner; Harbor Town's keeper guesses.
  const corner = random() < 0.5 ? mouthTop() + 18 : mouthBottom() - 18;
  const diveY = random() < 0.5 ? mouthTop() + 24 : mouthBottom() - 24;
  if (random() < 0.08) return 'miss';
  if (Math.abs(corner - diveY) < 40) return 'saved';
  return 'goal';
}

function shootoutOver(pen) {
  // Sudden death (past five rounds each): only decide at the end of a
  // round, when both sides have taken the same number of kicks.
  if (pen.homeTaken >= 5 && pen.awayTaken >= 5) {
    return pen.homeTaken === pen.awayTaken && pen.homeGoals !== pen.awayGoals;
  }
  // Inside the first five rounds: decide early when the lead cannot be caught.
  const hLeft = 5 - pen.homeTaken;
  const aLeft = 5 - pen.awayTaken;
  if (pen.homeTaken >= 5 && pen.homeGoals > pen.awayGoals + aLeft) return true;
  if (pen.awayTaken >= 5 && pen.awayGoals > pen.homeGoals + hLeft) return true;
  if (pen.homeTaken >= 5 && pen.awayGoals > pen.homeGoals) return true;
  if (pen.awayTaken >= 5 && pen.homeGoals > pen.awayGoals) return true;
  return false;
}

export function penaltySpot() {
  return SPOT;
}

export function penaltyGoal() {
  return { x: GOAL_X, top: mouthTop(), bottom: mouthBottom() };
}

// Advance the shootout one frame. Returns an event string for main.js:
// 'kick' when a shot is struck, 'decided' when the shootout is over.
export function stepPenalties(match, dt, audio) {
  const pen = match.penalties;
  if (!pen) return null;
  pen.stateT += dt;

  if (pen.state === 'aim') {
    // Power bar swings while the player aims.
    pen.power += pen.powerDir * dt * 1.6;
    if (pen.power > 1) {
      pen.power = 1;
      pen.powerDir = -1;
    }
    if (pen.power < 0.15) {
      pen.power = 0.15;
      pen.powerDir = 1;
    }
    return null;
  }

  if (pen.state === 'flying') {
    const t = Math.min(1, pen.stateT / 0.45);
    const ball = match.ball;
    ball.x = pen.ballFrom.x + (pen.ballTo.x - pen.ballFrom.x) * t;
    ball.y = pen.ballFrom.y + (pen.ballTo.y - pen.ballFrom.y) * t;
    if (t >= 1) {
      pen.state = 'result';
      pen.stateT = 0;
      return pen.result === 'goal' ? 'goal' : 'saved';
    }
    return null;
  }

  if (pen.state === 'result' && pen.stateT > 1.4) {
    if (shootoutOver(pen)) {
      match.winner = pen.homeGoals > pen.awayGoals ? 'home' : 'away';
      match.score.home = pen.homeGoals;
      match.score.away = pen.awayGoals;
      return 'decided';
    }
    // Next kick, alternating sides.
    pen.turn = pen.turn === 'home' ? 'away' : 'home';
    if (pen.turn === 'home') pen.round++;
    pen.state = 'aim';
    pen.stateT = 0;
    pen.result = null;
    pen.power = 0.5;
    pen.powerDir = 1;
    pen.aim = { x: GOAL_X - 8, y: CENTER.y };
    match.ball.x = SPOT.x;
    match.ball.y = SPOT.y;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.ball.owner = null;
    // The AI takes its kick after a short pause.
    if (pen.turn === 'away') {
      pen.state = 'aiwait';
      pen.stateT = 0;
    }
    return 'next';
  }

  if (pen.state === 'aiwait' && pen.stateT > 0.9) {
    takeAiKick(match, audio);
    return 'kick';
  }
  return null;
}

// The player clicks to shoot: lock aim + power and resolve the kick.
export function takePlayerKick(match, audio) {
  const pen = match.penalties;
  if (!pen || pen.state !== 'aim' || pen.turn !== 'home') return false;
  pen.result = resolveKick(pen, match.random);
  pen.ballFrom = { x: SPOT.x, y: SPOT.y };
  pen.ballTo = { x: GOAL_X - 6, y: clamp(pen.aim.y, mouthTop() + 4, mouthBottom() - 4) };
  if (pen.result === 'miss') {
    pen.ballTo = { x: GOAL_X - 6, y: pen.aim.y < CENTER.y ? mouthTop() - 26 : mouthBottom() + 26 };
  }
  pen.homeTaken++;
  if (pen.result === 'goal') pen.homeGoals++;
  pen.log.push(`Round ${pen.round}: Harbor Town — ${pen.result}`);
  pen.gkDive = keeperDiveFor(pen, match.random);
  pen.state = 'flying';
  pen.stateT = 0;
  audio.kick(pen.power);
  return true;
}

function takeAiKick(match, audio) {
  const pen = match.penalties;
  const result = resolveAiKick(pen, match.random);
  pen.result = result;
  const corner = match.random() < 0.5 ? mouthTop() + 18 : mouthBottom() - 18;
  pen.ballFrom = { x: SPOT.x, y: SPOT.y };
  pen.ballTo = { x: GOAL_X - 6, y: result === 'miss' ? (corner < CENTER.y ? mouthTop() - 26 : mouthBottom() + 26) : corner };
  pen.awayTaken++;
  if (result === 'goal') pen.awayGoals++;
  pen.log.push(`Round ${pen.round}: Royal Oaks — ${result}`);
  pen.gkDive = corner;
  pen.state = 'flying';
  pen.stateT = 0;
  audio.kick(0.7);
}

export function penaltyScoreText(pen) {
  return `${pen.homeGoals} – ${pen.awayGoals}`;
}
