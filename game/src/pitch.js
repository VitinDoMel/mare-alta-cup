// Pitch markings in perspective: touchlines, halfway line, centre circle, both penalty
// areas with their arcs and spots, six-yard boxes and corner arcs and flags.
import { PITCH, ART } from './config.js';
import { project, projectSegment } from './camera.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;
const LINE = 0.13;

/** Strokes a world polyline; long runs are cut into short pieces so width follows depth. */
function strokePath(ctx, cam, pts) {
  const pieces = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3));
    for (let j = 0; j < n; j++) {
      const t0 = j / n;
      const t1 = (j + 1) / n;
      pieces.push([[a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0, 0], [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1, 0]]);
    }
  }
  for (const [p0, p1] of pieces) {
    const seg = projectSegment(cam, p0, p1);
    if (!seg) continue;
    const [a, b] = seg;
    if ((a.x < -60 && b.x < -60) || (a.x > cam.w + 60 && b.x > cam.w + 60) || (a.y > cam.h + 60 && b.y > cam.h + 60)) continue;
    ctx.lineWidth = Math.max(1, ((a.k + b.k) / 2) * LINE);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  }
}

function arc(cx, cy, r, a0, a1, n = 32) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0]);
  }
  return pts;
}

function dot(ctx, cam, x, y, r) {
  const p = project(cam, x, y, 0);
  ctx.beginPath();
  ctx.ellipse(p.x, p.y, r * p.k, r * p.k * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawPitchLines(ctx, cam) {
  ctx.save();
  ctx.strokeStyle = ART.line;
  ctx.fillStyle = ART.line;
  ctx.lineCap = 'round';
  strokePath(ctx, cam, [[-HALF_L, -HALF_W, 0], [HALF_L, -HALF_W, 0], [HALF_L, HALF_W, 0], [-HALF_L, HALF_W, 0], [-HALF_L, -HALF_W, 0]]);
  strokePath(ctx, cam, [[0, -HALF_W, 0], [0, HALF_W, 0]]);
  strokePath(ctx, cam, arc(0, 0, PITCH.circleRadius, 0, Math.PI * 2, 48));
  dot(ctx, cam, 0, 0, 0.25);
  for (const s of [-1, 1]) {
    const gx = s * HALF_L;
    const bx = gx - s * PITCH.boxDepth;
    const by = PITCH.boxWidth / 2;
    strokePath(ctx, cam, [[gx, -by, 0], [bx, -by, 0], [bx, by, 0], [gx, by, 0]]);
    const sx = gx - s * PITCH.smallDepth;
    const sy = PITCH.smallWidth / 2;
    strokePath(ctx, cam, [[gx, -sy, 0], [sx, -sy, 0], [sx, sy, 0], [gx, sy, 0]]);
    const spot = gx - s * PITCH.penaltySpot;
    dot(ctx, cam, spot, 0, 0.2);
    // The arc outside the box, radius 8 around the spot.
    const r = 8;
    const reach = Math.acos((PITCH.boxDepth - PITCH.penaltySpot) / r);
    const center = s > 0 ? Math.PI : 0;
    strokePath(ctx, cam, arc(spot, 0, r, center - reach, center + reach, 20));
    for (const cy of [-1, 1]) {
      const a0 = Math.atan2(0, -s);
      let a1 = Math.atan2(-cy, 0);
      while (a1 - a0 > Math.PI) a1 -= Math.PI * 2;
      while (a1 - a0 < -Math.PI) a1 += Math.PI * 2;
      strokePath(ctx, cam, arc(gx, cy * HALF_W, 1, a0, a1, 8));
    }
  }
  ctx.restore();
}

/** Corner flags, sorted with the players by the renderer. */
export function cornerFlags() {
  const flags = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) flags.push({ x: sx * HALF_L, y: sy * HALF_W });
  return flags;
}

export function drawCornerFlag(ctx, cam, f, time) {
  const base = project(cam, f.x, f.y, 0);
  const top = project(cam, f.x, f.y, 1.6);
  ctx.strokeStyle = '#f4f4f4';
  ctx.lineWidth = Math.max(1.5, base.k * 0.05);
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  ctx.lineTo(top.x, top.y);
  ctx.stroke();
  const wave = Math.sin(time * 6 + f.x) * 0.15 * top.k;
  ctx.fillStyle = '#ffd23f';
  ctx.beginPath();
  ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + 0.55 * top.k, top.y + 0.15 * top.k + wave);
  ctx.lineTo(top.x, top.y + 0.38 * top.k);
  ctx.fill();
}
