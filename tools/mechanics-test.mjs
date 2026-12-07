// Checks the human controls one by one in headless Chrome: a charged shot from the edge of
// the box, a through ball, and a sliding tackle, logging the ball's flight and the outcome.
// Usage: node tools/mechanics-test.mjs <outDir> [baseUrl]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const outDir = process.argv[2];
const base = process.argv[3] || 'http://localhost:8091/';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9700 + Math.floor(Math.random() * 90);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(outDir, 'prof-'))}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 60 && !wsUrl; i++) {
  try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {}
  await sleep(250);
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); }
  else if (m.method === 'Runtime.exceptionThrown') console.log('EXCEPTION', JSON.stringify(m.params.exceptionDetails).slice(0, 800));
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
const KEYS = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, KeyJ: 74, KeyK: 75, Space: 32, ShiftLeft: 16, Enter: 13 };
const key = (type, code) => send('Input.dispatchKeyEvent', { type, code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase(), windowsVirtualKeyCode: KEYS[code] });
let n = 0;
const snap = async (name) => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(join(outDir, `m${++n}-${name}.jpg`), Buffer.from(r.result.data, 'base64')); };
const ballLog = async (ms) => {
  let maxZ = 0; let maxV = 0; const t0 = Date.now(); let out = null;
  while (Date.now() - t0 < ms) {
    const s = await js(`(() => { const g = mareAlta.game, b = g.ball; return { z: b.z, v: Math.hypot(b.vx, b.vy), x: b.x, y: b.y, owner: b.owner && b.owner.name, phase: g.phase, score: g.match.score.join('-'), kind: b.kind }; })()`);
    maxZ = Math.max(maxZ, s.z); maxV = Math.max(maxV, s.v); out = s;
    if (s.phase !== 'play') break;
    await sleep(30);
  }
  return { maxZ: maxZ.toFixed(2), maxV: maxV.toFixed(1), ...out };
};
const setup = (code) => js(`(() => { const g = mareAlta.game; ${code} })()`);

await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url: base + '?debug&seed=9' });
await sleep(2000);
await key('keyDown', 'Enter'); await key('keyUp', 'Enter');
await sleep(2500);

for (const [label, hold] of [['half-charge', 380], ['full-charge', 1100]]) {
  await setup(`g.phase = 'play'; g.restart = null; const me = g.human.controlled = g.players.find(p => p.team === 0 && p.role === 'FWD');
    for (const p of g.players) if (!p.isGK && p.team === 1) { p.x = -10; p.y = (p.slot - 3) * 6; }
    me.x = 28; me.y = 3; me.vx = me.vy = 0; me.facing = 0; g.ball.owner = me; g.ball.x = 28.6; g.ball.y = 3; me.stamina = 1;`);
  await sleep(150);
  await key('keyDown', 'Space');
  await sleep(hold * 0.6);
  await snap(label + '-charging');
  await sleep(hold * 0.4);
  await key('keyUp', 'Space');
  await sleep(160);
  await snap(label + '-flight');
  console.log(label, JSON.stringify(await ballLog(1800)));
  await sleep(600);
  await key('keyDown', 'Enter'); await key('keyUp', 'Enter');
  await sleep(4500);
}

await setup(`g.phase = 'play'; g.restart = null; const me = g.human.controlled = g.players.find(p => p.team === 0 && p.slot === 4);
  const run = g.players.find(p => p.team === 0 && p.role === 'FWD'); run.x = 12; run.y = -6; me.x = 0; me.y = 0; me.facing = 0;
  g.ball.owner = me; g.ball.x = 0.6; g.ball.y = 0;`);
await sleep(100);
await key('keyDown', 'KeyD'); await sleep(120);
await key('keyDown', 'KeyK'); await key('keyUp', 'KeyK'); await key('keyUp', 'KeyD');
await sleep(200);
await snap('through-ball');
console.log('through', JSON.stringify(await js(`(() => { const g = mareAlta.game; return { pass: g.pass && { to: g.pass.to.name, x: g.pass.x.toFixed(1), y: g.pass.y.toFixed(1), through: g.pass.through }, controlled: g.human.controlled.name }; })()`)));
await sleep(1500);
console.log('through after', JSON.stringify(await js(`(() => { const b = mareAlta.game.ball; return { owner: b.owner && b.owner.name + '/' + b.owner.team }; })()`)));

let won = 0;
for (let i = 0; i < 6; i++) {
  await setup(`g.phase = 'play'; g.restart = null; const me = g.human.controlled = g.players.find(p => p.team === 0 && p.slot === 1);
    const foe = g.players.find(p => p.team === 1 && p.role === 'FWD'); foe.x = -20; foe.y = 0; foe.facing = Math.PI; foe.state = 'run';
    g.ball.owner = foe; g.ball.x = -20.6; g.ball.y = 0; foe.decideT = 2;
    me.x = -27; me.y = 0.3; me.state = 'run'; me.tackleCd = 0; me.stamina = 1;`);
  await key('keyDown', 'KeyD'); await key('keyDown', 'ShiftLeft');
  await sleep(420);
  await key('keyDown', 'KeyK'); await key('keyUp', 'KeyK');
  await sleep(300);
  if (i === 0) await snap('slide');
  await key('keyUp', 'KeyD'); await key('keyUp', 'ShiftLeft');
  const r = await js(`(() => { const g = mareAlta.game; const me = g.human.controlled; return { state: me.state, owner: g.ball.owner ? g.ball.owner.team : -1, tackles: g.match.stats[0].tackles }; })()`);
  console.log('tackle try', i, JSON.stringify(r));
  await sleep(300);
}
ws.close();
proc.kill();
