import { eventSamples } from './audio-events.js';
import { synthSamples } from './audio-synthesis.js';

// Stands in for an AudioBuffer where there is no sound, such as in a worker
class Samples {
  constructor(channels, length, sampleRate) {
    this.sampleRate = sampleRate;
    this.channels = Array.from({ length: channels }, () => new Float32Array(length));
  }

  getChannelData(channel) {
    return this.channels[channel];
  }
}

// Works out every sample. made: gets each of them
function bakeSamples(sampleRate, made = []) {
  const context = {
    sampleRate,
    createBuffer(channels, length, rate) {
      const samples = new Samples(channels, length, rate);
      made.push(samples);
      return samples;
    }
  };
  return { ...synthSamples(context), ...eventSamples(context) };
}

function toBuffers(context, baked) {
  if (Array.isArray(baked)) return baked.map((item) => toBuffers(context, item));
  if (!baked.channels) return Object.fromEntries(Object.entries(baked).map(([name, item]) => [name, toBuffers(context, item)]));
  const { channels, sampleRate } = baked, buffer = context.createBuffer(channels.length, channels[0].length, sampleRate);
  channels.forEach((data, i) => buffer.getChannelData(i).set(data));
  return buffer;
}

// All samples as audio buffers, worked out beside the game so that nothing stands still
async function loadSamples(context) {
  const { sampleRate } = context;
  const baked = await new Promise((done) => {
    const alone = () => done(bakeSamples(sampleRate));
    try {
      const worker = new Worker(new URL('./audio-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => { worker.terminate(); done(data); };
      worker.onerror = () => { worker.terminate(); alone(); };
      worker.postMessage(sampleRate);
    } catch { alone(); }
  });
  return toBuffers(context, baked);
}

export { bakeSamples, loadSamples, toBuffers };
