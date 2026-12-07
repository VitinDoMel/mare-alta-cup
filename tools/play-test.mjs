// Drives the real game in headless Chrome with keyboard and mouse events and reports what
// happened: phases, score, possession changes, kicks, and any page exception. Saves frames.
// Usage: node tools/play-test.mjs <outDir> [url]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const outDir = process.argv[2];
const url = process.argv[3] || 'http://localhost:8091/?debug&seed=5';
const chrome = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9800 + Math.floor(Math.random() * 100);
const proc = spawn(chrome, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(outDir, 'prof-'))}`, '--window-size=1280,720', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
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
  else if (m.method === 'Runtime.consoleAPICalled') console.log('console', m.params.args.map((a) => a.value ?? a.description).join(' '));
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const evalJs = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
const KEYS = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, KeyJ: 74, KeyK: 75, KeyL: 76, Space: 32, ShiftLeft: 16, Enter: 13, KeyP: 80 };
const key = (type, code) => send('Input.dispatchKeyEvent', { type, code, key: code === 'Space' ? ' ' : code.replace('Key', '').toLowerCase(), windowsVirtualKeyCode: KEYS[code] });
const hold = async (codes, ms) => { for (const c of codes) await key('keyDown', c); await sleep(ms); for (const c of codes) await key('keyUp', c); };
const tap = (c) => hold([c], 60);
const mouse = (type, x, y, button = 'left') => send('Input.dispatchMouseEvent', { type, x, y, button, clickCount: 1 });
let shotN = 0;
const snap = async (name) => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 }); writeFileSync(join(outDir, `${String(++shotN).padStart(2, '0')}-${name}.jpg`), Buffer.from(r.result.data, 'base64')); };
const state = () => evalJs(`(() => { const g = mareAlta.game; const b = g.ball; const h = g.human.controlled; return { screen: g.screen, phase: g.phase, clock: Math.round(g.match.clock), score: g.match.score.join('-'), owner: b.owner ? b.owner.name + '/' + b.owner.team : null, ball: [b.x.toFixed(1), b.y.toFixed(1), b.z.toFixed(1)], me: h ? h.name + ' st=' + h.stamina.toFixed(2) + ' @' + h.x.toFixed(1) + ',' + h.y.toFixed(1) : null, charging: g.human.charging, stats: g.match.stats[0] }; })()`);

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(2500);
await snap('title');
await mouse('mousePressed', 640, 500);
await mouse('mouseReleased', 640, 500);
await sleep(400);
console.log('after click', JSON.stringify(await state()));
await sleep(1600);
console.log('kickoff', JSON.stringify(await state()));
await snap('kickoff');
await hold(['KeyD'], 300);
await tap('KeyJ');
await sleep(700);
console.log('after pass', JSON.stringify(await state()));
await hold(['KeyD', 'ShiftLeft'], 1500);
console.log('after sprint', JSON.stringify(await state()));
await snap('sprint');
await key('keyDown', 'Space');
await sleep(450);
await snap('charging');
console.log('charging', JSON.stringify(await state()));
await key('keyUp', 'Space');
await sleep(250);
await snap('shot');
await sleep(800);
console.log('after shot', JSON.stringify(await state()));
for (let i = 0; i < 12; i++) {
  await tap('KeyJ');
  await hold(['KeyA'], 400);
  await tap('KeyK');
  await sleep(600);
}
console.log('after defending', JSON.stringify(await state()));
await snap('defending');
await mouse('mouseMoved', 900, 400);
await sleep(100);
await snap('mouse-aim');
await tap('KeyP');
await sleep(300);
await snap('paused');
await tap('KeyP');
console.log('end', JSON.stringify(await state()));
ws.close();
proc.kill();
