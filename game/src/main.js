// Boots Maré Alta Cup: sizes the canvas, runs the fixed-step loop, routes the title, match,
// replay-skip, pause and rematch keys, feeds sound, and draws the scene and its overlays.
import { SIM } from './config.js';
import { createGame } from './world.js';
import { createInput, endInputStep, refreshMouse, tapped } from './input.js';
import { createAudio, unlockAudio, playEvent, setCrowdLevel, toggleMute } from './audio.js';
import { setViewport, followBall } from './camera.js';
import { stepGame, endReplay } from './simulation.js';
import { startMatch } from './match.js';
import { renderScene } from './render.js';
import { drawScoreboard, drawRadar, drawPlayerCard, drawChargeMeter, drawBanner, drawReplayFrame, drawControlsHint } from './hud.js';
import { drawTitle, drawResult, drawPause } from './screens.js';
import { stageScene } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || 1 + Math.floor(Math.random() * 99999);
const input = createInput(canvas);
const audio = createAudio();
let game = createGame(seed);
let view = { w: 1280, h: 720, dpr: 1 };

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = window.innerWidth;
  const h = window.innerHeight;
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  view = { w, h, dpr };
}

function startExhibition() {
  game = createGame(seed + Math.floor(Math.random() * 1000));
  game.screen = 'title';
  game.attract = true;
  startMatch(game, { autopilot: true });
  game.input = input;
}

function kickOffForReal() {
  const fresh = createGame(game.seed + 7);
  fresh.screen = 'match';
  fresh.attract = false;
  fresh.input = input;
  startMatch(fresh, { autopilot: false });
  game = fresh;
  followBall(game.camera, game.ball, 1, true);
  playEvent(audio, { name: 'ui' });
}

function consume(codes) {
  for (const c of codes) input.pressed.delete(c);
  input.mouse.pressed[0] = false;
  input.mouse.released[0] = false;
}

/** Keys that act on the whole game rather than on a player. */
function handleMenuKeys() {
  const click = input.mouse.pressed[0];
  const go = tapped(input, 'start') || click;
  if (tapped(input, 'mute')) toggleMute(audio);
  if (game.screen === 'title') {
    if (go) {
      consume(['Enter', 'NumpadEnter']);
      kickOffForReal();
    }
    return;
  }
  if (game.phase === 'result' && go) {
    consume(['Enter', 'NumpadEnter']);
    kickOffForReal();
    return;
  }
  if (game.phase === 'replay' && (go || tapped(input, 'shoot'))) {
    consume(['Enter', 'NumpadEnter', 'Space']);
    endReplay(game);
  }
  if (tapped(input, 'pause')) {
    game.paused = !game.paused;
    consume(['KeyP', 'Escape']);
  }
}

let last = performance.now();
let acc = 0;

function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  refreshMouse(input);
  if (input.gesture) unlockAudio(audio);
  handleMenuKeys();
  while (acc >= SIM.dt) {
    if (!game.paused) stepGame(game, input, SIM.dt);
    endInputStep(input, SIM.dt);
    acc -= SIM.dt;
  }
  for (const e of game.events) playEvent(audio, e);
  game.events.length = 0;
  setCrowdLevel(audio, game.crowd.excitement);
  if (game.screen === 'title' && game.phase === 'result') startExhibition();
  draw(now / 1000);
  requestAnimationFrame(frame);
}

function draw(time) {
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  setViewport(game.camera, view.w, view.h);
  renderScene(ctx, game, time);
  const ui = Math.min(view.w / 1280, view.h / 720);
  if (game.screen === 'title') {
    drawTitle(ctx, game, ui, time);
    return;
  }
  if (game.phase === 'replay') {
    drawReplayFrame(ctx, game, ui, time);
    drawScoreboard(ctx, game, ui);
  } else {
    drawScoreboard(ctx, game, ui);
    drawRadar(ctx, game, ui);
    if (!game.autopilot) {
      drawPlayerCard(ctx, game, ui);
      drawChargeMeter(ctx, game, ui);
      if (game.phase === 'play') drawControlsHint(ctx, game, ui);
    }
  }
  if (game.phase !== 'replay') drawBanner(ctx, game, ui);
  if (game.phase === 'result') drawResult(ctx, game, ui, time);
  if (game.paused) drawPause(ctx, game, ui);
}

resize();
window.addEventListener('resize', resize);
if (params.has('debug')) window.mareAlta = { get game() { return game; } };
const scene = params.get('shot');
if (scene) {
  game.input = input;
  stageScene(game, scene);
  followBall(game.camera, game.ball, 1, true);
  const time = game.time;
  const paint = () => {
    resize();
    draw(time);
    document.body.dataset.ready = '1';
  };
  paint();
  window.addEventListener('resize', paint);
} else {
  startExhibition();
  requestAnimationFrame(frame);
}

