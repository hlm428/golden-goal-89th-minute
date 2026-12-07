[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/hlm428/golden-goal-89th-minute/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/hlm428/golden-goal-89th-minute/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# The 89th Minute — Golden Goal Cup Final

A complete 5-a-side soccer game for the [make.fun bounty "Make the best soccer game"](https://make.fun/bounty/best-soccer-game-20261207-1600). You are Harbor Town's No. 10 in the cup final against Royal Oaks. It is 1–1, it is raining, and the clock reads 89:00. Three minutes left — one goal wins the cup.

## Rules

- **The last minute:** the match starts at 89:00 and the whistle blows at 90:00. Score and you are champions; stay level and the cup is decided by golden goal — next goal wins — and then by a penalty shootout if nobody scores.
- **5-a-side:** four outfield players and a keeper per team on a rain-soaked night pitch under floodlights, with a crowd in the stands and rain on the grass.
- **You control the ringed player:** the keyboard always moves the Harbor Town player nearest the ball. Your team-mates run into space ahead of you; Royal Oaks press in twos and their keeper dives at shots.
- **Passing, pressing, shooting and stamina:** sprinting drains stamina, a tired player loses the ball more easily, and a shot from space with the keeper beaten is worth more than a hopeful hit from halfway.
- **Penalties:** five rounds a side, then sudden death. Aim with the mouse inside the goal, watch the power bar swing, click to shoot — a hard shot to the corner beats the keeper, a soft central one does not.
- **Finish:** the final whistle brings the trophy (or the heartbreak), with shots, shots on target, possession and passes, and a button to play again.

## Controls

- **WASD / arrow keys** — move the ringed player
- **Space** — shoot (hold to charge for power, aim at the far corner)
- **X** — short pass to the best team-mate in the direction you are moving
- **Shift** — sprint (drains stamina)
- **P / Esc** — pause · **M** — mute · **R** — restart
- **Mouse** — menus, pause and restart buttons; aim and shoot in the penalty shootout

## How to play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and open http://localhost:8080). No build step, no network requests, no libraries — plain Canvas 2D, procedural art (striped wet grass, floodlights, crowd, rain, confetti) and synthesised WebAudio sound (whistle, boot thump, crowd roar, rain), all in `game/`. Screenshots are staged with `?shot=cover|dribble|goal|final`.

## Files

- `game/index.html` + `game/src/` — the game: `config.js` (pitch, clock, teams, tuning), `random.js` (seeded RNG), `audio.js` (synth sound), `state.js` (match state machine, clock, goals, full time, golden goal), `physics.js` (ball, dribbling, passes, shots, tackles, keeper saves), `ai.js` (team-mate runs, opponent pressing, keeper positioning), `penalties.js` (the shootout), `render.js` (pitch, players, scoreboard, screens), `input.js` (keyboard + mouse), `shots.js` (screenshot staging), `main.js` (loop and wiring)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game: cover (kick-off, whole pitch, both goals, both teams, 1–1, 89:00), the dribble (No. 10 past a defender, "Space ahead — shoot!"), the goal (ball in the net, GOAL!, 2–1), the final whistle (trophy, 2–1, match stats)

Built for the make.fun bounty — [play the bounty on make.fun](https://make.fun/bounty/best-soccer-game-20261207-1600?ref=400yns85).
