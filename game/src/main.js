// The 89th Minute — main loop and wiring.
// Owns the animation frame, the phase timers, the possession clock and the
// goal-banner / full-time / penalty transitions. The game code lives in the
// other files; this one only connects them.
import { CANVAS_H, CANVAS_W, GOLDEN_GOAL_CAP, PHASES } from './config.js';
import { mulberry32 } from './random.js';
import { createAudio } from './audio.js';
import { createMatch, afterGoal, endGoldenGoal, keepPlayersOnPitch, setPhase } from './state.js';
import { stepPhysics, separatePlayers } from './physics.js';
import { stepAI, retargetControlled } from './ai.js';
import { stepPenalties } from './penalties.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { stagedMatch } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = parseInt(params.get('seed') ?? '1', 10) || 1;
const shot = params.get('shot');
const random = mulberry32(seed * 7919 + 13);

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;
const ctx = canvas.getContext('2d');

const audio = createAudio();
const renderer = createRenderer(random);
const match = shot ? stagedMatch(shot, seed) : createMatch(seed);
const input = createInput(match, audio, renderer, canvas);

// A staged screenshot page is frozen: the scene holds still for the camera.
const frozen = !!shot;
if (frozen && match.phase === PHASES.GOAL) renderer.burstConfetti(640, 200, 160);

let last = performance.now();
let time = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;

  if (!match.paused && !frozen) {
    match.phaseT += dt;
    switch (match.phase) {
      case PHASES.KICKOFF:
        if (match.phaseT > 1.1) {
          setPhase(match, PHASES.PLAYING);
          audio.whistle(false);
        }
        break;
      case PHASES.PLAYING:
      case PHASES.GOLDEN_GOAL: {
        input.step(dt);
        stepAI(match, dt, audio);
        stepPhysics(match, dt, audio);
        separatePlayers(match);
        keepPlayersOnPitch(match);
        // Possession clock.
        if (match.ball.owner) {
          if (match.ball.owner.team === 'home') match.stats.homePossessionMs += dt * 1000;
          else match.stats.awayPossessionMs += dt * 1000;
        }
        // Hint: open space in the attacking third.
        const controlled = match.controlled;
        if (match.ball.owner === controlled && controlled) {
          const goalX = 1204;
          const nearGoal = controlled.x > goalX - 420;
          const nearestDef = Math.min(
            ...match.players
              .filter((p) => p.team === 'away' && p.role !== 'gk')
              .map((p) => Math.hypot(p.x - controlled.x, p.y - controlled.y)),
          );
          match.hint = nearGoal && nearestDef > 70 ? 'Space ahead — shoot!' : '';
        } else {
          match.hint = '';
        }
        break;
      }
      case PHASES.GOAL: {
        match.goalFlash = Math.max(0, match.goalFlash - dt);
        if (match.phaseT > 2.8) {
          const result = afterGoal(match);
          if (result === 'ended') audio.whistle(true);
        }
        break;
      }
      case PHASES.PENALTIES: {
        const event = stepPenalties(match, dt, audio);
        if (event === 'goal') {
          renderer.burstConfetti(1100, 200, 90);
          audio.cheer();
        }
        if (event === 'saved') audio.groan();
        if (event === 'decided') {
          setPhase(match, PHASES.ENDED);
          audio.whistle(true);
        }
        break;
      }
      default:
        break;
    }
    if (match.phase === PHASES.GOLDEN_GOAL && match.extraTime >= GOLDEN_GOAL_CAP && match.penalties === null) {
      endGoldenGoal(match, null);
    }
  }

  renderer.render(ctx, match, time, frozen ? 0 : dt);
  requestAnimationFrame(frame);
}

// A small read-only handle for the verification script: it plays the real
// game through real inputs, and only reads state through this object.
window.__game = {
  match,
  start() {
    if (match.phase === PHASES.TITLE) {
      const evt = new KeyboardEvent('keydown', { code: 'Enter' });
      window.dispatchEvent(evt);
    }
  },
  keys(codes, ms) {
    for (const code of codes) window.dispatchEvent(new KeyboardEvent('keydown', { code }));
    return new Promise((resolve) => {
      setTimeout(() => {
        for (const code of codes) window.dispatchEvent(new KeyboardEvent('keyup', { code }));
        resolve();
      }, ms);
    });
  },
  click(x, y) {
    const rect = canvas.getBoundingClientRect();
    canvas.dispatchEvent(
      new MouseEvent('click', {
        clientX: rect.left + (x / canvas.width) * rect.width,
        clientY: rect.top + (y / canvas.height) * rect.height,
        bubbles: true,
      }),
    );
  },
  state() {
    return {
      phase: match.phase,
      clock: match.clock,
      score: { ...match.score },
      ball: { x: match.ball.x, y: match.ball.y, owner: match.ball.owner ? match.ball.owner.num : null, ownerTeam: match.ball.owner ? match.ball.owner.team : null },
      controlled: match.controlled ? match.controlled.num : null,
      controlledPos: match.controlled ? { x: match.controlled.x, y: match.controlled.y } : null,
      penalties: match.penalties
        ? { round: match.penalties.round, turn: match.penalties.turn, state: match.penalties.state, home: match.penalties.homeGoals, away: match.penalties.awayGoals }
        : null,
      winner: match.winner,
    };
  },
};

requestAnimationFrame(frame);
