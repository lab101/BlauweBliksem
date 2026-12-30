// The tunes of the street musicians: our own, worked out note by note.
const BARS = 8, BEATS = 4;
const hz = (note) => 440 * 2 ** ((note - 69) / 12);

// beat: s. chords: one a bar. tune: [beat, note, beats]. swing: how late the off-beats come. lead: how the tune sounds
const SONGS = {
  corner: {
    beat: 0.52, swing: 0.08, lead: 'sax',
    chords: [[43, 55, 59, 62, 67], [40, 52, 55, 59, 64], [48, 55, 60, 64, 67], [50, 57, 62, 66, 69], [43, 55, 59, 62, 67], [47, 54, 59, 62, 66], [48, 55, 60, 64, 67], [50, 57, 60, 62, 66]],
    tune: [[0, 74, 1], [1, 71, 0.5], [1.5, 74, 1], [2.5, 76, 1.5], [4, 74, 1.5], [6, 71, 0.5], [6.5, 69, 0.5], [7, 67, 1], [8, 72, 1], [9, 76, 1], [10, 79, 1.5], [11.5, 76, 0.5], [12, 78, 1], [13, 74, 1], [14, 69, 2],
      [16, 74, 0.5], [16.5, 76, 0.5], [17, 79, 1.5], [18.5, 78, 0.5], [19, 76, 1], [20, 74, 1.5], [21.5, 71, 0.5], [22, 69, 1], [23, 71, 1], [24, 72, 0.5], [24.5, 74, 0.5], [25, 76, 1], [26, 74, 0.5], [26.5, 72, 0.5], [27, 71, 1], [28, 69, 1], [29, 66, 1], [30, 67, 1.8]]
  },
  subway: {
    beat: 0.43, swing: 0.15, lead: 'guitar',
    chords: [[45, 57, 60, 64, 67], [45, 57, 60, 64, 67], [50, 57, 60, 65, 69], [45, 57, 60, 64, 67], [41, 53, 57, 60, 64], [43, 55, 59, 62, 65], [45, 57, 60, 64, 67], [40, 52, 56, 62, 64]],
    tune: [[0.5, 69, 0.5], [1, 72, 0.5], [1.5, 74, 0.5], [2, 75, 0.25], [2.25, 74, 0.75], [3, 72, 0.5], [3.5, 69, 1], [6, 67, 0.5], [6.5, 69, 1], [8.5, 74, 0.5], [9, 77, 0.5], [9.5, 76, 0.5], [10, 74, 1], [11, 72, 0.5], [11.5, 69, 1], [14, 72, 0.5], [14.5, 74, 0.5], [15, 76, 1],
      [16, 81, 1], [17, 79, 0.5], [17.5, 76, 0.5], [18, 77, 1], [19, 74, 1], [20, 79, 1], [21, 77, 0.5], [21.5, 74, 0.5], [22, 71, 1], [23, 74, 1], [24, 72, 0.5], [24.5, 69, 0.5], [25, 67, 0.5], [25.5, 69, 1.5], [28, 68, 0.5], [28.5, 71, 0.5], [29, 74, 0.5], [29.5, 76, 1.5]]
  },
  // Drums and a bass for a breakdancer
  block: {
    beat: 0.54, swing: 0.07, lead: 'break',
    chords: [[40, 64, 67, 71, 74], [40, 64, 67, 71, 74], [45, 64, 67, 69, 73], [40, 64, 67, 71, 74], [40, 64, 67, 71, 74], [43, 62, 67, 71, 74], [45, 64, 67, 69, 73], [47, 63, 66, 69, 71]],
    tune: [[0, 0, 0.7], [0.75, 0, 0.3], [1.5, 12, 0.3], [1.75, 10, 0.3], [2.5, 0, 0.4], [3, 3, 0.4], [3.5, 5, 0.4]]
  }
};

const songLength = (song) => BARS * BEATS * song.beat;

// Samples of a song that ends where it begins
function renderSong(rate, name) {
  const song = SONGS[name], { beat, swing } = song, length = Math.round(songLength(song) * rate), out = new Float32Array(length);
  let seed = 7;
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2147483648 - 1;
  const when = (b) => Math.round((b + (b % 1 >= 0.45 && b % 1 <= 0.55 ? swing : 0)) * beat * rate);
  const put = (at, i, v) => { out[(at + i) % length] += v; };

  // A plucked string: a burst of noise that goes round and loses its edges
  function pluck(at, note, seconds, loud, bright = 0.5) {
    const period = rate / hz(note), size = Math.floor(period), line = new Float32Array(size + 1), n = Math.round(seconds * rate), part = period - size;
    let before = 0, slow = 0;
    for (let i = 0; i <= size; i++) line[i] = slow += (noise() - slow) * bright;
    for (let i = 0, k = 0; i < n; i++) {
      const next = (k + 1) % (size + 1), y = line[k] * (1 - part) + line[next] * part;
      line[k] = (y * 0.5 + before * 0.5) * 0.9965;
      before = y;
      k = next;
      put(at, i, y * loud * Math.min(1, (n - i) / (rate * 0.03)));
    }
  }
  function blow(at, note, seconds, loud) {
    const n = Math.round(seconds * rate), f = hz(note);
    let phase = 0, a = 0, b = 0, c = 0, d = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate, bend = 1 - 0.03 * Math.exp(-t * 28) + Math.sin(t * 34) * 0.0055 * Math.min(1, t * 3);
      phase = (phase + f * bend / rate) % 1;
      const reed = Math.tanh((phase * 2 - 1) * 1.6 + noise() * 0.22), open = 2 * Math.sin(Math.PI * Math.min(0.2, (900 + 1700 * Math.min(1, t * 12)) / rate));
      a += open * b; b += open * (reed - a - b * 0.9);
      c += 0.42 * d; d += 0.42 * (a - c - d * 0.5);
      put(at, i, (a * 0.55 + d * 0.6) * loud * Math.min(1, t * 45) * Math.min(1, (n - i) / (rate * 0.05)));
    }
  }
  function hit(at, kind, loud) {
    const n = Math.round(rate * { kick: 0.24, snare: 0.17, hat: 0.05 }[kind]);
    let phase = 0, low = 0;
    for (let i = 0; i < n; i++) {
      const t = i / rate, x = noise();
      low += (x - low) * 0.45;
      if (kind === 'kick') { phase += (48 + 90 * Math.exp(-t * 34)) / rate; put(at, i, Math.sin(phase * 6.283) * Math.exp(-t * 15) * loud); }
      else if (kind === 'snare') put(at, i, ((x - low * 0.4) * Math.exp(-t * 26) * 0.6 + Math.sin(t * 1180) * Math.exp(-t * 34) * 0.5) * loud);
      else put(at, i, (x - low) * Math.exp(-t * 85) * loud);
    }
  }

  song.chords.forEach((chord, bar) => {
    const start = bar * BEATS;
    if (song.lead === 'break') {
      for (const [b, step, beats] of song.tune) { pluck(when(start + b), chord[0] - 12 + step, beats * beat + 0.12, 1.1, 0.22); pluck(when(start + b), chord[0] + step, beats * beat, 0.35, 0.4); }
      for (const b of bar % 2 ? [0, 0.75, 2.5, 3.75] : [0, 1.75, 2.5]) hit(when(start + b), 'kick', b ? 0.75 : 0.95);
      for (const [b, loud] of [[1, 0.7], [3, 0.75], [1.75, 0.14], [2.25, 0.16], ...(bar === 7 ? [[3.5, 0.45], [3.75, 0.55]] : [])]) hit(when(start + b), 'snare', loud);
      for (let b = 0; b < 4; b += 0.5) hit(when(start + b), 'hat', b % 1 ? 0.3 : 0.2);
      if (bar % 2) for (const b of [1.5, 3.25]) for (const note of chord.slice(1)) blow(when(start + b), note, 0.24 * beat, 0.16);
      return;
    }
    for (const b of [0, 1.5, 2, 3]) pluck(when(start + b), chord[0] - (b === 1.5 ? 0 : b === 3 ? -7 : 0), beat * 1.2, 0.5, 0.16);
    for (const [b, down, loud] of [[0, 1, 0.9], [1, 1, 0.6], [1.5, 0, 0.5], [2.5, 0, 0.65], [3, 1, 0.7], [3.5, 0, 0.45]]) {
      const strings = down ? chord.slice(1) : chord.slice(2).reverse();
      strings.forEach((note, i) => pluck(when(start + b) + Math.round(i * 0.011 * rate), note, beat * 1.5, 0.15 * loud));
    }
    for (const b of [0, 2, 2.5]) hit(when(start + b), 'kick', b === 2.5 ? 0.35 : 0.55);
    for (const b of [1, 3]) hit(when(start + b), 'snare', 0.3);
    for (let b = 0; b < 4; b += 0.5) hit(when(start + b), 'hat', b % 1 ? 0.16 : 0.1);
  });
  if (song.lead !== 'break') for (const [b, note, beats] of song.tune) {
    if (song.lead === 'sax') blow(when(b), note - 12, beats * beat * 0.94, 0.34);
    else { pluck(when(b), note, beats * beat + 0.35, 0.62, 0.75); pluck(when(b) + 40, note + 12, beats * beat, 0.1, 0.8); }
  }
  let most = 0;
  for (let i = 0; i < length; i++) most = Math.max(most, Math.abs(out[i]));
  for (let i = 0; i < length; i++) out[i] = Math.tanh(out[i] / most * 1.7) / 1.7;
  return out;
}

export { SONGS, renderSong, songLength };
