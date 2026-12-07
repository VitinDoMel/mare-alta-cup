// The tilted broadcast camera: a pinhole camera standing behind the near touchline, high up,
// looking across the pitch. It projects world points (metres) to screen pixels and casts the
// mouse back onto the grass so the cursor can aim passes and shots.
import { CAMERA, PITCH } from './config.js';
import { clamp, lerp } from './math.js';

export function createCamera() {
  return {
    fx: 0, fy: 0,
    height: CAMERA.height, back: CAMERA.back, focalK: CAMERA.focal,
    mode: 'broadcast',
    shake: 0,
    w: 1280, h: 720,
    pos: [0, 0, 0], f: [0, 1, 0], r: [1, 0, 0], u: [0, 0, 1], focal: 1000,
  };
}

export function setViewport(cam, w, h) {
  cam.w = w;
  cam.h = h;
  cam.focal = h * cam.focalK;
}

/** Recomputes the camera basis from its focus point, height and distance. */
export function aimCamera(cam, time = 0) {
  const sx = cam.shake > 0 ? Math.sin(time * 61) * cam.shake * 0.25 : 0;
  const sz = cam.shake > 0 ? Math.cos(time * 47) * cam.shake * 0.2 : 0;
  const px = cam.fx + sx;
  const py = cam.fy - cam.back;
  const pz = cam.height + sz;
  let fx = cam.fx - px;
  let fy = cam.fy + 2 - py;
  let fz = 0 - pz;
  const fl = Math.hypot(fx, fy, fz);
  fx /= fl; fy /= fl; fz /= fl;
  // right = f x worldUp, up = right x f
  let rx = fy;
  let ry = -fx;
  const rl = Math.hypot(rx, ry);
  rx /= rl; ry /= rl;
  const ux = ry * fz;
  const uy = -rx * fz;
  const uz = rx * fy - ry * fx;
  cam.pos = [px, py, pz];
  cam.f = [fx, fy, fz];
  cam.r = [rx, ry, 0];
  cam.u = [ux, uy, uz];
  cam.focal = cam.h * cam.focalK;
}

/** World point to screen: {x, y, k (pixels per metre at that depth), depth}. */
export function project(cam, x, y, z) {
  const vx = x - cam.pos[0];
  const vy = y - cam.pos[1];
  const vz = z - cam.pos[2];
  const depth = Math.max(0.5, vx * cam.f[0] + vy * cam.f[1] + vz * cam.f[2]);
  const cx = vx * cam.r[0] + vy * cam.r[1];
  const cy = vx * cam.u[0] + vy * cam.u[1] + vz * cam.u[2];
  const k = cam.focal / depth;
  return { x: cam.w / 2 + cx * k, y: cam.h / 2 - cy * k, k, depth };
}

export function depthOf(cam, x, y, z = 0) {
  return (x - cam.pos[0]) * cam.f[0] + (y - cam.pos[1]) * cam.f[1] + (z - cam.pos[2]) * cam.f[2];
}

/** Clips a world polygon against the near plane and projects it; returns screen points. */
export function projectPolygon(cam, pts, near = 1) {
  const d = pts.map((p) => depthOf(cam, p[0], p[1], p[2] || 0));
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const da = d[i];
    const db = d[(i + 1) % pts.length];
    if (da >= near) out.push(a);
    if ((da >= near) !== (db >= near)) {
      const t = (near - da) / (db - da);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t]);
    }
  }
  return out.map((p) => project(cam, p[0], p[1], p[2] || 0));
}

/** Projects a world segment clipped to the near plane, or null when fully behind. */
export function projectSegment(cam, a, b, near = 1) {
  const da = depthOf(cam, a[0], a[1], a[2] || 0);
  const db = depthOf(cam, b[0], b[1], b[2] || 0);
  if (da < near && db < near) return null;
  let p = a;
  let q = b;
  if (da < near) {
    const t = (near - da) / (db - da);
    p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (a[2] || 0) + ((b[2] || 0) - (a[2] || 0)) * t];
  } else if (db < near) {
    const t = (near - db) / (da - db);
    q = [b[0] + (a[0] - b[0]) * t, b[1] + (a[1] - b[1]) * t, (b[2] || 0) + ((a[2] || 0) - (b[2] || 0)) * t];
  }
  return [project(cam, p[0], p[1], p[2] || 0), project(cam, q[0], q[1], q[2] || 0)];
}

export function fillPolygon(ctx, cam, pts, style) {
  const s = projectPolygon(cam, pts);
  if (s.length < 3) return;
  ctx.fillStyle = style;
  ctx.beginPath();
  ctx.moveTo(s[0].x, s[0].y);
  for (let i = 1; i < s.length; i++) ctx.lineTo(s[i].x, s[i].y);
  ctx.closePath();
  ctx.fill();
}

/** Screen pixel to the point on the grass under it, or null above the horizon. */
export function screenToGround(cam, sx, sy) {
  const a = (sx - cam.w / 2) / cam.focal;
  const b = -(sy - cam.h / 2) / cam.focal;
  const dx = cam.f[0] + cam.r[0] * a + cam.u[0] * b;
  const dy = cam.f[1] + cam.r[1] * a + cam.u[1] * b;
  const dz = cam.f[2] + cam.u[2] * b;
  if (dz >= -1e-4) return null;
  const t = -cam.pos[2] / dz;
  return { x: cam.pos[0] + dx * t, y: cam.pos[1] + dy * t };
}

/** Follows the ball like a broadcast operator: pans along the pitch, tilts gently across it. */
export function followBall(cam, ball, dt, snap = false) {
  const lead = clamp(ball.vx * 0.35, -6, 6);
  const tx = clamp(ball.x + lead, -PITCH.length / 2 + 9, PITCH.length / 2 - 9);
  const ty = clamp(ball.y * 0.85 - 0.5, -PITCH.width / 2 + 5, PITCH.width / 2 - 8);
  const wantHeight = cam.mode === 'replay' ? CAMERA.replayHeight : CAMERA.height;
  const wantBack = cam.mode === 'replay' ? CAMERA.replayBack : CAMERA.back;
  const wantFocal = cam.mode === 'replay' ? CAMERA.replayFocal : CAMERA.focal;
  const s = snap ? 1 : 1 - Math.exp(-dt * (cam.mode === 'replay' ? 5 : 2.6));
  cam.fx = lerp(cam.fx, cam.mode === 'replay' ? ball.x : tx, s);
  cam.fy = lerp(cam.fy, cam.mode === 'replay' ? ball.y : ty, s);
  cam.height = lerp(cam.height, wantHeight, s);
  cam.back = lerp(cam.back, wantBack, s);
  cam.focalK = lerp(cam.focalK, wantFocal, s);
  cam.shake = Math.max(0, cam.shake - dt * 1.5);
}
