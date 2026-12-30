import assert from 'node:assert/strict';
import { EventEmitter, once } from 'node:events';
import test from 'node:test';
import WebSocket from 'ws';
import { startServer } from '../server/server.js';
import { decode } from '../server/wheel.js';

test('decodes a report', () => {
  const b = Buffer.alloc(64);
  b[0] = 1;
  b[5] = 0x18;
  b.writeUInt16LE(65535, 43);
  b.writeUInt16LE(65535, 45);
  b.writeUInt16LE(0, 47);
  b.writeUInt16LE(65535, 49);
  assert.deepEqual(decode(b), { steering: 1, pedals: [0, 1, 0], dpad: null, buttons: 1 });
});

test('serves the game, hides other files and streams the wheel', async () => {
  const wheel = Object.assign(new EventEmitter(), { status: 'ready' });
  const server = startServer(wheel, 0);
  await once(server, 'listening');
  const host = `127.0.0.1:${server.address().port}`;
  const code = async (path) => (await fetch(`http://${host}${path}`)).status;
  assert.equal(await code('/'), 200);
  assert.equal(await code('/js/tree-geodata.bin.gz'), 200);
  assert.equal(await code('/package.json'), 404);
  assert.equal(await code('/js/..%2fpackage.json'), 404);

  const messages = [];
  const socket = new WebSocket(`ws://${host}/wheel`);
  socket.on('message', (data) => messages.push(JSON.parse(data)));
  await once(socket, 'open');
  wheel.emit('input', { steering: 0.1 });
  wheel.emit('input', { steering: 0.2 });
  await new Promise((resolve) => setTimeout(resolve, 60));
  wheel.emit('status', 'missing');
  await new Promise((resolve) => setTimeout(resolve, 60));
  assert.deepEqual(messages, [{ status: 'ready' }, { input: { steering: 0.2 } }, { status: 'missing' }]);
  server.stop();
});
