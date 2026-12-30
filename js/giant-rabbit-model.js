import * as THREE from 'three/webgpu';
import { ball, bolt, createJoints, fluff as fluffy, tint } from './creature-fluff.js';
import { legPose } from './creature-gait.js';

const FUR = 0x2f7bff, DEEP = 0x1648c0, LIGHT = 0x7db4ff, BELLY = 0xd9ecff, PINK = 0xff9fc4, DARK = 0x0a0f1e, WHITE = 0xffffff;
const THIGH = 2.7, SHIN = 2.6, FOOT = 0.75, STANCE = 2;

const fluff = (at, size, options) => fluffy(at, size, { color: () => FUR, ...options });
const mix = (a, b, t) => a + (b - a) * t;
const GAIT = { thigh: THIGH, shin: SHIN, swing: 0.52, rest: 0.12, lift: 0.85 };
const bellyColor = (x, y, z) => (z > 0.35 && (x / 0.72) ** 2 + ((y + 0.12) / 0.82) ** 2 < 1 ? BELLY : FUR);
const mixed = (x, y) => (y < -0.45 ? LIGHT : FUR);

// A giant fluffy blue rabbit, some 24 m tall with its ears, facing +z with its feet at the origin
function createGiantRabbitModel() {
  const joint = createJoints();
  const root = new THREE.Group();
  root.name = 'GiantRabbit';
  const body = joint(root, [0, 5.6, 0]);
  const torso = joint(body, [0, 0, 0], [
    ...fluff([0, 3.6, 0], [3.9, 4.7, 3.4], { color: bellyColor }),
    ...fluff([0, 0.9, -3.5], [1.4, 1.4, 1.4], { density: 7, length: 0.9, color: () => WHITE }),
    bolt(3.6, 0, 4, 3.25, -0.08)
  ]);
  const head = joint(torso, [0, 7.7, 0.4], [
    ...fluff([0, 2.3, 0], [3, 2.7, 2.7], { density: 6, length: 0.6 }),
    ...fluff([-0.85, 1.35, 2.15], [1.15, 0.95, 0.9], { density: 9, length: 0.35, color: () => BELLY }),
    ...fluff([0.85, 1.35, 2.15], [1.15, 0.95, 0.9], { density: 9, length: 0.35, color: () => BELLY }),
    ball(PINK, [0, 2.05, 3.1], [0.42, 0.3, 0.3]),
    tint(new THREE.BoxGeometry(0.95, 0.75, 0.25).translate(0, 0.35, 2.75), WHITE),
    tint(new THREE.BoxGeometry(0.05, 0.75, 0.28).translate(0, 0.35, 2.76), DEEP),
    ...[-1, 1].flatMap((side) => [
      ball(DARK, [side * 1.35, 2.95, 2.45], [0.5, 0.68, 0.4]),
      ball(WHITE, [side * 1.2, 3.2, 2.82], [0.17, 0.2, 0.1])
    ])
  ]);
  const ears = [-1, 1].map((side) => {
    const inner = (y, long) => ball(PINK, [0, y, 0.5], [0.55, long, 0.28]);
    const lower = joint(head, [side * 1.35, 4.3, -0.2], [...fluff([0, 1.6, 0], [0.98, 2, 0.55], { density: 8, length: 0.45 }), inner(1.7, 1.6)]);
    const tip = joint(lower, [0, 3.1, 0], [...fluff([0, 1.3, 0], [0.88, 1.8, 0.5], { density: 8, length: 0.45, color: (x, y) => (y > 0.3 ? LIGHT : FUR) }), inner(1.1, 1.3)]);
    return { side, lower, tip };
  });
  const arms = [-1, 1].map((side) => {
    const upper = joint(torso, [side * 3.5, 6.1, 0.3], fluff([0, -1.4, 0], [1.05, 1.9, 1.05]));
    const lower = joint(upper, [0, -2.8, 0], [...fluff([0, -1.1, 0], [0.95, 1.6, 0.95]), ...fluff([0, -2.6, 0], [1.1, 0.95, 1.1], { density: 7, length: 0.5, color: () => BELLY })]);
    return { side, upper, lower };
  });
  const legs = [-1, 1].map((side) => {
    const upper = joint(body, [side * STANCE, 0, 0], fluff([0, -1, 0], [1.6, 2.2, 1.7]));
    const lower = joint(upper, [0, -THIGH, 0], fluff([0, -1.1, 0], [1.2, 1.8, 1.2], { color: mixed }));
    const foot = joint(lower, [0, -SHIN, 0], fluff([0, 0, 1.1], [1.4, FOOT, 2.6], { length: 0.45, density: 7, color: () => BELLY }));
    return { side, upper, lower, foot };
  });

  // phase: of the walk; flinch, aim: 0 to 1, hit by a donut and about to throw; air: 0 to 1, off the ground
  function pose({ phase, flinch, aim, air }) {
    const poses = legs.map((leg, i) => legPose(phase + i * Math.PI, GAIT));
    const height = Math.max(poses[0].down, poses[1].down) + FOOT;
    const sway = Math.sin(phase);
    body.position.y = height;
    body.rotation.z = Math.cos(phase) * 0.045;
    torso.rotation.set(0.05 - flinch * 0.12 - aim * 0.16, -sway * 0.12 * (1 - aim), 0);
    head.rotation.set(-flinch * 0.2 + aim * 0.2, sway * 0.1 * (1 - aim), Math.sin(phase * 0.5) * 0.07);
    legs.forEach((leg, i) => {
      const { hip, knee } = poses[i];
      leg.upper.rotation.x = -hip * (1 - air) - air * 0.7;
      leg.lower.rotation.x = mix(knee, 1.3, air);
      leg.foot.rotation.x = (hip - knee) * 0.8 * (1 - air);
    });
    ears.forEach(({ side, lower, tip }) => {
      const bob = Math.abs(sway) * 0.14;
      lower.rotation.set(-0.12 - bob - flinch * 0.35 + air * 0.2, 0, side * -(0.12 + bob * 0.5));
      tip.rotation.set(side > 0 ? 1.5 + bob * 2 - air : -0.1 - bob, 0, side * -0.1);
    });
    arms.forEach(({ side, upper, lower }, i) => {
      const raised = Math.max(aim, air * 0.8);
      upper.rotation.set(mix(Math.sin(phase + i * Math.PI) * 0.45 - flinch * 0.6, -2.75, raised), 0, side * mix(0.3 + flinch * 0.3, 0.12, raised));
      lower.rotation.x = mix(-0.45 - flinch * 0.3, -0.35, raised);
    });
    return legs.map(({ side }, i) => ({ across: side * STANCE, along: poses[i].ahead + 0.6, up: height - poses[i].down - FOOT }));
  }

  return { root, pose };
}

export { createGiantRabbitModel };
