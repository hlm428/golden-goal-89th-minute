// The 89th Minute — shared constants for the cup-final game.
// Everything that tunes the match lives here so the other files stay small.
export const CANVAS_W = 1280;
export const CANVAS_H = 720;

// The pitch sits under the scoreboard bar, with stands on all four sides.
export const PITCH = { x: 76, y: 104, w: 1128, h: 540 };
export const GOAL_MOUTH = 156; // height of the goal opening, centred on the pitch
export const GOAL_DEPTH = 30; // how far the net sticks out past the line
export const CENTER = { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };

// Clock: the final starts at 89:00 and the whistle blows at 90:00.
// One game second takes four real seconds, so the last minute lasts four
// real minutes — short, tense, and every touch can be the winner.
export const KICKOFF_CLOCK = 89 * 60;
export const FULL_TIME_CLOCK = 90 * 60;
export const CLOCK_RATE = 0.25; // game seconds per real second
export const GOLDEN_GOAL_CAP = 75; // real seconds of extra time, then penalties

// Match flow.
export const PHASES = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAYING: 'playing',
  GOAL: 'goal',
  FULL_TIME: 'fulltime',
  GOLDEN_GOAL: 'goldengoal',
  PENALTIES: 'penalties',
  ENDED: 'ended',
};

// Teams. Harbor Town (home, sky blue) attacks the right-hand goal;
// Royal Oaks (away, deep red) attacks the left-hand goal.
export const HOME = {
  name: 'Harbor Town',
  short: 'HAR',
  color: '#38bdf8',
  dark: '#0369a1',
  attackDir: 1,
};
export const AWAY = {
  name: 'Royal Oaks',
  short: 'RYL',
  color: '#ef4444',
  dark: '#991b1b',
  attackDir: -1,
};
export const GK_COLOR = '#facc15';

// Player tuning.
export const PLAYER_R = 13;
export const GK_R = 14;
export const BALL_R = 7;
export const WALK_SPEED = 235;
export const SPRINT_SPEED = 330;
export const SPRINT_DRAIN = 34; // stamina per second while sprinting
export const SPRINT_REGEN = 18; // stamina per second otherwise
export const BALL_FRICTION = 0.94; // loose-ball slowdown per 60fps step
export const DRIBBLE_OFFSET = 20; // ball sits this far ahead of its owner
export const PASS_SPEED = 520;
export const SHOT_SPEED = 780;
export const SHOT_CHARGE_MAX = 0.9; // seconds held to reach full power

// AI tuning.
export const PRESS_RADIUS = 250; // defenders start pressing inside this
export const TACKLE_RADIUS = 19;
export const TACKLE_CHANCE = 0.02; // per 60fps step while in range
export const GK_SAVE_RADIUS = 46;
export const GK_REACT = 0.16; // seconds before the keeper commits to a dive

// Presentation.
export const CROWD_ROWS = 3;
export const RAIN_DROPS = 260;
