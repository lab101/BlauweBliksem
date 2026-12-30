import * as THREE from 'three/webgpu';

// What was worked out ahead by tools/bake.mjs, so that the game only has to read it. The file belongs to one version of
// the code: the server doesn't hand it out once the code has changed, and everything is then worked out as before.
const FILE = 'baked/city.bin';
const TYPES = { Float32Array, Float64Array, Int32Array, Uint32Array, Int16Array, Uint16Array, Int8Array, Uint8Array, Uint8ClampedArray };
const LONG = 24; // things in a list, from here on their numbers are kept together

// Whether it is a long list of things with the same names, and only numbers or yes and no
function table(list) {
  if (list.length < LONG) return null;
  const names = Object.keys(list[0] ?? {});
  if (!names.length) return null;
  const kinds = names.map((name) => typeof list[0][name]);
  if (!kinds.every((kind) => kind === 'number' || kind === 'boolean')) return null;
  for (const one of list) {
    if (one === null || typeof one !== 'object' || Object.getPrototypeOf(one) !== Object.prototype) return null;
    const own = Object.keys(one);
    if (own.length !== names.length || !names.every((name, i) => own[i] === name && typeof one[name] === kinds[i])) return null;
  }
  return { names, yes: names.filter((_, i) => kinds[i] === 'boolean') };
}

// Writes the file: a list of names with a description of each, and after that all their numbers
class Packer {
  constructor() {
    this.size = 0;
    this.arrays = [];
    this.entries = [];
    this.places = new Map();
  }

  add(name, value) {
    if (this.has(name)) throw new Error(`Two things are kept as ${name}`);
    this.places.clear();
    this.entries.push([name, this.describe(value)]);
  }

  has(name) { return this.entries.some(([known]) => known === name); }

  // As they are now: the game may change them afterwards
  keep(array) {
    if (this.places.has(array)) return this.places.get(array);
    const kind = array.constructor.name, place = { $: kind, at: this.size, n: array.length };
    if (!TYPES[kind]) throw new Error(`Cannot keep a ${kind}`);
    this.arrays.push([this.size, new Uint8Array(array.slice().buffer)]);
    this.places.set(array, place);
    this.size += Math.ceil(array.byteLength / 8) * 8;
    return place;
  }

  attribute(a) {
    if (a.isInterleavedBufferAttribute || a.isInstancedBufferAttribute) throw new Error('Cannot keep this attribute');
    return { array: this.keep(a.array), size: a.itemSize, normalized: a.normalized };
  }

  describe(v) {
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') return Number.isFinite(v) ? v : { $: 'number', is: String(v) };
    if (typeof v !== 'object') throw new Error(`Cannot keep a ${typeof v}`);
    if (ArrayBuffer.isView(v)) return this.keep(v);
    if (Array.isArray(v)) {
      const { names, yes } = table(v) ?? {};
      return names ? { $: 'table', names, yes, numbers: this.keep(Float64Array.from(v.flatMap((one) => names.map((name) => Number(one[name]))))) } : v.map((one) => this.describe(one));
    }
    if (v.isBufferGeometry) {
      if (Object.keys(v.morphAttributes).length) throw new Error('Cannot keep shapes that morph');
      return {
        $: 'shape', index: v.index && this.attribute(v.index), attributes: Object.entries(v.attributes).map(([name, a]) => [name, this.attribute(a)]),
        groups: v.groups.map(({ start, count, materialIndex }) => [start, count, materialIndex ?? 0]), userData: this.describe(v.userData ?? {})
      };
    }
    if (Object.getPrototypeOf(v) !== Object.prototype) throw new Error(`Cannot keep a ${v.constructor?.name}`);
    return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, this.describe(x)]));
  }

  file() {
    const head = new TextEncoder().encode(JSON.stringify(this.entries)), start = Math.ceil((8 + head.length) / 8) * 8, file = new Uint8Array(start + this.size);
    new Uint32Array(file.buffer, 0, 2).set([head.length, start]);
    file.set(head, 8);
    for (const [at, bytes] of this.arrays) file.set(bytes, start + at);
    return file;
  }
}

// name -> function that makes it from the file. Each time a new one, but the first uses the numbers in the file itself
function unpack(buffer) {
  const [length, start] = new Uint32Array(buffer, 0, 2), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, length)));
  const reader = (own) => {
    const numbers = ({ $, at, n }) => { const array = new TYPES[$](buffer, start + at, n); return own ? array : array.slice(); };
    const attribute = ({ array, size, normalized }) => new THREE.BufferAttribute(numbers(array), size, normalized);
    const read = (v) => {
      if (v === null || typeof v !== 'object') return v;
      if (Array.isArray(v)) return v.map(read);
      if (!v.$) return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, read(x)]));
      if (v.$ === 'number') return Number(v.is);
      if (v.$ === 'table') {
        const all = numbers(v.numbers), { names, yes } = v, many = names.length;
        return Array.from({ length: all.length / many }, (_, i) => { const one = {}; for (let k = 0; k < many; k++) one[names[k]] = all[i * many + k]; for (const name of yes) one[name] = one[name] === 1; return one; });
      }
      if (v.$ !== 'shape') return numbers(v);
      const shape = new THREE.BufferGeometry();
      if (v.index) shape.setIndex(attribute(v.index));
      for (const [name, a] of v.attributes) shape.setAttribute(name, attribute(a));
      for (const group of v.groups) shape.addGroup(...group);
      shape.userData = read(v.userData);
      return shape;
    };
    return read;
  };
  return new Map(head.map(([name, value]) => {
    let used = false;
    return [name, () => { const read = reader(!used); used = true; return read(value); }];
  }));
}

const inPage = typeof document !== 'undefined' && typeof location !== 'undefined' && typeof fetch !== 'undefined';
// With ?bake in the address the game works everything out, and keeps it for tools/bake.mjs to write down
const baking = inPage && new URLSearchParams(location.search).has('bake') ? new Packer() : null;
let entries = null;
// Wait for this before the city is built. The circuit has nothing in it
const loaded = !inPage || baking || document.documentElement.dataset.map === 'circuit' ? Promise.resolve() : fetch(FILE).then(async (answer) => {
  if (answer.ok) entries = unpack(await answer.arrayBuffer());
}).catch((error) => console.warn('[saved] not read:', error.message));

// The result of `make`, from the file when it is there. Only for what comes out the same every time, whatever the
// player did before: numbers, text, lists, plain objects and BufferGeometry
function saved(name, make) {
  if (!baking) return entries?.get(name)?.() ?? make();
  const value = make();
  if (!baking.has(name)) baking.add(name, value);
  return value;
}

export { Packer, baking, loaded, saved, unpack };
