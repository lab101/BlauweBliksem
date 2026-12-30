// The game in a Chrome of its own, held still, for the tools that measure and bake it
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

const CHROME = process.env.CHROME ?? (process.platform === 'win32'
  ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
  : '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// Runs in the page before the game: the same dice every time, and frames that only run when asked for
function prepare() {
  let seed = 12345;
  Math.random = () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const bench = window.__bench = { errors: [], waiting: [], held: false, now: 0, log: [] };
  window.__inspect = (parts) => { bench.game = parts; };
  const { info, log } = console;
  for (const [name, write] of [['info', info], ['log', log]]) console[name] = (...args) => { bench.log.push(args.join(' ')); write.apply(console, args); };
  const { requestAnimationFrame: raf } = window, { requestDevice } = GPUAdapter.prototype;
  window.requestAnimationFrame = (call) => (bench.held ? bench.waiting.push(call) : raf.call(window, call));
  GPUAdapter.prototype.requestDevice = async function (...args) {
    const device = bench.device = await requestDevice.apply(this, args);
    device.addEventListener('uncapturederror', (e) => bench.errors.push(e.error.message.slice(0, 400)));
    device.lost.then((lost) => bench.errors.push(`lost: ${lost.message}`));
    return device;
  };
  bench.frame = () => {
    const calls = bench.waiting.splice(0), start = performance.now();
    bench.now = Math.max(bench.now + 1000 / 60, bench.now ? 0 : start);
    for (const call of calls) call(bench.now);
    return performance.now() - start;
  };
  bench.done = () => bench.device.queue.onSubmittedWorkDone();
  bench.flow = async (frames) => {
    const start = performance.now(), busy = [];
    for (let i = 0; i < frames; i++) {
      bench.frame();
      busy.push(bench.done());
      if (busy.length > 2) await busy.shift();
    }
    await Promise.all(busy);
    return +((performance.now() - start) / frames).toFixed(2);
  };
}

export async function openGame({ folder, port = 5232, debugPort = 9378, width = 1728, height = 1084, query = '?map=newyork', profile }) {
  const own = !profile;
  profile ??= mkdtempSync(join(tmpdir(), 'bliksem-'));
  const server = spawn(process.execPath, ['server/index.js'], { cwd: folder, env: { ...process.env, WHEEL: 'off', PORT: port }, stdio: 'ignore' });
  const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${debugPort}`, `--user-data-dir=${profile}`, `--window-size=${width},${height}`, '--no-first-run', '--no-default-browser-check',
    '--mute-audio', '--enable-dawn-features=allow_unsafe_apis', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', 'about:blank'], { stdio: 'ignore' });
  const close = async () => {
    chrome.kill();
    server.kill();
    await wait(1200);
    if (own) rmSync(profile, { recursive: true, force: true });
  };
  try {
    let socket;
    for (let i = 0; i < 100 && !socket; i++) {
      await wait(200);
      const pages = await fetch(`http://127.0.0.1:${debugPort}/json`).then((r) => r.json()).catch(() => []), page = pages.find((p) => p.type === 'page');
      if (page) socket = new WebSocket(page.webSocketDebuggerUrl, { perMessageDeflate: false, maxPayload: 2 ** 30 });
    }
    if (!socket) throw new Error('Chrome did not start');
    await new Promise((ok, no) => socket.on('open', ok).on('error', no));
    const open = new Map();
    let id = 0;
    socket.on('message', (data) => {
      const { id: of, result, error } = JSON.parse(data);
      open.get(of)?.(error ? { error } : result);
      open.delete(of);
    });
    const send = (method, params = {}) => new Promise((ok) => {
      open.set(++id, ok);
      socket.send(JSON.stringify({ id, method, params }));
    });
    const evaluate = async (expression) => {
      const { result, exceptionDetails, error } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (exceptionDetails || error) throw new Error(exceptionDetails?.exception?.description ?? JSON.stringify(exceptionDetails ?? error));
      return result.value;
    };
    await send('Page.enable');
    await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await send('Page.addScriptToEvaluateOnNewDocument', { source: `(${prepare})()` });
    const load = async () => {
      const start = Date.now();
      await send('Page.navigate', { url: `http://localhost:${port}/${query}` });
      while (!(await evaluate("!!document.querySelector('#loading-overlay.hidden')").catch(() => false))) {
        if (Date.now() - start > 240000) throw new Error(`Did not finish loading: ${await evaluate('JSON.stringify([__bench.errors, __bench.log.slice(-5), document.getElementById("loading-status")?.textContent])')}`);
        await wait(100);
      }
      return Date.now() - start;
    };
    const picture = async () => {
      await evaluate('new Promise((r) => { __bench.frame(); __bench.done().then(() => setTimeout(r, 200)); })');
      return Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 })).data, 'base64');
    };
    return { send, evaluate, load, picture, close };
  } catch (error) {
    await close();
    throw error;
  }
}
