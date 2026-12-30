const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const test = require('node:test');
const { loadModule } = require('./helpers/module.cjs');

const load = (file, imports = {}) => loadModule(readFileSync(join(__dirname, '../js', file), 'utf8'), { imports });
const synthesis = load('horn-synthesis.js');
const { createVehicleHorn, HORNS } = load('vehicle-horns.js', { './horn-synthesis.js': synthesis });

function fakeAudio() {
  const starts = [];
  const param = () => ({ value: 0, setValueAtTime(v) { this.value ||= v; }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime(v) { this.value = v; } });
  const node = () => ({ gain: param(), frequency: param(), detune: param(), connect: (to) => to, disconnect() {}, stop() {}, start() { starts.push(context.currentTime); }, playbackRate: param() });
  const context = {
    state: 'running', currentTime: 0, sampleRate: 100, createGain: node, createOscillator: node, createBiquadFilter: node, createBufferSource: node,
    createBuffer: () => ({ sampleRate: 100, getChannelData: () => ({ set() {} }) })
  };
  return { audio: { enabled: true, context, mix: node() }, starts };
}

test('the horn sounds at once on every press', () => {
  const { audio, starts } = fakeAudio(), { honk } = createVehicleHorn(audio);
  for (const now of [0, 0.05, 0.1, 0.15]) {
    audio.context.currentTime = now;
    const before = starts.length;
    honk('sedan');
    assert.deepEqual(starts.slice(before), [now]);
  }
});

test('every vehicle has its horn: heavy for the big ones, high for the scooter', () => {
  const kinds = [...readFileSync(join(__dirname, '../js/player-cars.js'), 'utf8').matchAll(/\{ kind: '(\w+)'/g)].map((m) => m[1]);
  assert.equal(kinds.length, 13);
  for (const kind of kinds) assert.ok(HORNS[kind], kind);
  const low = (kind) => Math.min(...HORNS[kind].units.map(({ hz }) => hz));
  for (const kind of kinds) {
    if (kind !== 'scooter') assert.ok(low(kind) < low('scooter'));
    if (kind !== 'monster' && kind !== 'bus') assert.ok(low(kind) > low('bus') && low('bus') > low('monster'));
  }
});

test('a horn is heard within 10 ms, stays within bounds and ends in silence', () => {
  for (const [kind, horn] of Object.entries(HORNS)) {
    const samples = synthesis.renderHorn(32000, { seed: 7, ...horn }), size = samples.map(Math.abs);
    assert.ok(size.findIndex((v) => v > 0.05) < 320, kind);
    assert.ok(size.every((v) => v <= 1), kind);
    assert.ok(size.at(-1) < 0.01, kind);
  }
});
