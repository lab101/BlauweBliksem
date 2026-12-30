import { bakeSamples } from './audio-samples.js';

onmessage = ({ data: sampleRate }) => {
  const made = [], baked = bakeSamples(sampleRate, made);
  postMessage(baked, made.flatMap(({ channels }) => channels.map((data) => data.buffer)));
};
