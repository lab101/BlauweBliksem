const LOUD = 0.075, NEAR = 26; // m

// One wailing siren for the whole police force, as loud as the nearest car is close
function createPoliceSiren(audio) {
  let siren = null;

  function start(context, mix) {
    const tone = context.createOscillator(), sweep = context.createOscillator(), depth = context.createGain();
    const filter = context.createBiquadFilter(), gain = context.createGain();
    tone.type = 'sawtooth';
    tone.frequency.value = 940;
    sweep.type = 'triangle';
    sweep.frequency.value = 0.42;
    depth.gain.value = 330;
    filter.type = 'lowpass';
    filter.frequency.value = 2100;
    gain.gain.value = 0;
    sweep.connect(depth).connect(tone.frequency);
    tone.connect(filter).connect(gain).connect(mix);
    tone.start();
    sweep.start();
    siren = { context, tone, sweep, gain, quiet: 0 };
  }

  function stop() {
    siren.tone.stop();
    siren.sweep.stop();
    siren.gain.disconnect();
    siren = null;
  }

  // far: m to the nearest siren, Infinity for none
  return function update(dt, far, stars) {
    const { context, mix } = audio;
    const heard = far < 220 && audio.enabled && context?.state === 'running' && mix;
    if (heard && !siren) start(context, mix);
    if (!siren) return;
    const level = heard ? LOUD / (1 + (far / NEAR) ** 1.4) : 0;
    siren.gain.gain.setTargetAtTime(level, siren.context.currentTime, 0.15);
    siren.sweep.frequency.setTargetAtTime(stars > 3 && far < 40 ? 2.6 : 0.42, siren.context.currentTime, 0.3);
    siren.quiet = heard ? 0 : siren.quiet + dt;
    if (siren.quiet > 1) stop();
  };
}

export { createPoliceSiren };
