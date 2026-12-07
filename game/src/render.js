// Composes one frame: sky and sea, sand and grass, stands and crowd, boards, markings, nets,
// then every player, ball, post and flag sorted far-to-near, then effects and aim guides.
import { PITCH } from './config.js';
import { aimCamera, depthOf, project, screenToGround } from './camera.js';
import { drawSky, drawGround, drawStandStructure, drawBoards } from './stadium.js';
import { drawCrowd } from './crowd.js';
import { drawPitchLines, cornerFlags, drawCornerFlag } from './pitch.js';
import { drawNet, drawGoalFrame } from './net.js';
import { drawPlayer, drawPlayerShadow, drawSelection, drawMarker } from './draw-player.js';
import { drawBall, drawBallShadow } from './draw-ball.js';
import { drawParticles } from './particles.js';
import { findReceiver } from './actions.js';

const FLAGS = cornerFlags();
const GW = PITCH.goalWidth / 2;

export function renderScene(ctx, game, time) {
  const cam = game.camera;
  aimCamera(cam, time);
  drawSky(ctx, cam);
  drawGround(ctx, cam);
  drawStandStructure(ctx, cam);
  drawCrowd(ctx, cam, game.crowd, time);
  drawBoards(ctx, cam);
  drawPitchLines(ctx, cam);
  for (const net of game.nets) drawNet(ctx, cam, net);

  const human = game.human.controlled;
  const showHuman = human && game.phase !== 'replay' && game.phase !== 'title' && !game.attract;
  for (const p of game.players) drawPlayerShadow(ctx, cam, p);
  drawBallShadow(ctx, cam, game.ball);
  if (showHuman) {
    drawSelection(ctx, cam, human, game.teams[human.team], time);
    drawPassHint(ctx, game, cam);
  }

  const items = [];
  for (const p of game.players) items.push({ d: depthOf(cam, p.x, p.y), draw: () => drawPlayer(ctx, cam, p, game.teams[p.team], time) });
  const b = game.ball;
  items.push({ d: depthOf(cam, b.x, b.y) - 0.05, draw: () => drawBall(ctx, cam, b) });
  for (const side of [-1, 1]) {
    const x = side * PITCH.length / 2;
    items.push({ d: depthOf(cam, x, GW), draw: () => drawGoalFrame(ctx, cam, side, 'far') });
    items.push({ d: depthOf(cam, x, -GW), draw: () => drawGoalFrame(ctx, cam, side, 'near') });
  }
  for (const f of FLAGS) items.push({ d: depthOf(cam, f.x, f.y), draw: () => drawCornerFlag(ctx, cam, f, time) });
  items.sort((a, c) => c.d - a.d);
  for (const it of items) it.draw();

  drawParticles(ctx, cam, game.particles);
  if (showHuman) {
    drawMarker(ctx, cam, human, game.teams[human.team], time, human.name.toUpperCase());
    drawMouseAim(ctx, game, cam);
  }
  drawSunGlow(ctx, cam);
}

/** Marks the teammate a pass would go to right now. */
function drawPassHint(ctx, game, cam) {
  const p = game.human.controlled;
  if (game.ball.owner !== p || !game.human.aim) return;
  const q = findReceiver(game, p, game.human.aim.x, game.human.aim.y);
  if (!q) return;
  game.human.hint = q;
  ctx.save();
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const s = project(cam, q.x + Math.cos(a) * 0.75, q.y + Math.sin(a) * 0.75, 0);
    if (i) ctx.lineTo(s.x, s.y);
    else ctx.moveTo(s.x, s.y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawMouseAim(ctx, game, cam) {
  const m = game.input && game.input.mouse;
  if (!m || !m.active) return;
  const g = screenToGround(cam, m.x, m.y);
  if (!g) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(255,240,200,0.9)';
  ctx.lineWidth = 2;
  const pts = [];
  for (let i = 0; i <= 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    pts.push(project(cam, g.x + Math.cos(a) * 0.6, g.y + Math.sin(a) * 0.6, 0));
  }
  ctx.beginPath();
  pts.forEach((q, i) => (i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y)));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(m.x - 7, m.y);
  ctx.lineTo(m.x + 7, m.y);
  ctx.moveTo(m.x, m.y - 7);
  ctx.lineTo(m.x, m.y + 7);
  ctx.stroke();
  ctx.restore();
}

/** Warm low-sun wash from the upper left and a soft vignette. */
function drawSunGlow(ctx, cam) {
  const g = ctx.createLinearGradient(0, 0, cam.w, cam.h);
  g.addColorStop(0, 'rgba(255,170,90,0.16)');
  g.addColorStop(0.5, 'rgba(255,170,90,0)');
  g.addColorStop(1, 'rgba(40,20,80,0.14)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cam.w, cam.h);
  const v = ctx.createRadialGradient(cam.w / 2, cam.h / 2, cam.h * 0.45, cam.w / 2, cam.h / 2, cam.w * 0.75);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, cam.w, cam.h);
}
