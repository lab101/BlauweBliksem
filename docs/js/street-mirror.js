import { Fn, abs, clamp, dot, float, floor, fract, fwidth, max, mix, modelWorldMatrix, normalView, positionViewDirection, positionWorld, cameraViewMatrix, reflect, sin, smoothstep, step, uniform, vec2 } from 'three/tsl';

const WALL = 13; // m from the car to the house fronts
const PLOT = 17, FLOOR = 3.6, WINDOW = 2.4; // m
const HOUSE = 0.2, PANE = 0.62, ROAD = 0.3; // how much of the sky's light they give back

const openCountry = uniform(0); // 1 where no houses stand along the road: low hills take their place

const chance = (p) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));

const hills = (x) => sin(x.mul(0.06)).mul(0.6).add(sin(x.mul(0.023)).mul(0.9)).add(2.4); // m

// The house fronts along the street as a car's paint mirrors them: 1 where it sees the sky. They stand still in the
// city, so they slide over the car as it drives.
const front = (across, up, along, place) => {
  const reach = float(WALL).div(max(abs(across), 0.02));
  const x = place.add(along.mul(reach)), y = up.mul(reach).add(1);
  const side = step(0, across), plot = floor(x.div(PLOT));
  const roof = mix(chance(vec2(plot, side)).mul(34).add(9), hills(x), openCountry);
  const soft = clamp(fwidth(y).mul(0.7), 0.15, 8);
  const cell = vec2(x.div(WINDOW), y.div(FLOOR)), near = smoothstep(0.7, 0.15, max(fwidth(cell.x), fwidth(cell.y)));
  const spot = abs(fract(cell).sub(0.5));
  const pane = step(spot.x, 0.32).mul(step(spot.y, 0.34)).mul(chance(floor(cell).add(side)).mul(0.6).add(0.4));
  const house = mix(HOUSE, mix(HOUSE, PANE, pane), near).mul(chance(vec2(side, plot)).mul(0.5).add(0.75));
  const seen = smoothstep(roof.sub(soft), roof.add(soft), y);
  return mix(ROAD, mix(mix(house, 0.45, openCountry), 1, seen), smoothstep(-0.4, 0.4, y));
};

const streetMirror = Fn(() => {
  const mirrored = reflect(positionViewDirection.negate(), normalView);
  const r = cameraViewMatrix.transpose().transformDirection(mirrored).toVar();
  const ahead = modelWorldMatrix[2];
  const alongX = smoothstep(-0.12, 0.12, abs(ahead.x).sub(abs(ahead.z)));
  return mix(front(r.x, r.y, r.z, positionWorld.z), front(r.z, r.y, r.x, positionWorld.x), alongX);
});

export { openCountry, streetMirror };
