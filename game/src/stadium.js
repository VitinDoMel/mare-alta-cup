// The setting of Maré Alta Cup: a sunset sky over the sea, a beach-sand surround, the seaside
// stands and the pitch-side advertising boards with the tournament's own sponsors.
import { PITCH } from './config.js';
import { project, fillPolygon, projectPolygon } from './camera.js';
import { standRows, endRows } from './crowd.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;

const BOARDS = [
  { text: 'MARÉ ALTA CUP', bg: '#0f8c99', fg: '#fff6e0' },
  { text: 'ÁGUA DE COCO FAROL', bg: '#ffd23f', fg: '#1c2448' },
  { text: 'SAL & SOL', bg: '#ff6a3d', fg: '#ffffff' },
  { text: 'RÁDIO MAREJADA 98', bg: '#1c2448', fg: '#ffd23f' },
  { text: 'PRANCHAS ONDA', bg: '#f3f1e7', fg: '#0f8c99' },
  { text: 'CAIS DO PORTO', bg: '#7b3fe4', fg: '#ffffff' },
];

export function drawSky(ctx, cam) {
  const horizon = project(cam, cam.fx, cam.pos[1] + 4000, 0).y;
  const g = ctx.createLinearGradient(0, horizon - cam.h * 0.9, 0, horizon);
  g.addColorStop(0, '#29204f');
  g.addColorStop(0.45, '#8a3f78');
  g.addColorStop(0.8, '#ff8a5b');
  g.addColorStop(1, '#ffd59a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cam.w, cam.h);
  const sun = project(cam, -260, cam.pos[1] + 900, 45);
  const sg = ctx.createRadialGradient(sun.x, sun.y, 0, sun.x, sun.y, cam.h * 0.25);
  sg.addColorStop(0, 'rgba(255,244,214,1)');
  sg.addColorStop(0.18, 'rgba(255,214,150,0.9)');
  sg.addColorStop(1, 'rgba(255,170,110,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(sun.x - cam.h * 0.25, sun.y - cam.h * 0.25, cam.h * 0.5, cam.h * 0.5);
  // The sea beyond the stadium, with the sun's glitter on it.
  fillPolygon(ctx, cam, [[-3000, 70, 0], [3000, 70, 0], [3000, 4000, 0], [-3000, 4000, 0]], '#1d5f7a');
  const glint = project(cam, -260, cam.pos[1] + 900, 0);
  ctx.fillStyle = 'rgba(255,210,150,0.35)';
  for (let i = 0; i < 9; i++) {
    const w = cam.h * (0.05 + i * 0.018);
    ctx.fillRect(glint.x - w / 2, glint.y + i * 3, w, 1.5);
  }
}

/** Sand surround and the grass the pitch is cut into, with mowing stripes. */
export function drawGround(ctx, cam) {
  fillPolygon(ctx, cam, [[-HALF_L - 70, -HALF_W - 80, 0], [HALF_L + 70, -HALF_W - 80, 0], [HALF_L + 70, HALF_W + 70, 0], [-HALF_L - 70, HALF_W + 70, 0]], '#e2c48a');
  fillPolygon(ctx, cam, [[-HALF_L - 4, -HALF_W - 3, 0], [HALF_L + 4, -HALF_W - 3, 0], [HALF_L + 4, HALF_W + 3, 0], [-HALF_L - 4, HALF_W + 3, 0]], '#32803c');
  const bands = 16;
  const bw = PITCH.length / bands;
  for (let i = 0; i < bands; i++) {
    const x0 = -HALF_L + i * bw;
    fillPolygon(ctx, cam, [[x0, -HALF_W, 0], [x0 + bw, -HALF_W, 0], [x0 + bw, HALF_W, 0], [x0, HALF_W, 0]], i % 2 ? '#3d9848' : '#44a24f');
  }
  // Worn goalmouths.
  for (const side of [-1, 1]) {
    const pts = [];
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      pts.push([side * (HALF_L - 3) + Math.cos(a) * 3.2, Math.sin(a) * 5, 0]);
    }
    fillPolygon(ctx, cam, pts, 'rgba(120,140,70,0.35)');
  }
}

/** Seating terraces behind the far touchline and both goals. */
export function drawStandStructure(ctx, cam) {
  const far = standRows();
  const y0 = far[0].y - 0.8;
  const y1 = far[far.length - 1].y + 1.2;
  const z1 = far[far.length - 1].z + 0.6;
  for (const side of [-1, 1]) {
    const rows = endRows();
    const x0 = rows[0].x - 0.8;
    const x1 = rows[rows.length - 1].x + 1.2;
    const zt = rows[rows.length - 1].z + 0.6;
    fillPolygon(ctx, cam, [[side * x0, -HALF_W + 5, 0], [side * x0, HALF_W + 7, 0], [side * x1, HALF_W + 7, zt], [side * x1, -HALF_W + 5, zt]], '#3b3f5c');
    fillPolygon(ctx, cam, [[side * x0, -HALF_W + 5, 0], [side * x1, -HALF_W + 5, zt], [side * x1, -HALF_W + 5, 0]], '#2a2d45');
  }
  fillPolygon(ctx, cam, [[-HALF_L - 18, y0, 0], [HALF_L + 18, y0, 0], [HALF_L + 18, y1, z1], [-HALF_L - 18, y1, z1]], '#3b3f5c');
  fillPolygon(ctx, cam, [[-HALF_L - 18, y1, z1], [HALF_L + 18, y1, z1], [HALF_L + 18, y1, z1 + 3], [-HALF_L - 18, y1, z1 + 3]], '#22263b');
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (const r of far) {
    const s = projectPolygon(cam, [[-HALF_L - 18, r.y + 0.5, r.z - 0.3], [HALF_L + 18, r.y + 0.5, r.z - 0.3]]);
    if (s.length >= 2) {
      ctx.moveTo(s[0].x, s[0].y);
      ctx.lineTo(s[1].x, s[1].y);
    }
  }
  ctx.stroke();
}

/** Advertising boards: a long run along the far touchline and one behind each goal. */
export function drawBoards(ctx, cam) {
  const yb = HALF_W + 4;
  const h = 0.95;
  const seg = 9;
  let k = 0;
  for (let x = -HALF_L - 9; x < HALF_L + 9; x += seg, k++) {
    drawBoard(ctx, cam, [x, yb, 0], [x + seg, yb, 0], h, BOARDS[k % BOARDS.length]);
  }
  for (const side of [-1, 1]) {
    const xb = side * (HALF_L + 5.5);
    let j = side > 0 ? 3 : 0;
    for (let y = -HALF_W - 2; y < HALF_W + 4; y += seg, j++) {
      drawBoard(ctx, cam, [xb, y, 0], [xb, Math.min(y + seg, HALF_W + 4), 0], h, BOARDS[j % BOARDS.length]);
    }
  }
}

function drawBoard(ctx, cam, a, b, h, style) {
  const quad = [a, b, [b[0], b[1], h], [a[0], a[1], h]];
  const s = projectPolygon(cam, quad);
  if (s.length < 4) return;
  if (s.every((p) => p.x < -50) || s.every((p) => p.x > cam.w + 50)) return;
  fillPolygon(ctx, cam, quad, style.bg);
  const p00 = s[3];
  const p10 = s[2];
  const p01 = s[0];
  const W = 300;
  const H = 30;
  ctx.save();
  ctx.transform((p10.x - p00.x) / W, (p10.y - p00.y) / W, (p01.x - p00.x) / H, (p01.y - p00.y) / H, p00.x, p00.y);
  ctx.fillStyle = style.fg;
  ctx.font = '900 21px "Trebuchet MS", "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(style.text, W / 2, H / 2 + 1);
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(0, H - 3, W, 3);
  ctx.restore();
}
