// The human's player: movement, sprint, short and through passes, the charged shot, tackles,
// calling a second presser, and switching to the teammate best placed for the ball.
import { KICK, PITCH } from './config.js';
import { clamp, dist, normalize } from './math.js';
import { screenToGround } from './camera.js';
import { drivePlayer, runTo, isLocked } from './players.js';
import { findReceiver, passTo, throughPass, shoot, startTackle, kickBall } from './actions.js';
import { interceptFor } from './ai-team.js';
import { bestPass } from './ai-carrier.js';
import { held, tapped, moveAxis } from './input.js';
import { keeperOf } from './world.js';

const GW = PITCH.goalWidth / 2;

export function updateHuman(game, input, dt) {
  const h = game.human;
  if (game.autopilot) return;
  const b = game.ball;
  let p = h.controlled;
  if (!p || p.team !== h.team || p.isGK) p = h.controlled = bestSwitchTarget(game, null);
  if (b.owner && b.owner.team === h.team && !b.owner.isGK && b.owner !== p) {
    p = h.controlled = b.owner;
    h.charging = false;
  }
  autoSwitch(game, p);
  p = h.controlled;
  const axis = moveAxis(input);
  const aim = computeAim(game, p, axis, input.mouse);
  h.aim = aim.dir;
  h.aimPoint = aim.point;
  h.press = held(input, 'press');
  const hasBall = b.owner === p;
  const taker = game.restart && game.restart.taker === p;

  if (taker) {
    p.vx = 0;
    p.vy = 0;
    if (aim.dir.x || aim.dir.y) p.facing = Math.atan2(aim.dir.y, aim.dir.x);
  } else if (!isLocked(p)) {
    const incoming = !b.owner && game.pass && game.pass.to === p;
    if (axis.x || axis.y) drivePlayer(p, axis.x, axis.y, held(input, 'sprint'), hasBall, dt);
    else if (incoming) {
      const it = interceptFor(game, p);
      runTo(p, it.x, it.y, held(input, 'sprint'), false, dt, 0.8);
    } else drivePlayer(p, 0, 0, false, hasBall, dt);
  }

  const m = input.mouse;
  if (hasBall) {
    if (taker && game.restart.wait < -6) {
      const option = bestPass(game, p);
      if (option) passTo(game, p, option.to);
      return;
    }
    if (m.pressed[0]) h.mouseArmed = true;
    const mouseCharging = h.mouseArmed && m.buttons[0] && m.heldFor[0] > KICK.tapTime;
    const keyCharging = held(input, 'shoot');
    if ((mouseCharging || keyCharging) && !taker) {
      h.charging = true;
      h.charge = Math.min(1, h.charge + dt / KICK.chargeTime);
      return;
    }
    if (h.charging) {
      releaseShot(game, p, axis, aim);
      h.charging = false;
      h.charge = 0;
      h.mouseArmed = false;
      return;
    }
    const mouseTap = h.mouseArmed && m.released[0];
    if (mouseTap) h.mouseArmed = false;
    if (tapped(input, 'pass') || mouseTap) {
      const q = findReceiver(game, p, aim.dir.x, aim.dir.y);
      if (q) passTo(game, p, q);
      else kickBall(game, p, aim.dir.x * 14, aim.dir.y * 14, 0.5, 'pass');
      return;
    }
    if (tapped(input, 'through') || m.pressed[2]) {
      const q = findReceiver(game, p, aim.dir.x, aim.dir.y);
      if (q && aim.point && m.pressed[2]) throughPass(game, p, q, aim.point.x, aim.point.y);
      else if (q) throughPass(game, p, q);
    }
    return;
  }
  h.charging = false;
  h.charge = 0;
  h.mouseArmed = false;
  if (tapped(input, 'through') || m.pressed[0]) startTackle(game, p);
  if (tapped(input, 'pass') || m.pressed[2]) {
    const next = bestSwitchTarget(game, p);
    if (next) h.controlled = next;
  }
}

/** Shot at goal on release; aimed away from goal it becomes a lofted clearance. */
function releaseShot(game, p, axis, aim) {
  const h = game.human;
  const dir = game.teams[p.team].dir;
  const toGoal = normalize(dir * PITCH.length / 2 - p.x, -p.y);
  const facingGoal = aim.dir.x * toGoal.x + aim.dir.y * toGoal.y;
  if (facingGoal < 0.2 && !aim.point) {
    const speed = 16 + h.charge * 12;
    kickBall(game, p, aim.dir.x * speed, aim.dir.y * speed, 5 + h.charge * 6, 'clear');
    return;
  }
  let aimY;
  if (aim.point) aimY = clamp(aim.point.y, -GW + 0.25, GW - 0.25);
  else if (Math.abs(axis.y) > 0.3) aimY = Math.sign(axis.y) * (GW - 0.6);
  else {
    const gk = keeperOf(game, 1 - p.team);
    aimY = (gk && gk.y > 0 ? -1 : 1) * GW * 0.5;
  }
  const curl = -axis.y * dir * 0.25;
  shoot(game, p, Math.max(0.15, h.charge), aimY, curl);
}

function computeAim(game, p, axis, mouse) {
  if (mouse.active) {
    const g = screenToGround(game.camera, mouse.x, mouse.y);
    if (g && dist(g.x, g.y, p.x, p.y) > 0.5) return { dir: normalize(g.x - p.x, g.y - p.y), point: g };
  }
  if (axis.x || axis.y) return { dir: axis, point: null };
  return { dir: { x: Math.cos(p.facing), y: Math.sin(p.facing) }, point: null };
}

/** When the other side wins or plays the ball, hand control to whoever can get there first. */
function autoSwitch(game, p) {
  const h = game.human;
  const b = game.ball;
  const key = b.owner ? `o${b.owner.id}` : b.kicker ? `k${b.kicker.id}:${b.shotId}:${Math.round(b.vx)}` : '';
  const theirs = (b.owner && b.owner.team !== h.team) || (!b.owner && b.kicker && b.kicker.team !== h.team);
  if (key === h.lastBallKey) return;
  h.lastBallKey = key;
  if (!theirs || b.owner === p) return;
  const next = bestSwitchTarget(game, p);
  if (next && interceptFor(game, next).t + 0.6 < interceptFor(game, p).t) {
    h.controlled = next;
    h.charging = false;
  }
}

/** The outfield teammate who can get to the ball first, never the one already selected. */
export function bestSwitchTarget(game, current) {
  const h = game.human;
  let best = null;
  let bestT = Infinity;
  for (const q of game.players) {
    if (q.team !== h.team || q.isGK || q === current) continue;
    const t = interceptFor(game, q).t + (q.state === 'down' || q.state === 'getup' ? 1 : 0);
    if (t < bestT) {
      bestT = t;
      best = q;
    }
  }
  return best;
}
