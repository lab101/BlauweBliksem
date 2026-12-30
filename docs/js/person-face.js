import * as THREE from 'three/webgpu';

// The head up close: its profile (HEAD in pedestrians.js) taken finer, with most columns on the face, and the brows,
// eyes, nose, lips and chin sculpted into it where the shader paints them.
const COLUMNS = 32, FOCUS = 0.62; // how far the columns crowd towards the front
const ROWS = [0, 0.5, 1, 1.5, 2, 2.6, 3.2, 3.7, 4, 4.25, 4.5, 4.75, 5, 5.25, 5.5, 5.75, 6, 6.2, 6.4, 6.65, 6.9, 7.15, 7.35, 7.55, 7.75, 8, 8.4, 9, 9.5, 10];
const near = (v, at, width) => Math.exp(-(((v - at) / width) ** 2));
const both = (a, at, width) => near(a, at, width) + near(a, -at, width);
const ramp = (v, from, to) => Math.max(0, Math.min(1, (v - from) / (to - from)));

// How far the face stands out at angle a from the front and height y (m)
function relief(a, y) {
  const bridge = ramp(y, 1.643, 1.595) * ramp(y, 1.578, 1.589), wide = 0.1 + 0.07 * ramp(y, 1.615, 1.59);
  return bridge * (0.004 + 0.018 * ramp(y, 1.64, 1.594)) * near(a, 0, wide)
    + 0.005 * near(y, 1.5885, 0.006) * both(a, 0.15, 0.08)
    - 0.0075 * near(y, 1.629, 0.013) * both(a, 0.35, 0.19) + 0.0035 * near(y, 1.627, 0.0075) * both(a, 0.35, 0.11)
    + 0.0042 * near(y, 1.648, 0.008) * both(a, 0.3, 0.26) + 0.0045 * near(y, 1.601, 0.017) * both(a, 0.75, 0.28)
    + 0.0052 * near(y, 1.5535, 0.005) * near(a, 0, 0.21) + 0.0058 * near(y, 1.5435, 0.005) * near(a, 0, 0.19)
    - 0.0035 * near(y, 1.533, 0.005) * near(a, 0, 0.22) + 0.0062 * near(y, 1.517, 0.011) * near(a, 0, 0.3)
    - 0.003 * near(y, 1.565, 0.014) * both(a, 0.62, 0.2);
}

function rowAt(table, r) {
  const i = Math.min(table.length - 2, Math.floor(r)), t = r - i, at = (k) => table[Math.max(0, Math.min(table.length - 1, k))];
  return [0, 1, 2, 3, 4].map((k) => {
    const a = at(i - 1)[k], b = at(i)[k], c = at(i + 1)[k], d = at(i + 2)[k];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  });
}

function ring([y, rx, front, back, cz], level) {
  const points = [];
  for (let i = 0; i < COLUMNS; i++) {
    const t = i / COLUMNS * Math.PI * 2 - Math.PI, a = t - FOCUS * Math.sin(t), c = Math.sin(a), s = Math.cos(a);
    const x = -c * rx, z = s * (s >= 0 ? front : back), r = Math.hypot(x, z) || 1, out = relief(a, level);
    points.push(new THREE.Vector3(x + x / r * out, y, cz + z + z / r * out));
  }
  return points;
}

// Rows for BodyBuilder.loft; male and female: HEAD's profiles
function faceRows(male, female, skin) {
  return ROWS.map((r) => {
    const m = rowAt(male, r);
    return { pts: ring(m, m[0]), ptsF: ring(rowAt(female, r), m[0]), skin, axis: null };
  });
}

// An ear, from the head outwards: [x, half height, half width]
const EAR = [[0.068, 0.02, 0.01], [0.08, 0.029, 0.015], [0.0885, 0.032, 0.0175], [0.091, 0.027, 0.0135], [0.088, 0.017, 0.008]];
const EAR_AT = [1.606, -0.01];

export { faceRows, EAR, EAR_AT };
