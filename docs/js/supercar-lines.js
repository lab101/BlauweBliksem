import { profile } from './sports-car-loft.js';

const NOSE = 2.34, TAIL = -2.28;
const AXLE = 1.33, WHEEL_RADIUS = 0.35, ARCH = WHEEL_RADIUS + 0.05;
const INTAKE = [-0.5, -0.56]; // z where the side opens into the intake

const halfWidth = profile([[-2.28, 0.95], [-1.9, 1.01], [-1.33, 1.045], [-1, 1.02], [-0.5, 0.965], [0.2, 0.94], [0.8, 0.955], [1.33, 0.985], [1.9, 0.93], [2.2, 0.8], [2.34, 0.62]]);
const deck = profile([[-2.28, 0.89], [-1.9, 0.915], [-1.2, 0.895], [-0.3, 0.84], [0.5, 0.78], [1.15, 0.7], [1.6, 0.605], [2.1, 0.475], [2.34, 0.395]]);
const fender = profile([[-2.28, 0.885], [-1.8, 0.925], [-1.33, 0.93], [-1, 0.895], [-0.5, 0.82], [0.2, 0.765], [0.8, 0.76], [1.33, 0.785], [1.7, 0.69], [2.1, 0.525], [2.34, 0.41]]);
const shoulder = profile([[-2.28, 0.75], [-1.33, 0.74], [-0.5, 0.68], [0.5, 0.615], [1.33, 0.59], [2, 0.455], [2.34, 0.345]]);
const floor = profile([[-2.28, 0.32], [-1.7, 0.16], [1.9, 0.15], [2.34, 0.19]]);

// How far the side is pressed in on its way to the intake
const pressed = (z) => (z <= INTAKE[1] || z >= 0.85 ? 0 : z < INTAKE[0] ? (0.2 * (z - INTAKE[1])) / (INTAKE[0] - INTAKE[1]) : 0.2 * ((0.85 - z) / (0.85 - INTAKE[0])) ** 1.4);

// The creases on one side of the body at z, from under the floor to the middle of the deck
function bodyLines(z) {
  const w = halfWidth(z), low = floor(z), high = shoulder(z), top = deck(z), press = pressed(z);
  return [
    [0, low], [w * 0.84, low], [w * 0.965, low + 0.085], [w * 0.95 - press, low + (high - low) * 0.5], [w - press * 0.12, high],
    [w * 0.81, fender(z)], [w * 0.46, top + 0.012], [0, top]
  ];
}

const roof = profile([[-1.95, 0.9], [-1.4, 1.0], [-0.85, 1.085], [-0.3, 1.128], [0.15, 1.11], [0.7, 0.915], [1.28, 0.665]]);
const roofWidth = profile([[-1.95, 0.42], [-0.9, 0.5], [-0.4, 0.54], [0.15, 0.55], [1.28, 0.62]]);
const beltWidth = profile([[-1.95, 0.5], [-1, 0.67], [-0.5, 0.79], [0.2, 0.83], [0.8, 0.8], [1.28, 0.7]]);

// The creases of the cabin on one side, from the belt to the middle of the roof
function cabinLines(z) {
  const belt = [beltWidth(z), Math.min(fender(z), deck(z)) - 0.05], top = Math.max(roof(z), belt[1] + 0.01);
  const rail = [roofWidth(z), Math.max(belt[1], top - 0.04)];
  const between = (t) => [belt[0] + (rail[0] - belt[0]) * t, belt[1] + (rail[1] - belt[1]) * t];
  // Over the engine the opening is widest in the middle
  const inner = z > -0.78 ? 0.55 : 0.9 - Math.abs(z + 1.3) * 0.42;
  return [belt, between(0.26), between(0.87), rail, [rail[0] * inner, top - 0.008], [0, top]];
}

// Height of the body's skin at (x, z)
function skin(x, z) {
  const lines = bodyLines(z).slice(4), at = Math.abs(x);
  for (let i = 1; i < lines.length; i++) {
    const [a, b] = [lines[i - 1], lines[i]];
    if (at <= a[0] && at >= b[0]) return a[1] + ((b[1] - a[1]) * (a[0] - at)) / (a[0] - b[0]);
  }
  return lines[0][1];
}

export { ARCH, AXLE, INTAKE, NOSE, TAIL, WHEEL_RADIUS, bodyLines, cabinLines, skin };
