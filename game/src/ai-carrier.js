// Decisions of a computer-controlled ball carrier: weigh a shot, every pass and through
// pass, and a dribble into space, then act; dribbling steers around the nearest defenders.
import { PITCH } from './config.js';
import { clamp, dist, normalize, segmentDistance } from './math.js';
import { drivePlayer } from './players.js';
import { passTo, throughPass, shoot, idealShotPower, freeSpace, rollSpeedFor } from './actions.js';
import { keeperOf } from './world.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;

export function updateCarrierAI(game, p, dt) {
  const restart = game.restart;
  if (restart && restart.taker === p) {
    p.vx = 0;
    p.vy = 0;
    if (restart.wait > 0) return;
    const best = bestPass(game, p) || nearestTeammatePass(game, p);
    if (best) executePass(game, p, best);
    return;
  }
  const pressure = nearestOpponent(game, p);
  p.decideT -= dt;
  if (p.decideT <= 0 || (pressure < 1.6 && p.decideT < 0.18)) {
    p.decideT = 0.28 + game.rng.next() * 0.22;
    if (decide(game, p, pressure)) return;
  }
  const d = dribbleDirection(game, p);
  drivePlayer(p, d.x, d.y, d.space > 6 && p.stamina > 0.3, true, dt);
}

function decide(game, p, pressure) {
  const shot = evaluateShot(game, p);
  const pass = bestPass(game, p);
  const space = dribbleDirection(game, p).space;
  const ownHalf = p.x * game.teams[p.team].dir < -HALF_L * 0.45;
  const dribble = 0.55 + Math.min(space, 10) * 0.1 - (pressure < 2.2 ? 1.0 : 0) - (ownHalf ? 0.3 : 0);
  const noise = () => game.rng.next() * 0.35;
  const options = [
    { kind: 'shot', score: shot.score + noise() },
    { kind: 'pass', score: pass ? pass.score + noise() : -Infinity },
    { kind: 'dribble', score: dribble + noise() },
  ].sort((a, c) => c.score - a.score);
  const choice = options[0].kind;
  if (choice === 'shot') {
    shoot(game, p, shot.power, shot.aimY, shot.curl);
    return true;
  }
  if (choice === 'pass') {
    executePass(game, p, pass);
    return true;
  }
  return false;
}

function executePass(game, p, option) {
  if (option.through) throughPass(game, p, option.to, option.x, option.y);
  else passTo(game, p, option.to);
}

/** How good a shot is from here, with the power and corner the carrier would pick. */
export function evaluateShot(game, p) {
  const dir = game.teams[p.team].dir;
  const gx = dir * HALF_L;
  const d = dist(p.x, p.y, gx, 0);
  if (d > 31 || (gx - p.x) * dir < 2) return { score: -Infinity };
  let blockers = 0;
  for (const o of game.players) {
    if (o.team === p.team || o.isGK) continue;
    const s = segmentDistance(o.x, o.y, p.x, p.y, gx, 0);
    if (s.d < 1.1 && s.t < 0.95) blockers += 1;
  }
  const wide = Math.abs(p.y) / Math.max(d, 1);
  const score = 2.9 - d * 0.08 - blockers * 0.6 - wide * 1.2 + (d < 14 ? 0.9 : 0);
  const gk = keeperOf(game, 1 - p.team);
  const corner = PITCH.goalWidth / 2 - 0.55;
  let aimY = gk && gk.y > 0 ? -corner : corner;
  if (game.rng.next() < 0.25) aimY = -aimY;
  const power = clamp(idealShotPower(game, p) + (game.rng.next() - 0.5) * 0.12, 0.3, 0.98);
  const curl = (game.rng.next() - 0.5) * 0.6;
  return { score, power, aimY, curl };
}

/** Scores every pass and through pass and returns the best one. */
export function bestPass(game, p) {
  const dir = game.teams[p.team].dir;
  let best = null;
  for (const q of game.players) {
    if (q.team !== p.team || q === p) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < 4 || d > 40) continue;
    const margin = interceptionMargin(game, p, q.x, q.y);
    const progress = (q.x - p.x) * dir;
    const space = freeSpace(game, q);
    let score = progress * 0.055 + clamp(margin, -3, 3) * 0.45 + Math.min(space, 8) * 0.07 - d * 0.01;
    if (margin < 0) score -= 1.4;
    if (q.isGK) score -= 1.2;
    if (!best || score > best.score) best = { to: q, score, through: false };
    if (q.isGK || q.role === 'DEF') continue;
    const tx = clamp(q.x + dir * 8 + q.vx * 0.6, -HALF_L + 3, HALF_L - 3);
    const ty = clamp(q.y + q.vy * 0.6, -HALF_W + 2, HALF_W - 2);
    const td = dist(p.x, p.y, tx, ty);
    const tMargin = interceptionMargin(game, p, tx, ty, 3);
    const runnerLate = dist(q.x, q.y, tx, ty) / 7.5 - td / ((rollSpeedFor(td, 3) + 3) / 2);
    const tProgress = (tx - p.x) * dir;
    let tScore = tProgress * 0.07 + clamp(tMargin, -3, 3) * 0.4 + Math.min(spaceAt(game, p.team, tx, ty), 8) * 0.06 - 0.2;
    if (tMargin < 0) tScore -= 1.4;
    if (runnerLate > 0.5) tScore -= 1;
    if (tProgress < 5) tScore -= 1;
    if (tScore > best.score) best = { to: q, score: tScore, through: true, x: tx, y: ty };
  }
  return best;
}

function nearestTeammatePass(game, p) {
  let best = null;
  let bd = Infinity;
  for (const q of game.players) {
    if (q.team !== p.team || q === p || q.isGK) continue;
    const d = dist(p.x, p.y, q.x, q.y);
    if (d < bd) {
      bd = d;
      best = q;
    }
  }
  return best ? { to: best, through: false, score: 0 } : null;
}

/**
 * How many metres to spare the pass has against the quickest interceptor: for each opponent,
 * his distance to the ball's path minus how far he can run before the ball gets there.
 */
function interceptionMargin(game, p, tx, ty, arrive = 9) {
  const d = dist(p.x, p.y, tx, ty);
  const avg = (rollSpeedFor(d, arrive) + arrive) / 2;
  let m = 10;
  for (const o of game.players) {
    if (o.team === p.team) continue;
    const s = segmentDistance(o.x, o.y, p.x, p.y, tx, ty);
    const ballTime = (s.t * d) / avg;
    const reach = 0.8 + Math.max(0, ballTime - 0.15) * (o.isGK ? 5 : 6.5);
    m = Math.min(m, s.d - reach);
  }
  return m;
}

function spaceAt(game, team, x, y) {
  let m = 12;
  for (const o of game.players) if (o.team !== team) m = Math.min(m, dist(o.x, o.y, x, y));
  return m;
}

function nearestOpponent(game, p) {
  let m = Infinity;
  for (const o of game.players) if (o.team !== p.team) m = Math.min(m, dist(o.x, o.y, p.x, p.y));
  return m;
}

/** Heads for goal, bending away from defenders ahead and from the touchlines. */
export function dribbleDirection(game, p) {
  const dir = game.teams[p.team].dir;
  const gx = dir * HALF_L;
  const toLine = Math.abs(gx - p.x);
  const aimY = p.y * clamp((toLine - 8) / 40, 0, 0.6);
  const aim = normalize(gx - p.x, aimY - p.y);
  let rx = 0;
  let ry = 0;
  let space = 12;
  for (const o of game.players) {
    if (o.team === p.team) continue;
    const ox = o.x - p.x;
    const oy = o.y - p.y;
    const d = Math.hypot(ox, oy);
    const ahead = (ox * aim.x + oy * aim.y) / (d || 1);
    if (d < 7 && ahead > -0.2) {
      const w = (7 - d) / 7;
      rx -= (ox / d) * w * 1.4;
      ry -= (oy / d) * w * 1.4;
      if (ahead > 0.3) space = Math.min(space, d);
    }
  }
  let vx = aim.x + rx;
  let vy = aim.y + ry;
  if (Math.abs(p.y) > HALF_W - 4) vy -= Math.sign(p.y) * 0.9;
  if ((vx * dir) < 0.15) vx = dir * 0.15;
  const n = normalize(vx, vy);
  return { x: n.x, y: n.y, space };
}
