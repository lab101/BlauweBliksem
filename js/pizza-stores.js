import * as THREE from 'three/webgpu';
import { DEPTH, WIDTH, giantSlice, paintedMaterial, signGeometry, signTexture, storeGeometry } from './pizza-store-model.js';

const VIEW = 420; // m
const SLICE = 6.3; // m above the pavement

// The pizza stores of the city at `sites` { x, z, heading, lane }: x, z in the middle of the wall behind it
function createPizzaStores({ scene, sites, groundAt, addCollider }) {
  const stores = sites.map((site) => {
    const sin = Math.sin(site.heading), cos = Math.cos(site.heading), y = groundAt(site.x + sin * 1.5, site.z + cos * 1.5);
    const cx = site.x + sin * DEPTH / 2, cz = site.z + cos * DEPTH / 2;
    const hx = WIDTH / 2, hz = DEPTH / 2, ex = Math.abs(cos) * hx + Math.abs(sin) * hz, ez = Math.abs(sin) * hx + Math.abs(cos) * hz;
    addCollider({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY: 0, maxY: y + 4.4, obb: { cx, cz, hx, hz, cs: cos, sn: sin } });
    return { ...site, y, counter: { x: site.x + sin * (DEPTH + 0.2), y: y + 1.3, z: site.z + cos * (DEPTH + 0.2) } };
  });
  const painted = paintedMaterial();
  const sign = new THREE.MeshStandardNodeMaterial({ map: signTexture(), roughness: 0.5 });
  sign.emissiveMap = sign.map;
  sign.emissive.set(0xffffff);
  sign.emissiveIntensity = 0.45;
  const slice = giantSlice();
  const meshes = [[storeGeometry(), painted], [signGeometry(), sign], [slice, painted]].map(([geometry, material]) => {
    const mesh = new THREE.InstancedMesh(geometry, material, stores.length);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  const pose = new THREE.Object3D();
  stores.forEach((s, i) => {
    pose.position.set(s.x, s.y, s.z);
    pose.rotation.y = s.heading;
    pose.updateMatrix();
    for (const mesh of meshes) mesh.setMatrixAt(i, pose.matrix);
  });
  let warmup = 3;

  function update(elapsed, { x, z }) {
    if (warmup > 0) warmup--;
    let near = null, far = Infinity;
    stores.forEach((s, i) => {
      const d = Math.hypot(s.x - x, s.z - z);
      if (d < far) [near, far] = [i, d];
    });
    for (const mesh of meshes) mesh.visible = far < VIEW || warmup > 0;
    if (far > VIEW) return;
    const s = stores[near];
    pose.position.set(s.x + Math.sin(s.heading) * 1.5, s.y + SLICE + Math.sin(elapsed * 1.6) * 0.12, s.z + Math.cos(s.heading) * 1.5);
    pose.rotation.y = s.heading + elapsed * 1.3;
    pose.updateMatrix();
    meshes[2].setMatrixAt(near, pose.matrix);
    meshes[2].instanceMatrix.needsUpdate = true;
  }

  const nearest = ({ x, z }) => stores.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));

  return { stores, update, nearest };
}

export { createPizzaStores };
