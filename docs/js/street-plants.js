import * as THREE from 'three/webgpu';
import { attribute, cameraPosition, cos, float, mix, positionGeometry, positionLocal, positionWorld, sin, smoothstep, step, time, uniform, transformNormalToView, varying, vec3 } from 'three/tsl';
import { lawnTone } from './lawn-material.js';
import { FLOWERS, KINDS, PLANTS } from './plant-shapes.js';
import { plantBeds, plantState, plantsOf } from './plant-beds.js';
import { prand } from './random.js';
import { tableNoise } from './tsl-materials.js';

const CELL = 24, NEAR = 54, FULL = 40, SIMPLE = 14; // m: from where plants come up, where they stand at full height, and from where they have fewer leaves
const ROOM = 900, TUFTS = 2600, BLADES = 2200, POTS = 160; // plants of one kind, and pots, at once
const MOVED = 6; // m
const low = (kind) => kind === 'tuft' || kind === 'blades', room = (kind) => ({ tuft: TUFTS, blades: BLADES })[kind] ?? ROOM;

const grown = (x, z) => smoothstep(NEAR - 4, FULL, vec3(x, cameraPosition.y, z).sub(cameraPosition).length());

// The far view of a bed is a plain block of leaves. Close by it sinks to a layer of earth, and the plants take over.
// high: its own height (m)
function bedMaterial(high) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.92 });
  const at = positionLocal, near = varying(grown(at.x, at.z));
  material.positionNode = vec3(at.x, at.y.sub(step(0, positionGeometry.y).mul(near).mul(high * 0.84)), at.z);
  const wide = tableNoise(positionWorld.xz.mul(0.9)), fine = tableNoise(positionWorld.xz.mul(7.3));
  const leaves = mix(vec3(0.028, 0.075, 0.022), vec3(0.1, 0.165, 0.05), wide.x.mul(0.55).add(fine.x.mul(0.45)));
  const earth = mix(vec3(0.022, 0.014, 0.009), vec3(0.075, 0.048, 0.03), fine.y);
  // Moss and creepers between the plants
  const cover = smoothstep(0.42, 0.6, wide.y.mul(0.5).add(fine.z.mul(0.5)));
  material.colorNode = mix(leaves, mix(earth, mix(vec3(0.02, 0.05, 0.014), vec3(0.06, 0.11, 0.03), fine.x), cover), near);
  return material;
}

const clock = uniform(0);

function plantMaterial(lawn = false) {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, side: THREE.DoubleSide });
  const place = attribute('place', 'vec4'), look = attribute('look', 'vec4'), petals = attribute('petals', 'vec3');
  const p = positionGeometry, turn = look.x, size = place.w.mul(grown(place.x, place.z));
  const spin = (v) => vec3(v.x.mul(cos(turn)).add(v.z.mul(sin(turn))), v.y, v.z.mul(cos(turn)).sub(v.x.mul(sin(turn))));
  // A breeze that runs down the street
  const breeze = sin(time.mul(1.7).add(place.x.mul(0.35)).add(place.z.mul(0.28)).add(p.x.mul(3))).mul(0.045).mul(p.y.mul(p.y));
  // Run over: it falls over along look.z - 10, from look.w on
  const lies = step(5, look.z), fall = smoothstep(0, 0.17, clock.sub(look.w)).mul(lies).mul(1.44), way = vec3(sin(look.z.sub(10)), 0, cos(look.z.sub(10)));
  const topple = (v) => {
    const along = v.x.mul(way.x).add(v.z.mul(way.z)), risen = v.y.max(0);
    return v.add(way.mul(along.mul(cos(fall)).add(risen.mul(sin(fall))).sub(along))).mul(vec3(1, 0, 1)).add(vec3(0, risen.mul(cos(fall)).sub(along.mul(sin(fall)).mul(0.25)).max(risen.mul(0.05)), 0));
  };
  material.positionNode = topple(spin(p)).mul(size).add(place.xyz).add(vec3(breeze, 0, breeze.mul(0.6)).mul(lies.oneMinus()));
  const colour = mix(attribute('shade', 'vec3').mul(mix(vec3(0.8, 0.86, 0.75), vec3(1.22, 1.12, 0.95), look.y)), petals.mul(attribute('shade', 'vec3')), attribute('bloom', 'float'));
  // Long grass on a lawn has the colours of that lawn (the shade is that of its own green)
  material.colorNode = varying(lawn ? lawnTone(place.xz).xyz.mul(attribute('shade', 'vec3').y.mul(5.2).add(0.12)).mul(mix(0.85, 1.2, look.y)) : colour);
  material.normalNode = transformNormalToView(varying(mix(spin(attribute('normal', 'vec3')), vec3(0, 1, 0), lies.mul(0.7)))).normalize();
  // Light that shines through the leaves
  if (!lawn) material.emissiveNode = varying(colour).mul(float(0.02));
  return material;
}

const POT_COLOURS = [0xa85a34, 0xd9d3c6, 0x3b4146, 0x5d7f86, 0x8c8f8c, 0xc98a5a];

function potShape() {
  const shape = new THREE.LatheGeometry([[0, 0], [0.17, 0], [0.24, 0.38], [0.26, 0.38], [0.26, 0.45], [0.22, 0.45], [0.215, 0.4], [0, 0.41]].map(([x, y]) => new THREE.Vector2(x, y)), 18).toNonIndexed();
  shape.computeVertexNormals();
  return shape;
}

function potMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.75 });
  const place = attribute('place', 'vec4'), p = positionGeometry, soil = step(0.395, p.y).mul(step(p.x.mul(p.x).add(p.z.mul(p.z)), 0.047));
  material.positionNode = p.mul(place.w).add(place.xyz);
  material.colorNode = mix(attribute('petals', 'vec3').mul(smoothstep(-0.1, 0.4, p.y).mul(0.4).add(0.6)), vec3(0.04, 0.026, 0.017), soil);
  return material;
}

// The plants near the camera, one draw for each kind
function createStreetPlants(scene) {
  const cells = new Map(), key = (x, z) => x * 100003 + z;
  for (const bed of plantBeds) {
    const k = key(Math.floor(bed.x / CELL), Math.floor(bed.z / CELL));
    if (cells.has(k)) cells.get(k).push(bed); else cells.set(k, [bed]);
  }
  const pool = (shape, material, room, shadow) => {
    const geometry = new THREE.InstancedBufferGeometry();
    for (const name of ['position', 'normal', 'shade', 'bloom']) if (shape.attributes[name]) geometry.setAttribute(name, shape.attributes[name]);
    const own = (name, size) => {
      const data = new THREE.InstancedBufferAttribute(new Float32Array(room * size), size).setUsage(THREE.DynamicDrawUsage);
      geometry.setAttribute(name, data);
      return data;
    };
    const slots = { room, place: own('place', 4), look: own('look', 4), petals: own('petals', 3), count: 0, geometry };
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'StreetPlants';
    mesh.frustumCulled = false;
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return slots;
  };
  const leaves = plantMaterial(), long = plantMaterial(true), dress = (kind) => (kind === 'blades' ? long : leaves);
  const kinds = Object.fromEntries(KINDS.map((kind) => [kind, pool(PLANTS[kind](), dress(kind), room(kind), !low(kind))]));
  const pots = pool(potShape(), potMaterial(), POTS, true);
  const distant = Object.fromEntries(KINDS.map((kind) => [kind, pool(PLANTS[kind](true), dress(kind), room(kind), false)]));
  const pools = [...Object.values(kinds), ...Object.values(distant), pots];
  const put = (slots, { x, y, z, size, turn, tint, down }, colour) => {
    if (slots.count >= slots.room || down?.torn) return;
    const i = slots.count++;
    slots.place.setXYZW(i, x, y, z, size);
    slots.look.setXYZW(i, turn, tint, down ? 10 + ((down.heading % 6.2832) + 6.2832) % 6.2832 : 0, down ? down.at : 0);
    slots.petals.setXYZ(i, colour.r, colour.g, colour.b);
  };

  const colour = new THREE.Color(), shown = [];
  let lastX = Infinity, lastZ = Infinity, changes = 0;

  function fill(eye) {
    lastX = eye.x;
    lastZ = eye.z;
    changes = plantState.changes;
    shown.length = 0;
    for (const slots of pools) slots.count = 0;
    const reach = NEAR + MOVED, near = [];
    for (let cx = Math.floor((eye.x - reach) / CELL); cx <= Math.floor((eye.x + reach) / CELL); cx++) {
      for (let cz = Math.floor((eye.z - reach) / CELL); cz <= Math.floor((eye.z + reach) / CELL); cz++) {
        for (const bed of cells.get(key(cx, cz)) || []) {
          const far = Math.hypot(bed.x - eye.x, bed.z - eye.z);
          if (far < reach) near.push({ bed, far });
        }
      }
    }
    near.sort((a, b) => a.far - b.far);
    for (const { bed, far } of near) {
      const gone = Boolean(bed.site?.broken);
      shown.push({ bed, gone });
      if (gone) continue;
      for (const one of plantsOf(bed)) {
        const flowers = FLOWERS[one.kind];
        put((far < SIMPLE ? kinds : distant)[one.kind], one, colour.set(flowers ? flowers[Math.floor(one.flower * flowers.length)] : 0xffffff));
      }
      if (bed.pot) put(pots, { x: bed.x, y: bed.y, z: bed.z, size: 1, turn: 0, tint: 0 }, colour.set(POT_COLOURS[Math.floor(prand(bed.x, bed.z, 15) * POT_COLOURS.length)]));
    }
    for (const slots of pools) {
      slots.geometry.instanceCount = slots.count;
      for (const data of [slots.place, slots.look, slots.petals]) {
        data.clearUpdateRanges();
        data.addUpdateRange(0, slots.count * data.itemSize);
        data.needsUpdate = true;
      }
    }
  }

  return function update(eye, dt = 0) {
    clock.value = plantState.clock += dt;
    if (changes !== plantState.changes || Math.hypot(eye.x - lastX, eye.z - lastZ) > MOVED || shown.some(({ bed, gone }) => Boolean(bed.site?.broken) !== gone)) fill(eye);
  };
}

export { createStreetPlants, bedMaterial };
