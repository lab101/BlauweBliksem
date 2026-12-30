import { EventEmitter } from 'node:events';
import HID from 'node-hid';

const VENDOR = 0x044f;
const PRODUCT = 0xb66d;
const HATS = ['up', 'up', 'right', 'down', 'down', 'down', 'left', 'up'];

export function decode(b) {
  const pedal = (offset) => 1 - b.readUInt16LE(offset) / 65535;
  const hat = b[5] & 0x0f;
  return {
    steering: b.readUInt16LE(43) / 32767.5 - 1,
    pedals: [pedal(45), pedal(47), pedal(49)],
    dpad: HATS[hat] ?? null,
    buttons: (b[5] >> 4) | (b[6] << 4) | ((b[7] & 0x03) << 12),
  };
}

// Emits 'status' ('ready' | 'missing' | 'busy') and 'input'. Reconnects by itself.
export function openWheel() {
  const wheel = new EventEmitter();
  let device = null;
  let timer = null;
  let closed = false;

  const setStatus = (status) => {
    if (wheel.status === status) return;
    wheel.status = status;
    wheel.emit('status', status);
  };

  const drop = () => {
    const old = device;
    device = null;
    if (old) {
      old.removeAllListeners('data');
      try { old.close(); } catch {}
    }
  };

  const retry = (status) => {
    drop();
    setStatus(status);
    clearTimeout(timer);
    if (!closed) timer = setTimeout(connect, 500);
  };

  function connect() {
    let info;
    try {
      info = HID.devices(VENDOR, PRODUCT)[0];
    } catch {}
    if (!info) return retry('missing');
    try {
      device = new HID.HID(info.path, { nonExclusive: true });
    } catch {
      return retry('busy');
    }
    device.on('data', (b) => {
      if (b[0] === 1 && b.length >= 51) wheel.emit('input', decode(b));
    });
    device.on('error', () => { if (device) retry('missing'); });
    setStatus('ready');
  }

  wheel.status = 'missing';
  wheel.close = () => {
    closed = true;
    clearTimeout(timer);
    drop();
  };
  timer = setTimeout(connect, 0);
  return wheel;
}

// For running a second server without touching the wheel (WHEEL=off)
export function noWheel() {
  return Object.assign(new EventEmitter(), { status: 'missing', close() {} });
}
