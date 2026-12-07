// Mashes keys and mouse for a while (looking for page exceptions), then jumps the clock to
// the last seconds to check full time, the result screen and the rematch.
// Usage: node tools/flow-test.mjs <tmpDir> [url]
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const tmp = process.argv[2];
const url = process.argv[3] || 'http://localhost:8091/?debug&seed=12';
const port = 9500 + Math.floor(Math.random() * 90);
const proc = spawn('C:/Program Files/Google/Chrome/Application/chrome.exe', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmp, 'prof-'))}`, '--window-size=1280,720', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl;
for (let i = 0; i < 60 && !wsUrl; i++) {
  try { wsUrl = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')?.webSocketDebuggerUrl; } catch {}
  await sleep(250);
}
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
let errors = 0;
const pending = new Map();
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id) { pending.get(m.id)?.(m); pending.delete(m.id); }
  else if (m.method === 'Runtime.exceptionThrown') { errors++; console.log('EXCEPTION', JSON.stringify(m.params.exceptionDetails).slice(0, 900)); }
});
const send = (method, params = {}) => new Promise((r) => { const n = ++id; pending.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
const js = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true })).result?.result?.value;
const CODES = { KeyW: 87, KeyA: 65, KeyS: 83, KeyD: 68, KeyJ: 74, KeyK: 75, KeyL: 76, Space: 32, ShiftLeft: 16, Enter: 13 };
const key = (type, code) => send('Input.dispatchKeyEvent', { type, code, key: code === 'Space' ? ' ' : code === 'Enter' ? 'Enter' : code.replace('Key', '').toLowerCase(), windowsVirtualKeyCode: CODES[code] });
const state = () => js(`(() => { const g = mareAlta.game; return { screen: g.screen, phase: g.phase, clock: Math.round(g.match.clock), score: g.match.score.join('-'), shots: g.match.stats.map(s => s.shots).join('/'), tackles: g.match.stats.map(s => s.tackles).join('/'), me: g.human.controlled && g.human.controlled.name }; })()`);

await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
await sleep(2000);
await key('keyDown', 'Enter'); await key('keyUp', 'Enter');
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const moves = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
const t0 = Date.now();
while (Date.now() - t0 < 40000) {
  const m = moves[Math.floor(rnd() * 4)];
  const m2 = moves[Math.floor(rnd() * 4)];
  await key('keyDown', m); await key('keyDown', m2);
  if (rnd() < 0.5) await key('keyDown', 'ShiftLeft');
  await sleep(150 + rnd() * 400);
  const r = rnd();
  if (r < 0.25) { await key('keyDown', 'KeyJ'); await key('keyUp', 'KeyJ'); }
  else if (r < 0.45) { await key('keyDown', 'KeyK'); await key('keyUp', 'KeyK'); }
  else if (r < 0.6) { await key('keyDown', 'Space'); await sleep(200 + rnd() * 700); await key('keyUp', 'Space'); }
  else if (r < 0.7) { await key('keyDown', 'KeyL'); await sleep(400); await key('keyUp', 'KeyL'); }
  else if (r < 0.8) {
    const x = Math.round(200 + rnd() * 900); const y = Math.round(200 + rnd() * 400);
    await send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: rnd() < 0.5 ? 'left' : 'right', clickCount: 1 });
    await sleep(rnd() * 500);
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'right', clickCount: 1 });
  }
  await key('keyUp', m); await key('keyUp', m2); await key('keyUp', 'ShiftLeft');
}
console.log('after mashing', JSON.stringify(await state()));
for (let i = 0; i < 80 && (await state()).phase !== 'play'; i++) {
  await key('keyDown', 'Enter'); await key('keyUp', 'Enter');
  await sleep(250);
}
await js(`(() => { const g = mareAlta.game; g.match.half = 2; g.match.clock = 89 * 60 + 56; return 1; })()`);
await sleep(4500);
console.log('after clock jump', JSON.stringify(await state()));
const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
writeFileSync(join(tmp, 'flow-result.jpg'), Buffer.from(shot.result.data, 'base64'));
await key('keyDown', 'Enter'); await key('keyUp', 'Enter');
await sleep(800);
console.log('after rematch', JSON.stringify(await state()));
console.log('exceptions', errors);
ws.close();
proc.kill();
