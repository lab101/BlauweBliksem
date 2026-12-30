import * as THREE from 'three/webgpu';
import { ball, createJoints, noise, tint } from './creature-fluff.js';

const TEAL = 0x0fae9d, DEEP = 0x0b5fa8, VIOLET = 0x7a35d8, PINK = 0xff3f8e, ORANGE = 0xff8a1c, SUN = 0xffd23a, LIME = 0xa8e23c, DARK = 0x1a1626, WHITE = 0xffffff, LEG = 0x3a4a66;
const INNER = 1.75, OUTER = 2.15; // m, the two halves of a wing

const mix = (a, b, t) => a + (b - a) * t;

// A flat feather from the origin along -z, bending down towards its tip
function feather(length, width, hex, tip = hex) {
  const shape = new THREE.Shape();
  shape.moveTo(-width * 0.25, 0);
  shape.bezierCurveTo(-width * 0.7, length * 0.4, -width * 0.6, length * 0.9, 0, length);
  shape.bezierCurveTo(width * 0.6, length * 0.9, width * 0.7, length * 0.4, width * 0.25, 0);
  const geometry = tint(new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelEnabled: false, curveSegments: 7 }).rotateX(-Math.PI / 2), hex);
  const { position, color } = geometry.attributes, end = new THREE.Color(tip), own = new THREE.Color(hex), shade = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const t = -position.getZ(i) / length;
    shade.copy(own).lerp(end, THREE.MathUtils.smoothstep(t, 0.45, 0.8)).multiplyScalar(0.86 + 0.14 * t).toArray(color.array, i * 3);
    position.setY(i, position.getY(i) - t * t * length * 0.09);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// Rounded body parts, painted by where they are
function form(center, radii, paint, detail = 28) {
  const geometry = tint(new THREE.SphereGeometry(1, detail, detail * 0.7), WHITE), { position, color } = geometry.attributes, shade = new THREE.Color();
  for (let i = 0; i < position.count; i++) shade.set(paint(position.getX(i), position.getY(i), position.getZ(i))).toArray(color.array, i * 3);
  return geometry.scale(...radii).translate(...center);
}

// Tubes that get thinner: crest curls, tail streamers, toes
function curl(points, thick, hex, tip = hex) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const steps = 20, geometry = tint(new THREE.TubeGeometry(curve, steps, 1, 7), hex), { position, color } = geometry.attributes;
  const own = new THREE.Color(hex), end = new THREE.Color(tip), shade = new THREE.Color(), at = new THREE.Vector3(), middle = new THREE.Vector3();
  const middles = Array.from({ length: steps + 1 }, (_, i) => curve.getPointAt(i / steps));
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    let t = 0, least = Infinity;
    middles.forEach((m, k) => { const far = Math.abs(m.distanceTo(at) - 1); if (far < least) [least, t] = [far, k / steps]; });
    middle.copy(middles[Math.round(t * steps)]);
    at.sub(middle).normalize().multiplyScalar(mix(thick, thick * 0.3, t)).add(middle);
    position.setXYZ(i, at.x, at.y, at.z);
    shade.copy(own).lerp(end, t).toArray(color.array, i * 3);
  }
  geometry.computeVertexNormals();
  return geometry;
}

function beak(top) {
  const shape = top
    ? [[0, 0.3], [0.5, 0.42], [1.05, 0.28], [1.5, -0.12], [1.52, -0.3], [1.1, -0.1], [0.5, 0], [0, 0]]
    : [[0, 0], [0.5, 0], [1.08, -0.1], [1.2, -0.18], [0.8, -0.27], [0.3, -0.25], [0, -0.2]];
  const outline = new THREE.Shape(new THREE.SplineCurve(shape.map(([z, y]) => new THREE.Vector2(z, y))).getPoints(36));
  const geometry = tint(new THREE.ExtrudeGeometry(outline, { depth: 0.16, bevelThickness: 0.1, bevelSize: 0.05, bevelSegments: 4, steps: 1 }).rotateY(-Math.PI / 2).translate(0.08, 0, 0), ORANGE);
  const { position, color } = geometry.attributes, shade = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const z = position.getZ(i);
    shade.set(z > 1.12 ? DARK : z > 0.95 ? PINK : z > 0.62 ? ORANGE : z > 0.45 ? LIME : SUN).toArray(color.array, i * 3);
  }
  return geometry;
}

const plumage = (x, y, z) => (z > 0.45 && y < 0.35 ? SUN : y < -0.35 ? ORANGE : y > 0.55 ? DEEP : TEAL);

// A big fantasy bird of the jungle, some 7 m from wing tip to wing tip: striped beak, curled crest and two long tail streamers. Faces +z.
function createBirdModel() {
  const joint = createJoints();
  const root = new THREE.Group();
  root.name = 'ExoticBird';
  root.rotation.order = 'YXZ';
  const body = joint(root, [0, 0, 0], [
    form([0, 0, 0], [0.62, 0.62, 1.35], plumage),
    form([0, 0.18, 0.95], [0.5, 0.52, 0.62], (x, y, z) => (z > 0.2 && y < 0.2 ? SUN : TEAL)),
    ...Array.from({ length: 9 }, (_, i) => feather(0.75, 0.34, i % 2 ? DEEP : TEAL, VIOLET).rotateX(0.12).translate((i % 3 - 1) * 0.3, 0.52 - Math.abs(i % 3 - 1) * 0.12, 0.35 - Math.floor(i / 3) * 0.42))
  ]);
  const tail = joint(body, [0, 0.12, -1.15], [
    ...[-2, -1, 0, 1, 2].map((i) => feather(1.7 - Math.abs(i) * 0.15, 0.42, i % 2 ? DEEP : VIOLET, i % 2 ? TEAL : PINK).rotateY(i * 0.2).translate(0, -Math.abs(i) * 0.03, 0)),
    ...[-1, 1].flatMap((side) => [
      curl([[side * 0.1, 0, -0.2], [side * 0.45, 0.05, -1.6], [side * 0.5, -0.2, -3], [side * 1, -0.1, -3.9], [side * 1.3, 0.25, -3.7]], 0.05, PINK, SUN),
      form([side * 1.3, 0.28, -3.68], [0.26, 0.07, 0.3], (x, y, z) => (Math.hypot(x, z) < 0.45 ? DEEP : SUN), 14)
    ])
  ]);
  const head = joint(body, [0, 0.52, 1.35], [
    form([0, 0.2, 0.12], [0.44, 0.46, 0.5], (x, y, z) => (y < -0.1 && z > 0 ? SUN : y > 0.5 ? VIOLET : TEAL)),
    beak(true).translate(0, 0.12, 0.42),
    ...[-1, 0, 1].map((i) => curl([[i * 0.12, 0.55, 0.1], [i * 0.22, 1.05, -0.05], [i * 0.34, 1.35, -0.5], [i * 0.38, 1.2, -0.86], [i * 0.36, 0.98, -0.74]], 0.07, i ? PINK : ORANGE, SUN)),
    ...[-1, 1].flatMap((side) => [
      ball(WHITE, [side * 0.34, 0.34, 0.36], [0.16, 0.2, 0.18]),
      ball(DARK, [side * 0.43, 0.35, 0.44], [0.075, 0.11, 0.09]),
      ball(WHITE, [side * 0.475, 0.4, 0.48], [0.025, 0.035, 0.03])
    ])
  ]);
  const jaw = joint(head, [0, 0.12, 0.42], [beak(false)]);

  // Feathers hang from the arm of the wing, which points sideways
  const wings = [-1, 1].map((side) => {
    const arm = (long, thick) => form([side * long / 2, 0, 0.06], [long / 2 + 0.08, thick, 0.24], (x, y) => (y > 0.2 ? TEAL : LIME), 16);
    const row = (long, count, length, colors, lean) => Array.from({ length: count }, (_, i) => {
      const t = (i + 0.5) / count;
      return feather(length(t) * (0.96 + noise(i) * 0.08), long / count * 2.1, ...colors(i, t)).rotateY(-side * lean(t)).translate(side * long * t, -0.03 - (i % 2) * 0.02, 0);
    });
    const inner = joint(body, [side * 0.42, 0.32, 0.55], [
      arm(INNER, 0.13),
      ...row(INNER, 7, () => 1.45, (i) => [i % 2 ? DEEP : TEAL, VIOLET], () => 0),
      ...row(INNER, 6, () => 0.75, () => [LIME, SUN], () => 0).map((g) => g.translate(0, 0.06, 0.02))
    ]);
    const outer = joint(inner, [side * INNER, 0, 0], [
      arm(OUTER * 0.55, 0.09),
      ...row(OUTER * 0.72, 9, (t) => 1.5 + t * 0.65, (i) => [i % 2 ? VIOLET : DEEP, PINK], (t) => t * t * 1.25),
      ...row(OUTER * 0.6, 5, () => 0.7, () => [LIME, SUN], (t) => t * 0.7).map((g) => g.translate(0, 0.05, 0.02))
    ]);
    return { side, inner, outer };
  });
  const legs = [-1, 1].map((side) => joint(body, [side * 0.26, -0.45, -0.1], [
    form([0, -0.08, 0], [0.18, 0.26, 0.2], () => ORANGE, 12),
    tint(new THREE.CylinderGeometry(0.055, 0.05, 0.5, 8).translate(0, -0.42, 0), LEG),
    ...[-0.5, 0, 0.5, Math.PI].map((angle) => tint(new THREE.ConeGeometry(0.05, 0.4, 6).rotateX(Math.PI / 2).translate(0, -0.66, 0.18).rotateY(angle), LEG))
  ]));

  // beat: phase of the wings; flap, fold, glance, call: 0..1; dip: the tail and head bob of a bird that sits
  function pose({ beat, flap, fold, glance, tilt, call, time }) {
    const stroke = Math.sin(beat), late = Math.sin(beat - 0.9);
    body.position.y = -stroke * 0.16 * flap;
    body.rotation.x = -fold * 0.62;
    tail.rotation.set(fold * 0.75 + late * 0.1 * flap, Math.sin(time * 1.3) * 0.08, 0);
    head.rotation.set(fold * 0.55 + stroke * 0.08 * flap - call * 0.3, glance, tilt);
    jaw.rotation.x = call * 0.5;
    for (const { side, inner, outer } of wings) {
      const up = (0.12 + stroke * 0.72) * flap + (1 - flap) * 0.1;
      inner.rotation.set(0, side * fold * 1.42, side * mix(up, -0.42, fold), 'ZYX');
      outer.rotation.set(0, side * mix((0.12 - late * 0.12) * flap, 0.16, fold), side * mix(late * 0.62 * flap - 0.06, 0, fold));
      outer.scale.setScalar(mix(1, 0.72, fold));
    }
    for (const leg of legs) leg.rotation.x = mix(1.25, 0.62, fold);
  }

  return { root, pose };
}

const STAND = 1.02; // m from the soles to the middle of the body when it sits

export { createBirdModel, STAND };
