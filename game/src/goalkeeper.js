// Goalkeepers: narrow the angle on the line between ball and goal, read incoming shots and
// dive across, catch or parry, claim loose balls in the box, rush out at a one-on-one,
// and restart play by throwing or kicking to an open teammate.
import { PITCH } from './config.js';
import { clamp, dist, normalize } from './math.js';
import { runTo, facePoint, isLocked, setState } from './players.js';
import { giveBall, kickBall, passTo } from './actions.js';
import { bestPass } from './ai-carrier.js';
import { emit } from './world.js';

const HALF_L = PITCH.length / 2;
const GW = PITCH.goalWidth / 2;

export function updateGoalkeepers(game, dt) {
  for (const gk of game.players) if (gk.isGK) updateKeeper(game, gk, dt);
}

const inOwnBox = (x, y, g) => x * g > HALF_L - PITCH.boxDepth && Math.abs(y) < PITCH.boxWidth / 2;

function updateKeeper(game, gk, dt) {
  const g = -game.teams[gk.team].dir; // sign of the x of the goal he guards
  const gx = g * HALF_L;
  const b = game.ball;
  if (isLocked(gk)) {
    checkSave(game, gk, g);
    return;
  }
  if (b.owner === gk) {
    holdAndDistribute(game, gk, g, dt);
    return;
  }
  if (readShot(game, gk, g, gx, dt)) {
    checkSave(game, gk, g);
    return;
  }
  if (!b.owner && gk.cooldown <= 0 && inOwnBox(b.x, b.y, g) && b.z < 2.3 && keeperIsFirst(game, gk)) {
    runTo(gk, b.x, b.y, true, false, dt, 0.6);
    if (dist(gk.x, gk.y, b.x, b.y) < 1.15 && Math.hypot(b.vx, b.vy) < 22) claimBall(game, gk);
    return;
  }
  const carrier = b.owner;
  if (carrier && carrier.team !== gk.team && inOwnBox(carrier.x, carrier.y, g) && dist(carrier.x, carrier.y, gx, 0) < 13) {
    runTo(gk, carrier.x, carrier.y, true, false, dt, 0.5);
    if (dist(gk.x, gk.y, b.x, b.y) < 1.2 && gk.tackleCd <= 0) {
      gk.tackleCd = 1.0;
      if (game.rng.next() < 0.5) {
        claimBall(game, gk);
        setState(carrier, 'stumble', 0.4);
      }
    }
    return;
  }
  // Angle play: stand on the line from the goal centre to the ball.
  const dGoal = dist(b.x, b.y, gx, 0);
  const n = normalize(b.x - gx, b.y);
  const adv = clamp(dGoal * 0.11, 0.8, 7);
  const tx = gx + n.x * adv;
  const ty = clamp(n.y * adv, -GW + 0.3, GW - 0.3);
  runTo(gk, tx, ty, dGoal < 25, false, dt, 1.2);
  if (Math.hypot(gk.vx, gk.vy) < 1.5) facePoint(gk, b.x, b.y, dt);
}

function keeperIsFirst(game, gk) {
  const b = game.ball;
  const mine = dist(gk.x, gk.y, b.x, b.y);
  for (const o of game.players) {
    if (o.team === gk.team) continue;
    if (dist(o.x, o.y, b.x, b.y) < mine * 0.8) return false;
  }
  return true;
}

/** Watches a ball flying at goal: shuffles across, or dives when it is out of reach. */
function readShot(game, gk, g, gx, dt) {
  const b = game.ball;
  if (b.owner || b.vx * g < 4 || b.shotId === gk.beatenShot) return false;
  const tl = (gx - b.x) / b.vx;
  if (tl <= 0 || tl > 1.6) return false;
  const yl = b.y + b.vy * tl;
  const zl = b.z + b.vz * tl - 0.5 * 9.81 * tl * tl;
  if (Math.abs(yl) > GW + 1.2 || zl > PITCH.goalHeight + 0.8) return false;
  const ti = Math.max(0.01, (gk.x - b.x) / b.vx);
  const yi = b.y + b.vy * ti;
  const dy = yi - gk.y;
  const reacting = b.kind === 'shot' && b.flightT < 0.17;
  if (Math.abs(dy) > 0.85 && ti < 0.5 && !reacting) {
    const skill = 0.78 + game.rng.next() * 0.3;
    setState(gk, 'dive', 0.62);
    gk.diveDir = Math.sign(dy);
    gk.vy = gk.diveDir * clamp(Math.abs(dy) / Math.max(ti, 0.16), 3, 7.6) * skill;
    gk.vx = 0;
    gk.facing = g > 0 ? Math.PI : 0;
    emit(game, 'dive', {});
    return true;
  }
  runTo(gk, gk.x, clamp(yi, -GW - 0.5, GW + 0.5), true, false, dt, 0.4);
  gk.facing = g > 0 ? Math.PI : 0;
  return true;
}

/** Whether the ball is in the keeper's reach this step, and what he does with it. */
function checkSave(game, gk, g) {
  const b = game.ball;
  if (b.owner || b.shotId === gk.beatenShot || b.inGoal) return;
  if (b.vx * g < 1) return;
  const diving = gk.state === 'dive';
  let inReach;
  if (diving) {
    const along = (b.y - gk.y) * gk.diveDir;
    inReach = Math.abs(b.x - gk.x) < 0.85 && along > -0.6 && along < 1.7 && b.z < 1.8;
  } else if (gk.state === 'down' || gk.state === 'getup') {
    inReach = false;
  } else {
    inReach = dist(gk.x, gk.y, b.x, b.y) < 0.95 && b.z < 2.5;
  }
  if (!inReach) return;
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  const chance = 0.94 - Math.max(0, speed - 17) * 0.028 - (diving ? 0.1 : 0);
  if (game.rng.next() > chance) {
    gk.beatenShot = b.shotId;
    return;
  }
  game.match.stats[1 - gk.team].onTarget += b.kind === 'shot' ? 1 : 0;
  game.match.stats[gk.team].saves += 1;
  gk.rating += 0.8;
  if (speed < 21 && !diving) {
    claimBall(game, gk);
    emit(game, 'save', { caught: true });
    return;
  }
  b.vx = -g * (3 + game.rng.next() * 5);
  b.vy = (game.rng.next() - 0.5) * 9 + (diving ? gk.diveDir * 3 : 0);
  b.vz = 2 + game.rng.next() * 3.5;
  b.kind = 'loose';
  b.lastTouch = gk;
  gk.beatenShot = b.shotId;
  emit(game, 'save', { caught: false });
}

function claimBall(game, gk) {
  giveBall(game, gk);
  gk.holdT = 1.3;
  gk.vx = 0;
  gk.vy = 0;
}

function holdAndDistribute(game, gk, g, dt) {
  gk.vx = 0;
  gk.vy = 0;
  const restart = game.restart;
  if (restart && restart.taker === gk) {
    if (restart.wait > 0) return;
  } else {
    gk.holdT -= dt;
    if (gk.holdT > 0) return;
  }
  const option = bestPass(game, gk);
  if (option && option.score > -0.5 && !option.through) {
    passTo(game, gk, option.to);
    return;
  }
  const tx = -g * 8;
  const ty = (game.rng.next() - 0.5) * 30;
  const n = normalize(tx - gk.x, ty - gk.y);
  kickBall(game, gk, n.x * 24, n.y * 24, 11, 'pass');
}
