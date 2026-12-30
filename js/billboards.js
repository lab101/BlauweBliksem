import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FIRM_NAMES } from './brand-art.js';
import { boards, brandMaterial } from './brand-boards.js';

const SCALE = 0.8, UP = 1.9; // size next to those of the depots, m above the roof

function createBillboards(group, sites, night) {
  const material = brandMaterial(night), at = new THREE.Object3D();
  for (const firm of FIRM_NAMES) {
    const own = sites.filter((s) => s.firm === firm);
    if (!own.length) continue;
    const mesh = new THREE.InstancedMesh(mergeGeometries(boards(firm, UP, 0)), material, own.length);
    own.forEach((s, i) => {
      at.position.set(s.x, s.top, s.z);
      at.rotation.y = s.turn;
      at.scale.setScalar(SCALE);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
    });
    mesh.name = 'Billboards';
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
}

export { createBillboards };
