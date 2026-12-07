// Short-lived effects in world space: confetti after a goal and turf kicked up by tackles.
import { project } from './camera.js';
import { TEAMS } from './config.js';

export function spawnConfetti(game, team, x, y) {
  const colors = [TEAMS[team].shirt, TEAMS[team].trim, '#ffffff', '#ffd23f'];
  for (let i = 0; i < 160; i++) {
    const r = game.rng;
    game.particles.push({
      kind: 'confetti',
      x: x + r.range(-16, 16), y: y + r.range(-14, 26), z: r.range(5, 15),
      vx: r.range(-1.5, 1.5), vy: r.range(-1, 1), vz: r.range(-0.5, 2),
      color: colors[i % colors.length], life: r.range(2.5, 4.5), spin: r.range(0, 6),
    });
  }
}

export function spawnTurf(game, x, y, n = 10) {
  for (let i = 0; i < n; i++) {
    const r = game.rng;
    game.particles.push({
      kind: 'turf', x, y, z: 0.05,
      vx: r.range(-2.5, 2.5), vy: r.range(-2.5, 2.5), vz: r.range(1.5, 4),
      color: r.next() < 0.5 ? '#2f6e2c' : '#6b4f2a', life: r.range(0.5, 0.9), spin: 0,
    });
  }
}

export function updateParticles(game, dt) {
  for (const p of game.particles) {
    p.life -= dt;
    if (p.kind === 'confetti') {
      p.vz = Math.max(p.vz - 3 * dt, -1.6);
      p.vx += Math.sin(p.spin + p.life * 3) * dt * 2;
    } else {
      p.vz -= 9.8 * dt;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
    p.spin += dt * 8;
    if (p.z < 0) {
      p.z = 0;
      p.vz = 0;
      p.vx = 0;
      p.vy = 0;
    }
  }
  game.particles = game.particles.filter((p) => p.life > 0);
}

export function drawParticles(ctx, cam, particles) {
  for (const p of particles) {
    const s = project(cam, p.x, p.y, p.z);
    const size = Math.max(2, s.k * (p.kind === 'confetti' ? 0.28 : 0.09));
    ctx.fillStyle = p.color;
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillRect(s.x - size / 2, s.y - size * Math.abs(Math.cos(p.spin)) / 2, size, size * Math.max(0.2, Math.abs(Math.cos(p.spin))));
  }
  ctx.globalAlpha = 1;
}
