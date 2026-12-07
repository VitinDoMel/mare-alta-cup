// Full-screen overlays: the title card over a live exhibition match, the pause card and the
// full-time result screen with scorers, match statistics and the player of the match.
import { drawWaveLogo, roundRect } from './hud.js';

const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';

function shade(ctx, cam, alpha) {
  const g = ctx.createLinearGradient(0, 0, 0, cam.h);
  g.addColorStop(0, `rgba(20,14,48,${alpha})`);
  g.addColorStop(1, `rgba(8,30,44,${alpha + 0.1})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cam.w, cam.h);
}

export function drawTitle(ctx, game, ui, time) {
  const cam = game.camera;
  const [A, B] = game.teams;
  ctx.save();
  shade(ctx, cam, 0.45);
  const cx = cam.w / 2;
  drawWaveLogo(ctx, cx, cam.h * 0.13, 40 * ui);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `italic 900 ${80 * ui}px ${FONT}`;
  ctx.lineWidth = 10 * ui;
  ctx.strokeStyle = '#1c2448';
  ctx.strokeText('MARÉ ALTA CUP', cx, cam.h * 0.27);
  const g = ctx.createLinearGradient(0, cam.h * 0.22, 0, cam.h * 0.32);
  g.addColorStop(0, '#fff3c4');
  g.addColorStop(1, '#ff8a4c');
  ctx.fillStyle = g;
  ctx.fillText('MARÉ ALTA CUP', cx, cam.h * 0.27);
  ctx.font = `800 ${17 * ui}px ${FONT}`;
  ctx.fillStyle = '#bff3ee';
  ctx.fillText('SEVEN-A-SIDE FOOTBALL ON THE SAND-RIMMED PITCH BY THE SEA', cx, cam.h * 0.345);

  const cardW = 640 * ui;
  const cardY = cam.h * 0.385;
  ctx.fillStyle = 'rgba(14,18,38,0.88)';
  roundRect(ctx, cx - cardW / 2, cardY, cardW, 280 * ui, 14 * ui);
  ctx.fill();
  ctx.font = `900 ${24 * ui}px ${FONT}`;
  ctx.fillStyle = A.shirt;
  ctx.textAlign = 'right';
  ctx.fillText(A.name.toUpperCase(), cx - 34 * ui, cardY + 32 * ui);
  ctx.fillStyle = '#5fe0ea';
  ctx.textAlign = 'left';
  ctx.fillText(B.name.toUpperCase(), cx + 34 * ui, cardY + 32 * ui);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.fillText('vs', cx, cardY + 32 * ui);
  ctx.fillStyle = 'rgba(255,255,255,0.15)';
  ctx.fillRect(cx - cardW / 2 + 20 * ui, cardY + 56 * ui, cardW - 40 * ui, 2 * ui);

  const rows = [
    ['WASD / ARROWS', 'run · SHIFT to sprint (costs stamina)'],
    ['J / LEFT CLICK', 'short pass to the highlighted teammate'],
    ['K / RIGHT CLICK', 'through ball into the runner's path'],
    ['hold SPACE / hold LEFT', 'charge a shot: more power, more rise'],
    ['MOUSE', 'aims passes, through balls and shots'],
    ['K / LEFT  (no ball)', 'tackle; slide tackle when sprinting'],
    ['J / RIGHT  (no ball)', 'switch to the best-placed teammate'],
    ['hold L', 'a second teammate joins the press'],
    ['P / ESC · M', 'pause · mute'],
  ];
  ctx.font = `700 ${14 * ui}px ${FONT}`;
  rows.forEach((r, i) => {
    const y = cardY + 78 * ui + i * 22 * ui;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(r[0], cx - 40 * ui, y);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(r[1], cx - 24 * ui, y);
  });
  if (Math.floor(time * 2) % 2 === 0) {
    ctx.textAlign = 'center';
    ctx.font = `900 ${26 * ui}px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PRESS ENTER OR CLICK TO KICK OFF', cx, cam.h * 0.93);
  }
  ctx.restore();
}

export function drawPause(ctx, game, ui) {
  const cam = game.camera;
  ctx.save();
  shade(ctx, cam, 0.4);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = `italic 900 ${64 * ui}px ${FONT}`;
  ctx.fillText('PAUSED', cam.w / 2, cam.h * 0.45);
  ctx.font = `700 ${18 * ui}px ${FONT}`;
  ctx.fillText('P / ESC to resume', cam.w / 2, cam.h * 0.53);
  ctx.restore();
}

/** Picks the best performer: goals first, then tackles, saves and passing. */
export function playerOfTheMatch(game) {
  let best = null;
  for (const p of game.players) {
    const score = (p.rating || 0) + (p.goals || 0) * 3;
    if (!best || score > best.score) best = { p, score };
  }
  return best ? best.p : null;
}

export function drawResult(ctx, game, ui, time) {
  const cam = game.camera;
  const m = game.match;
  const [A, B] = game.teams;
  const cx = cam.w / 2;
  ctx.save();
  shade(ctx, cam, 0.62);
  const pw = 820 * ui;
  const ph = 600 * ui;
  const px = cx - pw / 2;
  const py = cam.h / 2 - ph / 2;
  ctx.fillStyle = 'rgba(14,18,38,0.94)';
  roundRect(ctx, px, py, pw, ph, 20 * ui);
  ctx.fill();
  ctx.fillStyle = '#ff6a3d';
  ctx.fillRect(px, py + 64 * ui, pw, 4 * ui);
  drawWaveLogo(ctx, px + 44 * ui, py + 34 * ui, 20 * ui);
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = `italic 900 ${30 * ui}px ${FONT}`;
  ctx.fillText('FULL TIME', px + 76 * ui, py + 34 * ui);
  ctx.textAlign = 'right';
  ctx.font = `700 ${15 * ui}px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('MARÉ ALTA CUP · FINAL', px + pw - 28 * ui, py + 34 * ui);

  const scoreY = py + 126 * ui;
  ctx.font = `900 ${30 * ui}px ${FONT}`;
  ctx.textAlign = 'right';
  ctx.fillStyle = A.shirt;
  ctx.fillText(A.name.toUpperCase(), cx - 96 * ui, scoreY);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#5fe0ea';
  ctx.fillText(B.name.toUpperCase(), cx + 96 * ui, scoreY);
  ctx.fillStyle = '#fff6e0';
  roundRect(ctx, cx - 78 * ui, scoreY - 36 * ui, 156 * ui, 72 * ui, 12 * ui);
  ctx.fill();
  ctx.fillStyle = '#141823';
  ctx.textAlign = 'center';
  ctx.font = `900 ${54 * ui}px ${FONT}`;
  ctx.fillText(`${m.score[0]} - ${m.score[1]}`, cx, scoreY + 2);
  const verdict = m.score[0] === m.score[1] ? 'HONOURS EVEN' : `${(m.score[0] > m.score[1] ? A : B).name.toUpperCase()} WIN`;
  ctx.font = `800 ${16 * ui}px ${FONT}`;
  ctx.fillStyle = '#ffd23f';
  ctx.fillText(verdict, cx, scoreY + 56 * ui);

  ctx.font = `700 ${15 * ui}px ${FONT}`;
  const scorersY = scoreY + 88 * ui;
  for (const t of [0, 1]) {
    const list = m.scorers.filter((s) => s.team === t);
    list.slice(0, 5).forEach((s, i) => {
      ctx.textAlign = t === 0 ? 'right' : 'left';
      ctx.fillStyle = '#ffffff';
      const text = `${s.name}${s.own ? ' (o.g.)' : ''} ${s.minute}'`;
      ctx.fillText(t === 0 ? `${text}  ⚽` : `⚽  ${text}`, t === 0 ? cx - 96 * ui : cx + 96 * ui, scorersY + i * 22 * ui);
    });
  }

  const statsY = py + 346 * ui;
  const total = (m.stats[0].possession + m.stats[1].possession) || 1;
  const rows = [
    ['POSSESSION', Math.round((m.stats[0].possession / total) * 100), Math.round((m.stats[1].possession / total) * 100), '%'],
    ['SHOTS', m.stats[0].shots, m.stats[1].shots, ''],
    ['ON TARGET', m.stats[0].onTarget, m.stats[1].onTarget, ''],
    ['PASSES COMPLETED', m.stats[0].completed, m.stats[1].completed, ''],
    ['TACKLES WON', m.stats[0].tackles, m.stats[1].tackles, ''],
    ['SAVES', m.stats[0].saves, m.stats[1].saves, ''],
  ];
  const barW = 220 * ui;
  rows.forEach((r, i) => {
    const y = statsY + i * 26 * ui;
    const sum = r[1] + r[2] || 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.font = `800 ${12 * ui}px ${FONT}`;
    ctx.fillText(r[0], cx, y);
    ctx.font = `900 ${17 * ui}px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.fillText(`${r[1]}${r[3]}`, cx - 96 * ui - barW - 10 * ui, y);
    ctx.textAlign = 'left';
    ctx.fillText(`${r[2]}${r[3]}`, cx + 96 * ui + barW + 10 * ui, y);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(cx - 96 * ui - barW, y - 5 * ui, barW, 10 * ui);
    ctx.fillRect(cx + 96 * ui, y - 5 * ui, barW, 10 * ui);
    ctx.fillStyle = A.shirt;
    const wa = barW * (r[1] / sum);
    ctx.fillRect(cx - 96 * ui - wa, y - 5 * ui, wa, 10 * ui);
    ctx.fillStyle = '#35d0de';
    ctx.fillRect(cx + 96 * ui, y - 5 * ui, barW * (r[2] / sum), 10 * ui);
  });

  const mvp = playerOfTheMatch(game);
  if (mvp) {
    const team = game.teams[mvp.team];
    ctx.fillStyle = 'rgba(255,210,63,0.14)';
    roundRect(ctx, cx - 250 * ui, py + ph - 66 * ui, 500 * ui, 34 * ui, 10 * ui);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = `800 ${16 * ui}px ${FONT}`;
    ctx.fillStyle = '#ffd23f';
    ctx.fillText(`★ PLAYER OF THE MATCH: ${mvp.name.toUpperCase()} (#${mvp.number}, ${team.short})`, cx, py + ph - 49 * ui);
  }
  if (Math.floor(time * 2) % 2 === 0) {
    ctx.font = `900 ${17 * ui}px ${FONT}`;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText('ENTER / CLICK FOR A REMATCH', cx, py + ph + 22 * ui);
  }
  ctx.restore();
}
