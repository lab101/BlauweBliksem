import { Fn, abs, cameraPosition, clamp, dot, float, floor, fract, fwidth, max, mix, normalize, positionWorld, pow, reflect, sign, sin, smoothstep, step, uniform, vec2, vec3 } from 'three/tsl';

const ROAD = 24, PLOT = 15, FLOOR = 3.7, BAY = 2.7; // m: to the houses across the street, and their size
const mirrorLight = uniform(1); // how bright the sky is in the scene, set by the time of day

const chance = (a, b) => fract(sin(a.mul(12.9898).add(b.mul(78.233))).mul(43758.5453));

/**
 * What a pane shows of the other side of the street: houses of their own height and colour with windows in them, and
 * the sky with clouds above. It moves as the viewer does, and each pane hangs a little askew.
 * pane: the window's own numbers (vec2); noise: vec2 -> vec4. Gives light: rgb, to add to what the material sends out.
 */
const windowMirror = ({ pane, normal, alongZ, colors, noise, strength }) => Fn(() => {
  const { top, horizon, sun, sunDir, glow } = colors;
  const right = vec3(normal.z.negate(), 0, normal.x).mul(mix(sign(normal.z).negate(), sign(normal.x), alongZ));
  const askew = vec2(chance(pane.x, pane.y), chance(pane.y.add(3.7), pane.x)).sub(0.5);
  const waves = noise(vec2(dot(positionWorld, right), positionWorld.y).mul(0.9)).xy.sub(0.5);
  const tilted = normalize(normal.add(right.mul(askew.x.mul(0.05).add(waves.x.mul(0.007)))).add(vec3(0, askew.y.mul(0.045).add(waves.y.mul(0.007)), 0)));
  const view = normalize(positionWorld.sub(cameraPosition));
  const facing = abs(dot(view, normal));
  const ray = reflect(view, tilted).toVar();

  const reach = float(ROAD).div(max(abs(dot(ray, normal)), 0.06));
  const x = dot(positionWorld, right).add(dot(ray, right).mul(reach)).toVar();
  const y = positionWorld.y.add(ray.y.mul(reach)).toVar();
  const soft = max(fwidth(y), 0.12).min(6), softX = fwidth(x);
  const plot = floor(x.div(PLOT)), side = floor(dot(normal, vec3(3, 0, 7)));
  const roof = floor(chance(plot, side).mul(5).add(4)).mul(FLOOR).add(1.2);
  const house = float(1).sub(smoothstep(roof.sub(soft), roof.add(soft), y));
  const cell = vec2(x.div(BAY), y.div(FLOOR)), near = smoothstep(0.6, 0.2, max(softX.div(BAY), soft.div(FLOOR)));
  const spot = abs(fract(cell).sub(0.5));
  const opening = mix(0.3, smoothstep(0.27, 0.23, spot.x).mul(smoothstep(0.33, 0.29, spot.y)), near);
  const lamp = step(0.62, chance(floor(cell.x), floor(cell.y))).mul(opening);
  const kind = chance(side, plot);
  const wall = mix(vec3(0.42, 0.36, 0.28), vec3(0.34, 0.13, 0.09), step(0.55, kind)).mul(kind.mul(0.5).add(0.6));
  // The houses across are lit when the sun is at this wall's back
  const sunny = smoothstep(-0.05, 0.4, dot(sunDir, normal).negate()).mul(smoothstep(0, 0.1, sunDir.y));
  const shine = horizon.mul(0.6).add(sun.mul(sunny).mul(0.9));
  const front = mix(wall.mul(shine), mix(horizon, top, 0.45).mul(0.16), opening).add(vec3(1, 0.68, 0.34).mul(lamp).mul(smoothstep(0.35, 1.2, glow)).mul(0.5));

  const high = clamp(ray.y, 0, 1);
  const place = vec2(ray.x, ray.z).div(max(high, 0.08)).mul(1.4);
  const cloud = smoothstep(0.5, 0.74, noise(place).x.mul(0.65).add(noise(place.mul(2.7).add(9)).y.mul(0.35)));
  const sky = mix(mix(horizon, top, smoothstep(0, 0.75, high)), horizon.add(0.12), cloud.mul(0.7));
  const glint = sun.mul(pow(max(dot(ray, sunDir), 0), 420).mul(9));

  const sheen = mix(strength, 1, pow(float(1).sub(facing), 2.6));
  return mix(sky, front, house).add(glint).mul(mirrorLight).mul(sheen);
})();

export { windowMirror, mirrorLight };
