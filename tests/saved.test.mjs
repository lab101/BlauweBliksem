import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import test from 'node:test';

const require = createRequire(import.meta.url), { loadModule } = require('./helpers/module.cjs');

// As little of three.js as a shape needs
class BufferAttribute {
  constructor(array, itemSize, normalized = false) { Object.assign(this, { array, itemSize, normalized }); }
}
class BufferGeometry {
  isBufferGeometry = true;
  attributes = {};
  morphAttributes = {};
  groups = [];
  userData = {};
  index = null;
  setAttribute(name, a) { this.attributes[name] = a; return this; }
  setIndex(index) { this.index = index; return this; }
  addGroup(start, count, materialIndex) { this.groups.push({ start, count, materialIndex }); }
}
const globals = { Uint8Array, Uint16Array, Uint32Array, Uint8ClampedArray, Int8Array, Int16Array, Int32Array, Float32Array, Float64Array, ArrayBuffer, TextEncoder, TextDecoder, Object, Array, JSON };
const { Packer, saved, unpack } = loadModule(readFileSync(new URL('../js/saved.js', import.meta.url), 'utf8'), { imports: { 'three/webgpu': { BufferAttribute, BufferGeometry } }, globals });
const again = (value) => {
  const packer = new Packer();
  packer.add('one', value);
  return unpack(packer.file().buffer).get('one');
};

test('plain things come back the same', () => {
  const value = { a: 1.25, b: 'été', c: [1, null, true, { d: -Infinity }], many: Array.from({ length: 40 }, (_, i) => ({ x: i / 3, open: i % 2 === 0 })), mixed: Array.from({ length: 40 }, (_, i) => (i ? { x: i } : { y: i })) };
  assert.deepEqual(again(value)(), value);
});

test('shapes come back with their own kinds of numbers', () => {
  const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([1, 2.5, -3]), 3)).setAttribute('color', new BufferAttribute(new Uint8Array([1, 2, 255]), 3, true)).setIndex(new BufferAttribute(new Uint16Array([0, 0, 0]), 1));
  shape.addGroup(0, 3, 1);
  assert.deepEqual(again(shape)(), shape);
});

test('each one gets numbers of its own', () => {
  const read = again({ list: new Float32Array([1, 2, 3]) }), first = read(), second = read();
  first.list[0] = 9;
  assert.equal(second.list[0], 1);
});

test('what changes after it was kept stays out of the file', () => {
  const packer = new Packer(), list = new Float32Array([1, 2]);
  packer.add('list', list);
  list[0] = 7;
  assert.deepEqual(unpack(packer.file().buffer).get('list')(), new Float32Array([1, 2]));
});

test('refuses what it cannot keep', () => {
  const packer = new Packer();
  for (const value of [() => 1, { a: undefined, b: [undefined] }, new Date()]) assert.throws(() => packer.add('wrong', value), /Cannot keep/);
  packer.add('twice', 1);
  assert.throws(() => packer.add('twice', 2), /Two things/);
});

test('without a file everything is worked out', () => {
  assert.equal(saved('nothing', () => 5), 5);
});
