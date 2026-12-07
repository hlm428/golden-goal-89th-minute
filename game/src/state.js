// The match itself: players, ball, clock, score and the phase machine.
// Title -> kickoff -> playing -> (goal) -> full time -> golden goal ->
// penalties -> ended. The render and input files only read this state;
// the AI and physics files move it.
import {
  BALL_R,
  CENTER,
  CLOCK_RATE,
  FULL_TIME_CLOCK,
  GOAL_DEPTH,
  GOAL_MOUTH,
  GOLDEN_GOAL_CAP,
  GK_R,
  HOME,
  AWAY,
  KICKOFF_CLOCK,
  PHASES,
  PITCH,
  PLAYER_R,
} from './config.js';
import { clamp, formatClock, mulberry32 } from './random.js';

// Base spots for a 5-a-side line-up: keeper, two defenders, two forwards.
// `f` is the formation's fraction across the pitch from its own goal.
function formationSpots(team) {
  const dir = team.attackDir;
  const gx = dir === 1 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  const left = PITCH.x + PITCH.w * 0.5 - dir * PITCH.w * 0.28;
  const mid = PITCH.x + PITCH.w * 0.5 - dir * PITCH.w * 0.1;
  const fwd = PITCH.x + PITCH.w * 0.5 + dir * PITCH.w * 0.12;
  const cy = PITCH.y + PITCH.h / 2;
  return [
    { role: 'gk', num: 1, x: gx, y: cy, home: { x: gx, y: cy } },
    { role: 'df', num: 2, x: left, y: PITCH.y + PITCH.h * 0.3, home: { x: left, y: PITCH.y + PITCH.h * 0.3 } },
    { role: 'df', num: 3, x: left, y: PITCH.y + PITCH.h * 0.7, home: { x: left, y: PITCH.y + PITCH.h * 0.7 } },
    { role: 'fw', num: 10, x: fwd, y: PITCH.y + PITCH.h * 0.42, home: { x: fwd, y: PITCH.y + PITCH.h * 0.42 } },
    { role: 'fw', num: 9, x: mid, y: PITCH.y + PITCH.h * 0.62, home: { x: mid, y: PITCH.y + PITCH.h * 0.62 } },
  ];
}

function makePlayers(team) {
  return formationSpots(team).map((spot) => ({
    team: team === HOME ? 'home' : 'away',
    role: spot.role,
    num: spot.num,
    x: spot.x,
    y: spot.y,
    vx: 0,
    vy: 0,
    face: team.attackDir,
    stamina: 100,
    sprinting: false,
    home: { x: spot.home.x, y: spot.home.y },
    dive: 0, // goalkeeper dive timer, 0 when standing
    diveDir: 0,
  }));
}

export function createMatch(seed) {
  const random = mulberry32(seed);
  const match = {
    seed,
    random,
    phase: PHASES.TITLE,
    phaseT: 0, // seconds spent in this phase
    clock: KICKOFF_CLOCK,
    extraTime: 0, // real seconds spent in golden goal
    score: { home: 1, away: 1 },
    players: [...makePlayers(HOME), ...makePlayers(AWAY)],
    ball: { x: CENTER.x, y: CENTER.y, vx: 0, vy: 0, owner: null, lastTouch: 'home', trail: [], hotFrames: 0 },
    controlled: null, // the home player the keyboard moves
    goalFlash: 0, // banner timer after a goal
    lastScorer: null,
    paused: false,
    stats: {
      homeShots: 0,
      awayShots: 0,
      homeOnTarget: 0,
      awayOnTarget: 0,
      homePossessionMs: 0,
      awayPossessionMs: 0,
      homePasses: 0,
      awayPasses: 0,
    },
    hint: '',
    message: '',
    penalties: null,
    winner: null,
    kickoffTeam: 'home',
  };
  resetPositions(match, 'home');
  match.controlled = match.players.find((p) => p.team === 'home' && p.num === 10);
  return match;
}

// Put everyone back on their spots. `kicking` takes the kickoff at centre.
export function resetPositions(match, kicking) {
  const spots = [...formationSpots(HOME), ...formationSpots(AWAY)];
  match.players.forEach((player, i) => {
    player.x = spots[i].x;
    player.y = spots[i].y;
    player.vx = 0;
    player.vy = 0;
    player.stamina = Math.max(player.stamina, 60);
    player.dive = 0;
    player.diveDir = 0;
  });
  match.ball.x = CENTER.x;
  match.ball.y = CENTER.y;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.hotFrames = 0;
  match.ball.trail = [];
  const kicker = match.players.find(
    (p) => p.team === kicking && p.num === 10,
  );
  match.ball.owner = kicker;
  match.ball.lastTouch = kicking;
  match.kickoffTeam = kicking;
}

export function setPhase(match, phase) {
  match.phase = phase;
  match.phaseT = 0;
}

export function startMatch(match) {
  match.score = { home: 1, away: 1 };
  match.clock = KICKOFF_CLOCK;
  match.extraTime = 0;
  match.winner = null;
  match.penalties = null;
  match.stats = {
    homeShots: 0,
    awayShots: 0,
    homeOnTarget: 0,
    awayOnTarget: 0,
    homePossessionMs: 0,
    awayPossessionMs: 0,
    homePasses: 0,
    awayPasses: 0,
  };
  resetPositions(match, 'home');
  match.controlled = match.players.find((p) => p.team === 'home' && p.num === 10);
  setPhase(match, PHASES.KICKOFF);
}

export function clockText(match) {
  if (match.phase === PHASES.PENALTIES || match.phase === PHASES.ENDED) {
    return match.phase === PHASES.PENALTIES ? 'PEN' : 'FT';
  }
  if (match.clock >= FULL_TIME_CLOCK && match.score.home === match.score.away) {
    return `90:00+${String(Math.floor(match.extraTime)).padStart(2, '0')}`;
  }
  return formatClock(match.clock);
}

export function phaseLabel(match) {
  switch (match.phase) {
    case PHASES.TITLE:
      return 'CUP FINAL';
    case PHASES.KICKOFF:
      return 'KICK-OFF';
    case PHASES.PLAYING:
      return match.clock >= FULL_TIME_CLOCK ? 'GOLDEN GOAL' : 'FINAL';
    case PHASES.GOAL:
      return 'GOAL!';
    case PHASES.FULL_TIME:
      return 'FULL TIME';
    case PHASES.GOLDEN_GOAL:
      return 'GOLDEN GOAL';
    case PHASES.PENALTIES:
      return 'PENALTIES';
    case PHASES.ENDED:
      return match.winner === 'home' ? 'CHAMPIONS' : 'FULL TIME';
    default:
      return '';
  }
}

// Advance the match clock. Returns 'fulltime' when 90:00 arrives.
export function tickClock(match, dt) {
  if (match.phase !== PHASES.PLAYING && match.phase !== PHASES.GOLDEN_GOAL) return null;
  if (match.phase === PHASES.GOLDEN_GOAL) {
    match.extraTime += dt;
    match.clock = FULL_TIME_CLOCK + match.extraTime * CLOCK_RATE;
    return null;
  }
  match.clock += dt * CLOCK_RATE;
  if (match.clock >= FULL_TIME_CLOCK) {
    match.clock = FULL_TIME_CLOCK;
    return 'fulltime';
  }
  return null;
}

// Called when the ball crosses a goal line inside the mouth.
export function registerGoal(match, scoringTeam) {
  match.score[scoringTeam]++;
  match.lastScorer = scoringTeam;
  match.goalFlash = 2.6;
  setPhase(match, PHASES.GOAL);
  match.message = scoringTeam === 'home'
    ? 'Harbor Town take the lead in the 89th minute!'
    : 'Royal Oaks strike back — heartbreak in the rain.';
}

// After the goal banner, either resume or blow for full time.
export function afterGoal(match) {
  if (match.clock >= FULL_TIME_CLOCK) {
    return endRegulation(match);
  }
  resetPositions(match, match.lastScorer === 'home' ? 'away' : 'home');
  setPhase(match, PHASES.KICKOFF);
  return null;
}

// 90:00 arrives. A winner ends it; a draw goes to golden goal.
export function endRegulation(match) {
  if (match.score.home !== match.score.away) {
    match.winner = match.score.home > match.score.away ? 'home' : 'away';
    setPhase(match, PHASES.ENDED);
    return 'ended';
  }
  match.extraTime = 0;
  resetPositions(match, 'away');
  setPhase(match, PHASES.GOLDEN_GOAL);
  return 'goldengoal';
}

// Golden goal scored, or its cap ran out: penalties decide it.
export function endGoldenGoal(match, scorer) {
  if (scorer) {
    match.score[scorer]++;
    match.lastScorer = scorer;
    match.winner = scorer;
    match.goalFlash = 2.6;
    setPhase(match, PHASES.GOAL);
    return 'ended';
  }
  match.penalties = createPenalties(match);
  setPhase(match, PHASES.PENALTIES);
  return 'penalties';
}

function createPenalties(match) {
  return {
    round: 1,
    turn: 'home', // home kicks first, then they alternate
    homeGoals: 0,
    awayGoals: 0,
    homeTaken: 0,
    awayTaken: 0,
    aim: { x: CENTER.x + 560, y: CENTER.y },
    power: 0.5,
    powerDir: 1,
    state: 'aim', // aim -> flying -> result
    stateT: 0,
    ballFrom: { x: CENTER.x - 260, y: CENTER.y },
    ballTo: null,
    gkDive: 0,
    result: null, // 'goal' | 'saved' | 'miss'
    log: [],
    suddenDeath: false,
  };
}

// Is the ball inside either goal mouth, past the line?
export function ballInGoal(ball) {
  const top = CENTER.y - GOAL_MOUTH / 2;
  const bottom = CENTER.y + GOAL_MOUTH / 2;
  if (ball.y < top || ball.y > bottom) return null;
  if (ball.x < PITCH.x - GOAL_DEPTH) return 'away'; // home's goal is on the left; away scores there
  if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH) return 'home';
  return null;
}

// Keep the ball on the pitch, bouncing off the lines except through a mouth.
export function containBall(match) {
  const ball = match.ball;
  const top = CENTER.y - GOAL_MOUTH / 2;
  const bottom = CENTER.y + GOAL_MOUTH / 2;
  const inMouth = ball.y > top && ball.y < bottom;
  if (ball.y < PITCH.y + BALL_R) {
    ball.y = PITCH.y + BALL_R;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y > PITCH.y + PITCH.h - BALL_R) {
    ball.y = PITCH.y + PITCH.h - BALL_R;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  if (!inMouth) {
    if (ball.x < PITCH.x + BALL_R) {
      ball.x = PITCH.x + BALL_R;
      ball.vx = Math.abs(ball.vx) * 0.55;
    }
    if (ball.x > PITCH.x + PITCH.w - BALL_R) {
      ball.x = PITCH.x + PITCH.w - BALL_R;
      ball.vx = -Math.abs(ball.vx) * 0.55;
    }
  } else {
    // Behind the line but outside the net: dead ball, back to the keeper.
    if (ball.x < PITCH.x - GOAL_DEPTH - 4 || ball.x > PITCH.x + PITCH.w + GOAL_DEPTH + 4) {
      const gk = match.players.find((p) => p.role === 'gk' && p.team === (ball.x < CENTER.x ? 'home' : 'away'));
      ball.x = gk.x + (ball.x < CENTER.x ? 30 : -30);
      ball.y = gk.y;
      ball.vx = 0;
      ball.vy = 0;
      ball.owner = gk;
    }
  }
}

export function keepPlayersOnPitch(match) {
  for (const player of match.players) {
    const r = player.role === 'gk' ? GK_R : PLAYER_R;
    player.x = clamp(player.x, PITCH.x - GOAL_DEPTH + r * 0.4, PITCH.x + PITCH.w + GOAL_DEPTH - r * 0.4);
    player.y = clamp(player.y, PITCH.y + r, PITCH.y + PITCH.h - r);
  }
}

export function possessionShare(match) {
  const total = match.stats.homePossessionMs + match.stats.awayPossessionMs;
  if (total <= 0) return 50;
  return Math.round((match.stats.homePossessionMs / total) * 100);
}
