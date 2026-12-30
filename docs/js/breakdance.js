import * as THREE from 'three/webgpu';

// The moves of a breakdancer. Places are in m for someone 1.75 m tall: x to their left, y up from the floor, z ahead of
// the spot they dance on; quaternions turn them from standing there. t: beats since the move began
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), PI = Math.PI;
const SIDES = [1, -1];
const turn = (...steps) => { const q = new THREE.Quaternion(), one = new THREE.Quaternion(); for (const [axis, a] of steps) q.multiply(one.setFromAxisAngle(axis, a)); return q; };
const v = (x, y, z) => new THREE.Vector3(x, y, z), none = turn();
const about = (a, x, y, z) => v(x, y, z).applyAxisAngle(Y, a);

function toprock(t) {
  const open = (Math.sin(t * PI) + 1) / 2;
  return {
    p: v(Math.sin(t * PI / 2) * 0.12, 0.92 + Math.abs(Math.sin(t * PI)) * 0.03, 0), q: turn([Y, Math.sin(t * PI) * 0.35], [X, 0.1]), chest: turn([Y, -Math.sin(t * PI) * 0.3]), head: none,
    hands: SIDES.map((s) => v(s * (0.12 + open * 0.5), 1.12 + open * 0.18, 0.36 - open * 0.22)),
    feet: SIDES.map((s, i) => { const kick = Math.max(0, Math.sin(t * PI + i * PI)) ** 1.5; return v(s * 0.13 - s * kick * 0.28 + Math.sin(t * PI / 2) * 0.05, 0.08 + kick * 0.14, 0.02 + kick * 0.4); })
  };
}

// Round on the hands, the legs swinging past
function sixStep(t) {
  const a = -t * PI * 0.62, w = t * PI;
  return {
    p: about(a, 0, 0.33 + Math.sin(w) * 0.03, 0.02), q: turn([Y, a], [Z, Math.sin(w) * 0.25], [X, -0.95]), chest: turn([X, 0.15]), head: turn([X, 0.65]),
    hands: SIDES.map((s, i) => about(a, s * 0.34, 0.05 + Math.max(0, Math.sin(w + i * PI)) * 0.34, -0.5 + Math.max(0, Math.sin(w + i * PI)) * 0.35)),
    feet: SIDES.map((s, i) => { const u = w + i * PI; return about(a, s * 0.2 + Math.cos(u) * 0.34, 0.09 + Math.max(0, Math.sin(u)) * 0.12, 0.5 + Math.sin(u) * 0.24); })
  };
}

// Rolling over the back and shoulders with the legs wide
function windmill(t) {
  const a = -t * PI * 0.9, roll = a, down = (1 - Math.cos(roll)) / 2, q = turn([Y, a], [X, -PI / 2 - 0.12 + down * 0.3], [Y, roll]);
  const p = v(0, 0.2 + down * 0.24, 0), body = (x, y, z) => v(x, y, z).applyQuaternion(q).add(p);
  return {
    p, q, chest: turn([X, 0.3 - down * 0.3]), head: turn([X, 0.4 - down * 0.7]),
    hands: SIDES.map((s) => { const h = body(s * 0.34, 0.24, 0.3); h.y = h.y * (1 - down) + 0.05 * down; return h; }),
    feet: SIDES.map((s, i) => { const f = body(s * 0.56, -0.62, 0.14); f.y = Math.max(0.16 + 0.2 * Math.max(0, Math.sin(roll + i * PI)), f.y); return f; })
  };
}

function headSpin(t) {
  const a = -(t * PI * 1.35 + Math.sin(t * PI) * 0.2), wide = 0.42 + Math.sin(t * PI / 2) * 0.14, low = Math.max(0, 1 - t / 1.2);
  return {
    p: v(0, 0.77, 0), q: turn([Y, a], [X, PI]), chest: none, head: none,
    hands: SIDES.map((s) => about(a, s * (0.38 + (1 - low) * 0.2), 0.05 + (1 - low) * 0.42, -0.2 * low)),
    feet: SIDES.map((s) => about(a, -s * wide, 1.4, s * 0.36))
  };
}

// Held still on both hands and the head
const freeze = (t) => ({
  p: v(0, 0.72 + Math.sin(t * 9) * 0.004, 0.02), q: turn([Y, 0.5], [X, PI - 0.35], [Z, 0.25]), chest: turn([X, 0.2]), head: turn([X, -0.15]),
  hands: [v(0.36, 0.05, 0.02), v(-0.34, 0.05, -0.12)], feet: [v(0.42, 1.22, 0.34), v(-0.24, 1.3, -0.42)]
});

const pose = () => ({
  p: v(0, 0.93, 0), q: turn([Y, 0.25], [X, -0.1]), chest: turn([X, -0.08]), head: turn([X, -0.12]),
  hands: [v(-0.12, 1.24, 0.27), v(0.14, 1.2, 0.3)], feet: [v(0.24, 0.08, 0.06), v(-0.2, 0.08, -0.04)]
});

const SHOW = [[toprock, 8], [sixStep, 8], [windmill, 9], [freeze, 3], [sixStep, 4], [headSpin, 8], [freeze, 3], [toprock, 4], [pose, 5]]; // beats
const LENGTH = SHOW.reduce((sum, [, beats]) => sum + beats, 0), BLEND = 0.75;
const smooth = (u) => u * u * (3 - 2 * u);

// How they are at a beat of the show, one move flowing into the next
function breakdance(beat) {
  let t = ((beat % LENGTH) + LENGTH) % LENGTH, i = 0;
  while (t >= SHOW[i][1]) t -= SHOW[i++][1];
  const now = SHOW[i][0](t);
  if (t >= BLEND) return now;
  const [before, beats] = SHOW[(i + SHOW.length - 1) % SHOW.length], from = before(beats + t), u = smooth(t / BLEND);
  const mix = (a, b) => a.lerp(b, u);
  return { p: mix(from.p, now.p), q: from.q.slerp(now.q, u), chest: from.chest.clone().slerp(now.chest, u), head: from.head.clone().slerp(now.head, u), hands: from.hands.map((h, k) => mix(h, now.hands[k])), feet: from.feet.map((f, k) => mix(f, now.feet[k])) };
}

export { breakdance, LENGTH };
