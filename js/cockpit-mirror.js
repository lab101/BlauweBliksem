import { Fn, abs, attribute, clamp, dot, float, floor, fract, fwidth, max, min, mix, modelWorldMatrix, normalize, positionWorld, select, sin, smoothstep, step, uv, vec2, vec3, vec4 } from 'three/tsl';
import { openCountry } from './street-mirror.js';

const WALL = 13, KERB = 7.5, EYE = 1.3; // m from the car to the house fronts and the kerb, and from the road to the mirror
const PLOT = 17, STOREY = 3.6, BAY = 2.4; // m

const chance = (p) => fract(sin(dot(p, vec2(127.1, 311.7))).mul(43758.5453));
const BRICKS = [vec3(0.3, 0.13, 0.09), vec3(0.42, 0.34, 0.26), vec3(0.24, 0.17, 0.14)];

// The street along `way`: house fronts on both sides, pavement, road and sky
const street = Fn(([way, place]) => {
  const across = max(abs(way.x), 0.004), toWall = float(WALL).div(across).toVar(), toRoad = select(way.y.lessThan(-0.002), float(EYE).div(way.y.negate().max(0.002)), float(1e5)).toVar();
  const far = min(toWall, toRoad), along = place.add(way.z.mul(toWall)), high = way.y.mul(toWall).add(EYE), side = step(0, way.x), plot = floor(along.div(PLOT));
  const pick = chance(vec2(plot, side)), roof = pick.mul(34).add(12), soft = clamp(fwidth(high), 0.1, 6);
  const cell = vec2(along.div(BAY), high.div(STOREY)), wide = max(fwidth(cell.x), fwidth(cell.y)), spot = abs(fract(cell).sub(0.5)), edge = clamp(wide, 0.02, 0.3);
  const pane = smoothstep(edge, edge.negate(), spot.x.sub(0.26)).mul(smoothstep(edge, edge.negate(), spot.y.sub(0.32)));
  const brick = select(pick.lessThan(0.4), BRICKS[0], select(pick.lessThan(0.75), BRICKS[1], BRICKS[2]));
  const glass = mix(vec3(0.05, 0.06, 0.08), vec3(0.75, 0.5, 0.25), step(0.72, chance(floor(cell).add(side.mul(7)))));
  const front = mix(brick, glass, mix(pane, 0.3, smoothstep(0.35, 0.8, wide)));
  const sky = mix(vec3(0.62, 0.62, 0.64), vec3(0.2, 0.33, 0.58), smoothstep(0, 0.45, way.y));
  const house = mix(front, sky, smoothstep(roof.sub(soft), roof.add(soft), high));
  const beside = abs(way.x.mul(toRoad)), ground = mix(vec3(0.075, 0.07, 0.07), vec3(0.24, 0.21, 0.19), smoothstep(-0.25, 0.25, beside.sub(KERB)));
  const seen = mix(house, ground, step(toRoad, toWall));
  return mix(seen, vec3(0.62, 0.6, 0.6), smoothstep(30, 260, far).mul(0.85));
});

// The desert along `way`: road, sand, table mountains far off and sky
const desert = Fn(([way, place]) => {
  const across = max(abs(way.x), 0.004), toRoad = select(way.y.lessThan(-0.002), float(EYE).div(way.y.negate().max(0.002)), float(1e5)).toVar();
  const beside = abs(way.x.mul(toRoad)), turn = way.x.div(abs(way.x).add(abs(way.z))), along = place.add(way.z.mul(toRoad));
  const grain = chance(floor(vec2(along.mul(1.5), beside.mul(3)))).mul(0.12).mul(smoothstep(40, 8, toRoad)).add(0.94);
  const line = smoothstep(0.22, 0.1, abs(beside.sub(6.8))).mul(smoothstep(90, 30, toRoad));
  const ground = mix(mix(vec3(0.13, 0.125, 0.12), vec3(0.6, 0.58, 0.54), line), vec3(0.5, 0.36, 0.21), smoothstep(-0.4, 0.4, beside.sub(7.3))).mul(grain);
  const table = smoothstep(-0.1, 0.25, sin(turn.mul(8).add(1.3)).add(sin(turn.mul(19)).mul(0.3))).mul(0.055).add(0.012), soft = max(fwidth(way.y), 0.004);
  const layers = sin(way.y.mul(420)).mul(0.05).add(1), rock = mix(vec3(0.52, 0.3, 0.18), vec3(0.62, 0.56, 0.5), smoothstep(0.02, 0.6, across).mul(0.25).add(0.3)).mul(layers);
  const sky = mix(vec3(0.72, 0.74, 0.76), vec3(0.2, 0.38, 0.68), smoothstep(0, 0.4, way.y));
  const above = mix(rock, sky, smoothstep(table.sub(soft), table.add(soft), way.y));
  return select(way.y.lessThan(-0.002), mix(ground, vec3(0.6, 0.48, 0.36), smoothstep(40, 400, toRoad).mul(0.8)), above);
});

// What a mirror of the car shows. attribute lit: 1 under the roof, 0 on the right door, -1 on the left; uv: -1..1, and
// outside +1 is the side away from the car
const seenBehind = Fn(() => {
  const at = uv(), kind = attribute('lit', 'float'), inside = kind.greaterThan(0.5), left = select(kind.lessThan(-0.5), 1, -1);
  const own = select(inside, vec3(at.x.mul(-0.42), at.y.mul(0.1).add(0.015), -1), vec3(at.x.mul(0.36).add(0.26).mul(left), at.y.mul(0.22).sub(0.015), -1));
  const way = normalize(modelWorldMatrix.mul(vec4(own, 0)).xyz).toVar(), ahead = modelWorldMatrix[2];
  const alongX = step(abs(ahead.z), abs(ahead.x));
  const place = mix(positionWorld.z, positionWorld.x, alongX), seen = mix(way, way.zyx, alongX);
  return mix(street(seen, place), desert(seen, place), openCountry);
});

export { seenBehind };
