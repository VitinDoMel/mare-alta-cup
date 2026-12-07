// Draws a footballer as a chunky, outlined figure sized by perspective: running cycle,
// sliding tackle, goalkeeper dive, stumble and celebration poses, club kit with sash or
// stripes and a shirt number, plus the ground shadow and the selected-player ring.
import { ART } from './config.js';
import { project } from './camera.js';

const OUT = ART.outline;

export function drawPlayerShadow(ctx, cam, p) {
  const c = project(cam, p.x + 0.35, p.y - 0.18, 0);
  const lying = p.state === 'slide' || p.state === 'dive' || p.state === 'down';
  ctx.fillStyle = 'rgba(16,30,12,0.33)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y, c.k * (lying ? 1.1 : 0.62), c.k * 0.2, -0.12, 0, Math.PI * 2);
  ctx.fill();
}

/** Ring on the grass and arrow over the head for the player the human controls. */
export function drawSelection(ctx, cam, p, team, time) {
  const pts = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    pts.push(project(cam, p.x + Math.cos(a) * 0.85, p.y + Math.sin(a) * 0.85, 0));
  }
  ctx.save();
  ctx.lineWidth = Math.max(2, pts[0].k * 0.14);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.closePath();
  ctx.stroke();
  ctx.lineWidth *= 0.5;
  ctx.strokeStyle = team.shirt;
  ctx.stroke();
  ctx.restore();
}

export function drawMarker(ctx, cam, p, team, time, label) {
  const head = project(cam, p.x, p.y, 1.85 * ART.playerScale + 0.55 + Math.sin(time * 5) * 0.08);
  const s = Math.max(7, head.k * 0.38);
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(head.x - s, head.y - s * 1.1);
  ctx.lineTo(head.x + s, head.y - s * 1.1);
  ctx.lineTo(head.x, head.y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Stamina arc under the arrow.
  const w = s * 3.2;
  const y = head.y - s * 1.75;
  ctx.fillStyle = 'rgba(15,18,30,0.75)';
  ctx.fillRect(head.x - w / 2 - 2, y - 4, w + 4, 7);
  ctx.fillStyle = p.stamina > 0.5 ? '#7cf29a' : p.stamina > 0.25 ? '#ffd23f' : '#ff5a4a';
  ctx.fillRect(head.x - w / 2, y - 2, w * p.stamina, 3);
  if (label) {
    ctx.font = `800 ${Math.round(Math.max(11, s * 1.15))}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(10,12,20,0.85)';
    ctx.strokeText(label, head.x, y - 8);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, head.x, y - 8);
  }
  ctx.restore();
}

/** The figure itself. */
export function drawPlayer(ctx, cam, p, team, time) {
  const foot = project(cam, p.x, p.y, 0);
  const s = foot.k * ART.playerScale;
  if (foot.x < -s * 3 || foot.x > cam.w + s * 3) return;
  const speed = Math.hypot(p.vx, p.vy);
  const fx = Math.cos(p.facing);
  const fy = Math.sin(p.facing);
  const side = fx >= 0 ? 1 : -1;
  const toward = fy < -0.3;
  const profile = Math.abs(fx);
  const stride = Math.min(1, speed / 4);
  const swing = Math.sin(p.anim) * stride;

  let rot = 0;
  let lift = 0;
  let pose = 'run';
  if (p.state === 'slide') {
    rot = -side * 1.2;
    lift = 0.05;
    pose = 'slide';
  } else if (p.state === 'dive') {
    const scr = project(cam, p.x, p.y + p.diveDir, 0);
    const dirX = scr.x - foot.x;
    rot = (dirX >= 0 ? -1 : 1) * 1.25;
    if (Math.abs(dirX) < 4) rot = -side * 1.2;
    lift = 0.35 + Math.sin(Math.min(1, Math.max(0, 0.62 - p.stateT) / 0.62) * Math.PI) * 0.4;
    pose = 'dive';
  } else if (p.state === 'down' || p.state === 'getup') {
    rot = -side * (p.state === 'down' ? 1.35 : 0.6);
    pose = 'down';
  } else if (p.state === 'stumble') {
    rot = side * 0.45;
    pose = 'down';
  } else if (p.celebrate) {
    pose = 'cheer';
  } else if (p.state === 'poke') {
    pose = 'poke';
  }

  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const ox = foot.x;
  const oy = foot.y - lift * s;
  const T = (lx, ly) => [ox + (lx * cos - ly * sin) * s, oy - (lx * sin + ly * cos) * s];

  const limb = (a, b, w, color) => {
    const [ax, ay] = T(a[0], a[1]);
    const [bx, by] = T(b[0], b[1]);
    ctx.lineCap = 'round';
    ctx.strokeStyle = OUT;
    ctx.lineWidth = (w + 0.07) * s;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.lineWidth = w * s;
    ctx.stroke();
  };
  const poly = (pts, fill) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const [sx, sy] = T(x, y);
      if (i) ctx.lineTo(sx, sy);
      else ctx.moveTo(sx, sy);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = 0.06 * s;
    ctx.strokeStyle = OUT;
    ctx.stroke();
  };

  const shirt = p.isGK ? team.keeper : team.shirt;
  const shorts = p.isGK ? '#22252f' : team.shorts;
  const socks = p.isGK ? team.keeper : team.socks;

  // Legs: swing sideways on screen in profile, lift and part when running at/away from camera.
  const legSwing = (sign) => {
    let sw = swing * sign;
    if (pose === 'slide') sw = sign > 0 ? 0.9 : 0.3;
    if (pose === 'poke') sw = sign > 0 ? 0.75 : -0.1;
    if (pose === 'dive') sw = sign * 0.15;
    const dx = side * sw * 0.42 * profile + sign * 0.1 * (1 - profile);
    const lift2 = Math.max(0, -sw) * 0.22 * (pose === 'run' ? 1 : 0) + (1 - profile) * Math.max(0, sw) * 0.12;
    const hip = [sign * 0.1 * (1 - profile * 0.6), 0.9];
    const knee = [hip[0] + dx * 0.55 + side * 0.04 * profile, 0.48 + lift2 * 0.8];
    const footP = [hip[0] + dx, 0.04 + lift2];
    return { hip, knee, foot: footP };
  };
  const drawLeg = (sign) => {
    const L = legSwing(sign);
    limb(L.hip, L.knee, 0.15, p.skin);
    limb(L.knee, L.foot, 0.14, socks);
    limb(L.foot, [L.foot[0] + side * 0.12 * profile + 0.001, L.foot[1] - 0.01], 0.13, '#1a1a1a');
  };
  drawLeg(-1);
  drawLeg(1);

  // Shorts and torso.
  poly([[-0.24, 0.98], [0.24, 0.98], [0.26, 0.7], [0.03, 0.66], [-0.03, 0.66], [-0.26, 0.7]], shorts);
  const torso = [[-0.27, 1.5], [0.27, 1.5], [0.23, 0.92], [-0.23, 0.92]];
  poly(torso, shirt);
  if (!p.isGK) drawKitPattern(ctx, T, s, team, torso, toward);
  // Number on the back (or chest when facing the camera).
  if (s > 16) {
    const [nx, ny] = T(0, toward ? 1.3 : 1.22);
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(-rot);
    ctx.font = `900 ${Math.round(s * (toward ? 0.2 : 0.34))}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = Math.max(1.5, s * 0.045);
    ctx.strokeStyle = p.isGK ? '#22252f' : team.trim;
    ctx.fillStyle = p.isGK ? '#22252f' : team.number;
    if (!p.isGK && team.pattern === 'stripes') ctx.strokeText(String(p.number), 0, 0);
    ctx.fillText(String(p.number), 0, 0);
    ctx.restore();
  }

  // Arms swing opposite to the legs; up in celebration and in a dive.
  const armFor = (sign) => {
    const sh = [sign * 0.27, 1.43];
    let hand;
    if (pose === 'cheer') hand = [sign * 0.42, 2.0 + Math.sin(time * 10 + sign) * 0.06];
    else if (pose === 'dive') hand = [sign * 0.18, 2.05];
    else if (pose === 'slide') hand = [sign * 0.35 - side * 0.25, 0.95];
    else {
      const sw = -swing * sign;
      hand = [sh[0] + side * sw * 0.32 * profile + sign * 0.06, 0.98 + Math.max(0, sw) * 0.12];
    }
    const elbow = [(sh[0] + hand[0]) / 2 + sign * 0.06, (sh[1] + hand[1]) / 2];
    limb(sh, elbow, 0.12, shirt);
    limb(elbow, hand, 0.1, p.skin);
    if (p.isGK) {
      const [hx, hy] = T(hand[0], hand[1]);
      ctx.fillStyle = '#f4f4f4';
      ctx.strokeStyle = OUT;
      ctx.lineWidth = 0.04 * s;
      ctx.beginPath();
      ctx.arc(hx, hy, 0.09 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  };
  armFor(-1);
  armFor(1);

  // Head with hair; a face when he looks toward the camera.
  const [hx, hy] = T(0.02 * side * profile, 1.69);
  const hr = 0.2 * s;
  ctx.fillStyle = p.skin;
  ctx.strokeStyle = OUT;
  ctx.lineWidth = 0.06 * s;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  if (toward) ctx.arc(hx, hy - hr * 0.15, hr * 0.98, Math.PI * 1.05, Math.PI * 1.95);
  else if (p.hairStyle === 2) ctx.arc(hx, hy, hr * 0.98, Math.PI * 0.85, Math.PI * 2.15);
  else ctx.arc(hx, hy, hr * 0.98, Math.PI * (0.95 - 0.25 * (fy > 0.3 ? 1 : 0)), Math.PI * (2.05 + 0.25 * (fy > 0.3 ? 1 : 0)));
  ctx.fill();
  if (p.hairStyle === 1 && !toward) {
    ctx.beginPath();
    ctx.arc(hx - side * hr * 0.7, hy - hr * 0.2, hr * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
  if (toward || profile > 0.75) {
    ctx.fillStyle = '#1a1410';
    const ex = profile > 0.75 && !toward ? side * hr * 0.45 : 0;
    const spread = profile > 0.75 && !toward ? 0 : hr * 0.36;
    ctx.fillRect(hx + ex - spread - hr * 0.08, hy + hr * 0.02, hr * 0.16, hr * 0.2);
    if (spread) ctx.fillRect(hx + ex + spread - hr * 0.08, hy + hr * 0.02, hr * 0.16, hr * 0.2);
  }
}

function drawKitPattern(ctx, T, s, team, torso, toward) {
  ctx.save();
  ctx.beginPath();
  torso.forEach(([x, y], i) => {
    const [sx, sy] = T(x, y);
    if (i) ctx.lineTo(sx, sy);
    else ctx.moveTo(sx, sy);
  });
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = team.trim;
  if (team.pattern === 'sash') {
    const pts = [[-0.3, 1.36], [-0.3, 1.52], [0.3, 1.06], [0.3, 0.9]];
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      const [sx, sy] = T(x, y);
      if (i) ctx.lineTo(sx, sy);
      else ctx.moveTo(sx, sy);
    });
    ctx.closePath();
    ctx.fill();
  } else {
    for (const x of [-0.19, -0.03, 0.13]) {
      const a = T(x, 1.52);
      const b = T(x + 0.08, 1.52);
      const c = T(x + 0.08, 0.9);
      const d = T(x, 0.9);
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.lineTo(c[0], c[1]);
      ctx.lineTo(d[0], d[1]);
      ctx.fill();
    }
  }
  // Collar.
  const [cx, cy] = T(0, 1.49);
  ctx.fillStyle = team.trim;
  ctx.fillRect(cx - 0.12 * s, cy - 0.02 * s, 0.24 * s, 0.07 * s);
  ctx.restore();
}
