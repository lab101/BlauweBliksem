import { app, BrowserWindow, dialog, Menu, powerMonitor, powerSaveBlocker, shell } from 'electron';
import { startServer } from '../server/server.js';
import { noWheel, openWheel } from '../server/wheel.js';

// A fixed port keeps the saved wheel buttons and best score; the others are only a fallback.
// Not those of the three.js app, so both can be open
const PORTS = [5221, 5222, 5223, 5224];
const RELOAD_MS = 1000;

let window = null;
let wheel = null;
let server = null;

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

function listen([port, ...others]) {
  return new Promise((resolve, reject) => {
    const candidate = startServer(wheel, port);
    candidate.once('listening', () => {
      server = candidate;
      resolve(port);
    });
    candidate.once('error', (error) => {
      if (error.code !== 'EADDRINUSE' || !others.length) return reject(error);
      candidate.emit('close');
      listen(others).then(resolve, reject);
    });
  });
}

function openWindow(url) {
  window = new BrowserWindow({
    width: 1440,
    height: 900,
    backgroundColor: '#0b0c10',
    webPreferences: { backgroundThrottling: false },
  });
  // On Windows the menu would be a bar above the game. Its keys keep working, such as F11 for fullscreen
  if (process.platform === 'win32') window.setMenuBarVisibility(false);
  const { webContents } = window;
  webContents.setWindowOpenHandler((link) => {
    if (link.url.startsWith('https://')) shell.openExternal(link.url);
    return { action: 'deny' };
  });
  webContents.on('will-navigate', (event, target) => {
    if (!target.startsWith(url)) event.preventDefault();
  });
  const reload = () => setTimeout(() => window?.loadURL(url), RELOAD_MS);
  webContents.on('render-process-gone', (event, { reason }) => { if (reason !== 'clean-exit') reload(); });
  webContents.on('did-fail-load', (event, code, text, target, isMainFrame) => { if (isMainFrame && code !== -3) reload(); });
  window.on('closed', () => { window = null; });
  window.loadURL(url);
  goFullscreen();
}

// macOS ignores the switch while the screen is locked or another app is in front, so keep asking until it worked once
function goFullscreen() {
  const enter = () => window?.setFullScreen(true);
  window.on('focus', enter);
  powerMonitor.on('unlock-screen', enter);
  window.once('enter-full-screen', () => {
    window.off('focus', enter);
    powerMonitor.off('unlock-screen', enter);
  });
  enter();
}

function setMenu() {
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: process.platform === 'darwin' ? 'appMenu' : 'fileMenu' },
    { label: 'View', submenu: [{ role: 'reload' }, { role: 'togglefullscreen' }, { role: 'toggleDevTools' }] },
  ]));
}

async function start() {
  setMenu();
  // A wheel does not count as activity for macOS, so the screen would go to sleep while driving
  powerSaveBlocker.start('prevent-display-sleep');
  wheel = process.env.WHEEL === 'off' ? noWheel() : openWheel();
  openWindow(`http://localhost:${await listen(PORTS)}/`);
}

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => window?.focus());
  app.on('window-all-closed', () => app.quit());
  app.on('will-quit', () => {
    wheel?.close();
    server?.stop();
  });

  // Not awaited: Electron only becomes ready once this module has finished
  app.whenReady().then(start).catch((error) => {
    dialog.showErrorBox(app.name, error.message);
    app.quit();
  });
}
