import { createGame } from '../game/src/world.js';
import { startMatch } from '../game/src/match.js';
import { stepGame } from '../game/src/simulation.js';
import { createIdleInput } from '../game/src/input.js';
const game = createGame(9); startMatch(game, { autopilot: false });
const input = createIdleInput();
for (let i = 0; i < 120; i++) stepGame(game, input, 1/60);
const g = game; g.phase = 'play'; g.restart = null;
const me = g.human.controlled = g.players.find(p => p.team === 0 && p.slot === 1);
const foe = g.players.find(p => p.team === 1 && p.role === 'FWD'); foe.x = -20; foe.y = 0; foe.facing = Math.PI;
g.ball.owner = foe; g.ball.x = -20.6; g.ball.y = 0; foe.decideT = 2;
me.x = -27; me.y = 0.3; me.state = 'run'; me.tackleCd = 0;
input.down.add('KeyD'); input.down.add('ShiftLeft');
for (let i = 0; i < 70; i++) {
  if (i === 25) input.pressed.add('KeyK');
  stepGame(game, input, 1/60);
  input.pressed.clear();
  const b = g.ball;
  if (i % 3 === 0 || i === 25) console.log(i, 'me', me.x.toFixed(2), me.y.toFixed(2), me.state, 'v', Math.hypot(me.vx, me.vy).toFixed(1), 'ctrl', g.human.controlled.name, 'ball', b.x.toFixed(2), b.y.toFixed(2), b.z.toFixed(2), b.owner ? b.owner.name : '-', 'foe', foe.x.toFixed(2), 'd', Math.hypot(me.x - b.x, me.y - b.y).toFixed(2), 'done', me.tackleDone);
}
