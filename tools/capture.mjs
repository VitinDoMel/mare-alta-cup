// Takes real screenshots of the game in headless Chrome through the DevTools protocol.
// Usage: node tools/capture.mjs <url> <out.jpg|out.png> [width height quality waitMs]
// The page signals readiness with <body data-ready="1"> (screenshot scenes do).
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const [url, out, w = '1280', h = '720', quality = '88', waitMs = '0'] = process.argv.slice(2);
const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9300 + Math.floor(Math.random() * 500);
const profile = mkdtempSync(join(process.env.CAPTURE_TMP || tmpdir(), 'cap-'));
const proc = spawn(chrome, [
  '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
  '--no-first-run', '--no-default-browser-check', '--disable-gpu-vsync', '--hide-scrollbars',
  `--window-size=${w},${h}`, 'about:blank',
], { stdio: 'ignore' });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = list.find((t) => t.type === 'page');
      if (page) return page.webSocketDebuggerUrl;
    } catch {}
    await sleep(250);
  }
  throw new Error('chrome did not start');
}

const ws = new WebSocket(await target());
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0;
const pending = new Map();
const logs = [];
ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && pending.has(msg.id)) {
    pending.get(msg.id)(msg);
    pending.delete(msg.id);
  } else if (msg.method === 'Runtime.exceptionThrown') {
    logs.push('EXCEPTION ' + JSON.stringify(msg.params.exceptionDetails).slice(0, 600));
  } else if (msg.method === 'Runtime.consoleAPICalled') {
    logs.push(msg.params.type + ' ' + msg.params.args.map((a) => a.value ?? a.description).join(' '));
  }
});
const send = (method, params = {}) => new Promise((r) => {
  const n = ++id;
  pending.set(n, r);
  ws.send(JSON.stringify({ id: n, method, params }));
});

await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: Number(w), height: Number(h), deviceScaleFactor: 1, mobile: false });
await send('Page.navigate', { url });
let ready = false;
for (let i = 0; i < 240 && !ready; i++) {
  await sleep(250);
  const r = await send('Runtime.evaluate', { expression: 'document.body && document.body.dataset.ready === "1"', returnByValue: true });
  ready = r.result && r.result.result && r.result.result.value === true;
  if (!ready && Number(waitMs) > 0 && i * 250 >= Number(waitMs)) ready = true;
}
await sleep(300);
const format = out.endsWith('.png') ? 'png' : 'jpeg';
const shot = await send('Page.captureScreenshot', { format, quality: format === 'jpeg' ? Number(quality) : undefined });
writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
console.log(`${out} ${Buffer.from(shot.result.data, 'base64').length} bytes ready=${ready}`);
for (const l of logs) console.log(l);
ws.close();
proc.kill();
