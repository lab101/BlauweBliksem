// Speed of this version and the original at the same places: node tools/compare.mjs [folder of the original]
// Opens Chrome with a profile of its own. Results and pictures end up in tools/compare/
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import WebSocket from 'ws';

const here = resolve(import.meta.dirname, '..'), other = resolve(process.argv[2] ?? join(here, '../slop-newyork'));
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const [WIDTH, HEIGHT] = (process.env.SIZE ?? '1920x1080').split('x').map(Number);
const FRAMES = Number(process.env.FRAMES ?? 240), DEBUG_PORT = 9377;
const PLACES = (process.env.PLACES ?? 'henge:golden,timessq:midnight,centralpark:midday').split(',').map((place) => place.split(':'));
const LEVELS = (process.env.LEVELS ?? 'High,Very high').split(',');
const VERSIONS = [{ name: 'original', folder: other, port: 5231 }, { name: 'engine', folder: here, port: 5232 }];
const ONLY = process.env.ONLY;
const out = join(here, 'tools/compare');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const children = [];
const run = (...args) => children[children.push(spawn(...args)) - 1];

// Runs in the page before the game: the same dice for both, and frames that only run when asked for
function prepare() {
  let seed = 12345;
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const bench = window.__bench = { errors: [], waiting: [], held: false, now: 0 };
  const { requestAnimationFrame: raf } = window, { requestDevice } = GPUAdapter.prototype;
  window.requestAnimationFrame = (call) => (bench.held ? bench.waiting.push(call) : raf.call(window, call));
  GPUAdapter.prototype.requestDevice = async function (...args) {
    const device = bench.device = await requestDevice.apply(this, args);
    device.addEventListener('uncapturederror', (e) => bench.errors.push(e.error.message.slice(0, 400)));
    device.lost.then((info) => bench.errors.push(`lost: ${info.message}`));
    return device;
  };
  bench.frame = () => {
    const calls = bench.waiting.splice(0), start = performance.now();
    bench.now = Math.max(bench.now + 1000 / 60, bench.now ? 0 : start);
    for (const call of calls) call(bench.now);
    return performance.now() - start;
  };
  bench.done = () => bench.device.queue.onSubmittedWorkDone();
  // As in the game: the next frame starts while the GPU is still at work
  bench.flow = async (frames) => {
    const start = performance.now(), busy = [];
    let worst = 0;
    for (let i = 0; i < frames; i++) {
      worst = Math.max(worst, bench.frame());
      busy.push(bench.done());
      if (busy.length > 2) await busy.shift();
    }
    await Promise.all(busy);
    return { flow: +((performance.now() - start) / frames).toFixed(2), worst: +worst.toFixed(1) };
  };
  bench.drive = async (frames) => {
    const key = (type) => window.dispatchEvent(new KeyboardEvent(type, { code: 'KeyW', key: 'w', bubbles: true }));
    key('keydown');
    const { flow, worst } = await bench.flow(frames);
    key('keyup');
    return { driving: flow, drivingWorst: worst, errors: bench.errors.splice(0, 5) };
  };
  bench.go = async (place, time, level, frames) => {
    bench.held = true;
    await new Promise((r) => setTimeout(r, 100));
    const buttons = [...document.querySelectorAll('#quality-popover button')];
    buttons.find((b) => b.textContent.trim() === level).click();
    document.querySelector(`[data-time="${time}"]`).click();
    document.querySelector(`[data-teleport="${place}"]`).click();
    await new Promise((r) => setTimeout(r, 2500));
    for (let i = 0; i < Math.min(90, frames); i++) { bench.frame(); if (i % 3 === 2) await bench.done(); }
    const js = [], whole = [];
    for (let i = 0; i < frames / 2; i++) {
      const start = performance.now();
      js.push(bench.frame());
      await bench.done();
      whole.push(performance.now() - start);
    }
    const { flow } = await bench.flow(frames);
    const middle = (list) => +list.sort((a, b) => a - b)[list.length >> 1].toFixed(2);
    return { js: middle(js), whole: middle(whole), flow, errors: bench.errors.splice(0, 5) };
  };
}

async function connect() {
  for (let i = 0; i < 100; i++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${DEBUG_PORT}/json`)).json(), page = pages.find((p) => p.type === 'page');
      if (page) {
        const socket = new WebSocket(page.webSocketDebuggerUrl, { perMessageDeflate: false });
        await new Promise((ok, no) => socket.on('open', ok).on('error', no));
        const open = new Map();
        let id = 0;
        socket.on('message', (data) => {
          const { id: of, result, error } = JSON.parse(data);
          if (!open.has(of)) return;
          open.get(of)(error ? { error } : result);
          open.delete(of);
        });
        return (method, params = {}) => new Promise((ok) => {
          open.set(++id, ok);
          socket.send(JSON.stringify({ id, method, params }));
        });
      }
    } catch { /* Not up yet. */ }
    await wait(200);
  }
  throw new Error('Chrome did not start');
}

async function measure({ name, folder, port }) {
  const server = run(process.execPath, ['server/index.js'], { cwd: folder, env: { ...process.env, WHEEL: 'off', PORT: port }, stdio: 'ignore' });
  const chrome = run(CHROME, [`--remote-debugging-port=${DEBUG_PORT}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'compare-'))}`, `--window-size=${WIDTH},${HEIGHT + 90}`,
    '--no-first-run', '--no-default-browser-check', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
    ...(process.env.CHROME_ARGS?.split(' ') ?? []), 'about:blank'], { stdio: 'ignore' });
  const send = await connect(), results = [];
  const evaluate = async (expression) => {
    const { result, exceptionDetails, error } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails || error) throw new Error(exceptionDetails?.exception?.description ?? JSON.stringify(exceptionDetails ?? error));
    return result.value;
  };
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${prepare})()` });
  const start = Date.now();
  await send('Page.navigate', { url: `http://localhost:${port}/?map=newyork` });
  while (!(await evaluate("!!document.querySelector('#loading-overlay.hidden')").catch(() => false))) {
    if (Date.now() - start > 240000) throw new Error(`${name} did not finish loading`);
    await wait(300);
  }
  console.log(name, 'loaded in', ((Date.now() - start) / 1000).toFixed(1), 's');
  for (const level of LEVELS) {
    for (const [place, time] of PLACES) {
      const result = { version: name, level, place, time, ...await evaluate(`__bench.go('${place}','${time}','${level}',${FRAMES})`) };
      const picture = async (name) => {
        await evaluate('new Promise((r) => { __bench.frame(); __bench.done().then(() => setTimeout(r, 200)); })');
        const { data } = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
        if (data) writeFileSync(join(out, `${place}-${level.replace(' ', '')}-${name}.jpg`), Buffer.from(data, 'base64'));
      };
      await picture(name);
      const drive = await evaluate(`__bench.drive(${FRAMES})`);
      Object.assign(result, drive, { errors: [...result.errors, ...drive.errors] });
      await picture(`driving-${name}`);
      results.push(result);
      console.log(JSON.stringify(result));
    }
  }
  chrome.kill();
  server.kill();
  await wait(1500);
  return results;
}

mkdirSync(out, { recursive: true });
try {
  const results = [];
  for (const version of VERSIONS) if (!ONLY || version.name === ONLY) results.push(...await measure(version));
  writeFileSync(join(out, 'results.json'), JSON.stringify(results, null, 2));
} finally {
  for (const child of children) child.kill();
}
process.exit();
