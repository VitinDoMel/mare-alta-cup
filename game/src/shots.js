// Screenshot scenes (?shot=cover|goal|replay|result|title&seed=N): plays a real match between
// the two AIs from the seed, step by step with the game's own simulation, until the moment
// the scene wants, then hands the frozen state to the renderer.
import { SIM, PITCH } from './config.js';
import { stepGame } from './simulation.js';
import { startMatch } from './match.js';
import { createIdleInput } from './input.js';
import { dist } from './math.js';

const HALF_L = PITCH.length / 2;

export function stageScene(game, scene) {
  const idle = createIdleInput();
  game.screen = scene === 'title' ? 'title' : 'match';
  game.attract = scene === 'title';
  startMatch(game, { autopilot: true });
  let steps = 0;
  const step = () => {
    stepGame(game, idle, SIM.dt);
    game.events.length = 0;
    steps += 1;
  };
  const runUntil = (done, limit) => {
    const end = steps + limit;
    while (!done() && steps < end && game.phase !== 'result') step();
  };
  switch (scene) {
    case 'cover': {
      runUntil(() => game.match.clock > 25 * 60, 60 * 400);
      const shotInFlight = () => {
        const b = game.ball;
        const diving = game.players.some((p) => p.isGK && p.state === 'dive');
        return b.kind === 'shot' && !b.owner && b.z > 0.7 && diving && Math.abs(b.x) > HALF_L - 18 && Math.abs(b.x) < HALF_L - 1;
      };
      runUntil(shotInFlight, 60 * 240);
      takeControlNearBall(game);
      break;
    }
    case 'goal':
      runUntil(() => game.phase === 'goal' && game.phaseT < 2.25, 60 * 600);
      takeControlNearBall(game);
      break;
    case 'replay':
      runUntil(() => game.phase === 'replay' && game.replay.cursor > game.replay.goalIndex - 24, 60 * 600);
      break;
    case 'result':
      runUntil(() => game.phase === 'result', 60 * 700);
      game.phase = 'result';
      break;
    default:
      runUntil(() => false, 60 * 9);
      break;
  }
  return steps;
}

/** Shows the human's selection ring on the home player nearest the ball. */
function takeControlNearBall(game) {
  const b = game.ball;
  let best = null;
  for (const p of game.players) {
    if (p.team !== game.human.team || p.isGK) continue;
    if (!best || dist(p.x, p.y, b.x, b.y) < dist(best.x, best.y, b.x, b.y)) best = p;
  }
  game.human.controlled = best;
  game.autopilot = false;
}
