[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/VitinDoMel/mare-alta-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/VitinDoMel/mare-alta-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

# Maré Alta Cup

Seven-a-side football on a sand-rimmed pitch by the sea, at sunset. You play **Corsários do Cais**
(coral, navy sash) against **Gaivotas FC** (sand-white, teal stripes) in a full 90-minute match,
squeezed into five real minutes, filmed by a tilted broadcast camera that pans with the ball.

![Cover](screenshots/1-cover.jpg)

## Play

No build step, no network, no libraries: `game/` is plain static files.

```sh
node tools/serve.mjs          # then open http://localhost:8080 in desktop Chrome
```

Any static server pointed at `game/` works too.

| Key / mouse | With the ball | Without the ball |
| --- | --- | --- |
| WASD / arrows | run | run |
| Shift | sprint (drains stamina) | sprint |
| J | short pass to the highlighted teammate | switch to the teammate best placed for the ball |
| K | through ball into the runner's path | tackle (a sliding tackle when sprinting) |
| left click | short pass (tap) or shot (hold) at the cursor | tackle |
| right click | through ball to the cursor | switch player |
| hold Space | charge a shot: more power means more pace **and more rise** | — |
| hold L | — | a second teammate joins the press |
| mouse | aims passes, through balls and shots at the cursor | |
| P / Esc, M, Enter | pause, mute, skip the replay | |

## What is in it

- **The match**: kickoff, two halves with a running clock, half time, full time and a result
  screen with scorers, possession, shots, shots on target, passes, tackles, saves and the
  player of the match; throw-ins, corners and goal kicks; rematch with Enter.
- **Passing and shooting**: ground passes weighted to arrive, lofted long balls, through balls
  led into space, and a charged shot whose speed and loft grow with the charge. The power bar
  shows the band that stays under the crossbar from where you stand; overcharge and it sails over.
  Passes carry an error that grows with distance, tiredness and pressure, and hard balls can be
  miscontrolled.
- **Defending**: standing pokes and sliding tackles that lock on to a nearby ball, a press you can
  double up, automatic and manual player switching, and stamina that drains on the sprint and
  makes tired players slower and less accurate.
- **AI**: a shape that shifts with the ball, a goal-side presser and a cover man, zonal marking,
  support angles and forward runs; carriers weigh shots, every pass by how much time an
  interceptor would have, through balls and dribbles. Goalkeepers narrow the angle, react to the
  strike, dive, catch or parry, claim loose balls, rush one-on-ones and distribute.
- **Feel**: 3D ball flight with bounce, curl, a shadow that shrinks as it rises and a speed streak;
  spring-mesh nets that bulge; posts that ring; fans who jump, wave flags and pop flashes for
  their side; confetti; a slow-motion replay of every goal from a low pitch-side camera;
  all sound synthesised with Web Audio (kicks, whistle, post, net, crowd bed, roar and groans).

## Code

`game/src/` is split by job: `simulation.js` steps the match; `match.js` holds the laws and
clock; `ball.js`, `players.js`, `actions.js` are the physics and the moves; `ai-team.js`,
`ai-carrier.js`, `goalkeeper.js` and `human.js` decide what players do; `camera.js` projects the
world; `stadium.js`, `pitch.js`, `net.js`, `crowd.js`, `draw-player.js`, `draw-ball.js`,
`particles.js` and `render.js` draw it; `hud.js` and `screens.js` are the overlays; `audio.js`
makes the sound; `replay.js` records and plays back; `shots.js` stages the screenshot scenes by
simulating a real AI-vs-AI match from a seed (`?shot=cover|goal|replay|result&seed=7`).

`tools/` holds the local server, a headless match checker (`node tools/sim-check.mjs 5`), and the
Chrome DevTools scripts used to take the screenshots and drive the game with real key and mouse
events while testing.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` and writes `dossier.json` with the unchanged
`vendor/makefun-game.ts`; two runs write the same bytes.

MIT licensed (see `LICENSE`).
