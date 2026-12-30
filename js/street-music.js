import { SONGS, renderSong } from './street-song.js';

const RATE = 24000, HEARD = 85, LOUD = 1.5; // Hz, m
const names = Object.keys(SONGS);

// The nearest band, heard from where it stands. audio: CityAudioSystem
class StreetMusic {
  constructor(audio) {
    this.audio = audio;
    this.buffers = new Map();
    this.band = null;
  }

  make(name) {
    this.buffers.set(name, null);
    const take = (samples) => {
      const buffer = this.audio.context.createBuffer(1, samples.length, RATE);
      buffer.getChannelData(0).set(samples);
      this.buffers.set(name, buffer);
    };
    try {
      const worker = new Worker(new URL('./engine-worker.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }) => { take(data.song); worker.terminate(); };
      worker.onerror = () => { worker.terminate(); take(renderSong(RATE, name)); };
      worker.postMessage({ rate: RATE, song: name });
    } catch { take(renderSong(RATE, name)); }
  }

  // band: { x, y, z, song (number), players: how many still play }, or null
  update(band, listener) {
    const { audio } = this, { context } = audio;
    if (!context || context.state !== 'running') return;
    const far = band ? Math.hypot(band.x - listener.x, band.z - listener.z) : Infinity, near = far < HEARD && band.players > 0 && audio.enabled !== false;
    if (this.band && (this.band !== band || !near)) this.stop();
    if (!near) return;
    const name = names[band.song % names.length];
    if (!this.buffers.has(name)) this.make(name);
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    if (!this.band) this.start(band, buffer);
    const share = Math.max(0, 1 - far / HEARD);
    this.level.gain.setTargetAtTime(LOUD * share * share * (0.4 + 0.2 * band.players), context.currentTime, 0.15);
  }

  start(band, buffer) {
    const { context, mix } = this.audio;
    this.band = band;
    this.source = context.createBufferSource();
    this.level = context.createGain();
    this.place = context.createPanner();
    Object.assign(this.place, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 14, rolloffFactor: 0.6 });
    this.place.positionX.value = band.x;
    this.place.positionY.value = band.y + 1.2;
    this.place.positionZ.value = band.z;
    this.level.gain.value = 0;
    Object.assign(this.source, { buffer, loop: true });
    this.source.connect(this.level).connect(this.place).connect(mix);
    this.source.start();
  }

  stop() {
    const { source, level, place } = this, now = this.audio.context.currentTime;
    this.band = null;
    level.gain.cancelScheduledValues(now);
    level.gain.setTargetAtTime(0, now, 0.12);
    source.stop(now + 0.7);
    source.onended = () => { for (const node of [source, level, place]) node.disconnect(); };
  }
}

export { StreetMusic };
