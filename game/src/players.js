// Player bodies: acceleration toward a wanted velocity, turning, stamina that drains on the
// sprint and recovers at a walk, timed states (slide, stumble, dive, get up) and keeping
// players from overlapping or leaving the playing area.
import { PITCH, PLAYER } from './config.js';
import { clamp, turnToward } from './math.js';

const LOCKED = new Set(['slide', 'getup', 'stumble', 'dive', 'down']);

export const isLocked = (p) => LOCKED.has(p.state);

/** Top speed right now: sprint only with breath left, everything slower when tired. */
export function topSpeed(p, sprint, carrying) {
  const base = sprint && p.stamina > 0.04 ? PLAYER.sprint : PLAYER.jog;
  const tired = 0.7 + 0.3 * Math.min(1, p.stamina * 1.4);
  return base * tired * (carrying ? PLAYER.carrySlow : 1);
}

/** Steers a player toward a wanted velocity (dx, dy is a direction, mag 0..1). */
export function drivePlayer(p, dx, dy, sprint, carrying, dt) {
  if (isLocked(p)) return;
  const mag = Math.min(1, Math.hypot(dx, dy));
  const max = topSpeed(p, sprint, carrying);
  const wantX = mag > 0.01 ? (dx / Math.hypot(dx, dy)) * max * mag : 0;
  const wantY = mag > 0.01 ? (dy / Math.hypot(dx, dy)) * max * mag : 0;
  const ex = wantX - p.vx;
  const ey = wantY - p.vy;
  const e = Math.hypot(ex, ey);
  const step = PLAYER.accel * (carrying ? 0.8 : 1) * dt;
  if (e <= step) {
    p.vx = wantX;
    p.vy = wantY;
  } else {
    p.vx += (ex / e) * step;
    p.vy += (ey / e) * step;
  }
  p.sprinting = sprint && mag > 0.5;
  if (mag > 0.05) p.facing = turnToward(p.facing, Math.atan2(dy, dx), dt * (carrying ? 7 : 11));
}

/** Moves toward a target point, slowing to arrive. */
export function runTo(p, tx, ty, sprint, carrying, dt, arrive = 2.2) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const mag = d < 0.3 ? 0 : Math.min(1, d / arrive);
  if (mag === 0) drivePlayer(p, 0, 0, false, carrying, dt);
  else drivePlayer(p, (dx / d) * mag, (dy / d) * mag, sprint && d > 3, carrying, dt);
}

export function facePoint(p, x, y, dt) {
  p.facing = turnToward(p.facing, Math.atan2(y - p.y, x - p.x), dt * 8);
}

/** Integrates position, timers, stamina and the running animation. */
export function tickPlayer(p, dt) {
  p.cooldown = Math.max(0, p.cooldown - dt);
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  if (p.stateT > 0) {
    p.stateT -= dt;
    if (p.stateT <= 0) endState(p);
  }
  if (p.state === 'slide') {
    p.vx *= 1 - dt * 2.6;
    p.vy *= 1 - dt * 2.6;
  } else if (p.state === 'dive') {
    p.vx *= 1 - dt * 1.5;
    p.vy *= 1 - dt * 1.5;
  } else if (LOCKED.has(p.state)) {
    p.vx *= 1 - dt * 8;
    p.vy *= 1 - dt * 8;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  const speed = Math.hypot(p.vx, p.vy);
  p.anim += dt * (2 + speed * 1.9);
  if (p.sprinting && speed > PLAYER.jog * 0.8) p.stamina -= PLAYER.staminaDrain * dt;
  else if (speed < 2.5) p.stamina += PLAYER.staminaRegenWalk * dt;
  else p.stamina += PLAYER.staminaRegenJog * dt;
  p.stamina = clamp(p.stamina, 0, 1);
  p.sprinting = false;
  keepInArea(p);
}

function endState(p) {
  if (p.state === 'slide') {
    p.state = 'getup';
    p.stateT = 0.4;
  } else if (p.state === 'dive') {
    p.state = 'down';
    p.stateT = 0.55;
  } else {
    p.state = 'run';
    p.stateT = 0;
  }
}

export function setState(p, state, seconds) {
  p.state = state;
  p.stateT = seconds;
}

function keepInArea(p) {
  const mx = PITCH.length / 2 + 4;
  const my = PITCH.width / 2 + 3;
  p.x = clamp(p.x, -mx, mx);
  p.y = clamp(p.y, -my, my);
}

/** Pushes overlapping players apart so bodies never stack. */
export function separatePlayers(players) {
  const r2 = PLAYER.radius * 2;
  for (let i = 0; i < players.length; i++) {
    const a = players[i];
    for (let j = i + 1; j < players.length; j++) {
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < r2 && d > 1e-4) {
        const push = (r2 - d) * 0.5;
        a.x -= (dx / d) * push;
        a.y -= (dy / d) * push;
        b.x += (dx / d) * push;
        b.y += (dy / d) * push;
      }
    }
  }
}
