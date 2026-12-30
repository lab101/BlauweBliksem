import * as THREE from 'three/webgpu';

// Smooth curve through [position, value] pairs, sorted by position.
function profile(keys) {
  const slope = (i) => {
    const a = keys[Math.max(0, i - 1)];
    const b = keys[Math.min(keys.length - 1, i + 1)];
    return (b[1] - a[1]) / (b[0] - a[0]);
  };
  return (at) => {
    if (at <= keys[0][0]) return keys[0][1];
    if (at >= keys.at(-1)[0]) return keys.at(-1)[1];
    const i = keys.findIndex(([p]) => p > at) - 1;
    const [p0, v0] = keys[i];
    const [p1, v1] = keys[i + 1];
    const d = p1 - p0;
    const t = (at - p0) / d;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * d * slope(i) + (3 * t2 - 2 * t3) * v1 + (t3 - t2) * d * slope(i + 1);
  };
}

function sectionCurve(points, samples) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
  return curve.getSpacedPoints(samples);
}

// Skins a list of sections. `part(u, v)` picks the part number of each patch.
function loft(sections, parts = 1, part = () => 0) {
  const width = sections[0].length;
  const positions = sections.flatMap((section) => section.flatMap((p) => [p.x, p.y, p.z]));
  const lists = Array.from({ length: parts }, () => []);
  for (let i = 0; i < sections.length - 1; i++) {
    for (let k = 0; k < width - 1; k++) {
      const a = i * width + k;
      const b = a + width;
      lists[part((i + 0.5) / (sections.length - 1), (k + 0.5) / (width - 1))].push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const whole = new THREE.BufferGeometry();
  const position = new THREE.Float32BufferAttribute(positions, 3);
  whole.setAttribute('position', position);
  whole.setIndex(lists.flat());
  whole.computeVertexNormals();
  return lists.map((index) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setAttribute('normal', whole.attributes.normal);
    geometry.setIndex(index);
    return geometry;
  });
}

export { profile, sectionCurve, loft };
