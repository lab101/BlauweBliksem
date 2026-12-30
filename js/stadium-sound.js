// The crowd: a murmur that swells into a cheer
class CrowdSound {
  constructor(audio) {
    this.audio = audio;
    this.voice = null;
  }

  start() {
    const { context, mix } = this.audio, rate = context.sampleRate, buffer = context.createBuffer(1, rate * 4, rate), data = buffer.getChannelData(0);
    let low = 0;
    for (let i = 0; i < data.length; i++) {
      low += ((Math.random() * 2 - 1) - low) * 0.35;
      // Many voices: the noise beats at the pace of speech
      const t = i / rate, beat = 0.62 + 0.2 * Math.sin(t * Math.PI * 2 * 3.5) + 0.18 * Math.sin(t * Math.PI * 2 * 5.75 + 1);
      data[i] = low * beat;
    }
    const layer = (hz, q) => {
      const source = context.createBufferSource(), filter = context.createBiquadFilter(), gain = context.createGain();
      source.buffer = buffer;
      source.loop = true;
      filter.type = 'bandpass';
      filter.frequency.value = hz;
      filter.Q.value = q;
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(mix);
      source.start(0, Math.random() * 3);
      return { source, filter, gain };
    };
    this.voice = [layer(520, 0.7), layer(1150, 0.9), layer(2300, 1.4)];
  }

  stop() {
    for (const { source, gain } of this.voice ?? []) {
      source.stop();
      gain.disconnect();
    }
    this.voice = null;
  }

  // near: 0..1, cheer: 0..1
  update(near, cheer) {
    const { audio } = this, on = near > 0.01 && audio.enabled && audio.context?.state === 'running';
    if (!on) {
      if (this.voice) this.stop();
      return;
    }
    if (!this.voice) this.start();
    const now = audio.context.currentTime, [low, voices, shouts] = this.voice;
    low.gain.gain.setTargetAtTime(near * (0.1 + cheer * 0.22), now, 0.12);
    voices.gain.gain.setTargetAtTime(near * (0.05 + cheer * 0.55), now, 0.1);
    voices.filter.frequency.setTargetAtTime(1000 + cheer * 420, now, 0.25);
    shouts.gain.gain.setTargetAtTime(near * cheer * cheer * 0.4, now, 0.1);
  }
}

export { CrowdSound };
