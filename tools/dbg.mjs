import { createGame } from '../game/src/world.js';
import { startMatch } from '../game/src/match.js';
import { stepGame } from '../game/src/simulation.js';
import { createIdleInput } from '../game/src/input.js';
const game = createGame(3); startMatch(game, { autopilot: true });
const idle = createIdleInput();
for (let i=0;i<60*40;i++){ stepGame(game, idle, 1/60);
  const ev = game.events.map(e=>e.name).join(','); game.events.length=0;
  const b=game.ball;
  if(i%15===0 || ev.includes('kick')) {
    const r=game.roles;
    const near = game.players.map(p=>[Math.hypot(p.x-b.x,p.y-b.y),p]).sort((a,c)=>a[0]-c[0])[0];
    console.log((i/60).toFixed(2), game.phase, 'ball', b.x.toFixed(1), b.y.toFixed(1), b.z.toFixed(2), 'v', b.vx.toFixed(1), b.vy.toFixed(1), b.owner?('own '+b.owner.name):'', ev, 'chasers', r[0].chaser?.name, r[1].chaser?.name, 'near', near[1].name, near[0].toFixed(2), 'cd', near[1].cooldown.toFixed(2), near[1].state);
  }
}
