// The ball: 3D flight with gravity, bounce, rolling friction and air drag, collisions with
// posts and crossbar, dribbling at a carrier's feet, and a cheap forward prediction the AI
// uses to find where it can meet a loose ball.
import { PHYS, PITCH } from './config.js';
import { clamp } from './math.js';
import { emit } from './world.js';

export function createBall() {
  return {
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
    owner: null,
    lastTouch: null,
    kicker: null,
    kind: 'none',
    shotId: 0,
    shotBy: null,
    spin: 0,
    rot: 0,
    trail: [],
    inGoal: 0,
  };
}

export const ballSpeed = (b) => Math.hypot(b.vx, b.vy);

export function placeBall(b, x, y) {
  Object.assign(b, { x, y, z: 0, vx: 0, vy: 0, vz: 0, owner: null, kind: 'none', spin: 0, inGoal: 0 });
  b.trail.length = 0;
}

/** Keeps the ball a step ahead of its carrier, bobbing with his stride. */
export function dribbleWithOwner(b, p, dt) {
  const speed = Math.hypot(p.vx, p.vy);
  const ahead = 0.55 + speed * 0.06;
  const tx = p.x + Math.cos(p.facing) * ahead;
  const ty = p.y + Math.sin(p.facing) * ahead;
  const s = Math.min(1, dt * 18);
  b.vx = p.vx;
  b.vy = p.vy;
  b.x += (tx - b.x) * s;
  b.y += (ty - b.y) * s;
  b.z = Math.abs(Math.sin(p.anim * 0.5)) * 0.12 * Math.min(1, speed / 5);
  b.vz = 0;
  b.rot += (speed * dt) / PHYS.ballRadius;
}

/** One physics step for a free ball. */
export function stepBallPhysics(game, dt) {
  const b = game.ball;
  b.flightT = (b.flightT || 0) + dt;
  b.vz -= PHYS.gravity * dt;
  if (b.spin) {
    // Curl: sideways push perpendicular to travel, fading as the ball slows.
    const sp = Math.hypot(b.vx, b.vy) || 1;
    const ox = b.vx;
    b.vx += (-b.vy / sp) * b.spin * dt;
    b.vy += (ox / sp) * b.spin * dt;
    b.spin *= 1 - dt * 0.8;
  }
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  if (b.z <= 0) {
    b.z = 0;
    if (b.vz < -1.4) {
      b.vz = -b.vz * PHYS.bounce;
      b.vx *= 0.88;
      b.vy *= 0.88;
      b.spin *= 0.5;
      if (b.vz > 2.2) emit(game, 'bounce', { v: b.vz });
    } else {
      b.vz = 0;
    }
  }
  const speed = Math.hypot(b.vx, b.vy);
  if (speed > 0) {
    let decel;
    if (b.z <= 0.001 && b.vz === 0) decel = PHYS.rollDecel + speed * PHYS.rollDrag;
    else decel = speed * speed * PHYS.airDrag;
    const next = Math.max(0, speed - decel * dt);
    b.vx *= next / speed;
    b.vy *= next / speed;
  }
  b.rot += (Math.hypot(b.vx, b.vy) * dt) / PHYS.ballRadius;
  collideGoalFrame(game, b);
}

function collideGoalFrame(game, b) {
  const R = PHYS.ballRadius + PHYS.postRadius;
  const half = PITCH.length / 2;
  const gw = PITCH.goalWidth / 2;
  for (const side of [-1, 1]) {
    const gx = side * half;
    if (Math.abs(b.x - gx) > 1.5) continue;
    for (const py of [-gw, gw]) {
      if (b.z > PITCH.goalHeight + 0.1) continue;
      const dx = b.x - gx;
      const dy = b.y - py;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 1e-5) {
        const nx = dx / d;
        const ny = dy / d;
        const vn = b.vx * nx + b.vy * ny;
        if (vn < 0) {
          b.vx -= 1.7 * vn * nx;
          b.vy -= 1.7 * vn * ny;
          b.x = gx + nx * R;
          b.y = py + ny * R;
          emit(game, 'post', { v: -vn });
        }
      }
    }
    if (Math.abs(b.y) < gw) {
      const dx = b.x - gx;
      const dz = b.z - PITCH.goalHeight;
      const d = Math.hypot(dx, dz);
      if (d < R && d > 1e-5) {
        const nx = dx / d;
        const nz = dz / d;
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) {
          b.vx -= 1.7 * vn * nx;
          b.vz -= 1.7 * vn * nz;
          b.x = gx + nx * R;
          b.z = PITCH.goalHeight + nz * R;
          emit(game, 'post', { v: -vn });
        }
      }
    }
  }
}

/** Where a free ball will be over the next seconds: samples every `step` seconds. */
export function predictBallPath(b, seconds = 3, step = 0.1) {
  const path = [];
  let { x, y, z, vx, vy, vz } = b;
  const sub = 4;
  const h = step / sub;
  for (let t = step; t <= seconds + 1e-6; t += step) {
    for (let i = 0; i < sub; i++) {
      vz -= PHYS.gravity * h;
      x += vx * h;
      y += vy * h;
      z += vz * h;
      if (z <= 0) {
        z = 0;
        vz = vz < -1.4 ? -vz * PHYS.bounce : 0;
      }
      const sp = Math.hypot(vx, vy);
      if (sp > 0) {
        const decel = z <= 0.001 && vz === 0 ? PHYS.rollDecel + sp * PHYS.rollDrag : sp * sp * PHYS.airDrag;
        const nx = Math.max(0, sp - decel * h);
        vx *= nx / sp;
        vy *= nx / sp;
      }
    }
    path.push({ t, x: clamp(x, -PITCH.length / 2 - 3, PITCH.length / 2 + 3), y: clamp(y, -PITCH.width / 2 - 3, PITCH.width / 2 + 3), z });
  }
  return path;
}

/** Remembers the last screen positions so a fast ball draws a short streak. */
export function recordBallTrail(b) {
  b.trail.push({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 7) b.trail.shift();
}
