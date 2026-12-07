// What a player can do with (or for) the ball: short pass, through pass into space, charged
// shot that rises with power, standing and sliding tackles, and winning a loose ball.
import { KICK, PHYS, PITCH, PLAYER } from './config.js';
import { clamp, dist, normalize } from './math.js';
import { emit } from './world.js';
import { setState, isLocked } from './players.js';

export function kickBall(game, p, vx, vy, vz, kind) {
  const b = game.ball;
  b.owner = null;
  b.vx = vx;
  b.vy = vy;
  b.vz = vz;
  b.z = Math.max(b.z, 0.02);
  b.kind = kind;
  b.kicker = p;
  b.lastTouch = p;
  b.spin = 0;
  b.flightT = 0;
  p.cooldown = 0.32;
  p.holdT = 0;
  const power = Math.hypot(vx, vy, vz);
  emit(game, 'kick', { power, kind });
  if (kind === 'shot') {
    b.shotId += 1;
    b.shotBy = p;
    game.match.stats[p.team].shots += 1;
    p.rating += 0.25;
  } else {
    game.match.stats[p.team].passes += 1;
  }
}

/** Ground speed that lets a rolling ball cover `d` metres and still arrive at `arrive` m/s. */
export function rollSpeedFor(d, arrive = KICK.arriveSpeed) {
  return clamp(Math.sqrt(arrive * arrive + 2 * (PHYS.rollDecel + 0.9) * d), 6, KICK.passMax);
}

/** Picks the teammate best lined up with a direction, favouring nearer and unmarked ones. */
export function findReceiver(game, p, dx, dy) {
  const dir = normalize(dx, dy);
  let best = null;
  let bestScore = -Infinity;
  for (const q of game.players) {
    if (q.team !== p.team || q === p) continue;
    const ox = q.x - p.x;
    const oy = q.y - p.y;
    const d = Math.hypot(ox, oy);
    if (d < 2) continue;
    const align = (ox * dir.x + oy * dir.y) / d;
    if (align < -0.3) continue;
    const score = align * 3 - d / 22 - (q.isGK ? 1.5 : 0) + freeSpace(game, q) * 0.08;
    if (score > bestScore) {
      bestScore = score;
      best = q;
    }
  }
  return best;
}

export function freeSpace(game, q) {
  let m = 12;
  for (const o of game.players) if (o.team !== q.team) m = Math.min(m, dist(o.x, o.y, q.x, q.y));
  return m;
}

/** Turns a pass direction by a small error that grows with distance and tiredness. */
function passError(game, p, dir, d) {
  let pressure = 1;
  for (const o of game.players) if (o.team !== p.team && dist(o.x, o.y, p.x, p.y) < 2.2) pressure = 2.2;
  const err = (0.02 + d * 0.0016 + (1 - p.stamina) * 0.05) * pressure * (game.rng.next() * 2 - 1);
  const c = Math.cos(err);
  const s = Math.sin(err);
  return { x: dir.x * c - dir.y * s, y: dir.x * s + dir.y * c };
}

/** Short pass along the ground to the receiver's feet (lofted when far). */
export function passTo(game, p, receiver) {
  const leadT = 0.35;
  const tx = receiver.x + receiver.vx * leadT;
  const ty = receiver.y + receiver.vy * leadT;
  const d = dist(p.x, p.y, tx, ty);
  const dir = passError(game, p, normalize(tx - p.x, ty - p.y), d);
  const lofted = d > 30;
  const speed = lofted ? clamp(d * 0.62, 14, 24) : rollSpeedFor(d);
  const vz = lofted ? clamp(d * 0.2, 4, 8) : 0.4;
  kickBall(game, p, dir.x * speed, dir.y * speed, vz, 'pass');
  game.pass = { from: p, to: receiver, x: tx, y: ty, t: 0, through: false };
}

/** Through pass: plays the ball into space ahead of a runner. */
export function throughPass(game, p, receiver, aimX, aimY) {
  const dirTeam = game.teams[p.team].dir;
  let tx = receiver.x + receiver.vx * 0.9 + dirTeam * 7;
  let ty = receiver.y + receiver.vy * 0.9;
  if (aimX !== undefined) {
    tx = aimX;
    ty = aimY;
  }
  tx = clamp(tx, -PITCH.length / 2 + 2, PITCH.length / 2 - 2);
  ty = clamp(ty, -PITCH.width / 2 + 2, PITCH.width / 2 - 2);
  const d = dist(p.x, p.y, tx, ty);
  const dir = passError(game, p, normalize(tx - p.x, ty - p.y), d);
  const lofted = d > 26;
  const speed = lofted ? clamp(d * 0.58, 13, 23) : rollSpeedFor(d, 3);
  const vz = lofted ? clamp(d * 0.22, 4, 9) : 0.6;
  kickBall(game, p, dir.x * speed, dir.y * speed, vz, 'pass');
  game.pass = { from: p, to: receiver, x: tx, y: ty, t: 0, through: true };
}

/**
 * Charged shot at the goal the player attacks. Power 0..1 sets speed and loft: a full charge
 * flies hard and rises, often over the bar; a half charge stays low and placed.
 */
export function shoot(game, p, power, aimY, curl = 0) {
  const dirTeam = game.teams[p.team].dir;
  const gx = dirTeam * PITCH.length / 2;
  const tired = 0.86 + 0.14 * p.stamina;
  const speed = (KICK.shotMin + (KICK.shotMax - KICK.shotMin) * power) * tired;
  const spread = 0.018 + 0.05 * power * power + 0.05 * (1 - p.stamina);
  const ang = Math.atan2(aimY - p.y, gx - p.x) + (game.rng.next() - 0.5) * 2 * spread;
  const vz = 1.2 + power * power * 7.6 + game.rng.next() * 0.6;
  kickBall(game, p, Math.cos(ang) * speed, Math.sin(ang) * speed, vz, 'shot');
  game.ball.spin = curl * 4.5;
  game.pass = null;
}

/** Chooses the shot power whose flight crosses the goal line between knee and crossbar height. */
export function idealShotPower(game, p) {
  const gx = game.teams[p.team].dir * PITCH.length / 2;
  const d = Math.abs(gx - p.x);
  let best = 0.35;
  for (let pw = 0.3; pw <= 0.96; pw += 0.05) {
    const speed = KICK.shotMin + (KICK.shotMax - KICK.shotMin) * pw;
    const t = d / (speed * 0.93);
    const z = (1.5 + pw * pw * 7.6) * t - 0.5 * PHYS.gravity * t * t;
    if (z > 0.25 && z < 2.0) best = pw;
  }
  return best;
}

/** Standing poke when jogging, sliding tackle when sprinting at the ball. */
export function startTackle(game, p) {
  if (isLocked(p) || p.tackleCd > 0) return false;
  const speed = Math.hypot(p.vx, p.vy);
  // Tackles lock on to a ball that is close and roughly ahead.
  const b = game.ball;
  const toBall = Math.atan2(b.y - p.y, b.x - p.x);
  const gap = dist(p.x, p.y, b.x, b.y);
  let turn = toBall - p.facing;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  if (gap < 3.8 && Math.abs(turn) < 1.25) p.facing = toBall;
  if (speed > 5.6) {
    setState(p, 'slide', 0.5);
    const boost = PLAYER.slideSpeed;
    p.vx = Math.cos(p.facing) * boost;
    p.vy = Math.sin(p.facing) * boost;
    p.stamina = Math.max(0, p.stamina - 0.05);
    emit(game, 'slide', { x: p.x, y: p.y });
  } else {
    setState(p, 'poke', 0.26);
    p.stamina = Math.max(0, p.stamina - 0.02);
  }
  p.tackleDone = false;
  p.tackleCd = 0.9;
  return true;
}

/** Checks every active tackle against the ball and its carrier. */
export function resolveTackles(game) {
  const b = game.ball;
  for (const p of game.players) {
    if ((p.state !== 'slide' && p.state !== 'poke') || p.tackleDone) continue;
    const reach = p.state === 'slide' ? PLAYER.tackleRange + 0.4 : PLAYER.tackleRange;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d > reach || b.z > 0.8) continue;
    const carrier = b.owner;
    if (carrier && carrier.team === p.team) continue;
    if (carrier && carrier.isGK && carrier.holdT > 0) continue;
    if (game.restart && game.restart.protect) continue;
    p.tackleDone = true;
    if (!carrier) {
      const kickSpeed = p.state === 'slide' ? 11 : 6;
      kickBall(game, p, Math.cos(p.facing) * kickSpeed, Math.sin(p.facing) * kickSpeed, 1.2, 'clear');
      game.match.stats[p.team].passes -= 1;
      continue;
    }
    const facingAway = Math.cos(carrier.facing - Math.atan2(p.y - carrier.y, p.x - carrier.x));
    const shield = facingAway < -0.3 ? 0.15 : 0;
    const chance = (p.state === 'slide' ? 0.82 : 0.62) * (0.65 + 0.35 * p.stamina) - shield;
    if (game.rng.next() < chance) {
      b.owner = null;
      const away = p.facing + (game.rng.next() - 0.5) * 0.9;
      const sp = p.state === 'slide' ? 7.5 : 4.5;
      b.vx = Math.cos(away) * sp;
      b.vy = Math.sin(away) * sp;
      b.vz = 1;
      b.kind = 'loose';
      b.lastTouch = p;
      setState(carrier, 'stumble', 0.45);
      carrier.cooldown = 0.55;
      game.match.stats[p.team].tackles += 1;
      p.rating += 0.6;
      game.pass = null;
      emit(game, 'tackle', { x: b.x, y: b.y, won: true });
    } else {
      emit(game, 'tackle', { x: b.x, y: b.y, won: false });
    }
  }
}

/** A loose ball goes to the nearest player who can reach it; hard, high balls are miscontrolled. */
export function collectLooseBall(game) {
  const b = game.ball;
  if (b.owner || b.inGoal) return null;
  let best = null;
  let bestD = Infinity;
  for (const p of game.players) {
    if (p.cooldown > 0 || p.state === 'slide' || p.state === 'getup' || p.state === 'down' || p.state === 'stumble') continue;
    if (p.isGK) continue;
    if (b.z > 1.1) continue;
    const d = dist(p.x, p.y, b.x, b.y);
    if (d < PLAYER.reach && d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (!best) return null;
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 23 && game.rng.next() < 0.55) {
    b.vx *= -0.25;
    b.vy = b.vy * 0.3 + (game.rng.next() - 0.5) * 6;
    b.vz = 2;
    b.lastTouch = best;
    best.cooldown = 0.3;
    b.kind = 'loose';
    emit(game, 'touch', { soft: false });
    return null;
  }
  if (speed > 12 && game.rng.next() < (speed - 12) * 0.045) {
    // Heavy first touch: the ball squirms a couple of metres away and is up for grabs.
    const a = best.facing + (game.rng.next() - 0.5) * 1.6;
    const push = 2.5 + game.rng.next() * 2.5;
    b.vx = Math.cos(a) * push;
    b.vy = Math.sin(a) * push;
    b.vz = 0.8;
    b.kind = 'loose';
    b.lastTouch = best;
    best.cooldown = 0.25;
    game.pass = null;
    emit(game, 'touch', { soft: false });
    return null;
  }
  giveBall(game, best);
  return best;
}

export function giveBall(game, p) {
  const b = game.ball;
  b.kindBefore = b.kind;
  if (b.kindBefore === 'pass' && b.kicker && b.kicker.team === p.team && b.kicker !== p) {
    game.match.stats[p.team].completed += 1;
    b.kicker.rating += 0.12;
  }
  b.owner = p;
  b.lastTouch = p;
  b.kind = 'held';
  b.spin = 0;
  p.decideT = 0.3 + game.rng.next() * 0.4;
  game.pass = null;
  emit(game, 'touch', { soft: true });
}
