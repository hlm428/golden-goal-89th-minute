// Screenshot staging: ?shot=cover|dribble|goal|final&seed=1 renders one
// frozen, deterministic scene of the real game for screenshots/.
// These are real renders of the game's own code, not composited images.
import { CENTER, PHASES, PITCH } from './config.js';
import { createMatch, resetPositions, setPhase, startMatch } from './state.js';

function kickoffScene(match) {
  startMatch(match);
  setPhase(match, PHASES.KICKOFF);
  match.clock = 89 * 60;
  return match;
}

function dribbleScene(match) {
  startMatch(match);
  setPhase(match, PHASES.PLAYING);
  match.clock = 89 * 60 + 41;
  // Close-up duel at the edge of the box: No. 10 drives right with a defender pressing.
  const ten = match.players.find((p) => p.team === 'home' && p.num === 10);
  ten.x = 972;
  ten.y = CENTER.y - 12;
  ten.face = 1;
  ten.sprinting = true;
  ten.stamina = 74;
  match.ball.owner = ten;
  match.ball.x = ten.x + 28;
  match.ball.y = ten.y + 8;
  match.ball.trail = [
    { x: ten.x - 52, y: ten.y + 42 },
    { x: ten.x - 24, y: ten.y + 34 },
    { x: ten.x + 4, y: ten.y + 22 },
    { x: match.ball.x - 6, y: match.ball.y + 3 },
  ];
  const pressing = match.players.find((p) => p.team === 'away' && p.num === 2);
  pressing.x = 1034;
  pressing.y = CENTER.y + 32;
  pressing.face = -1;
  const coverDef = match.players.find((p) => p.team === 'away' && p.num === 3);
  if (coverDef) {
    coverDef.x = 840;
    coverDef.y = PITCH.y + PITCH.h - 40;
  }
  const keeper = match.players.find((p) => p.team === 'away' && p.role === 'gk');
  keeper.x = PITCH.x + PITCH.w - 16;
  keeper.y = CENTER.y - 8;
  match.hint = '';
  // Render-only camera framing the close-up duel, penalty box line, and right goal.
  match.camera = { x: 1057, y: CENTER.y - 1, zoom: 3.5 };
  return match;
}

function goalScene(match) {
  startMatch(match);
  setPhase(match, PHASES.GOAL);
  match.clock = 89 * 60 + 57;
  match.score = { home: 2, away: 1 };
  match.goalFlash = 2.6;
  match.lastScorer = 'home';
  match.message = 'Harbor Town take the lead in the 89th minute!';
  // The ball is in the net, the scorer wheels away, the keeper is beaten.
  match.ball.owner = null;
  match.ball.x = PITCH.x + PITCH.w + 14;
  match.ball.y = CENTER.y - 20;
  match.ball.trail = [
    { x: PITCH.x + PITCH.w - 260, y: CENTER.y + 30 },
    { x: PITCH.x + PITCH.w - 160, y: CENTER.y + 6 },
    { x: PITCH.x + PITCH.w - 70, y: CENTER.y - 12 },
  ];
  const ten = match.players.find((p) => p.team === 'home' && p.num === 10);
  ten.x = PITCH.x + PITCH.w - 190;
  ten.y = CENTER.y + 90;
  const keeper = match.players.find((p) => p.team === 'away' && p.role === 'gk');
  keeper.x = PITCH.x + PITCH.w - 12;
  keeper.y = CENTER.y + 52;
  keeper.dive = 0.4;
  keeper.diveDir = 1;
  return match;
}

function penaltyScene(match) {
  startMatch(match);
  match.score = { home: 1, away: 1 };
  match.clock = 90 * 60;
  match.extraTime = 75;
  match.penalties = {
    round: 3,
    turn: 'home',
    homeGoals: 2,
    awayGoals: 1,
    homeTaken: 2,
    awayTaken: 2,
    aim: { x: PITCH.x + PITCH.w - 10, y: CENTER.y - 52 },
    power: 0.72,
    powerDir: 1,
    state: 'aim',
    stateT: 0,
    ballFrom: { x: PITCH.x + PITCH.w - 330, y: CENTER.y },
    ballTo: null,
    gkDive: 0,
    result: null,
    log: ['Round 1: Harbor Town — goal', 'Round 1: Royal Oaks — saved', 'Round 2: Harbor Town — goal', 'Round 2: Royal Oaks — goal'],
    suddenDeath: false,
  };
  match.ball.owner = null;
  match.ball.x = PITCH.x + PITCH.w - 330;
  match.ball.y = CENTER.y;
  setPhase(match, PHASES.PENALTIES);
  return match;
}

function finalScene(match) {
  startMatch(match);
  match.score = { home: 2, away: 1 };
  match.clock = 90 * 60;
  match.winner = 'home';
  match.stats = {
    homeShots: 9,
    awayShots: 6,
    homeOnTarget: 5,
    awayOnTarget: 2,
    homePossessionMs: 132000,
    awayPossessionMs: 98000,
    homePasses: 41,
    awayPasses: 33,
  };
  setPhase(match, PHASES.ENDED);
  return match;
}

export function stagedMatch(shot, seed) {
  const match = createMatch(seed);
  switch (shot) {
    case 'dribble':
      return dribbleScene(match);
    case 'goal':
      return goalScene(match);
    case 'penalties':
      return penaltyScene(match);
    case 'final':
      return finalScene(match);
    case 'cover':
    default:
      return kickoffScene(match);
  }
}

export { resetPositions };
