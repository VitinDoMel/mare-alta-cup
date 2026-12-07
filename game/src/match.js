// The laws of this match: kickoffs, the clock and its two halves, goals, throw-ins, corners
// and goal kicks, the celebration after a goal, and the statistics shown at full time.
import { MATCH, PITCH, FORMATION } from './config.js';
import { dist } from './math.js';
import { placeAtFormation, emit, keeperOf } from './world.js';
import { placeBall } from './ball.js';
import { resetNet } from './net.js';
import { runTo, facePoint } from './players.js';
import { markGoalForReplay, beginReplay } from './replay.js';

const HALF_L = PITCH.length / 2;
const HALF_W = PITCH.width / 2;
const GW = PITCH.goalWidth / 2;
const GAME_SECONDS_PER_REAL = (MATCH.minutesPerHalf * 60) / MATCH.realSecondsPerHalf;

const newStats = () => ({ shots: 0, onTarget: 0, passes: 0, completed: 0, tackles: 0, saves: 0, possession: 0, corners: 0 });

export function createMatchRecord() {
  return { clock: 0, half: 1, score: [0, 0], scorers: [], stats: [newStats(), newStats()], concede: 0, lastEvent: null };
}

export function startMatch(game, { autopilot }) {
  game.match = createMatchRecord();
  game.autopilot = autopilot;
  game.replay.frames.length = 0;
  for (const p of game.players) {
    p.stamina = 1;
    p.rating = 0;
    p.goals = 0;
  }
  setupKickoff(game, 0);
}

/** Lines both teams up in their halves, ball on the spot for `teamIndex` to kick off. */
export function setupKickoff(game, teamIndex) {
  const team = game.teams[teamIndex];
  for (const p of game.players) placeAtFormation(p, game.teams[p.team].dir, true);
  const taker = game.players.find((p) => p.team === teamIndex && p.role === 'FWD');
  const partner = game.players.find((p) => p.team === teamIndex && p.slot === 4);
  taker.x = -team.dir * 0.4;
  taker.y = 0;
  taker.facing = team.dir > 0 ? 0 : Math.PI;
  partner.x = -team.dir * 2.5;
  partner.y = 4;
  for (const p of game.players) {
    if (p.team === teamIndex) continue;
    const d = dist(p.x, p.y, 0, 0);
    if (d < PITCH.circleRadius + 0.5) {
      const s = (PITCH.circleRadius + 0.8) / Math.max(d, 0.1);
      p.x = p.x * s || game.teams[p.team].dir * -(PITCH.circleRadius + 0.8);
      p.y *= s;
    }
  }
  placeBall(game.ball, 0, 0);
  game.ball.owner = taker;
  game.ball.lastTouch = taker;
  game.ball.kind = 'held';
  game.ball.x = taker.x + team.dir * 0.5;
  game.restart = { type: 'kickoff', team: teamIndex, taker, wait: MATCH.kickoffDelay + 0.6, protect: true };
  game.pass = null;
  game.nets.forEach(resetNet);
  game.phase = 'kickoff';
  game.phaseT = MATCH.kickoffDelay;
  game.camera.mode = 'broadcast';
  if (game.human.team === teamIndex) game.human.controlled = taker;
  else if (!game.human.controlled || game.human.controlled.team !== game.human.team) {
    game.human.controlled = game.players.find((p) => p.team === game.human.team && p.role === 'FWD');
  }
}

export function clockText(match) {
  const total = Math.floor(match.clock);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const matchMinute = (match) => Math.min(match.half * MATCH.minutesPerHalf, Math.floor(match.clock / 60) + 1);

/** Advances timers of the current phase; returns nothing, changes game.phase. */
export function updateMatch(game, dt) {
  const m = game.match;
  game.phaseT -= dt;
  if (game.banner) {
    game.banner.t += dt;
    if (game.banner.t > game.banner.life) game.banner = null;
  }
  switch (game.phase) {
    case 'kickoff':
      if (game.phaseT <= 0) {
        game.phase = 'play';
        emit(game, 'whistle', { kind: 'short' });
      }
      break;
    case 'play': {
      m.clock += dt * GAME_SECONDS_PER_REAL;
      const b = game.ball;
      const holder = b.owner ? b.owner.team : b.lastTouch ? b.lastTouch.team : -1;
      if (holder >= 0) m.stats[holder].possession += dt;
      if (game.restart) {
        game.restart.wait -= dt;
        if (b.owner !== game.restart.taker) game.restart = null;
      }
      const halfEnd = m.half * MATCH.minutesPerHalf * 60;
      if (m.clock >= halfEnd) {
        m.clock = halfEnd;
        game.restart = null;
        if (m.half === 1) {
          game.phase = 'halftime';
          game.phaseT = MATCH.halftimePause;
          showBanner(game, 'HALF TIME', scoreLine(game), 3.2);
          emit(game, 'whistle', { kind: 'half' });
        } else {
          game.phase = 'fulltime';
          game.phaseT = MATCH.fulltimePause;
          showBanner(game, 'FULL TIME', scoreLine(game), 3.2);
          emit(game, 'whistle', { kind: 'full' });
        }
      }
      break;
    }
    case 'restart':
      if (game.phaseT <= 0) beginRestartPlay(game);
      break;
    case 'goal':
      updateCelebration(game, dt);
      if (game.phaseT <= 0) {
        if (beginReplay(game)) game.phase = 'replay';
        else setupKickoff(game, m.concede);
      }
      break;
    case 'halftime':
      if (game.phaseT <= 0) {
        m.half = 2;
        m.clock = MATCH.minutesPerHalf * 60;
        for (const p of game.players) p.stamina = Math.min(1, p.stamina + 0.45);
        setupKickoff(game, 1);
      }
      break;
    case 'fulltime':
      if (game.phaseT <= 0) game.phase = 'result';
      break;
    default:
      break;
  }
}

export function scoreLine(game) {
  const [a, b] = game.teams;
  return `${a.short} ${game.match.score[0]} - ${game.match.score[1]} ${b.short}`;
}

export function showBanner(game, text, sub = '', life = 2.2, team = -1) {
  game.banner = { text, sub, t: 0, life, team };
}

/** Looks for a goal or the ball leaving the pitch, and restarts play accordingly. */
export function checkBallEvents(game) {
  if (game.phase !== 'play') return;
  const b = game.ball;
  for (const side of [-1, 1]) {
    if (b.x * side > HALF_L + 0.12 && Math.abs(b.y) < GW && b.z < PITCH.goalHeight) {
      const scorer = game.teams.find((t) => t.dir === side).index;
      awardGoal(game, scorer, side);
      return;
    }
  }
  if (Math.abs(b.x) > HALF_L + 0.25) {
    const side = Math.sign(b.x);
    const defending = game.teams.find((t) => t.dir === -side).index;
    const last = b.lastTouch ? b.lastTouch.team : defending;
    if (b.kind === 'shot') emit(game, 'miss', {});
    if (last === defending) {
      game.match.stats[1 - defending].corners += 1;
      startRestart(game, 'corner', 1 - defending, side * (HALF_L - 0.4), Math.sign(b.y || 1) * (HALF_W - 0.4));
    } else {
      startRestart(game, 'goalkick', defending, side * (HALF_L - 5.5), Math.sign(b.y || 1) * 4);
    }
    return;
  }
  if (Math.abs(b.y) > HALF_W + 0.25) {
    const last = b.lastTouch ? b.lastTouch.team : 0;
    startRestart(game, 'throwin', 1 - last, Math.max(-HALF_L + 1, Math.min(HALF_L - 1, b.x)), Math.sign(b.y) * (HALF_W - 0.2));
  }
}

const RESTART_NAMES = { corner: 'CORNER', goalkick: 'GOAL KICK', throwin: 'THROW-IN' };

function startRestart(game, type, teamIndex, x, y) {
  const b = game.ball;
  placeBall(b, x, y);
  game.phase = 'restart';
  game.phaseT = MATCH.restartDelay;
  game.restart = { type, team: teamIndex, taker: null, wait: 0.75, protect: true, x, y };
  game.pass = null;
  showBanner(game, RESTART_NAMES[type], game.teams[teamIndex].name, 1.3, teamIndex);
  emit(game, 'whistle', { kind: 'short' });
}

function beginRestartPlay(game) {
  const r = game.restart;
  const b = game.ball;
  let taker;
  if (r.type === 'goalkick') taker = keeperOf(game, r.team);
  else {
    let bd = Infinity;
    for (const p of game.players) {
      if (p.team !== r.team || p.isGK) continue;
      const d = dist(p.x, p.y, r.x, r.y);
      if (d < bd) {
        bd = d;
        taker = p;
      }
    }
  }
  const inward = Math.atan2(-Math.sign(r.y) * (r.type === 'throwin' ? 1 : 0.6), r.type === 'throwin' ? game.teams[r.team].dir * 0.3 : -Math.sign(r.x));
  taker.facing = inward;
  taker.x = r.x - Math.cos(inward) * 0.55;
  taker.y = r.y - Math.sin(inward) * 0.55;
  taker.vx = 0;
  taker.vy = 0;
  taker.state = 'run';
  placeBall(b, r.x, r.y);
  b.owner = taker;
  b.lastTouch = taker;
  b.kind = 'held';
  r.taker = taker;
  r.wait = 0.7;
  if (taker.isGK) taker.holdT = 0.7;
  if (taker.team === game.human.team && !taker.isGK) game.human.controlled = taker;
  game.phase = 'play';
}

function awardGoal(game, teamIndex, side) {
  const b = game.ball;
  const m = game.match;
  const scorerPlayer = b.lastTouch;
  const own = scorerPlayer && scorerPlayer.team !== teamIndex;
  m.score[teamIndex] += 1;
  if (b.kind === 'shot' && !own) m.stats[teamIndex].onTarget += 1;
  const minute = matchMinute(m);
  const name = scorerPlayer ? scorerPlayer.name : game.teams[teamIndex].short;
  m.scorers.push({ team: teamIndex, name, minute, own });
  m.concede = 1 - teamIndex;
  m.lastEvent = { kind: 'goal', team: teamIndex, name, minute };
  if (scorerPlayer && !own) {
    scorerPlayer.goals = (scorerPlayer.goals || 0) + 1;
    scorerPlayer.rating = (scorerPlayer.rating || 0) + 3;
  }
  b.inGoal = side;
  b.owner = null;
  game.restart = null;
  game.pass = null;
  game.phase = 'goal';
  game.phaseT = MATCH.goalCelebration;
  game.celebration = { team: teamIndex, hero: own ? null : scorerPlayer, side };
  for (const p of game.players) p.celebrate = p.team === teamIndex;
  showBanner(game, 'GOAL!', `${name}${own ? ' (o.g.)' : ''} ${minute}'`, MATCH.goalCelebration + 0.2, teamIndex);
  game.camera.shake = 1.2;
  markGoalForReplay(game);
  emit(game, 'goal', { team: teamIndex, x: b.x, y: b.y });
}

/** After a goal: the scorer wheels away to the corner, teammates chase him, rivals trudge back. */
function updateCelebration(game, dt) {
  const c = game.celebration;
  const hero = c.hero;
  const cornerX = c.side * (HALF_L - 6);
  const cornerY = -HALF_W + 6;
  for (const p of game.players) {
    if (p.isGK && p.team !== c.team) {
      runTo(p, c.side * (HALF_L - 1.5), 0, false, false, dt);
      continue;
    }
    if (p.team === c.team) {
      if (p === hero) runTo(p, cornerX, cornerY, true, false, dt, 3);
      else if (hero && !p.isGK) runTo(p, hero.x - c.side * 1.2 + (p.slot % 3) - 1, hero.y + ((p.slot % 2) * 2 - 1) * 1.2, true, false, dt, 1.5);
      else runTo(p, p.x, p.y, false, false, dt);
    } else {
      const slot = FORMATION[p.slot];
      const dir = game.teams[p.team].dir;
      runTo(p, slot.x * HALF_L * dir * 0.6, slot.y * HALF_W * 0.6, false, false, dt, 3);
      p.vx *= 0.97;
      p.vy *= 0.97;
      if (Math.hypot(p.vx, p.vy) < 0.5) facePoint(p, 0, 0, dt);
    }
  }
}
