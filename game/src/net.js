// Goal nets as a spring mesh: the roof and back bulge where the ball strikes and ripple back.
// Also stops a ball that crossed the line and draws the mesh through the camera.
import { PITCH } from './config.js';
import { project } from './camera.js';
import { emit } from './world.js';

const COLS = 13;
const ROOF_ROWS = 4;
const BACK_ROWS = 6;
const GW = PITCH.goalWidth / 2;
const GH = PITCH.goalHeight;
const DEPTH = PITCH.goalDepth;
const BACK_TOP = GH * 0.78;

export function createNet(side) {
  const nodes = [];
  const rows = ROOF_ROWS + BACK_ROWS;
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c < COLS; c++) {
      const y = -GW + (2 * GW * c) / (COLS - 1);
      let out;
      let z;
      let nx;
      let nz;
      if (r <= ROOF_ROWS) {
        const t = r / ROOF_ROWS;
        out = DEPTH * t;
        z = GH + (BACK_TOP - GH) * t;
        nx = 0.25;
        nz = 1;
      } else {
        const t = (r - ROOF_ROWS) / BACK_ROWS;
        out = DEPTH;
        z = BACK_TOP * (1 - t);
        nx = 1;
        nz = 0;
      }
      const fixed = r === 0 || r === rows || c === 0 || c === COLS - 1;
      nodes.push({ out, y, z, nx, nz, o: 0, v: 0, fixed });
    }
  }
  return { side, rows, nodes, energy: 0, hit: null };
}

const node = (net, r, c) => net.nodes[r * COLS + c];

export function updateNet(net, dt) {
  const k = 70;
  const damp = 6;
  const couple = 55;
  let energy = 0;
  for (let r = 0; r <= net.rows; r++) {
    for (let c = 0; c < COLS; c++) {
      const n = node(net, r, c);
      if (n.fixed) continue;
      const avg = (node(net, r - 1, c).o + node(net, r + 1, c).o + node(net, r, c - 1).o + node(net, r, c + 1).o) / 4;
      const acc = -k * n.o - damp * n.v + couple * (avg - n.o);
      n.v += acc * dt;
      energy += Math.abs(n.v);
    }
  }
  for (const n of net.nodes) if (!n.fixed) n.o += n.v * dt;
  net.energy = energy;
}

export function punchNet(net, y, z, strength, roof = false) {
  for (const n of net.nodes) {
    if (n.fixed) continue;
    const isRoof = n.nz === 1;
    if (isRoof !== roof) continue;
    const d2 = (n.y - y) ** 2 + (roof ? 0 : (n.z - z) ** 2);
    n.v += strength * Math.exp(-d2 / 0.9);
  }
}

/** Keeps a ball that crossed the goal line inside the goal, rippling the net it hits. */
export function catchBallInNet(game, net) {
  const b = game.ball;
  const s = net.side;
  const into = b.x * s - PITCH.length / 2;
  if (into <= 0 || Math.abs(b.y) > GW + 0.05 || b.z > GH + 0.05) return;
  const backLimit = DEPTH - 0.14 + Math.max(0, bulgeAt(net, b.y, b.z)) * 0.5;
  if (into > backLimit && b.vx * s > 0) {
    const hit = Math.abs(b.vx);
    punchNet(net, b.y, b.z, hit * 0.55, false);
    net.hit = { net: net.side < 0 ? 0 : 1, y: b.y, z: b.z, v: hit * 0.55 };
    b.x = s * (PITCH.length / 2 + backLimit);
    b.vx = -b.vx * 0.1;
    b.vy *= 0.35;
    b.vz *= 0.35;
    if (hit > 3) emit(game, 'net', { v: hit });
  }
  const roofZ = GH + (BACK_TOP - GH) * Math.min(1, into / DEPTH) - 0.12;
  if (b.z > roofZ && b.vz > 0) {
    punchNet(net, b.y, b.z, b.vz * 0.5, true);
    b.vz = -b.vz * 0.2;
    b.z = roofZ;
  }
  if (Math.abs(b.y) > GW - 0.13) {
    b.y = Math.sign(b.y) * (GW - 0.13);
    b.vy = -b.vy * 0.2;
  }
}

function bulgeAt(net, y, z) {
  let best = 0;
  let bd = Infinity;
  for (const n of net.nodes) {
    if (n.nz === 1) continue;
    const d = (n.y - y) ** 2 + (n.z - z) ** 2;
    if (d < bd) {
      bd = d;
      best = n.o;
    }
  }
  return best;
}

export function resetNet(net) {
  for (const n of net.nodes) {
    n.o = 0;
    n.v = 0;
  }
}

function nodeScreen(cam, net, n) {
  const half = PITCH.length / 2;
  const x = net.side * (half + n.out + n.nx * n.o);
  return project(cam, x, n.y, n.z + n.nz * n.o);
}

/** Draws the mesh: rows and columns of the bulging net, and the side panels. */
export function drawNet(ctx, cam, net) {
  const pts = net.nodes.map((n) => nodeScreen(cam, net, n));
  const k = pts[0].k;
  ctx.save();
  ctx.lineWidth = Math.max(0.6, k * 0.025);
  ctx.strokeStyle = 'rgba(245,248,255,0.55)';
  ctx.beginPath();
  for (let r = 0; r <= net.rows; r++) {
    for (let c = 0; c < COLS; c++) {
      const p = pts[r * COLS + c];
      if (c === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
  }
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r <= net.rows; r++) {
      const p = pts[r * COLS + c];
      if (r === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
  }
  // Side panels: from each post back to the mesh edge.
  const half = PITCH.length / 2;
  for (const c of [0, COLS - 1]) {
    for (let r = ROOF_ROWS; r <= net.rows; r++) {
      const n = node(net, r, c);
      const front = project(cam, net.side * half, n.y, Math.min(GH, n.z * (GH / BACK_TOP)));
      const p = pts[r * COLS + c];
      ctx.moveTo(front.x, front.y);
      ctx.lineTo(p.x, p.y);
    }
    for (let i = 1; i < 4; i++) {
      const t = i / 4;
      const top = project(cam, net.side * (half + DEPTH * t), node(net, 0, c).y, GH + (BACK_TOP - GH) * t);
      const bot = project(cam, net.side * (half + DEPTH * t), node(net, 0, c).y, 0);
      ctx.moveTo(top.x, top.y);
      ctx.lineTo(bot.x, bot.y);
    }
  }
  ctx.stroke();
  ctx.restore();
}

/** Posts and crossbar, drawn as round white tubes. */
export function drawGoalFrame(ctx, cam, side, part) {
  const half = PITCH.length / 2;
  const x = side * half;
  const segs = [];
  if (part === 'far') segs.push([[x, GW, 0], [x, GW, GH]]);
  else {
    segs.push([[x, -GW, 0], [x, -GW, GH]]);
    segs.push([[x, -GW, GH], [x, GW, GH]]);
  }
  ctx.save();
  ctx.lineCap = 'round';
  for (const [a, b] of segs) {
    const pa = project(cam, a[0], a[1], a[2]);
    const pb = project(cam, b[0], b[1], b[2]);
    const w = Math.max(2, ((pa.k + pb.k) / 2) * 0.13);
    ctx.strokeStyle = 'rgba(20,24,35,0.55)';
    ctx.lineWidth = w + 2;
    ctx.beginPath();
    ctx.moveTo(pa.x, pa.y);
    ctx.lineTo(pb.x, pb.y);
    ctx.stroke();
    ctx.strokeStyle = '#fbfbf6';
    ctx.lineWidth = w;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = w * 0.35;
    ctx.stroke();
  }
  ctx.restore();
}
