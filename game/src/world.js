// Builds the whole game state: teams, players, ball, nets, camera, crowd, replay buffer and
// match record. Everything the simulation touches hangs off this one object.
import { FORMATION, PITCH, TEAMS, ART } from './config.js';
import { createRng } from './random.js';
import { createCamera } from './camera.js';
import { createBall } from './ball.js';
import { createNet } from './net.js';
import { createCrowd } from './crowd.js';
import { createReplay } from './replay.js';
import { createMatchRecord } from './match.js';

export function createGame(seed = 1) {
  const rng = createRng(seed);
  const teams = TEAMS.map((def, index) => ({ ...def, index, dir: index === 0 ? 1 : -1 }));
  const players = [];
  for (const team of teams) {
    FORMATION.forEach((slot, k) => players.push(createPlayer(team, slot, k, rng)));
  }
  return {
    seed,
    rng,
    time: 0,
    phase: 'title',
    phaseT: 0,
    paused: false,
    autopilot: true,
    teams,
    players,
    ball: createBall(),
    nets: [createNet(-1), createNet(1)],
    camera: createCamera(),
    crowd: createCrowd(rng),
    replay: createReplay(),
    match: createMatchRecord(),
    particles: [],
    events: [],
    banner: null,
    restart: null,
    pass: null,
    roles: [{}, {}],
    screen: 'match',
    attract: false,
    input: null,
    celebration: null,
    human: { team: 0, controlled: null, charging: false, charge: 0, chargeBy: null, aim: null, press: false, mouseHeld: 0 },
  };
}

function createPlayer(team, slot, k, rng) {
  const p = {
    id: team.index * 10 + k,
    team: team.index,
    slot: k,
    role: slot.role,
    isGK: slot.role === 'GK',
    number: slot.number,
    name: team.players[k],
    skin: ART.skin[Math.floor(rng.next() * ART.skin.length)],
    hair: ART.hair[Math.floor(rng.next() * ART.hair.length)],
    hairStyle: Math.floor(rng.next() * 3),
    x: 0, y: 0, vx: 0, vy: 0,
    facing: team.dir > 0 ? 0 : Math.PI,
    stamina: 1,
    sprinting: false,
    state: 'run',
    stateT: 0,
    anim: rng.next() * 6,
    cooldown: 0,
    tackleCd: 0,
    tackleDone: false,
    decideT: 0,
    holdT: 0,
    diveDir: 0,
    celebrate: false,
    beatenShot: -1,
    rating: 0,
    goals: 0,
  };
  placeAtFormation(p, team.dir, true);
  return p;
}

/** Puts a player on his kickoff spot in his own half. */
export function placeAtFormation(p, dir, kickoff = true) {
  const slot = FORMATION[p.slot];
  const depth = kickoff ? slot.x * 0.92 : slot.x;
  p.x = depth * (PITCH.length / 2) * dir;
  p.y = slot.y * (PITCH.width / 2) * 0.78;
  p.vx = 0;
  p.vy = 0;
  p.facing = dir > 0 ? 0 : Math.PI;
  p.state = 'run';
  p.stateT = 0;
  p.celebrate = false;
}

export const teamOf = (game, p) => game.teams[p.team];
export const teammates = (game, p) => game.players.filter((q) => q.team === p.team && q !== p);
export const opponents = (game, p) => game.players.filter((q) => q.team !== p.team);
export const keeperOf = (game, teamIndex) => game.players.find((q) => q.team === teamIndex && q.isGK);

export function emit(game, name, data = {}) {
  game.events.push({ name, ...data });
}
