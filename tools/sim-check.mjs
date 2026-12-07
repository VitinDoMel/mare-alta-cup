// Plays whole AI-vs-AI matches headless with the game's own modules and prints the results,
// to catch runtime errors and check that the match plays out like football.
// Usage: node tools/sim-check.mjs [matches] [firstSeed]
import { createGame } from '../game/src/world.js';
import { startMatch, clockText } from '../game/src/match.js';
import { stepGame } from '../game/src/simulation.js';
import { createIdleInput } from '../game/src/input.js';
import { SIM } from '../game/src/config.js';

const matches = Number(process.argv[2] || 3);
const first = Number(process.argv[3] || 1);
for (let s = first; s < first + matches; s++) {
  const game = createGame(s);
  game.screen = 'match';
  startMatch(game, { autopilot: true });
  const idle = createIdleInput();
  const phases = {};
  const events = {};
  let steps = 0;
  const t0 = Date.now();
  while (game.phase !== 'result' && steps < 60 * 900) {
    stepGame(game, idle, SIM.dt);
    for (const e of game.events) events[e.name] = (events[e.name] || 0) + 1;
    game.events.length = 0;
    phases[game.phase] = (phases[game.phase] || 0) + 1;
    steps++;
  }
  const m = game.match;
  console.log(`seed ${s}: ${m.score[0]}-${m.score[1]} clock ${clockText(m)} steps ${steps} (${Date.now() - t0} ms)`);
  console.log('  scorers', m.scorers.map((x) => `${x.name}${x.own ? '(og)' : ''} ${x.minute}'`).join(', '));
  console.log('  stats', JSON.stringify(m.stats.map((st) => ({ ...st, possession: Math.round(st.possession) }))));
  console.log('  events', JSON.stringify(events));
  console.log('  phases', JSON.stringify(phases));
}
