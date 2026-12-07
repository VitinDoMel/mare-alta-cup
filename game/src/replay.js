// Action replay: every frame of play is stored in a rolling buffer; after a goal the build-up
// is played back in slow motion from a low pitch-side camera, net ripple included.
import { MATCH } from './config.js';
import { resetNet, updateNet, punchNet } from './net.js';

const BUFFER_SECONDS = 9;
const BEFORE_GOAL = 3.6;
const AFTER_GOAL = 0.8;

export function createReplay() {
  return { frames: [], goalIndex: -1, recordLeft: Infinity, cursor: 0, start: 0, end: 0 };
}

/** Stores the positions and poses of this frame (and any net strike). */
export function recordFrame(game) {
  const r = game.replay;
  if (r.recordLeft <= 0) return;
  const b = game.ball;
  const frame = {
    b: [b.x, b.y, b.z, b.rot],
    p: game.players.map((p) => [p.x, p.y, p.facing, p.anim, p.state, p.vx, p.vy, p.diveDir, p.celebrate]),
    hits: game.nets.map((n) => n.hit).filter(Boolean).map((h) => ({ ...h })),
  };
  for (const n of game.nets) n.hit = null;
  r.frames.push(frame);
  const max = Math.round(BUFFER_SECONDS * 60);
  if (r.frames.length > max) {
    r.frames.shift();
    if (r.goalIndex >= 0) r.goalIndex -= 1;
  }
  if (r.recordLeft !== Infinity) r.recordLeft -= 1;
}

export function markGoalForReplay(game) {
  const r = game.replay;
  r.goalIndex = r.frames.length - 1;
  r.recordLeft = Math.round(AFTER_GOAL * 60);
}

/** Starts playback if there is footage; returns false when there is nothing to show. */
export function beginReplay(game) {
  const r = game.replay;
  if (r.goalIndex < 0 || r.frames.length < 30) return false;
  r.start = Math.max(0, r.goalIndex - Math.round(BEFORE_GOAL * 60));
  r.end = Math.min(r.frames.length - 1, r.goalIndex + Math.round(AFTER_GOAL * 60));
  r.cursor = r.start;
  game.nets.forEach(resetNet);
  game.camera.mode = 'replay';
  game.ball.owner = null;
  game.ball.trail.length = 0;
  applyFrame(game, r.frames[r.start]);
  return true;
}

/** Advances playback; returns true when the replay has finished. */
export function stepReplay(game, dt) {
  const r = game.replay;
  const prev = Math.floor(r.cursor);
  r.cursor += dt * 60 * MATCH.replaySpeed;
  const idx = Math.min(r.end, Math.floor(r.cursor));
  for (let i = prev + 1; i <= idx; i++) {
    for (const h of r.frames[i].hits) punchNet(game.nets[h.net], h.y, h.z, h.v);
  }
  applyFrame(game, r.frames[idx], r.cursor - idx, r.frames[Math.min(r.end, idx + 1)]);
  for (const n of game.nets) updateNet(n, dt * MATCH.replaySpeed);
  return r.cursor >= r.end;
}

export function finishReplay(game) {
  const r = game.replay;
  r.goalIndex = -1;
  r.recordLeft = Infinity;
  r.frames.length = 0;
  game.camera.mode = 'broadcast';
}

function applyFrame(game, f, t = 0, next = f) {
  const b = game.ball;
  const mix = (a, c) => a + (c - a) * t;
  b.x = mix(f.b[0], next.b[0]);
  b.y = mix(f.b[1], next.b[1]);
  b.z = mix(f.b[2], next.b[2]);
  b.vx = (next.b[0] - f.b[0]) * 60;
  b.vy = (next.b[1] - f.b[1]) * 60;
  b.rot = f.b[3];
  game.players.forEach((p, i) => {
    const s = f.p[i];
    const n = next.p[i];
    p.x = mix(s[0], n[0]);
    p.y = mix(s[1], n[1]);
    p.facing = s[2];
    p.anim = mix(s[3], n[3]);
    p.state = s[4];
    p.vx = s[5];
    p.vy = s[6];
    p.diveDir = s[7];
    p.celebrate = s[8];
  });
}
