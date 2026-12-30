import * as THREE from 'three/webgpu';
import { attribute, cross, mix, positionGeometry, step, transformNormalToView, varying, vec3 } from 'three/tsl';
import { SHAPES, wearShape } from './wear-shapes.js';
import { prand } from './random.js';

const FAR = 75, ROOM = 90; // m: not drawn beyond; of one kind at once
const HAIRY = ['bob', 'curls', 'bun', 'ponytail'];
const CLOTH = [0x1f2a44, 0xb0302c, 0x2a2b2e, 0x6f7f52, 0xd8cfbe, 0xd99a2c, 0x5a3f7a, 0x2f6f73, 0xc9738a], LEATHER = [0x2a211b, 0x5b3a22, 0x8a5a32, 0x1c1c1e, 0x7a2a2a];
const COLOURS = {
  briefcase: LEATHER, shoulderbag: [...LEATHER, 0xc9a26a], sunhat: [0xe2cc9a, 0xf0e6d0, 0xc8a46a], hardhat: [0xf2c318, 0xf4f3ee, 0xe8701a], cane: [0x5a3a20, 0x2a1d14],
  shopping: [0xd2b48a, 0xf0ede6, 0xc8405a, 0x2f7f86, 0xe8b838], cup: [0xb98d5e, 0x3f7a52, 0xb0302c], parcel: [0xb98a56]
};
const linear = (hex) => new THREE.Color(hex);

function material() {
  const mat = new THREE.MeshStandardNodeMaterial({ roughness: 0.75, side: THREE.DoubleSide });
  const q = attribute('turn', 'vec4'), at = attribute('place', 'vec4'), tint = attribute('tint', 'float');
  const spin = (p) => p.add(cross(q.xyz, cross(q.xyz, p).add(p.mul(q.w))).mul(2));
  mat.positionNode = spin(positionGeometry).mul(at.w).add(at.xyz);
  mat.normalNode = transformNormalToView(varying(spin(attribute('normal', 'vec3')))).normalize();
  const plain = mix(attribute('dye', 'vec3'), attribute('dye2', 'vec3'), step(0.5, tint));
  mat.colorNode = varying(mix(mix(plain, vec3(0.018), step(1.5, tint)), vec3(0.72, 0.71, 0.68), step(2.5, tint)));
  return mat;
}

const WEAR_REACH = 1.6; // m around the bone that carries it

// What people wear and carry: one draw for each kind of thing, moved by the bones of whoever has it
function createWear(group, bones) {
  const shared = material(), kinds = {};
  for (const kind of Object.keys(SHAPES)) {
    const { bone, geometry: shape } = wearShape(kind), geometry = new THREE.InstancedBufferGeometry(), data = {};
    for (const [name, attr] of Object.entries(shape.attributes)) geometry.setAttribute(name, attr);
    for (const [name, size] of [['turn', 4], ['place', 4], ['dye', 3], ['dye2', 3]]) geometry.setAttribute(name, data[name] = new THREE.InstancedBufferAttribute(new Float32Array(ROOM * size), size).setUsage(THREE.DynamicDrawUsage));
    geometry.instanceCount = 0;
    const mesh = new THREE.Mesh(geometry, shared);
    mesh.name = 'PeopleWear';
    mesh.frustumCulled = false;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.userData = { spots: { most: ROOM, at(i, out) {
      for (let k = 0; k < 3; k++) out[k] = data.place.array[i * 4 + k];
      out[3] = WEAR_REACH;
    } } };
    group.add(mesh);
    kinds[kind] = { bone: bones[bone] * 8, geometry, data, count: 0 };
  }

  // Fixed for a person: things: ['cap', …]; hair: its colour
  function dress(things, seed, hair) {
    return things.map((kind, k) => {
      const list = COLOURS[kind] ?? CLOTH, main = HAIRY.includes(kind) ? hair : linear(list[Math.floor(prand(seed, k, 41) * list.length)]);
      const second = kind === 'shopping' || kind === 'parcel' ? linear(0xe8e0cc) : prand(seed, k, 42) < 0.5 ? main.clone().multiplyScalar(0.55) : linear(CLOTH[Math.floor(prand(seed, k, 43) * CLOTH.length)]);
      return { kind, main, second };
    });
  }

  return {
    dress,
    begin() { for (const one of Object.values(kinds)) one.count = 0; },
    draw(rig, things, distance) {
      if (distance > FAR) return;
      for (const { kind, main, second } of things) {
        const own = kinds[kind], { data, bone } = own;
        if (own.count >= ROOM) continue;
        const i = own.count++, pose = rig.pose;
        for (let k = 0; k < 4; k++) {
          data.turn.array[i * 4 + k] = pose[bone + k];
          data.place.array[i * 4 + k] = pose[bone + 4 + k];
        }
        data.dye.setXYZ(i, main.r, main.g, main.b);
        data.dye2.setXYZ(i, second.r, second.g, second.b);
      }
    },
    end() {
      for (const { geometry, data, count } of Object.values(kinds)) {
        geometry.instanceCount = count;
        if (!count) continue;
        for (const attr of Object.values(data)) {
          attr.clearUpdateRanges();
          attr.addUpdateRange(0, count * attr.itemSize);
          attr.needsUpdate = true;
        }
      }
    }
  };
}

export { createWear };
