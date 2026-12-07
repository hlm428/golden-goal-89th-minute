// Keyboard and mouse: the keyboard moves the ringed Harbor Town player,
// the mouse works the menus, aims the penalties and pauses the match.
import { PHASES, SHOT_CHARGE_MAX } from './config.js';
import { movePlayer, passBall, shoot } from './physics.js';
import { retargetControlled } from './ai.js';
import { startMatch, setPhase } from './state.js';
import { takePlayerKick } from './penalties.js';

const KEYS = new Set();

function moveVector() {
  let dx = 0;
  let dy = 0;
  if (KEYS.has('KeyA') || KEYS.has('ArrowLeft')) dx -= 1;
  if (KEYS.has('KeyD') || KEYS.has('ArrowRight')) dx += 1;
  if (KEYS.has('KeyW') || KEYS.has('ArrowUp')) dy -= 1;
  if (KEYS.has('KeyS') || KEYS.has('ArrowDown')) dy += 1;
  return { dx, dy };
}

export function createInput(match, audio, renderer, canvas) {
  let shotCharge = 0;
  let charging = false;

  function canvasPos(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function inside(point, box) {
    return !!box && point.x >= box.x && point.x <= box.x + box.w && point.y >= box.y && point.y <= box.y + box.h;
  }

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    KEYS.add(event.code);
    audio.unlock();

    if (event.code === 'KeyM') {
      const muted = audio.toggleMute();
      match.message = muted ? 'Sound off' : 'Sound on';
      return;
    }
    if (event.code === 'KeyP' || event.code === 'Escape') {
      if (match.phase !== PHASES.TITLE && match.phase !== PHASES.ENDED) {
        match.paused = !match.paused;
      }
      return;
    }
    if (event.code === 'KeyR') {
      startMatch(match);
      return;
    }
    if (event.code === 'Enter' && match.phase === PHASES.TITLE) {
      startMatch(match);
      audio.unlock();
      audio.whistle(false);
      return;
    }
    if (event.code === 'Space') {
      if (match.phase === PHASES.PLAYING || match.phase === PHASES.GOLDEN_GOAL) {
        charging = true;
        shotCharge = 0;
      }
    }
    if (event.code === 'KeyX') {
      if ((match.phase === PHASES.PLAYING || match.phase === PHASES.GOLDEN_GOAL) && match.ball.owner === match.controlled) {
        const { dx, dy } = moveVector();
        passBall(match, match.controlled, dx || match.controlled.face, dy || 0, audio);
        retargetControlled(match);
      }
    }
  }

  function onKeyUp(event) {
    KEYS.delete(event.code);
    if (event.code === 'Space' && charging) {
      charging = false;
      if ((match.phase === PHASES.PLAYING || match.phase === PHASES.GOLDEN_GOAL) && match.ball.owner === match.controlled) {
        shoot(match, match.controlled, Math.min(1, shotCharge / SHOT_CHARGE_MAX), audio);
      }
      shotCharge = 0;
    }
  }

  function onMouseMove(event) {
    const pos = canvasPos(event);
    if (match.phase === PHASES.PENALTIES && match.penalties && match.penalties.state === 'aim') {
      const goal = { x: 1204, top: 294, bottom: 450 };
      match.penalties.aim.x = Math.max(goal.x - 40, Math.min(goal.x + 24, pos.x));
      match.penalties.aim.y = Math.max(goal.top + 6, Math.min(goal.bottom - 6, pos.y));
    }
  }

  function onClick(event) {
    audio.unlock();
    const pos = canvasPos(event);
    if (match.phase === PHASES.TITLE) {
      if (inside(pos, match.titleButton)) {
        startMatch(match);
        audio.whistle(false);
      }
      return;
    }
    if (match.phase === PHASES.ENDED) {
      if (inside(pos, match.againButton)) startMatch(match);
      return;
    }
    if (match.phase === PHASES.PENALTIES) {
      takePlayerKick(match, audio);
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('click', onClick);

  return {
    // Called every frame while the match is live.
    step(dt) {
      if (charging && (match.phase === PHASES.PLAYING || match.phase === PHASES.GOLDEN_GOAL)) {
        shotCharge = Math.min(SHOT_CHARGE_MAX, shotCharge + dt);
      }
      if (match.paused) return;
      if (match.phase !== PHASES.PLAYING && match.phase !== PHASES.GOLDEN_GOAL) return;
      const player = match.controlled;
      if (!player) return;
      const { dx, dy } = moveVector();
      const sprint = KEYS.has('ShiftLeft') || KEYS.has('ShiftRight');
      movePlayer(match, player, dx, dy, dt, sprint);
      // The ball carrier's team-mate in front gets the pass, and the ring
      // follows whoever ends up nearest the ball.
      if (match.ball.owner && match.ball.owner.team === 'home') {
        retargetControlled(match);
      }
    },
    get charge() {
      return charging ? shotCharge / SHOT_CHARGE_MAX : 0;
    },
  };
}
