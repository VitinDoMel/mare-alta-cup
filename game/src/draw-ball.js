// The ball on screen: a shadow that shrinks and fades as it rises, a speed streak when it
// flies, and a panelled ball that spins with its travel.
import { ART, PHYS } from './config.js';
import { project } from './camera.js';

const R = PHYS.ballRadius * ART.ballScale;

export function drawBallShadow(ctx, cam, b) {
  const c = project(cam, b.x + b.z * 0.25, b.y - b.z * 0.12, 0);
  const fade = Math.max(0.12, 0.5 - b.z * 0.05);
  const size = R * (1.1 + b.z * 0.05) * c.k;
  ctx.fillStyle = `rgba(10,25,10,${fade})`;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, Math.max(2.5, size * 1.3), Math.max(1.2, size * 0.5), 0, 0, Math.PI * 2);
  ctx.fill();
}

export function drawBall(ctx, cam, b) {
  const speed = Math.hypot(b.vx, b.vy, b.vz);
  if (speed > 11 && b.trail.length > 2) {
    const pts = b.trail.map((t) => project(cam, t.x, t.y, t.z + R));
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < pts.length; i++) {
      const a = i / pts.length;
      ctx.strokeStyle = `rgba(255,250,225,${a * 0.5})`;
      ctx.lineWidth = Math.max(1.5, R * pts[i].k * 1.6 * a);
      ctx.beginPath();
      ctx.moveTo(pts[i - 1].x, pts[i - 1].y);
      ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
    }
    ctx.restore();
  }
  const c = project(cam, b.x, b.y, b.z + R);
  const r = Math.max(4, R * c.k);
  ctx.save();
  ctx.translate(c.x, c.y);
  ctx.fillStyle = '#fdfdf8';
  ctx.strokeStyle = '#151820';
  ctx.lineWidth = Math.max(1.2, r * 0.16);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Panels: dark patches that roll around as the ball turns.
  ctx.fillStyle = '#1d2a4a';
  const spin = b.rot;
  for (let i = 0; i < 5; i++) {
    const a = spin * 0.7 + (i / 5) * Math.PI * 2;
    const px = Math.cos(a) * r * 0.62;
    const py = Math.sin(a + spin * 0.3) * r * 0.45;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ff6a3d';
  ctx.beginPath();
  ctx.arc(Math.cos(spin) * r * 0.1, Math.sin(spin * 0.5) * r * 0.1, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r * 1.1);
  g.addColorStop(0, 'rgba(255,255,255,0.65)');
  g.addColorStop(0.6, 'rgba(255,255,255,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}
