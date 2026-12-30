import * as THREE from 'three/webgpu';
import { Fn, attribute, distance, dot, float, fract, mix, positionGeometry, positionLocal, positionView, screenCoordinate, smoothstep, step, uniform, vec2, vec3, vertexColor } from 'three/tsl';
import { partsReach } from './facade-detail.js';
import { FACADE_SHAPES } from './facade-shapes.js';

const MOST = { ac: 4000, rail: 900, glass: 1400, flowers: 900, dish: 300, wash: 200, flag: 120 };
const SPARE = 26; // m, more than the city streams at a time
const STRETCHED = new Set(['rail', 'glass']);

const focus = uniform(new THREE.Vector3());

function partMaterial() {
  const material = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide });
  const spot = attribute('spot', 'vec3'), tint = attribute('tint', 'vec3'), part = attribute('part', 'float');
  // They grow out of the wall when one comes near
  const here = smoothstep(partsReach, partsReach.mul(0.72), distance(spot, focus));
  material.positionNode = mix(spot, positionLocal, here);
  const own = step(0.5, part), slats = step(1.5, part).mul(step(part, 2.5)), glass = step(2.5, part);
  material.colorNode = Fn(() => {
    const painted = mix(vertexColor().rgb, tint, own).mul(mix(1, mix(0.32, 0.85, smoothstep(0.35, 0.6, fract(positionGeometry.y.mul(24)))), slats));
    return mix(painted, vec3(0.34, 0.45, 0.46), glass);
  })();
  // Bars thinner than a pixel clot together, so fewer and fewer pixels show them further away
  const bar = step(1.1, part).mul(step(part, 1.4)), shown = mix(1, 0.3, smoothstep(14, 40, positionView.z.negate()));
  const pattern = fract(fract(dot(screenCoordinate.xy, vec2(0.06711056, 0.00583715))).mul(52.9829189));
  material.maskNode = pattern.lessThan(mix(1.1, shown, bar));
  material.maskShadowNode = part.greaterThan(-1);
  material.roughnessNode = mix(float(0.62), 0.12, glass);
  material.metalnessNode = mix(float(0.04), 0.35, glass);
  return material;
}

// Balconies, air conditioners and the like on the buildings around the player. itemsOf(block): see facade-places.js
function createFacadeParts(group, itemsOf) {
  const material = partMaterial(), pose = new THREE.Object3D(), color = new THREE.Color();
  const kinds = new Map(Object.entries(FACADE_SHAPES).map(([name, shape]) => {
    const geometry = shape(), most = MOST[name];
    const spots = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const tints = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('spot', spots);
    geometry.setAttribute('tint', tints);
    const mesh = new THREE.InstancedMesh(geometry, material, most);
    mesh.name = 'FacadeParts-' + name;
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
    return [name, { mesh, spots, tints, most, count: 0 }];
  }));
  let x = 0, z = 0;

  return {
    begin(atX, atZ) {
      x = atX;
      z = atZ;
      for (const kind of kinds.values()) kind.count = 0;
    },
    add(block) {
      const reach = partsReach.value + SPARE;
      if (x < block.minX - reach || x > block.maxX + reach || z < block.minZ - reach || z > block.maxZ + reach) return;
      block.parts ??= itemsOf(block);
      for (const item of block.parts) {
        const kind = kinds.get(item.kind);
        if (kind.count >= kind.most || Math.hypot(item.x - x, item.z - z) > reach) continue;
        pose.position.set(item.x, item.y, item.z);
        pose.rotation.y = item.ry;
        if (STRETCHED.has(item.kind)) pose.scale.set(item.w, 1, 1);
        else pose.scale.setScalar(item.w);
        pose.updateMatrix();
        const i = kind.count++;
        kind.mesh.setMatrixAt(i, pose.matrix);
        kind.spots.setXYZ(i, item.x, item.y, item.z);
        color.set(item.color).toArray(kind.tints.array, i * 3);
      }
    },
    end() {
      for (const { mesh, spots, tints, count } of kinds.values()) {
        // One stays under the ground, so that its shape never has to be prepared during a ride
        if (!count) mesh.setMatrixAt(0, pose.matrix.makeTranslation(0, -1000, 0));
        mesh.count = Math.max(count, 1);
        for (const data of [mesh.instanceMatrix, spots, tints]) {
          data.clearUpdateRanges();
          data.addUpdateRange(0, mesh.count * data.itemSize);
          data.needsUpdate = true;
        }
      }
    },
    look: (at) => focus.value.copy(at)
  };
}

export { createFacadeParts };
