// Heads-up display: scoreboard with clock, the controlled player's card and stamina, the shot
// power meter with its ideal band, the radar of the whole pitch, banners and replay framing.
import { PITCH } from './config.js';
import { project } from './camera.js';
import { clockText } from './match.js';
import { idealShotPower } from './actions.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawWaveLogo(ctx, x, y, r) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#ffd23f';
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = '#0f8c99';
  ctx.beginPath();
  ctx.moveTo(x - r, y + r * 0.1);
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    ctx.lineTo(x - r + t * 2 * r, y + r * 0.1 + Math.sin(t * Math.PI * 3) * r * 0.18);
  }
  ctx.lineTo(x + r, y + r);
  ctx.lineTo(x - r, y + r);
  ctx.fill();
  ctx.fillStyle = '#ff6a3d';
  ctx.beginPath();
  ctx.arc(x + r * 0.05, y - r * 0.25, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.lineWidth = Math.max(1.5, r * 0.12);
  ctx.strokeStyle = '#1c2448';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawScoreboard(ctx, game, ui) {
  const m = game.match;
  const [A, B] = game.teams;
  const x = 22 * ui;
  const y = 18 * ui;
  const h = 50 * ui;
  const w = 432 * ui;
  ctx.save();
  ctx.fillStyle = 'rgba(14,18,38,0.9)';
  roundRect(ctx, x, y, w, h, 12 * ui);
  ctx.fill();
  drawWaveLogo(ctx, x + 28 * ui, y + h / 2, 17 * ui);
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${24 * ui}px ${FONT}`;
  const teamBox = (team, bx) => {
    ctx.fillStyle = team.shirt;
    ctx.fillRect(bx, y + 10 * ui, 8 * ui, h - 20 * ui);
    ctx.fillStyle = team.trim;
    ctx.fillRect(bx + 8 * ui, y + 10 * ui, 4 * ui, h - 20 * ui);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(team.short, bx + 18 * ui, y + h / 2 + 1);
  };
  teamBox(A, x + 54 * ui);
  ctx.fillStyle = '#fff6e0';
  roundRect(ctx, x + 136 * ui, y + 7 * ui, 82 * ui, h - 14 * ui, 8 * ui);
  ctx.fill();
  ctx.fillStyle = '#141823';
  ctx.textAlign = 'center';
  ctx.font = `900 ${27 * ui}px ${FONT}`;
  ctx.fillText(`${m.score[0]}-${m.score[1]}`, x + 177 * ui, y + h / 2 + 1);
  ctx.font = `900 ${24 * ui}px ${FONT}`;
  teamBox(B, x + 226 * ui);
  ctx.fillStyle = '#ff6a3d';
  roundRect(ctx, x + 306 * ui, y + 7 * ui, 92 * ui, h - 14 * ui, 8 * ui);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = `800 ${22 * ui}px ${FONT}`;
  ctx.fillText(clockText(m), x + 352 * ui, y + h / 2 + 1);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = `800 ${12 * ui}px ${FONT}`;
  ctx.fillText(m.half === 1 ? '1ST' : '2ND', x + 415 * ui, y + h / 2);
  ctx.restore();
}

export function drawPlayerCard(ctx, game, ui) {
  const p = game.human.controlled;
  if (!p) return;
  const team = game.teams[p.team];
  const x = 22 * ui;
  const h = 64 * ui;
  const y = game.camera.h - h - 18 * ui;
  const w = 250 * ui;
  ctx.save();
  ctx.fillStyle = 'rgba(14,18,38,0.88)';
  roundRect(ctx, x, y, w, h, 12 * ui);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  roundRect(ctx, x + 8 * ui, y + 8 * ui, 48 * ui, h - 16 * ui, 8 * ui);
  ctx.fill();
  ctx.fillStyle = team.pattern === 'stripes' ? team.trim : '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${26 * ui}px ${FONT}`;
  ctx.fillText(String(p.number), x + 32 * ui, y + h / 2 + 1);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${19 * ui}px ${FONT}`;
  ctx.fillText(p.name.toUpperCase(), x + 66 * ui, y + 22 * ui);
  ctx.font = `700 ${11 * ui}px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.65)';
  ctx.fillText(`${p.role} · STAMINA`, x + 66 * ui, y + 40 * ui);
  const bw = 170 * ui;
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(x + 66 * ui, y + 48 * ui, bw, 7 * ui);
  ctx.fillStyle = p.stamina > 0.5 ? '#7cf29a' : p.stamina > 0.25 ? '#ffd23f' : '#ff5a4a';
  ctx.fillRect(x + 66 * ui, y + 48 * ui, bw * p.stamina, 7 * ui);
  ctx.restore();
}

/** Power bar beside the shooter while a shot charges, with the band that keeps it under the bar. */
export function drawChargeMeter(ctx, game, ui) {
  const h = game.human;
  const p = h.controlled;
  if (!h.charging || !p) return;
  const at = project(game.camera, p.x, p.y, 1.2);
  const x = at.x + 1.1 * at.k * 1.3;
  const H = 82 * ui;
  const W = 14 * ui;
  const y = at.y - H / 2;
  const ideal = idealShotPower(game, p);
  ctx.save();
  ctx.fillStyle = 'rgba(14,18,38,0.85)';
  roundRect(ctx, x - 3 * ui, y - 3 * ui, W + 6 * ui, H + 6 * ui, 5 * ui);
  ctx.fill();
  ctx.fillStyle = 'rgba(124,242,154,0.35)';
  ctx.fillRect(x, y + H * (1 - ideal - 0.07), W, H * 0.14);
  const c = h.charge;
  const g = ctx.createLinearGradient(0, y + H, 0, y);
  g.addColorStop(0, '#7cf29a');
  g.addColorStop(0.6, '#ffd23f');
  g.addColorStop(1, '#ff4a3d');
  ctx.fillStyle = g;
  ctx.fillRect(x, y + H * (1 - c), W, H * c);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 4 * ui, y + H * (1 - ideal) - 1, W + 8 * ui, 2);
  ctx.font = `900 ${12 * ui}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('SHOT', x + W / 2, y - 10 * ui);
  ctx.restore();
}

export function drawRadar(ctx, game, ui) {
  const L = PITCH.length;
  const Wd = PITCH.width;
  const w = 232 * ui;
  const h = (w * Wd) / L;
  const x = game.camera.w - w - 22 * ui;
  const y = game.camera.h - h - 18 * ui;
  const sx = (px) => x + ((px + L / 2) / L) * w;
  const sy = (py) => y + h - ((py + Wd / 2) / Wd) * h;
  ctx.save();
  ctx.fillStyle = 'rgba(14,38,24,0.72)';
  roundRect(ctx, x - 6 * ui, y - 6 * ui, w + 12 * ui, h + 12 * ui, 8 * ui);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, (PITCH.circleRadius / L) * w, 0, Math.PI * 2);
  ctx.stroke();
  for (const s of [-1, 1]) {
    const bx = s < 0 ? x : x + w - (PITCH.boxDepth / L) * w;
    ctx.strokeRect(bx, sy(PITCH.boxWidth / 2), (PITCH.boxDepth / L) * w, (PITCH.boxWidth / Wd) * h);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(s < 0 ? x - 4 * ui : x + w, sy(PITCH.goalWidth / 2), 4 * ui, (PITCH.goalWidth / Wd) * h);
  }
  for (const p of game.players) {
    const team = game.teams[p.team];
    ctx.fillStyle = p.isGK ? team.keeper : team.radar;
    ctx.beginPath();
    ctx.arc(sx(p.x), sy(p.y), 4 * ui, 0, Math.PI * 2);
    ctx.fill();
    if (p === game.human.controlled && !game.attract) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#141823';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(sx(game.ball.x), sy(game.ball.y), 3.2 * ui, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawBanner(ctx, game, ui) {
  const b = game.banner;
  if (!b) return;
  const cam = game.camera;
  const big = b.text === 'GOAL!';
  const appear = Math.min(1, b.t / 0.25);
  const leave = Math.min(1, Math.max(0, (b.life - b.t) / 0.3));
  const a = Math.min(appear, leave);
  const cy = cam.h * (big ? 0.24 : 0.22);
  const bandH = (big ? 104 : 60) * ui;
  ctx.save();
  ctx.globalAlpha = a;
  const team = b.team >= 0 ? game.teams[b.team] : null;
  const wBand = cam.w * appear;
  ctx.fillStyle = team ? team.trim : 'rgba(14,18,38,0.9)';
  ctx.globalAlpha = a * 0.88;
  ctx.fillRect(cam.w / 2 - wBand / 2, cy - bandH / 2, wBand, bandH);
  if (team) {
    ctx.fillStyle = team.shirt;
    ctx.fillRect(cam.w / 2 - wBand / 2, cy - bandH / 2, wBand, 6 * ui);
    ctx.fillRect(cam.w / 2 - wBand / 2, cy + bandH / 2 - 6 * ui, wBand, 6 * ui);
  }
  ctx.globalAlpha = a;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const scale = big ? 1 + Math.max(0, 0.35 - b.t) * 1.5 : 1;
  ctx.font = `italic 900 ${(big ? 72 : 32) * ui * scale}px ${FONT}`;
  ctx.lineWidth = 6 * ui;
  ctx.strokeStyle = '#141823';
  ctx.strokeText(b.text, cam.w / 2, cy - (b.sub ? (big ? 14 : 8) : 0) * ui);
  ctx.fillStyle = big && team ? team.shirt : '#ffffff';
  ctx.fillText(b.text, cam.w / 2, cy - (b.sub ? (big ? 14 : 8) : 0) * ui);
  if (b.sub) {
    ctx.font = `800 ${(big ? 22 : 15) * ui}px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.sub.toUpperCase(), cam.w / 2, cy + (big ? 34 : 17) * ui);
  }
  ctx.restore();
}

export function drawReplayFrame(ctx, game, ui, time) {
  const cam = game.camera;
  const bar = cam.h * 0.075;
  ctx.save();
  ctx.fillStyle = '#05060c';
  ctx.fillRect(0, 0, cam.w, bar);
  ctx.fillRect(0, cam.h - bar, cam.w, bar);
  const bw = 300 * ui;
  const bx = cam.w - bw - 24 * ui;
  const by = bar + 18 * ui;
  ctx.fillStyle = 'rgba(14,18,38,0.92)';
  roundRect(ctx, bx, by, bw, 68 * ui, 12 * ui);
  ctx.fill();
  ctx.fillStyle = '#ff6a3d';
  ctx.fillRect(bx, by + 62 * ui, bw, 6 * ui);
  ctx.fillStyle = Math.floor(time * 2) % 2 === 0 ? '#ff3b3b' : '#7a1f1f';
  ctx.beginPath();
  ctx.arc(bx + 34 * ui, by + 32 * ui, 11 * ui, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `italic 900 ${42 * ui}px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('REPLAY', bx + 58 * ui, by + 33 * ui);
  ctx.font = `700 ${13 * ui}px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.textAlign = 'center';
  ctx.fillText('ENTER / CLICK TO SKIP', cam.w / 2, cam.h - bar / 2);
  ctx.restore();
}

export function drawControlsHint(ctx, game, ui) {
  const cam = game.camera;
  ctx.save();
  ctx.font = `700 ${12 * ui}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.strokeStyle = 'rgba(10,12,20,0.7)';
  ctx.lineWidth = 3;
  const text = game.ball.owner === game.human.controlled
    ? 'J / CLICK pass · K / RIGHT-CLICK through ball · hold SPACE / hold CLICK shoot · SHIFT sprint'
    : 'K / CLICK tackle · J / RIGHT-CLICK switch · hold L press together · SHIFT sprint';
  ctx.strokeText(text, cam.w / 2 - 20 * ui, cam.h - 14 * ui);
  ctx.fillText(text, cam.w / 2 - 20 * ui, cam.h - 14 * ui);
  ctx.restore();
}

/** Top-right channel bug: the tournament mark and a pulsing LIVE light. */
export function drawLiveTag(ctx, game, ui, time) {
  const cam = game.camera;
  const w = 196 * ui;
  const h = 36 * ui;
  const x = cam.w - w - 22 * ui;
  const y = 22 * ui;
  ctx.save();
  ctx.fillStyle = 'rgba(14,18,38,0.82)';
  roundRect(ctx, x, y, w, h, 9 * ui);
  ctx.fill();
  drawWaveLogo(ctx, x + 20 * ui, y + h / 2, 11 * ui);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.font = `italic 900 ${14 * ui}px ${FONT}`;
  ctx.fillStyle = '#fff3c4';
  ctx.fillText('MARÉ ALTA CUP', x + 38 * ui, y + h / 2 + 1);
  ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(time * 2.5));
  ctx.fillStyle = '#ff3b3b';
  ctx.beginPath();
  ctx.arc(x + w - 46 * ui, y + h / 2, 5 * ui, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 ${12 * ui}px ${FONT}`;
  ctx.fillText('LIVE', x + w - 37 * ui, y + h / 2 + 1);
  ctx.restore();
}

/** Goal scorers listed under the scoreboard, each in their club's colour. */
export function drawScorers(ctx, game, ui) {
  const list = game.match.scorers.slice(-4);
  if (!list.length) return;
  const x = 22 * ui;
  let y = 76 * ui;
  ctx.save();
  ctx.font = `800 ${13 * ui}px ${FONT}`;
  ctx.textBaseline = 'middle';
  for (const s of list) {
    const team = game.teams[s.team];
    const text = `${team.short}  ${s.name}${s.own ? ' (o.g.)' : ''} ${s.minute}'`;
    const w = ctx.measureText(text).width + 26 * ui;
    ctx.fillStyle = 'rgba(14,18,38,0.78)';
    roundRect(ctx, x, y, w, 22 * ui, 6 * ui);
    ctx.fill();
    ctx.fillStyle = team.shirt === '#f3f1e7' ? '#5fe0ea' : team.shirt;
    ctx.fillRect(x + 7 * ui, y + 6 * ui, 5 * ui, 10 * ui);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'left';
    ctx.fillText(text, x + 18 * ui, y + 11 * ui + 1);
    y += 26 * ui;
  }
  ctx.restore();
}
