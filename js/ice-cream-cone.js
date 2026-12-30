import * as THREE from 'three/webgpu';

const WAFFLE = 0xdc9a4a, EDGE = 0xb06d28;
const SPRINKLES = [0xff5d92, 0x7fdcb8, 0xffc93c, 0x66c6ee, 0x8a4fd0];

// Soft ice in a waffle cone, about 1.7 m tall with its point at 0: parts { geometry, tint, gloss }
function swirlCone({ ice = 0xffb3cd, fine = 1 } = {}) {
  const parts = [], add = (geometry, tint, gloss = false) => parts.push({ geometry, tint, gloss }), around = Math.round(24 * fine), radius = (y) => 0.05 + y * 0.36;
  add(new THREE.CylinderGeometry(radius(0.82), 0.03, 0.82, around).translate(0, 0.41, 0), WAFFLE);
  add(new THREE.CylinderGeometry(0.41, 0.36, 0.13, around).translate(0, 0.86, 0), WAFFLE);
  add(new THREE.TorusGeometry(0.4, 0.028, 6, around).rotateX(Math.PI / 2).translate(0, 0.925, 0), EDGE);
  // The waffle's ribs wind round it both ways
  for (const way of [-1, 1]) for (let i = 0; i < 9; i++) {
    const curve = new THREE.CatmullRomCurve3([0, 1, 2, 3, 4].map((k) => { const y = 0.06 + k * 0.185, a = i / 9 * Math.PI * 2 + way * k * 0.32, r = radius(y) - 0.004; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); }));
    add(new THREE.TubeGeometry(curve, 8, 0.013, 5), EDGE);
  }
  // One rope of ice that winds up to its tip
  const turns = 4.1, points = [], count = Math.round(70 * fine);
  for (let i = 0; i <= count; i++) { const t = i / count, a = t * turns * Math.PI * 2, r = 0.27 * (1 - t) ** 0.8; points.push(new THREE.Vector3(Math.cos(a) * r, 0.98 + t * 0.62, Math.sin(a) * r)); }
  const way = new THREE.CatmullRomCurve3(points), rope = new THREE.TubeGeometry(way, count, 1, 10), p = rope.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i <= count; i++) {
    const t = i / count, thick = 0.15 * (1 - t) ** 0.75 + 0.012, middle = way.getPointAt(t);
    for (let k = i * 11; k < i * 11 + 11; k++) { v.fromBufferAttribute(p, k).sub(middle).multiplyScalar(thick).add(middle); p.setXYZ(k, v.x, v.y, v.z); }
  }
  rope.computeVertexNormals();
  add(rope, ice, true);
  add(new THREE.SphereGeometry(0.3, around, 12).scale(1, 0.5, 1).translate(0, 0.98, 0), ice, true);
  // Sprinkles, a chocolate stick, a cherry
  for (let i = 0; i < Math.round(34 * fine); i++) {
    const t = 0.02 + (i * 0.618 % 1) * 0.72, a = i * 2.4, r = 0.27 * (1 - t) ** 0.8 + 0.15 * (1 - t) ** 0.75 - 0.006;
    add(new THREE.CapsuleGeometry(0.011, 0.045, 2, 5).rotateZ(i * 1.3).rotateY(-a).translate(Math.cos(a) * r, 0.99 + t * 0.62, Math.sin(a) * r), SPRINKLES[i % 5], true);
  }
  add(new THREE.CylinderGeometry(0.035, 0.035, 0.62, 10).rotateZ(-0.5).translate(0.3, 1.36, 0.04), 0x5a2f1a, true);
  add(new THREE.SphereGeometry(0.085, 16, 12).translate(0, 1.66, 0), 0xd7142f, true);
  add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 1.73, 0], [0.03, 1.82, 0], [0.1, 1.88, 0]].map((v) => new THREE.Vector3(...v))), 6, 0.009, 5), 0x4c7a2c);
  return parts;
}

export { swirlCone };
