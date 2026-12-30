import { DRIVES, createEngineSounds, createEngineVoice } from './engine-voice.js';

// Shared procedural audio and continuously running, mono vehicle voices. Spatial placement and overall mixing
// belong to the caller; every source and processing node created by a voice is released by dispose().

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Movement and tone controls only need one value per audio block. Set every parameter on these nodes:
// even an unused a-rate parameter can make the browser recalculate spatial/filter math for every sample.
// Oscillator modulation and gain envelopes keep their default audio rate.
export function setControlRate(...parameters) {
  for (const parameter of parameters) {
    if (parameter?.automationRate !== undefined) parameter.automationRate = 'k-rate';
  }
}

function randomSequence(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function normalizeLoop(buffer, rms, ceiling = 0.9) {
  const data = buffer.getChannelData(0);
  let mean = 0;
  for (let i = 0; i < data.length; i++) mean += data[i];
  mean /= data.length;
  let energy = 0, peak = 0;
  for (let i = 0; i < data.length; i++) {
    data[i] -= mean;
    energy += data[i] * data[i];
    peak = Math.max(peak, Math.abs(data[i]));
  }
  const scale = Math.min(ceiling / Math.max(peak, 0.0001), rms / Math.max(Math.sqrt(energy / data.length), 0.0001));
  for (let i = 0; i < data.length; i++) data[i] *= scale;
  return buffer;
}

function rotorBuffers(context) {
  const rate = context.sampleRate;
  const revolutions = 16, blades = 4, revolutionsPerSecond = 5.2;
  const length = Math.round(rate * revolutions / revolutionsPerSecond);
  const rotor = context.createBuffer(1, length, rate);
  const envelope = context.createBuffer(1, length, rate);
  const data = rotor.getChannelData(0), modulation = envelope.getChannelData(0);
  const random = randomSequence(0x726f746f);
  const strengths = [1, 0.73, 0.96, 0.76];
  const interval = length / (revolutions * blades);
  for (let blade = 0; blade < revolutions * blades; blade++) {
    let index = Math.round((blade + (random() - 0.5) * 0.012) * interval);
    index = (index + length) % length;
    const strength = strengths[blade % blades] * (0.94 + random() * 0.12);
    let turbulence = 0;
    for (let i = 0; i < rate * 0.085; i++) {
      const t = i / rate;
      turbulence += (random() * 2 - 1 - turbulence) * 0.24;
      const attack = 1 - Math.exp(-t / 0.0003);
      const pressure = (1 - t / 0.0032) * Math.exp(-t / 0.0032);
      const body = Math.sin(t * 2 * Math.PI * 52) * Math.exp(-t / 0.021) * 0.32;
      // A compact pressure pulse and low body give each blade weight; most wash is a separate modulated layer.
      const slapTime = t - 0.005;
      const slap = slapTime > 0 ? (1 - slapTime / 0.0008) * Math.exp(-slapTime / 0.0008) * 0.24 : 0;
      const wash = attack * Math.exp(-t / 0.016);
      data[index] += strength * (pressure * attack + body + slap + turbulence * wash * 0.42);
      modulation[index] += strength * wash;
      if (++index === length) index = 0;
    }
  }
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, modulation[i]);
  for (let i = 0; i < length; i++) modulation[i] /= peak;
  return { rotor: normalizeLoop(rotor, 0.29), envelope };
}

function turbineBuffer(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.round(rate * 2), rate);
  const data = buffer.getChannelData(0), random = randomSequence(0x74757262);
  let lowNoise = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / rate;
    const white = random() * 2 - 1;
    lowNoise += (white - lowNoise) * 0.18;
    // Two close turbine tones beat gently above the gearbox. Integer cycles and periodic phase modulation
    // wrap continuously; baking them once avoids a stack of oscillators for every helicopter voice.
    const flutter = Math.sin(2 * Math.PI * 23 * t) * 0.12;
    data[i] = Math.sin(2 * Math.PI * 1580 * t + flutter) * 0.30
      + Math.sin(2 * Math.PI * 1593 * t - flutter) * 0.24
      + Math.sin(2 * Math.PI * 3160 * t + flutter * 2) * 0.12
      + Math.sin(2 * Math.PI * 790 * t) * 0.08 + (white - lowNoise) * 0.25;
  }
  return normalizeLoop(buffer, 0.22, 0.8);
}

function ratchetBuffer(context) {
  const rate = context.sampleRate;
  const length = Math.round(rate * 2);
  const buffer = context.createBuffer(1, length, rate);
  const data = buffer.getChannelData(0);
  const random = randomSequence(0x7061776c);
  const teeth = 120; // Reference: sixty pawl contacts per second.
  for (let tooth = 0; tooth < teeth; tooth++) {
    let index = Math.round((tooth + (random() - 0.5) * 0.18) / teeth * length);
    index = (index + length) % length;
    const strength = 0.65 + random() * 0.35;
    const decay = 0.00035 + random() * 0.0002;
    let previous = 0;
    for (let i = 0; i < rate * 0.0024; i++) {
      const t = i / rate;
      const noise = random() * 2 - 1;
      // Each pawl makes a dry, slightly different impact rather than a repeating pressure pulse.
      const click = noise - previous * 0.8;
      previous = noise;
      data[index] += click * strength * (1 - Math.exp(-t / 0.00004)) * Math.exp(-t / decay);
      if (++index === length) index = 0;
    }
  }
  return normalizeLoop(buffer, 0.15, 0.85);
}

function chainBuffer(context) {
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, rate, rate); // One crank revolution at 60 rpm.
  const data = buffer.getChannelData(0);
  const random = randomSequence(0x63686169);
  const teeth = 48;
  for (let tooth = 0; tooth < teeth; tooth++) {
    // Alternating links, with two gentle, slightly unequal power strokes per crank revolution.
    const phase = tooth / teeth * Math.PI * 2;
    const effort = 0.72 - Math.cos(phase * 2) * 0.18 + Math.sin(phase) * 0.06;
    const strength = effort * (tooth % 2 ? 0.88 : 1) * (0.92 + random() * 0.16);
    let index = Math.round((tooth + (random() - 0.5) * 0.1) / teeth * data.length);
    index = (index + data.length) % data.length;
    let previous = 0;
    for (let i = 0; i < rate * 0.003; i++) {
      const t = i / rate;
      const noise = random() * 2 - 1;
      const friction = noise - previous * 0.65;
      previous = noise;
      data[index] += friction * strength * (1 - Math.exp(-t / 0.00006)) * Math.exp(-t / 0.00045);
      if (++index === data.length) index = 0;
    }
  }
  return normalizeLoop(buffer, 0.16, 0.8);
}

function sirenSweepWave(context) {
  const real = new Float32Array(25), imaginary = new Float32Array(25);
  // Electronic wail/yelp circuits use a nearly triangular control voltage, with softened turning points.
  for (let harmonic = 1; harmonic < real.length; harmonic++) {
    for (let i = 0; i < 512; i++) {
      const phase = i / 512;
      const ramp = phase < 0.46 ? phase / 0.46 : (1 - phase) / 0.54;
      const triangle = 2 * ramp - 1;
      const value = triangle * 0.88 + Math.sin(triangle * Math.PI / 2) * 0.12;
      real[harmonic] += value * Math.cos(2 * Math.PI * harmonic * phase) / 256;
      imaginary[harmonic] += value * Math.sin(2 * Math.PI * harmonic * phase) / 256;
    }
  }
  return context.createPeriodicWave(real, imaginary);
}

// The samples that never change, made by audio-worker.js
export function synthSamples(context) {
  const sampleRate = context.sampleRate;
  const noise = context.createBuffer(1, Math.round(sampleRate * 2), sampleRate);
  const samples = noise.getChannelData(0);
  const random = randomSequence(0x6e796361);
  for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;

  // Warm each filter with one complete cycle before writing. Its state then wraps with the buffer, so the loop
  // boundary is an ordinary noise sample transition rather than a restart of the filter or an amplitude fade.
  const coefficient = Math.exp(-2 * Math.PI * 7000 / sampleRate);
  for (let pass = 0; pass < 2; pass++) {
    let previous = 0;
    for (let i = 0; i < samples.length; i++) previous += (samples[i] - previous) * (1 - coefficient);
    for (let i = 0; i < samples.length; i++) {
      previous += (samples[i] - previous) * (1 - coefficient);
      samples[i] = previous;
    }
  }
  normalizeLoop(noise, 0.30, 0.95);

  const impulse = context.createBuffer(2, Math.round(sampleRate * 0.7), sampleRate);
  const reflections = [0.017, 0.034, 0.061, 0.097, 0.153, 0.231];
  for (let channel = 0; channel < 2; channel++) {
    const data = impulse.getChannelData(channel);
    const rand = randomSequence(0x626c6f63 + channel * 7919);
    let filtered = 0;
    for (let i = 0; i < data.length; i++) {
      const t = i / sampleRate;
      filtered += (rand() * 2 - 1 - filtered) * 0.35;
      const fadeIn = clamp((t - 0.012) / 0.035, 0, 1);
      const fadeOut = Math.min(1, (data.length - 1 - i) / (sampleRate * 0.04));
      data[i] = filtered * Math.exp(-t / 0.13) * fadeIn * fadeOut * 0.012;
    }
    for (let tap = 0; tap < reflections.length; tap++) {
      const start = Math.round((reflections[tap] + channel * (tap % 2 ? -0.0011 : 0.0017)) * sampleRate);
      const width = Math.round(sampleRate * (0.0008 + tap * 0.0002));
      const amplitude = 0.30 * Math.exp(-tap * 0.48);
      for (let i = 0; i < width; i++) {
        data[start + i] += (rand() * 2 - 1) * Math.sin(Math.PI * i / width) * amplitude;
      }
    }
  }

  const helicopter = rotorBuffers(context);
  return {
    noise,
    impulse,
    rotor: helicopter.rotor,
    rotorEnvelope: helicopter.envelope,
    turbine: turbineBuffer(context),
    ratchet: ratchetBuffer(context),
    chain: chainBuffer(context)
  };
}

export function createSynthResources(context, samples) {
  const wave = (harmonics) => context.createPeriodicWave(new Float32Array(harmonics.length), new Float32Array(harmonics));
  return {
    ...samples,
    engines: createEngineSounds(context),
    sirenWave: wave([0, 1, 0.13, 0.29, 0.055, 0.11, 0.025, 0.045, 0.012, 0.018]),
    sirenSweep: sirenSweepWave(context),
    voiceSerial: 0
  };
}

// Keep only meaningful target changes. Replacing future events bounds the scheduling horizon; setTargetAtTime
// starts from the value reached by the preceding ramp, including when an update interrupts that ramp.
// Bring a future target forward even if its value is unchanged (for example, when a shift is interrupted).
function smoothParameter(parameter, timeConstant = 0.07, epsilon = 0.0001, snapInitial = false) {
  let target = NaN, scheduledTime = -Infinity;
  return (value, now, smoothing = timeConstant) => {
    if (Math.abs(value - target) < epsilon && now >= scheduledTime) return;
    parameter.cancelScheduledValues(now);
    if (snapInitial && Number.isNaN(target)) parameter.setValueAtTime(value, now);
    else parameter.setTargetAtTime(value, now, smoothing);
    target = value;
    scheduledTime = now;
  };
}

export function createMotorVoice(context, resources, kind, output) {
  if (DRIVES[kind]) return createEngineVoice(context, resources, kind, output);
  if (!['helicopter', 'cyclist', 'siren'].includes(kind)) {
    throw new RangeError(`Unknown motor voice: ${kind}`);
  }
  const nodes = [];
  const sources = [];
  const serial = resources.voiceSerial = (resources.voiceSerial || 0) + 1;
  let disposed = false;
  let lastSeed = NaN;
  let variation = 0.5;
  const own = (node) => { nodes.push(node); return node; };
  const gain = (value = 0) => {
    const node = own(context.createGain());
    node.gain.value = value;
    return node;
  };
  const filter = (type, frequency, q = 0.7) => {
    const node = own(context.createBiquadFilter());
    setControlRate(node.frequency, node.detune, node.Q, node.gain);
    node.type = type;
    node.frequency.value = Math.min(frequency, context.sampleRate * 0.45);
    node.Q.value = q;
    return node;
  };
  const oscillator = (type, frequency) => {
    const node = own(context.createOscillator());
    if (typeof type === 'string') node.type = type;
    else node.setPeriodicWave(type);
    node.frequency.value = frequency;
    sources.push(node);
    return node;
  };
  const loop = (buffer = resources.noise) => {
    const node = own(context.createBufferSource());
    node.buffer = buffer;
    node.loop = true;
    sources.push(node);
    return node;
  };
  const mix = gain();
  mix.channelCount = 1;
  mix.channelCountMode = 'explicit';
  mix.connect(output);
  let render;

  if (kind === 'helicopter') {
    const rotor = loop(resources.rotor);
    const rotorFilter = filter('lowpass', 1500, 0.5);
    const rotorGain = gain();
    rotor.connect(rotorFilter).connect(rotorGain).connect(mix);
    const air = loop();
    const washFilter = filter('lowpass', 1400, 0.5);
    const washGain = gain();
    air.connect(washFilter).connect(washGain).connect(mix);
    const bladeEnvelope = loop(resources.rotorEnvelope);
    const bladeDepth = gain();
    bladeEnvelope.connect(bladeDepth).connect(washGain.gain);
    const turbine = loop(resources.turbine);
    const turbineFilter = filter('bandpass', 2400, 0.55);
    const turbineGain = gain();
    turbine.connect(turbineFilter).connect(turbineGain).connect(mix);
    const rotorRate = smoothParameter(rotor.playbackRate, 0.30, 0.0004, true);
    const envelopeRate = smoothParameter(bladeEnvelope.playbackRate, 0.30, 0.0004, true);
    const rotorLevel = smoothParameter(rotorGain.gain, 0.22);
    const rotorCutoff = smoothParameter(rotorFilter.frequency, 0.22, 1);
    const washLevel = smoothParameter(washGain.gain, 0.22);
    const bladeLevel = smoothParameter(bladeDepth.gain, 0.22);
    const washCutoff = smoothParameter(washFilter.frequency, 0.25, 1);
    const turbineFrequency = smoothParameter(turbineFilter.frequency, 0.25, 1);
    const turbineLevel = smoothParameter(turbineGain.gain, 0.22);
    const turbineRate = smoothParameter(turbine.playbackRate, 0.4, 0.0005, true);
    const noiseRate = smoothParameter(air.playbackRate, 0.15, 0.001);
    render = (speed, load, doppler, now, verticalSpeed) => {
      const flight = Math.min(1, speed / 40);
      const descent = clamp(-verticalSpeed / 10, 0, 1) * Math.min(1, speed / 10) * (1 - flight * 0.6);
      // A governed rotor changes speed very little: collective/forward flight primarily strengthen the blade slap
      // and turbulent wash. The pressure loop and its noise envelope share the same phase and playback rate.
      const rate = (0.994 + variation * 0.012 - load * 0.012 + flight * 0.004) * doppler;
      rotorRate(rate, now);
      envelopeRate(rate, now);
      rotorLevel(0.32 + load * 0.18 + descent * 0.12 + flight * 0.025, now);
      rotorCutoff((1150 + load * 700 + descent * 1800) * doppler, now);
      washLevel(0.022 + load * 0.025, now);
      bladeLevel(0.18 + load * 0.25 + descent * 0.25, now);
      washCutoff((800 + load * 650 + flight * 900) * doppler, now);
      turbineFrequency((2000 + load * 900) * doppler, now);
      turbineLevel(0.055 + load * 0.055, now);
      turbineRate((0.92 + load * 0.16) * doppler, now);
      noiseRate(doppler, now);
    };
  } else if (kind === 'cyclist') {
    const road = loop();
    const tireHighpass = filter('highpass', 80, 0.6);
    const tireFilter = filter('lowpass', 650, 0.65);
    const tireGain = gain();
    road.connect(tireHighpass).connect(tireFilter).connect(tireGain).connect(mix);
    const ratchet = loop(resources.ratchet);
    const ratchetFilter = filter('bandpass', 3500, 0.5);
    const ratchetGain = gain();
    ratchet.connect(ratchetFilter).connect(ratchetGain).connect(mix);
    const chain = loop(resources.chain);
    const chainFilter = filter('bandpass', 2800, 0.5);
    const chainGain = gain();
    chain.connect(chainFilter).connect(chainGain).connect(mix);
    const tireLevel = smoothParameter(tireGain.gain, 0.15);
    const tireFrequency = smoothParameter(tireFilter.frequency, 0.15, 1);
    const ratchetLevel = smoothParameter(ratchetGain.gain, 0.035);
    const ratchetRate = smoothParameter(ratchet.playbackRate, 0.05, 0.001, true);
    const ratchetFrequency = smoothParameter(ratchetFilter.frequency, 0.15, 1);
    const chainLevel = smoothParameter(chainGain.gain, 0.05);
    const chainRate = smoothParameter(chain.playbackRate, 0.05, 0.001, true);
    const chainFrequency = smoothParameter(chainFilter.frequency, 0.15, 1);
    const noiseRate = smoothParameter(road.playbackRate, 0.12, 0.001);
    render = (speed, load, doppler, now) => {
      const movement = Math.min(1.25, speed / 12);
      const rolling = Math.min(1, speed / 2);
      const pedaling = load > 0 ? 1 : 0;
      tireLevel(Math.pow(movement, 1.35) * 0.015, now);
      tireFrequency((250 + Math.min(1, movement) * 400) * doppler, now);
      // Even light pedaling engages the freewheel. Coasting clicks stand out above the quieter loaded chain.
      ratchetLevel(rolling * (1 - pedaling) * 0.26, now);
      ratchetRate(Math.max(0.01, speed * 18 / (2 * Math.PI * 0.35 * 60)) * doppler, now);
      ratchetFrequency(3500 * (0.97 + variation * 0.06) * doppler, now);
      chainLevel(rolling * pedaling * (0.012 + Math.sqrt(load) * 0.025), now);
      // Match the controller's 35 cm wheels and 3.2 wheel revolutions per crank revolution.
      chainRate(Math.max(0.01, speed / (2 * Math.PI * 0.35 * 3.2)) * doppler, now);
      chainFrequency((2500 + load * 600) * doppler, now);
      noiseRate((0.9 + Math.min(1, movement) * 0.2) * doppler, now);
    };
  } else {
    const siren = oscillator(resources.sirenWave, 1125);
    const highpass = filter('highpass', 480, 0.7);
    const hornBody = filter('peaking', 1750, 1.1);
    hornBody.gain.value = 3.5;
    const hornFilter = filter('lowpass', 4200, 0.65);
    const sirenGain = gain();
    siren.connect(highpass).connect(hornBody).connect(hornFilter).connect(sirenGain).connect(mix);
    const sweep = oscillator(resources.sirenSweep, 0.2);
    const sweepDepth = gain();
    sweep.connect(sweepDepth).connect(siren.frequency);
    const envelopeDepth = gain();
    sweep.connect(envelopeDepth).connect(sirenGain.gain);
    const sirenFrequency = smoothParameter(siren.frequency, 0.09, 0.1);
    const sweepFrequency = smoothParameter(sweep.frequency, 0.035, 0.002, true);
    const sweepRange = smoothParameter(sweepDepth.gain, 0.09, 0.1);
    const sirenLevel = smoothParameter(sirenGain.gain, 0.10);
    const envelopeLevel = smoothParameter(envelopeDepth.gain, 0.10);
    const sirenCutoff = smoothParameter(hornFilter.frequency, 0.12, 1);
    const hornFrequency = smoothParameter(hornBody.frequency, 0.12, 1);
    render = (speed, load, doppler, now) => {
      const pitch = (0.98 + variation * 0.04) * doppler;
      sirenFrequency(1125 * pitch, now);
      sweepRange(425 * pitch, now);
      // Hold a long wail, then briefly select yelp. Different cars switch independently; the oscillator
      // keeps its phase through a change, and Doppler shifts both the pitch and the sweep cadence.
      const yelp = (now + variation * 24) % 24 >= 19;
      sweepFrequency((yelp ? 3 : 0.2) * (0.97 + variation * 0.06) * doppler, now);
      sirenLevel(0.09, now);
      envelopeLevel(0.01, now);
      sirenCutoff(4200 * doppler, now);
      hornFrequency(1750 * doppler, now);
    };
  }

  function update({ speed = 0, load = 0, doppler = 1, seed = 0, verticalSpeed = 0 } = {}, now = context.currentTime) {
    if (disposed) return;
    const safeSeed = Number.isFinite(seed) ? seed : 0;
    if (safeSeed !== lastSeed) {
      const hash = Math.sin((safeSeed % 1048576) * 12.9898 + 78.233) * 43758.5453;
      variation = hash - Math.floor(hash);
      lastSeed = safeSeed;
    }
    const time = Math.max(context.currentTime, Number.isFinite(now) ? now : context.currentTime);
    render(
      Number.isFinite(speed) ? Math.min(Math.abs(speed), 100) : 0,
      Number.isFinite(load) ? clamp(load, 0, 1) : 0,
      Number.isFinite(doppler) ? clamp(doppler, 0.5, 2) : 1,
      time,
      Number.isFinite(verticalSpeed) ? clamp(verticalSpeed, -30, 30) : 0
    );
  }

  const startTime = context.currentTime;
  mix.gain.setTargetAtTime(1, startTime, 0.04);
  for (const source of sources) {
    if (source.buffer) source.start(startTime, ((serial * 0.61803398875) % 1) * source.buffer.duration);
    else source.start(startTime);
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const source of sources) source.stop();
    for (const node of nodes) node.disconnect();
  }

  return { update, dispose };
}
