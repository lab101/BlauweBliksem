import * as THREE from 'three/webgpu';
import { attribute, float, vertexColor } from 'three/tsl';
import { SHOP_KINDS, kindOf } from './shop-kinds.js';
import { SHAPE_NAMES, shopShape } from './shop-shapes.js';
import { GARAGE_SITES } from './garage-sites.js';
import { PIZZA_SITES } from './pizza-sites.js';

const VIEW = 230, EACH = 48; // m, and how many of one shape at once
const SHARE = 0.6, HEIGHT = 1.0; // share of the shops that hang one out; m above the shop front
const TAKEN = [...GARAGE_SITES, ...PIZZA_SITES];

const near = (list, x, z, reach) => list.some((s) => Math.abs(s.x - x) < reach && Math.abs(s.z - z) < reach);

// The big shapes on the shop fronts near the player. shop: { x, z, nx, nz, width, top, namePick, seed }
function createShopSigns(group, night) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.05, side: THREE.DoubleSide });
  material.emissiveNode = vertexColor().rgb.mul(attribute('glow', 'float').mul(float(0.3).add(night)).add(night.mul(0.32)));
  const meshes = new Map(SHAPE_NAMES.map((name) => {
    const mesh = new THREE.InstancedMesh(shopShape(name), material, EACH);
    mesh.name = 'ShopShape-' + name;
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return [name, mesh];
  }));
  const pose = new THREE.Object3D();
  const counts = new Map(), placed = [];

  function begin() {
    placed.length = 0;
    for (const name of SHAPE_NAMES) counts.set(name, 0);
  }

  function add(block, x, z) {
    for (const shop of block.shops) {
      if (Math.abs(shop.x - x) > VIEW || Math.abs(shop.z - z) > VIEW) continue;
      const name = SHOP_KINDS[kindOf(shop.namePick)].shape;
      if (!name || shop.width < 4 || (shop.seed * 0.618) % 1 > SHARE || counts.get(name) >= EACH) continue;
      if (block.awnings.some((a) => a.canopy >= 0 && Math.abs(a.x - shop.x) < 3 && Math.abs(a.z - shop.z) < 3)) continue;
      if (near(block.fireEscapes, shop.x, shop.z, 4.5) || near(placed, shop.x, shop.z, 3.5) || near(TAKEN, shop.x, shop.z, 8)) continue;
      pose.position.set(shop.x, shop.top + HEIGHT, shop.z);
      pose.rotation.y = Math.atan2(shop.nx, shop.nz);
      pose.updateMatrix();
      meshes.get(name).setMatrixAt(counts.get(name), pose.matrix);
      counts.set(name, counts.get(name) + 1);
      placed.push(shop);
    }
  }

  function end() {
    // An unused shape stays drawn out of sight, so that it never has to be prepared in the middle of a ride
    pose.position.set(0, -1000, 0);
    pose.updateMatrix();
    for (const [name, mesh] of meshes) {
      if (!counts.get(name)) mesh.setMatrixAt(0, pose.matrix);
      mesh.count = Math.max(counts.get(name), 1);
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  return { begin, add, end };
}

export { createShopSigns };
