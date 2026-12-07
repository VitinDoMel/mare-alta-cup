// Off-the-ball team intelligence: who chases a loose ball, who presses the carrier and who
// covers behind him, how the block shifts with the ball, support angles and forward runs in
// possession, and man-marking inside each player's zone when defending.
import { FORMATION, PITCH, PLAYER } from './config.js';
import { clamp, dist, normalize, segmentDistance } from './math.js';
import { predictBallPath } from './ball.js';
import { runTo, facePoint, isLocked } from './players.js';
import { startTackle } from './actions.js';
import { updateCarrierAI } from './ai-carrier.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;

export const isHumanControlled = (game, p) => !game.autopilot && game.human.controlled === p;

export function updateTeamAI(game, dt) {
  const b = game.ball;
  game.ballPath = b.owner ? null : predictBallPath(b, 3, 0.1);
  for (const team of game.teams) {
    const roles = assignRoles(game, team);
    game.roles[team.index] = roles;
    for (const p of game.players) {
      if (p.team !== team.index || p.isGK || isLocked(p)) continue;
      if (isHumanControlled(game, p)) continue;
      if (b.owner === p) {
        updateCarrierAI(game, p, dt);
        continue;
      }
      const plan = planMove(game, p, team, roles);
      runTo(p, plan.x, plan.y, plan.sprint, false, dt, plan.arrive || 2.2);
      if (plan.watchBall && Math.hypot(p.vx, p.vy) < 1) facePoint(p, b.x, b.y, dt);
      if (plan.press) considerTackle(game, p, dt);
    }
  }
}

/** Earliest point on the predicted ball path this player can reach, and when. */
export function interceptFor(game, p) {
  const b = game.ball;
  const path = game.ballPath;
  const speed = PLAYER.sprint * (0.75 + 0.25 * p.stamina);
  if (!path) return { t: dist(p.x, p.y, b.x, b.y) / speed, x: b.x, y: b.y };
  for (const pt of path) {
    if (pt.z > 1.6) continue;
    const reach = dist(p.x, p.y, pt.x, pt.y) / speed + 0.12;
    if (reach <= pt.t) return { t: pt.t, x: pt.x, y: pt.y };
  }
  const last = path[path.length - 1];
  return { t: last.t + dist(p.x, p.y, last.x, last.y) / speed, x: last.x, y: last.y };
}

function assignRoles(game, team) {
  const b = game.ball;
  const roles = { chaser: null, presser: null, cover: null, support: null };
  const outfield = game.players.filter((q) => q.team === team.index && !q.isGK && q.state !== 'down');
  if (!b.owner) {
    if (game.pass && game.pass.to.team === team.index && !game.pass.to.isGK) {
      roles.chaser = game.pass.to;
    } else {
      let bestT = Infinity;
      for (const q of outfield) {
        const it = interceptFor(game, q);
        if (it.t < bestT) {
          bestT = it.t;
          roles.chaser = q;
        }
      }
    }
    return roles;
  }
  const carrier = b.owner;
  const ranked = outfield
    .filter((q) => q !== carrier)
    .sort((a, c) => dist(a.x, a.y, carrier.x, carrier.y) - dist(c.x, c.y, carrier.x, carrier.y));
  if (carrier.team === team.index) {
    roles.support = ranked[0] || null;
  } else if (!(carrier.isGK && carrier.holdT > 0)) {
    // The human's own player presses by hand, so the AI's presser is the nearest other one.
    const human = !game.autopilot && game.human.team === team.index ? game.human.controlled : null;
    const candidates = ranked.filter((q) => q !== human);
    roles.presser = candidates[0] || null;
    const deep = (carrier.x * team.dir) < -8;
    const called = human && game.human.press;
    if (deep || called) roles.cover = candidates[1] || null;
    if (called) roles.doublePress = true;
  }
  return roles;
}

function planMove(game, p, team, roles) {
  const b = game.ball;
  const carrier = b.owner;
  if (game.restart && game.restart.team !== team.index) return keepRestartDistance(game, p, team);
  if (!carrier) {
    if (roles.chaser === p) {
      const it = interceptFor(game, p);
      return { x: it.x, y: it.y, sprint: true, arrive: 0.8, press: true };
    }
    return { ...shapeTarget(game, p, team, b.lastTouch ? b.lastTouch.team === team.index : false), sprint: false, watchBall: true };
  }
  if (carrier.team === team.index) {
    if (roles.support === p) return supportTarget(game, p, team, carrier);
    const t = shapeTarget(game, p, team, true);
    return { ...findOpenSpace(game, p, t), sprint: dist(p.x, p.y, t.x, t.y) > 7 && p.stamina > 0.4, watchBall: true };
  }
  if (roles.presser === p) return pressTarget(game, p, team, carrier);
  if (roles.cover === p) {
    if (roles.doublePress) return pressTarget(game, p, team, carrier);
    const gx = -team.dir * HALF_L;
    const n = normalize(gx - carrier.x, -carrier.y);
    return { x: carrier.x + n.x * 4.5, y: carrier.y + n.y * 4.5, sprint: true, watchBall: true };
  }
  return { ...markTarget(game, p, team, shapeTarget(game, p, team, false)), sprint: false, watchBall: true };
}

/** Closes the carrier down from the goal side, aiming at the ball rather than his back. */
function pressTarget(game, p, team, carrier) {
  const b = game.ball;
  const gx = -team.dir * HALF_L;
  const n = normalize(gx - b.x, -b.y);
  const bx = b.x + carrier.vx * 0.3;
  const by = b.y + carrier.vy * 0.3;
  const behind = (p.x - b.x) * n.x + (p.y - b.y) * n.y < 0;
  const off = behind ? 0.4 : 0.7;
  return { x: bx + n.x * off, y: by + n.y * off, sprint: true, arrive: 0.5, press: true };
}

/** Where a player stands in the team's shape, shifted with the ball and the phase of play. */
export function shapeTarget(game, p, team, attacking) {
  const slot = FORMATION[p.slot];
  const dir = team.dir;
  const b = game.ball;
  const bu = b.x * dir;
  const drift = Math.sin(game.time * 0.35 + p.id * 1.7) * 1.6;
  let u;
  let v;
  if (attacking) {
    u = slot.x * HALF_L * 0.6 + bu * 0.55 + 12;
    if (p.role === 'FWD') u = Math.max(u, bu + 7 + Math.sin(game.time * 0.5 + p.id) * 4);
    if (p.role === 'MID' && slot.y !== 0) u = Math.max(u, bu + 1);
    if (p.role === 'DEF') u = Math.min(u, bu - 6);
    v = slot.y * HALF_W * 0.95 + b.y * 0.22 + drift;
  } else {
    u = slot.x * HALF_L * 0.78 + bu * 0.5 - 6;
    if (p.role !== 'FWD') u = Math.min(u, bu - 2);
    v = slot.y * HALF_W * 0.6 + b.y * 0.42 + drift * 0.5;
  }
  u = clamp(u, -HALF_L + 4, HALF_L - 6);
  v = clamp(v, -HALF_W + 2.5, HALF_W - 2.5);
  return { x: u * dir, y: v };
}

function supportTarget(game, p, team, carrier) {
  const side = carrier.y > 0 ? -1 : 1;
  const x = carrier.x - team.dir * 3 + team.dir * Math.sin(game.time * 0.6 + p.id) * 2;
  const y = clamp(carrier.y + side * 8.5, -HALF_W + 2, HALF_W - 2);
  return { ...findOpenSpace(game, p, { x, y }), sprint: dist(p.x, p.y, x, y) > 6 };
}

/** Slides a target away from the nearest opponent and out of the carrier's blocked lanes. */
function findOpenSpace(game, p, t) {
  let { x, y } = t;
  let nearest = null;
  let nd = Infinity;
  for (const o of game.players) {
    if (o.team === p.team) continue;
    const d = dist(o.x, o.y, x, y);
    if (d < nd) {
      nd = d;
      nearest = o;
    }
  }
  if (nearest && nd < 5) {
    const away = normalize(x - nearest.x, y - nearest.y);
    x += away.x * (5 - nd) * 0.4;
    y += away.y * (5 - nd);
  }
  const carrier = game.ball.owner;
  if (carrier && carrier !== p) {
    for (const o of game.players) {
      if (o.team === p.team || o.isGK) continue;
      const s = segmentDistance(o.x, o.y, carrier.x, carrier.y, x, y);
      if (s.d < 1.5 && s.t > 0.1 && s.t < 0.9) {
        y += (y > o.y ? 1 : -1) * 2.5;
        break;
      }
    }
  }
  return { x: clamp(x, -HALF_L + 1, HALF_L - 1), y: clamp(y, -HALF_W + 1.5, HALF_W - 1.5) };
}

/** Shades the zonal spot toward the most dangerous opponent in it, staying goal-side. */
function markTarget(game, p, team, zone) {
  let mark = null;
  let md = 11;
  for (const o of game.players) {
    if (o.team === p.team || o.isGK || o === game.ball.owner) continue;
    const d = dist(o.x, o.y, zone.x, zone.y);
    if (d < md) {
      md = d;
      mark = o;
    }
  }
  if (!mark) return zone;
  const gx = -team.dir * HALF_L;
  const n = normalize(gx - mark.x, -mark.y);
  const mx = mark.x + n.x * 2;
  const my = mark.y + n.y * 2;
  return { x: zone.x + (mx - zone.x) * 0.6, y: zone.y + (my - zone.y) * 0.6 };
}

function keepRestartDistance(game, p, team) {
  const b = game.ball;
  const t = shapeTarget(game, p, team, false);
  const d = dist(t.x, t.y, b.x, b.y);
  if (d < 7.5) {
    const n = normalize(t.x - b.x || 1, t.y - b.y);
    t.x = b.x + n.x * 7.5;
    t.y = b.y + n.y * 7.5;
  }
  return { ...t, sprint: false, watchBall: true };
}

function considerTackle(game, p, dt) {
  const b = game.ball;
  if (!b.owner || b.owner.team === p.team || p.tackleCd > 0) return;
  if (game.restart && game.restart.protect) return;
  const d = dist(p.x, p.y, b.x, b.y);
  const speed = Math.hypot(p.vx, p.vy);
  const rate = game.teams[p.team].index === game.human.team && !game.autopilot ? 2.0 : 2.6;
  if (d < 1.35 && game.rng.next() < dt * rate) startTackle(game, p);
  else if (d < 2.6 && d > 1.4 && speed > 5.8 && game.rng.next() < dt * 0.55) startTackle(game, p);
}
