import assert from 'node:assert/strict';
import test from 'node:test';
import { bakeSamples, toBuffers } from '../js/audio-samples.js';

const RATE = 8000;
const buffers = [];
const context = {
  createBuffer(numberOfChannels, length, sampleRate) {
    const data = Array.from({ length: numberOfChannels }, () => new Float32Array(length));
    const buffer = { numberOfChannels, length, sampleRate, getChannelData: (i) => data[i] };
    buffers.push(buffer);
    return buffer;
  }
};

test('all sounds survive the trip from the worker', () => {
  const made = [], baked = bakeSamples(RATE, made);
  const resources = toBuffers(context, structuredClone(baked));
  assert.equal(buffers.length, made.length);
  assert.equal(resources.impulse.numberOfChannels, 2);
  assert.equal(resources.syllables.length, 6);
  assert.deepEqual(resources.crashes.metal[1].getChannelData(0), baked.crashes.metal[1].channels[0]);
  for (const { getChannelData } of buffers) {
    const data = getChannelData(0);
    assert.ok(data.every(Number.isFinite));
    assert.ok(data.some((value) => Math.abs(value) > 0.001));
  }
});

test('the same sounds come out every time', () => {
  assert.deepEqual(bakeSamples(RATE).horns[0].channels, bakeSamples(RATE).horns[0].channels);
});
