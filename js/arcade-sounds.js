// Short game sounds on top of the city's: [type, from Hz, to Hz, start s, length s, level]
const TONES = {
  launch: [['sine', 190, 620, 0, 0.32, 0.22]],
  hit: [['triangle', 150, 42, 0, 0.42, 0.6], ['square', 420, 90, 0, 0.14, 0.12]],
  stars: [523, 659, 784, 1047, 1319].map((f, i) => ['triangle', f, f, i * 0.085, 0.34, 0.26]),
  gameOver: [392, 330, 262, 165].map((f, i) => ['sawtooth', f, f * 0.94, i * 0.24, 0.44, 0.15]),
  restart: [262, 392, 523].map((f, i) => ['triangle', f, f, i * 0.08, 0.22, 0.24]),
  portal: [['sine', 160, 1500, 0, 0.5, 0.3], ['sawtooth', 80, 700, 0, 0.45, 0.08], ['sine', 1500, 320, 0.4, 0.6, 0.16]],
  cash: [['square', 988, 988, 0, 0.07, 0.1], ['square', 1319, 1319, 0.07, 0.32, 0.1], ['triangle', 2637, 2637, 0.07, 0.4, 0.2]],
  doorOpen: [['triangle', 210, 120, 0, 0.12, 0.35], ['square', 900, 500, 0, 0.03, 0.05]],
  doorShut: [['triangle', 130, 52, 0, 0.16, 0.6], ['square', 300, 90, 0, 0.05, 0.12]],
  aboard: [587, 880].map((f, i) => ['triangle', f, f, 0.15 + i * 0.1, 0.24, 0.24]),
  // Children who call for ice cream
  kids: [[660, 780, 0, 0.15], [800, 760, 0.19, 0.12], [770, 610, 0.34, 0.36]].flatMap(([from, to, at, long]) => [['triangle', from, to, at, long, 0.16], ['sine', from * 2, to * 2, at, long, 0.07], ['triangle', from * 1.19, to * 1.21, at + 0.03, long, 0.08]]),
  scoop: [['sine', 520, 980, 0, 0.13, 0.26], ['triangle', 1560, 2100, 0.07, 0.16, 0.08]],
  box: [['sine', 240, 420, 0, 0.12, 0.35], ['triangle', 140, 80, 0.02, 0.1, 0.3]],
  slip: [['sawtooth', 900, 520, 0, 0.5, 0.07], ['sawtooth', 1130, 610, 0.03, 0.55, 0.05], ['sine', 500, 160, 0, 0.5, 0.18]],
  wanted: [[740, 0], [988, 0.13], [740, 0.26]].map(([f, at]) => ['square', f, f, at, 0.14, 0.09]),
  arrested: [['square', 1800, 900, 0, 0.05, 0.12], ['square', 1500, 700, 0.14, 0.06, 0.12], ...[330, 262, 196].map((f, i) => ['sawtooth', f, f * 0.96, 0.3 + i * 0.2, 0.36, 0.15])],
  squawk: [[0, 1], [0.2, 1.18], [0.36, 0.92]].flatMap(([at, pitch]) => [['sawtooth', 980 * pitch, 540 * pitch, at, 0.15, 0.1], ['square', 1470 * pitch, 760 * pitch, at, 0.13, 0.04]]),
  tick: [['triangle', 720, 900, 0, 0.05, 0.16]],
  'horn-duck': [[0, 0.17], [0.24, 0.24]].flatMap(([at, long]) => [['sawtooth', 430, 290, at, long, 0.17], ['square', 860, 560, at, long, 0.07]]),
  'horn-truck': [155, 196, 233, 311].map((f) => ['sawtooth', f, f * 0.985, 0, 1.15, 0.13]),
  'horn-tune': [[392, 0], [392, 0.13], [392, 0.26], [523, 0.39], [659, 0.65], [523, 0.8], [659, 0.95], [784, 1.1]].flatMap(([f, at], i) => [['square', f, f, at, i === 7 ? 0.5 : 0.13, 0.09], ['sawtooth', f * 1.26, f * 1.26, at, i === 7 ? 0.5 : 0.13, 0.06]]),
  // The tune of the ice cream van, on little bells
  icecream: [[76, 0], [79, 0.5], [84, 1], [83, 1.5], [79, 2], [81, 2.5], [79, 3], [74, 4], [77, 4.5], [81, 5], [79, 5.5], [76, 6], [72, 7], [74, 7.5], [76, 8], [79, 8.5], [77, 9], [74, 9.5], [71, 10], [72, 11], [84, 11], [88, 11.5], [84, 12]].flatMap(([note, beat]) => {
    const hz = 440 * 2 ** ((note - 69) / 12), at = beat * 0.23;
    return [['sine', hz, hz, at, 0.9, 0.17], ['sine', hz * 2.76, hz * 2.76, at, 0.22, 0.06], ['triangle', hz * 2, hz * 2, at, 0.5, 0.06]];
  }),
  thud: [['sine', 88, 30, 0, 0.34, 0.9], ['triangle', 150, 48, 0, 0.16, 0.6], ['square', 260, 70, 0, 0.06, 0.14], ['sine', 60, 34, 0.24, 0.22, 0.35]],
  blocked: [['square', 120, 70, 0, 0.18, 0.16]]
};

function createArcadeSounds(audio) {
  return function play(name, volume = 1, out = audio.mix) {
    const { context } = audio;
    if (!audio.enabled || context?.state !== 'running' || !out) return;
    for (const [type, from, to, start, length, level] of TONES[name]) {
      const tone = context.createOscillator(), gain = context.createGain();
      const at = context.currentTime + start;
      tone.type = type;
      tone.frequency.setValueAtTime(from, at);
      tone.frequency.exponentialRampToValueAtTime(to, at + length);
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(level * volume + 0.0001, at + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      tone.connect(gain).connect(out);
      tone.start(at);
      tone.stop(at + length + 0.02);
      tone.onended = () => gain.disconnect();
    }
  };
}

export { createArcadeSounds };
