// One fixed simulation step of the whole match, in order: human input, team AI, keepers,
// bodies, tackles, ball and nets, possession, the laws of the game, crowd and camera.
import { stepBallPhysics, dribbleWithOwner, recordBallTrail } from './ball.js';
import { catchBallInNet, updateNet } from './net.js';
import { tickPlayer, separatePlayers } from './players.js';
import { resolveTackles, collectLooseBall } from './actions.js';
import { updateTeamAI } from './ai-team.js';
import { updateGoalkeepers } from './goalkeeper.js';
import { updateHuman } from './human.js';
import { updateMatch, checkBallEvents, setupKickoff } from './match.js';
import { recordFrame, stepReplay, finishReplay } from './replay.js';
import { updateCrowd, exciteCrowd } from './crowd.js';
import { updateParticles, spawnConfetti, spawnTurf } from './particles.js';
import { followBall } from './camera.js';

export function stepGame(game, input, dt) {
  game.time += dt;
  const firstEvent = game.events.length;
  if (game.phase === 'replay') {
    if (stepReplay(game, dt)) endReplay(game);
  } else if (game.phase !== 'result') {
    stepPlay(game, input, dt);
  }
  reactToEvents(game, firstEvent);
  updateCrowd(game.crowd, game, dt);
  updateParticles(game, dt);
  followBall(game.camera, game.ball, dt);
}

export function endReplay(game) {
  finishReplay(game);
  setupKickoff(game, game.match.concede);
}

function stepPlay(game, input, dt) {
  const phase = game.phase;
  const live = phase === 'play';
  if (live) {
    updateHuman(game, input, dt);
    updateTeamAI(game, dt);
    updateGoalkeepers(game, dt);
  } else if (phase === 'restart') {
    updateTeamAI(game, dt);
  }
  if (phase !== 'kickoff' && phase !== 'halftime' && phase !== 'fulltime') {
    for (const p of game.players) tickPlayer(p, dt);
    separatePlayers(game.players);
  }
  if (live) resolveTackles(game);
  const b = game.ball;
  if (b.owner) {
    const p = b.owner;
    if (p.isGK && (p.holdT > 0 || (game.restart && game.restart.taker === p && game.restart.type !== 'goalkick'))) {
      b.x = p.x + Math.cos(p.facing) * 0.35;
      b.y = p.y + Math.sin(p.facing) * 0.35;
      b.z = 1.05;
      b.vx = 0;
      b.vy = 0;
    } else dribbleWithOwner(b, p, dt);
  } else if (phase !== 'restart') {
    stepBallPhysics(game, dt);
  }
  for (const net of game.nets) {
    catchBallInNet(game, net);
    updateNet(net, dt);
  }
  if (live) {
    collectLooseBall(game);
    if (game.pass) {
      game.pass.t += dt;
      if (game.pass.t > 3 || b.owner) game.pass = null;
    }
    checkBallEvents(game);
  }
  updateMatch(game, dt);
  recordBallTrail(b);
  if (phase === 'play' || phase === 'goal') recordFrame(game);
}

/** The world's reactions to this step's events: crowd noise, confetti, kicked-up turf. */
function reactToEvents(game, from) {
  for (let i = from; i < game.events.length; i++) {
    const e = game.events[i];
    if (e.name === 'goal') {
      exciteCrowd(game.crowd, 1, e.team, 6);
      spawnConfetti(game, e.team, e.x * 0.8, game.ball.y * 0.5);
    } else if (e.name === 'save' || e.name === 'post' || e.name === 'miss') {
      exciteCrowd(game.crowd, 0.7);
    } else if (e.name === 'slide') {
      spawnTurf(game, e.x, e.y, 12);
    } else if (e.name === 'tackle' && e.won) {
      spawnTurf(game, e.x, e.y, 6);
    } else if (e.name === 'kick' && e.kind === 'shot') {
      exciteCrowd(game.crowd, 0.5);
    }
  }
}
