import * as THREE from 'three/webgpu';

// Parts that move by themselves (dogs.js): the legs in walking order, the tail and the head
const PART = { body: 0, legs: [1, 2, 3, 4], tail: 5, head: 6 };

// hip: height of the hips (m); long: from hips to shoulders; chest, waist: radii; leg: radius of a paw; skull, snout
// (m); ears: 'flop' | 'up' | 'fold'; tail: 'curl' | 'out' | 'stub'; fluff: a rougher, wider coat; spots
// coats: [main, second]: the second one is for the snout, the chest and the paws
const BREEDS = {
  labrador: { hip: 0.5, long: 0.5, chest: 0.125, waist: 0.095, leg: 0.032, neck: 0.17, skull: 0.078, snout: 0.1, ears: 'flop', tail: 'out', coats: [[0xd9b37a, 0xecd3a4], [0x2a2624, 0x35302c], [0x6b4128, 0x7d5034]] },
  shepherd: { hip: 0.55, long: 0.55, chest: 0.13, waist: 0.095, leg: 0.032, neck: 0.2, skull: 0.076, snout: 0.13, ears: 'up', tail: 'out', fluff: 0.2, coats: [[0x4a3524, 0xb98a52], [0x2c241e, 0xa87b48]] },
  dachshund: { hip: 0.17, long: 0.46, chest: 0.085, waist: 0.07, leg: 0.022, neck: 0.12, skull: 0.054, snout: 0.095, ears: 'flop', tail: 'out', coats: [[0x7c3f1f, 0x9a5a30], [0x241c1a, 0xa3683a]] },
  poodle: { hip: 0.42, long: 0.36, chest: 0.125, waist: 0.08, leg: 0.034, neck: 0.2, skull: 0.085, snout: 0.09, ears: 'flop', tail: 'pom', fluff: 1, coats: [[0xf0ebe2, 0xfaf6ef], [0x3a3634, 0x4a4543], [0xc89a72, 0xd8b08a]] },
  corgi: { hip: 0.2, long: 0.38, chest: 0.105, waist: 0.09, leg: 0.027, neck: 0.12, skull: 0.068, snout: 0.075, ears: 'up', tail: 'stub', fluff: 0.3, coats: [[0xc67a35, 0xf6efe2]] },
  pug: { hip: 0.22, long: 0.27, chest: 0.095, waist: 0.075, leg: 0.025, neck: 0.09, skull: 0.077, snout: 0.028, ears: 'fold', tail: 'curl', mask: true, coats: [[0xd8b98c, 0xe2c79c], [0x2c2826, 0x35302e]] },
  dalmatian: { hip: 0.55, long: 0.52, chest: 0.12, waist: 0.085, leg: 0.029, neck: 0.2, skull: 0.07, snout: 0.11, ears: 'flop', tail: 'out', spots: true, coats: [[0xf4f1ea, 0xf4f1ea]] },
  terrier: { hip: 0.25, long: 0.27, chest: 0.085, waist: 0.07, leg: 0.024, neck: 0.12, skull: 0.06, snout: 0.075, ears: 'fold', tail: 'up', fluff: 0.55, coats: [[0xf2ece0, 0xb87a44], [0x8d8478, 0xc9c0b2]] }
};

function dogShape(breed) {
  const { hip, long, chest, waist, leg, neck, skull, snout, ears, tail, fluff = 0, mask = false } = breed;
  const position = [], normal = [], joint = [], coat = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), way = new THREE.Vector3();
  // A round body along [x, y, z, half width, half height]; look: [second coat, dark, collar], or a function of (t, angle)
  const tube = (path, { part = 0, pivot = [0, 0, 0], look = [0, 0, 0], n = 8, rough = 0 }) => {
    const rings = path.map(([x, y, z, w, h], i) => {
      const p = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)], ring = [];
      way.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).normalize();
      side.set(1, 0, 0).addScaledVector(way, -way.x).normalize();
      up.crossVectors(way, side);
      for (let k = 0; k <= n; k++) {
        const s = (k % n) / n * Math.PI * 2, bump = 1 + rough * 0.16 * Math.sin(k * 2.7 + i * 4.1);
        const out = side.clone().multiplyScalar(Math.cos(s) * w * bump).addScaledVector(up, Math.sin(s) * h * bump);
        ring.push({ p: new THREE.Vector3(x, y, z).add(out), n: side.clone().multiplyScalar(Math.cos(s) / Math.max(w, 1e-3)).addScaledVector(up, Math.sin(s) / Math.max(h, 1e-3)).normalize(), c: typeof look === 'function' ? look(i / (path.length - 1), out.y / Math.max(h, 1e-3)) : look });
      }
      return ring;
    });
    const put = (v) => { position.push(v.p.x, v.p.y, v.p.z); normal.push(v.n.x, v.n.y, v.n.z); joint.push(part, ...pivot); coat.push(...v.c); };
    const face = (u, v, w) => {
      a.subVectors(v.p, u.p); b.subVectors(w.p, u.p); c.crossVectors(a, b);
      if (c.dot(u.n) + c.dot(v.n) + c.dot(w.n) < 0) { put(u); put(w); put(v); } else { put(u); put(v); put(w); }
    };
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < n; k++) { face(rings[i][k], rings[i][k + 1], rings[i + 1][k + 1]); face(rings[i][k], rings[i + 1][k + 1], rings[i + 1][k]); }
  };
  const back = -long / 2, front = long / 2, wide = 1 + fluff * 0.12;
  const belly = (t, h) => [h < -0.45 ? 0.85 : 0, 0, 0];

  // Body: rump, waist, ribs, chest
  tube([
    [0, hip + waist * 0.35, back - waist * 0.95, 0.004, 0.004], [0, hip + waist * 0.3, back - waist * 0.75, waist * 0.62, waist * 0.66], [0, hip + waist * 0.18, back - waist * 0.1, waist * 0.98, waist * 1.05],
    [0, hip + waist * 0.22, back + long * 0.35, waist * 0.88, waist * 0.92], [0, hip + chest * 0.02, front - long * 0.28, chest * 0.9, chest * 1.06], [0, hip + chest * 0.06, front, chest * 0.88, chest * 1.08],
    [0, hip + chest * 0.25, front + chest * 0.62, chest * 0.58, chest * 0.72], [0, hip + chest * 0.35, front + chest * 0.86, 0.004, 0.004]
  ].map(([x, y, z, w, h]) => [x, y, z, w * wide, h * wide]), { look: belly, n: 10, rough: fluff });

  // Neck, collar and head all turn at the shoulders
  const ny = hip + chest * 0.55, nz = front + chest * 0.25, hy = ny + neck * 0.78, hz = nz + neck * 0.72, turn = { part: PART.head, pivot: [ny, nz, 0] };
  const nw = Math.min(chest * 0.62, skull * 0.95) * wide;
  tube([[0, ny - chest * 0.25, nz - chest * 0.35, chest * 0.66, chest * 0.74], [0, ny + neck * 0.3, nz + neck * 0.26, nw, nw * 1.12], [0, hy, hz, nw * 0.86, nw * 0.95]], { ...turn, look: (t, h) => [h < -0.3 ? 0.7 : 0, 0, 0], rough: fluff });
  tube([[0, ny + neck * 0.34, nz + neck * 0.3, nw * 1.13, nw * 1.25], [0, ny + neck * 0.47, nz + neck * 0.42, nw * 1.1, nw * 1.22]], { ...turn, look: [0, 0, 1], n: 10 });
  const top = hy + skull * 0.42, dark = mask ? 0.85 : 0;
  tube([
    [0, top, hz - skull * 1.02, 0.004, 0.004], [0, top, hz - skull * 0.75, skull * 0.68, skull * 0.68], [0, top, hz - skull * 0.05, skull * 1.02, skull], [0, top - skull * 0.08, hz + skull * 0.6, skull * 0.8, skull * 0.76],
    [0, top - skull * 0.28, hz + skull * 0.95, skull * 0.52, skull * 0.46], [0, top - skull * 0.34, hz + skull * 0.95 + snout * 0.75, skull * 0.4, skull * 0.34], [0, top - skull * 0.34, hz + skull * 0.98 + snout, 0.004, 0.004]
  ], { ...turn, look: (t) => [t > 0.6 ? 0.9 * (1 - dark) : 0, t > 0.6 ? dark : 0, 0], n: 10, rough: fluff * 0.7 });
  const ball = (x, y, z, r, look, more = turn) => tube([[x, y, z - r, 0.001, 0.001], [x, y, z - r * 0.6, r * 0.8, r * 0.8], [x, y, z + r * 0.4, r * 0.9, r * 0.9], [x, y, z + r, 0.001, 0.001]], { ...more, look, n: 6 });
  ball(0, top - skull * 0.14, hz + skull * 0.95 + snout * 0.92, skull * 0.19, [0, 1, 0]);
  for (const s of [-1, 1]) {
    ball(s * skull * 0.5, top + skull * 0.2, hz + skull * 0.68, skull * 0.15, [0, 1, 0]);
    const ex = s * skull * 0.72, ey = top + skull * 0.6, ez = hz - skull * 0.1;
    if (ears === 'up') tube([[ex * 0.85, ey - skull * 0.2, ez, skull * 0.36, skull * 0.16], [ex, ey + skull * 0.45, ez, skull * 0.28, skull * 0.1], [ex * 1.08, ey + skull * 1.15, ez + 0.005, 0.003, 0.003]], { ...turn, n: 6 });
    else if (ears === 'fold') tube([[ex * 0.9, ey - skull * 0.08, ez, skull * 0.26, skull * 0.12], [ex * 1.15, ey + skull * 0.22, ez + skull * 0.12, skull * 0.26, skull * 0.09], [ex * 1.32, ey - skull * 0.12, ez + skull * 0.42, 0.003, 0.003]], { ...turn, look: [0.3, mask ? 0.8 : 0.15, 0], n: 6 });
    else tube([[ex, ey - skull * 0.12, ez, skull * 0.12, skull * 0.3], [ex * 1.42, ey - skull * 0.55, ez + skull * 0.05, skull * 0.13, skull * 0.42], [ex * 1.4, ey - skull * (1.25 + fluff * 0.3), ez + skull * 0.1, skull * 0.08, skull * 0.34], [ex * 1.35, ey - skull * (1.5 + fluff * 0.3), ez + skull * 0.1, 0.003, 0.003]], { ...turn, look: [0, 0.22, 0], n: 6, rough: fluff });
  }

  // Legs, left and right: front, then hind; the hind ones have a hock
  const legs = [[1, front - leg * 0.6, true], [-1, front - leg * 0.6, true], [1, back + leg * 0.2, false], [-1, back + leg * 0.2, false]];
  legs.forEach(([s, z, fore], i) => {
    const x = s * (fore ? chest * 0.58 : waist * 0.66), r = leg * (1 + fluff * 0.45), high = hip + (fore ? 0 : waist * 0.1), knee = high * 0.5, bend = fore ? 0 : hip * 0.13;
    const paws = (t) => [t > 0.62 ? 0.9 : 0, 0, 0];
    tube([[x * 0.8, high, z, r * 1.3, r * 1.9], [x, high * 0.72, z + bend * 0.5, r * 1.35, fore ? r * 1.35 : r * 1.9], [x, knee, z - bend * 0.35, r * 0.95, r], [x, high * 0.28, z - bend * 0.9, r * 0.8, r * 0.85], [x, leg * 1.1, z - bend * 0.45, r * 0.85, r * 0.9], [x, leg * 0.55, z + leg * 0.35, leg * 1.05, leg * 1.2], [x, 0, z + leg * 0.35, leg * 0.95, leg * 1.15], [x, 0, z + leg * 0.35, 0.001, 0.001]], { part: PART.legs[i], pivot: [high, z, knee], look: paws, n: 6, rough: fluff * 0.6 });
  });

  const ty = hip + waist * 0.75, tz = back - waist * 0.62, wag = { part: PART.tail, pivot: [ty, tz, 0], n: 6 }, L = hip * 0.75 + 0.06;
  const tails = {
    out: [[0, 0, 1], [0.05, -0.45, 1.15], [-0.05, -0.85, 0.8], [0.06, -1.1, 0.12]], up: [[0, 0, 1], [0.35, -0.12, 0.95], [0.62, -0.2, 0.7], [0.72, -0.18, 0.1]],
    stub: [[0, 0, 1.1], [0.06, -0.14, 0.9], [0.07, -0.2, 0.1]], curl: [[0, 0, 0.9], [0.25, -0.16, 0.9], [0.42, 0.02, 0.8], [0.3, 0.18, 0.65], [0.18, 0.08, 0.1]], pom: [[0, 0, 0.6], [0.35, -0.12, 0.55], [0.45, -0.15, 1.6], [0.66, -0.2, 2.1], [0.85, -0.24, 0.1]]
  };
  tube(tails[tail].map(([y, z, w]) => [0, ty + y * L, tz + z * L, leg * 0.75 * w * (1 + fluff * 0.5), leg * 0.75 * w * (1 + fluff * 0.5)]), { ...wag, look: (t) => [t > 0.8 ? 0.6 : 0, 0, 0], rough: fluff });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  geometry.setAttribute('joint', new THREE.Float32BufferAttribute(joint, 4));
  geometry.setAttribute('coat', new THREE.Float32BufferAttribute(coat, 3));
  // Where the leash is tied: the front of the collar's top
  geometry.userData = { collar: [ny + neck * 0.42 + nw * 0.9, nz + neck * 0.3], stride: 0.35 + hip * 1.5, reach: front + chest + neck };
  return geometry;
}

export { BREEDS, PART, dogShape };
