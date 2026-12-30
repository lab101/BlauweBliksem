import * as THREE from 'three/webgpu';
import { ball, bolt, createJoints, fluff, tint } from './creature-fluff.js';
import { legPose } from './creature-gait.js';

const ROSE = 0xff5fa2, PALE = 0xffb3d3, CREAM = 0xfff1e2, SUN = 0xffc531, FLAME = 0xff5a36, LEG = 0xff8a5c, DARK = 0x231722, WHITE = 0xffffff;
const THIGH = 2.3, SHIN = 2.5, FOOT = 0.22, STANCE = 0.85;
const GAIT = { thigh: THIGH, shin: SHIN, swing: 0.5, rest: -0.14, lift: -1.05 };

const mix = (a, b, t) => a + (b - a) * t;
const plumage = (options) => ({ density: 11, length: 0.42, color: () => ROSE, ...options });
const bodyColor = (x, y, z) => (y < -0.3 && z > -0.3 ? CREAM : y > 0.55 ? PALE : ROSE);

// A pointed feather from the origin along +y, leaning back
function feather(length, width, hex) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width, length * 0.3, width * 1.1, length * 0.75, 0, length);
  shape.bezierCurveTo(-width * 1.1, length * 0.75, -width, length * 0.3, 0, 0);
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 1 });
  const { position } = geometry.attributes;
  for (let i = 0; i < position.count; i++) position.setZ(i, position.getZ(i) - (position.getY(i) / length) ** 2 * length * 0.3);
  geometry.computeVertexNormals();
  return tint(geometry, hex);
}

const limb = (length, top, bottom, hex) => tint(new THREE.CylinderGeometry(top, bottom, length, 10).translate(0, -length / 2, 0), hex);

function toes() {
  const parts = [ball(LEG, [0, 0, 0], [0.26, 0.24, 0.26])];
  for (const angle of [-0.55, 0, 0.55, Math.PI]) {
    const long = angle === Math.PI ? 0.6 : 1.35;
    parts.push(tint(new THREE.ConeGeometry(0.17, long, 8).rotateX(Math.PI / 2).translate(0, -0.08, long / 2).rotateY(angle), LEG));
  }
  const web = new THREE.Shape([[0, 0], [-0.62, 1], [0, 1.15], [0.62, 1]].map(([x, y]) => new THREE.Vector2(x, y)));
  parts.push(tint(new THREE.ExtrudeGeometry(web, { depth: 0.05, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, -0.08, 0), PALE));
  return parts;
}

// Half chicken, half flamingo, some 12 m tall: stilt legs and a long neck under a comb of lightning bolts. Faces +z.
function createChickenFlamingoModel() {
  const joint = createJoints();
  const root = new THREE.Group();
  root.name = 'ChickenFlamingo';
  const body = joint(root, [0, 4.9, 0]);
  const torso = joint(body, [0, 0, 0], [
    ...fluff([0, 1.35, -0.1], [1.75, 1.6, 2.2], plumage({ color: bodyColor, length: 0.5 })),
    ...fluff([0, 1.75, 1.35], [1.15, 1.25, 1.05], plumage({ color: (x, y, z) => (z > 0.4 ? CREAM : ROSE) }))
  ]);
  const tail = joint(torso, [0, 2, -1.8], [
    ...[-2, -1, 0, 1, 2].map((i) => feather(3.1 - Math.abs(i) * 0.35, 0.42, i % 2 ? SUN : FLAME).rotateX(-0.75).rotateZ(-i * 0.36)),
    ...[-1.5, -0.5, 0.5, 1.5].map((i) => feather(2.1, 0.36, ROSE).rotateX(-0.95).rotateZ(-i * 0.4).translate(0, -0.1, -0.1)),
    ...fluff([0, 0, 0.1], [0.75, 0.6, 0.6], plumage())
  ]);
  const curve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.8, 0.75], [0, 1.9, 0.75], [0, 2.9, 0.15], [0, 3.8, 0.2]].map((p) => new THREE.Vector3(...p)));
  const neck = joint(torso, [0, 2.1, 1.5], Array.from({ length: 9 }, (_, i) => {
    const t = i / 8, r = mix(0.78, 0.5, t);
    return fluff(curve.getPoint(t).toArray(), [r, r * 1.05, r], plumage({ length: 0.3, density: 15, color: () => (t > 0.72 ? CREAM : t > 0.45 ? PALE : ROSE) }));
  }).flat());
  const head = joint(neck, [0, 4, 0.3], [
    ...fluff([0, 0.35, 0], [0.95, 0.9, 1], plumage({ length: 0.28, density: 16, color: () => CREAM })),
    // A chicken's comb, made of bolts
    ...[[0.85, 1.35, 0.5], [1.15, 1.6, -0.1], [0.85, 1.35, -0.7]].map(([size, y, z]) => bolt(size * 1.35, 0, 0, 0, 0, FLAME).rotateY(Math.PI / 2).translate(-0.15, y, z)),
    // A flamingo's bent beak
    tint(new THREE.ConeGeometry(0.42, 1.2, 14).scale(1, 1, 0.85).rotateX(Math.PI / 2 + 0.2).translate(0, 0.2, 1.4), SUN),
    tint(new THREE.ConeGeometry(0.27, 0.95, 12).rotateX(Math.PI - 0.45).translate(0, -0.25, 1.88), DARK),
    ...[-1, 1].flatMap((side) => [
      ball(FLAME, [side * 0.22, -0.55, 0.95], [0.2, 0.42, 0.18]),
      ball(WHITE, [side * 0.62, 0.62, 0.72], [0.36, 0.42, 0.3]),
      ball(DARK, [side * 0.68, 0.6, 0.96], [0.17, 0.23, 0.13]),
      ball(ROSE, [side * 0.63, 0.93, 0.76], [0.4, 0.16, 0.33])
    ])
  ]);
  const wings = [-1, 1].map((side) => ({
    side,
    wing: joint(torso, [side * 1.55, 2, 0.35], [
      ...fluff([side * 0.12, -0.55, -0.35], [0.4, 0.95, 1.15], plumage({ length: 0.36 })),
      ...[0, 1, 2, 3].map((i) => feather(1.7 - i * 0.12, 0.33, i % 2 ? PALE : ROSE).rotateX(Math.PI + 0.75 + i * 0.27).translate(side * 0.3, -0.45, -0.45))
    ])
  }));
  const legs = [-1, 1].map((side) => {
    const upper = joint(body, [side * STANCE, 0.2, 0], [...fluff([0, -0.35, 0], [0.62, 0.95, 0.7], plumage()), limb(THIGH + 0.2, 0.24, 0.2, LEG)]);
    const lower = joint(upper, [0, -THIGH - 0.2, 0], [ball(LEG, [0, 0, 0], [0.34, 0.34, 0.34]), limb(SHIN, 0.19, 0.17, LEG)]);
    const foot = joint(lower, [0, -SHIN, 0], toes());
    return { side, upper, lower, foot };
  });

  function pose({ phase, flinch, aim, air }) {
    const poses = legs.map((leg, i) => legPose(phase + i * Math.PI, GAIT));
    const height = Math.max(poses[0].down, poses[1].down) + FOOT;
    const sway = Math.sin(phase), nod = Math.sin(phase * 2);
    body.position.y = height;
    body.rotation.z = Math.cos(phase) * 0.07;
    torso.rotation.set(-aim * 0.22 - flinch * 0.12, -sway * 0.08, 0);
    tail.rotation.set(-aim * 0.35, sway * 0.12, 0);
    // The neck pecks along with every step, and draws back before a shot
    neck.rotation.set(nod * 0.13 - aim * 0.5 - flinch * 0.25, sway * 0.06, 0);
    head.rotation.set(-nod * 0.13 + aim * 0.65 + flinch * 0.2, 0, Math.sin(phase * 0.5) * 0.12);
    wings.forEach(({ side, wing }) => {
      const flap = Math.max(aim, flinch * 0.6, air) * (0.95 + Math.sin(phase * 3 + air * 20) * 0.25);
      wing.rotation.set(0, 0, side * (0.08 + Math.abs(sway) * 0.1 + flap * 1.25));
    });
    legs.forEach((leg, i) => {
      const { hip, knee } = poses[i];
      leg.upper.rotation.x = mix(-hip, -0.5, air);
      leg.lower.rotation.x = mix(knee, -0.9, air);
      leg.foot.rotation.x = (hip - knee) * (1 - air * 0.5);
    });
    return legs.map(({ side }, i) => ({ across: side * STANCE, along: poses[i].ahead + 0.3, up: height - poses[i].down - FOOT }));
  }

  return { root, pose };
}

export { createChickenFlamingoModel };
