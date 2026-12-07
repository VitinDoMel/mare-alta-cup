// The crowd: fans of both clubs packed into the seaside stands. They murmur and sway, rise
// when a shot flies, and the scoring side's fans jump, wave flags and pop camera flashes.
import { PITCH, TEAMS } from './config.js';
import { project, depthOf } from './camera.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;
const SHIRTS = ['#ffd23f', '#ffffff', '#f25f5c', '#70c1b3', '#247ba0', '#f7a072', '#b8f2e6'];

export function standRows() {
  const rows = [];
  for (let r = 0; r < 14; r++) rows.push({ kind: 'far', y: HALF_W + 7.5 + r * 1.35, z: 0.9 + r * 0.85 });
  return rows;
}

export function endRows() {
  const rows = [];
  for (let r = 0; r < 8; r++) rows.push({ kind: 'end', x: HALF_L + 9 + r * 1.35, z: 0.9 + r * 0.85 });
  return rows;
}

export function createCrowd(rng) {
  const members = [];
  const add = (x, y, z, block) => {
    const roll = rng.next();
    const team = block === 0 ? (roll < 0.75 ? 0 : roll < 0.9 ? 1 : -1) : block === 1 ? (roll < 0.75 ? 1 : roll < 0.9 ? 0 : -1) : roll < 0.45 ? 0 : roll < 0.9 ? 1 : -1;
    const color = team >= 0 ? (rng.next() < 0.75 ? TEAMS[team].shirt : TEAMS[team].trim) : SHIRTS[Math.floor(rng.next() * SHIRTS.length)];
    members.push({
      x, y, z, team, color,
      skin: ['#f1c7a3', '#c98e66', '#8d5a3b', '#5c3a24'][Math.floor(rng.next() * 4)],
      phase: rng.next() * Math.PI * 2,
      jump: 0.6 + rng.next() * 0.6,
      flag: rng.next() < 0.035,
    });
  };
  for (const row of standRows()) {
    for (let x = -HALF_L - 16; x <= HALF_L + 16; x += 0.95) {
      if (rng.next() < 0.07) continue;
      const block = x < -12 ? 0 : x > 12 ? 1 : 2;
      add(x + (rng.next() - 0.5) * 0.3, row.y, row.z, block);
    }
  }
  for (const side of [-1, 1]) {
    for (const row of endRows()) {
      for (let y = -HALF_W + 6; y <= HALF_W + 6; y += 0.95) {
        if (rng.next() < 0.1) continue;
        add(side * row.x, y + (rng.next() - 0.5) * 0.3, row.z, side < 0 ? 0 : 1);
      }
    }
  }
  return { members, excitement: 0.15, cheering: -1, cheerT: 0, flashes: [], tension: 0 };
}

/** A goal (team >= 0) or a near miss (team -1) lifts the stands. */
export function exciteCrowd(crowd, amount, team = -1, seconds = 3) {
  crowd.excitement = Math.max(crowd.excitement, amount);
  if (team >= 0) {
    crowd.cheering = team;
    crowd.cheerT = seconds;
  }
}

export function updateCrowd(crowd, game, dt) {
  const b = game.ball;
  const nearGoal = Math.max(0, (Math.abs(b.x) - (HALF_L - 25)) / 25);
  crowd.tension += (nearGoal - crowd.tension) * Math.min(1, dt * 2);
  const base = 0.12 + crowd.tension * 0.3;
  crowd.excitement += (base - crowd.excitement) * Math.min(1, dt * 0.45);
  crowd.cheerT -= dt;
  if (crowd.cheerT <= 0) crowd.cheering = -1;
  if (crowd.cheering >= 0 && game.rng.next() < dt * 30) {
    const m = crowd.members[Math.floor(game.rng.next() * crowd.members.length)];
    if (m.team === crowd.cheering) crowd.flashes.push({ x: m.x, y: m.y, z: m.z + 1.2, life: 0.12 });
  }
  crowd.flashes = crowd.flashes.filter((f) => (f.life -= dt) > 0);
}

/** Draws every fan, far rows first; skips anyone off screen. */
export function drawCrowd(ctx, cam, crowd, time) {
  const visible = [];
  for (const m of crowd.members) {
    const p = project(cam, m.x, m.y, m.z);
    if (p.x < -20 || p.x > cam.w + 20 || p.y < -30 || p.y > cam.h + 30) continue;
    visible.push({ m, d: depthOf(cam, m.x, m.y, m.z) });
  }
  visible.sort((a, c) => c.d - a.d);
  const ex = crowd.excitement;
  for (const { m } of visible) {
    const cheering = crowd.cheering >= 0 && (m.team === crowd.cheering || m.team === -1);
    const sulking = crowd.cheering >= 0 && !cheering;
    const amp = cheering ? 0.45 * m.jump : ex * 0.12;
    const hop = Math.max(0, Math.sin(time * (cheering ? 9 : 3) + m.phase)) * amp;
    const p = project(cam, m.x, m.y, m.z + hop);
    const s = p.k;
    const bw = 0.52 * s;
    const bh = 0.62 * s;
    ctx.fillStyle = m.color;
    ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
    ctx.fillStyle = m.skin;
    const hs = 0.3 * s;
    ctx.fillRect(p.x - hs / 2, p.y - bh - hs * 0.95, hs, hs);
    if (cheering || ex > 0.6) {
      ctx.fillRect(p.x - bw / 2 - 0.08 * s, p.y - bh - 0.45 * s, 0.1 * s, 0.45 * s);
      ctx.fillRect(p.x + bw / 2 - 0.02 * s, p.y - bh - 0.45 * s, 0.1 * s, 0.45 * s);
    } else if (sulking && (m.phase > 3)) {
      ctx.fillStyle = m.color;
      ctx.fillRect(p.x - hs * 0.9, p.y - bh - hs * 0.8, hs * 1.8, 0.1 * s);
    }
    if (m.flag && m.team >= 0) {
      const wave = Math.sin(time * (cheering ? 7 : 2) + m.phase) * 0.35 * s;
      const top = p.y - bh - 1.6 * s;
      ctx.strokeStyle = '#2a2a2a';
      ctx.lineWidth = Math.max(1, 0.06 * s);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - bh);
      ctx.lineTo(p.x, top);
      ctx.stroke();
      ctx.fillStyle = TEAMS[m.team].shirt;
      ctx.beginPath();
      ctx.moveTo(p.x, top);
      ctx.quadraticCurveTo(p.x + 0.6 * s, top + wave, p.x + 1.2 * s, top + wave * 0.5);
      ctx.lineTo(p.x + 1.2 * s, top + 0.7 * s + wave * 0.5);
      ctx.quadraticCurveTo(p.x + 0.6 * s, top + 0.7 * s + wave, p.x, top + 0.7 * s);
      ctx.fill();
      ctx.fillStyle = TEAMS[m.team].trim;
      ctx.fillRect(p.x + 0.1 * s, top + 0.28 * s + wave * 0.6, 1.0 * s, 0.14 * s);
    }
  }
  for (const f of crowd.flashes) {
    const p = project(cam, f.x, f.y, f.z);
    const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.k * 1.4);
    g.addColorStop(0, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(p.x - p.k * 1.4, p.y - p.k * 1.4, p.k * 2.8, p.k * 2.8);
  }
}
