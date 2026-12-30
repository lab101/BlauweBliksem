import * as THREE from 'three/webgpu';
import { attribute, fract, positionLocal, smoothstep, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { transparentEffectMRT } from './tsl-materials.js';
import { bar, paint } from './motorcycle-model.js';
import { Customer } from './customer.js';
import { isFamous } from './famous-places.js';

// Scaffolding in front of a few buildings: a wooden roof over the sidewalk to walk under, and pipes and planks up the wall
const BAY = 2.4, STOREY = 2.05, WALK = 3.1, IN = 0.3, OUT = 2.95, DECK = 1.5; // m: a bay wide and high; height of the roof; posts from the wall; the planks above it
const MOST = 26, SHARE = 0.12, APART = 420, VIEW = 380, ROOM = 700; // m high; of the walls that fit; m; pieces
const PIPE = 0x9aa1a6, PLANK = 0xb58a55, GREEN = 0x2d5a45, RUST = 0x8d5a3a;
const box = (w, h, d, x, y, z, hex, glow) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex, glow);

// One bay each: x along the wall, z away from it, on y = 0
const roofBay = () => mergeGeometries([
  ...[IN, OUT].flatMap((z) => [bar([-BAY / 2, 0, z], [-BAY / 2, WALK, z], 0.045, GREEN), box(0.3, 0.02, 0.3, -BAY / 2, 0, z, RUST), bar([-BAY / 2, WALK - 0.08, z], [BAY / 2, WALK - 0.08, z], 0.05, GREEN), bar([-BAY / 2, WALK - 0.75, z], [-BAY / 2 + 0.7, WALK - 0.1, z], 0.028, GREEN), bar([BAY / 2, WALK - 0.75, z], [BAY / 2 - 0.7, WALK - 0.1, z], 0.028, GREEN)]),
  ...[-0.8, 0, 0.8].map((x) => box(0.09, 0.16, OUT - IN + 0.5, x, WALK, (IN + OUT) / 2, GREEN)),
  ...Array.from({ length: 11 }, (_, i) => box(BAY - 0.01, 0.04, 0.25, 0, WALK + 0.16, 0.24 + i * 0.27, i % 3 ? PLANK : 0xa27a48)),
  box(BAY, 0.92, 0.035, 0, WALK + 0.16, OUT + 0.24, GREEN), box(BAY, 0.05, 0.05, 0, WALK + 1.06, OUT + 0.24, 0x23493a), ...[-0.8, 0, 0.8].map((x) => box(0.05, 0.9, 0.05, x, WALK + 0.17, OUT + 0.2, PLANK)),
  box(0.12, 0.07, 0.12, 0, WALK - 0.09, 1.6, 0x26282c), paint(new THREE.SphereGeometry(0.07, 10, 8).translate(0, WALK - 0.13, 1.6), 0xffe6b0, 1.6)
]);
const pipes = (deep) => mergeGeometries([
  ...[IN, deep].flatMap((z) => [bar([-BAY / 2, 0, z], [-BAY / 2, STOREY, z], 0.026, PIPE), bar([-BAY / 2, STOREY - 0.06, z], [BAY / 2, STOREY - 0.06, z], 0.024, PIPE)]),
  bar([-BAY / 2, STOREY - 0.06, IN], [-BAY / 2, STOREY - 0.06, deep], 0.024, PIPE), bar([-BAY / 2, 0.55, deep], [BAY / 2, 0.55, deep], 0.02, PIPE), bar([-BAY / 2, 1.05, deep], [BAY / 2, 1.05, deep], 0.02, PIPE), bar([-BAY / 2, 0.02, deep + 0.04], [BAY / 2, STOREY - 0.08, deep + 0.04], 0.02, RUST),
  ...[0, 1, 2, 3].map((i) => box(BAY - 0.02, 0.04, 0.26, 0.01 * i, STOREY - 0.03, IN + 0.12 + i * 0.29, i % 2 ? PLANK : 0xa27a48)), box(BAY, 0.15, 0.03, 0, STOREY + 0.01, deep - 0.03, PLANK),
  ...[-1, 1].map((s) => box(0.09, 0.09, 0.09, -BAY / 2, STOREY - 0.1, s > 0 ? deep : IN, RUST))
]);

// Walls that get one. records: { polygons, height, cx, cz } with their `detail`; free(x, z, r): pavement with nothing on it
function scaffoldSites(blocks, free, chance) {
  const sites = [];
  for (const block of blocks) {
    const { record } = block.building ?? {};
    if (!record || record.height < 9 || record.height > 70 || block.fireEscapes.length || isFamous(record.cx, record.cz) || chance(record.cx, record.cz) > SHARE) continue;
    if (sites.some((s) => Math.hypot(s.x - record.cx, s.z - record.cz) < APART)) continue;
    let best = null;
    for (const { outer } of record.polygons) {
      const n = outer.length, turn = outer.reduce((sum, p, i) => { const q = outer[(i + 1) % n]; return sum + p.x * q.z - q.x * p.z; }, 0) < 0 ? 1 : -1;
      for (let i = 0; i < n; i++) {
        const a = outer[i], b = outer[(i + 1) % n], length = Math.hypot(b.x - a.x, b.z - a.z);
        if (length < 7 || length > 34 || (best && length < best.length)) continue;
        const ux = (b.x - a.x) / length, uz = (b.z - a.z) / length, nx = -uz * turn, nz = ux * turn, bays = Math.floor((length + 0.3) / BAY), x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
        if (block.awnings.some((s) => Math.abs((s.x - x) * nx + (s.z - z) * nz) < 2 && Math.abs((s.x - x) * ux + (s.z - z) * uz) < length / 2)) continue;
        let clear = true;
        for (let k = 0; k <= bays && clear; k++) { const t = (k - bays / 2) * BAY; clear = [0.5, 1.7, OUT + 0.15].every((o) => free(x + ux * t + nx * o, z + uz * t + nz * o, 0.45)); }
        if (clear) best = { x, z, nx, nz, length, bays, levels: Math.max(1, Math.floor((Math.min(record.height, MOST) - WALK - 0.4) / STOREY)), block };
      }
    }
    if (best) sites.push(best);
  }
  return sites;
}

// guests: people the street draws; night: 0..1
function createScaffolds({ scene, sites, height, addCollider, guests, night }) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.2 });
  material.emissiveNode = vertexColor().rgb.mul(attribute('glow', 'float')).mul(night.mul(1.5).add(0.25));
  const cloth = new THREE.MeshStandardNodeMaterial({ color: 0x2b4a3f, roughness: 0.95, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const fold = fract(positionLocal.x.mul(1.7).add(positionLocal.y.mul(0.13)));
  cloth.opacityNode = smoothstep(0, 0.5, fold).mul(smoothstep(1, 0.5, fold)).mul(0.18).add(0.56);
  cloth.mrtNode = transparentEffectMRT;
  const around = new THREE.Sphere(new THREE.Vector3(), 1), pose = new THREE.Object3D();
  const pool = (geometry, look, room) => {
    const mesh = new THREE.InstancedMesh(geometry, look, room);
    mesh.name = 'Scaffolds';
    mesh.castShadow = look === material;
    mesh.receiveShadow = true;
    mesh.boundingSphere = around;
    mesh.count = 1;
    mesh.instanceMatrix.array.fill(0);
    scene.add(mesh);
    return mesh;
  };
  const roofs = pool(roofBay(), material, 80), frames = pool(pipes(DECK), material, ROOM), nets = pool(new THREE.PlaneGeometry(BAY, STOREY).translate(0, STOREY / 2, DECK + 0.09), cloth, ROOM);
  for (const site of sites) {
    const { x, z, nx, nz, bays } = site, y = site.y = height(x + nx, z + nz);
    site.yaw = Math.atan2(nx, nz);
    site.at = (along, out) => [x + nz * along + nx * out, z - nx * along + nz * out];
    site.block.scaffold = site;
    for (let i = 0; i <= bays; i++) for (const out of [IN, OUT]) {
      const [cx, cz] = site.at((i - bays / 2) * BAY, out), r = 0.1;
      addCollider({ minX: cx - r, maxX: cx + r, minZ: cz - r, maxZ: cz + r, minY: 0, maxY: y + WALK });
    }
  }
  let near = [], wait = 0, warmup = 3, crews = new Map(), clock = 0;

  function build() {
    let count = 0, bay = 0, netted = 0;
    around.makeEmpty();
    for (const site of near) {
      pose.rotation.y = site.yaw;
      const place = (mesh, i, along, up) => { const [px, pz] = site.at(along, 0); pose.position.set(px, up, pz); around.expandByPoint(pose.position); pose.updateMatrix(); mesh.setMatrixAt(i, pose.matrix); };
      for (let i = 0; i <= site.bays; i++) {
        const along = (i + 0.5 - site.bays / 2) * BAY, last = i === site.bays;
        if (!last && bay < 80) place(roofs, bay++, along, site.y);
        for (let k = 0; k < site.levels && !last; k++) {
          const up = site.y + WALK + 0.2 + k * STOREY;
          if (count < ROOM) place(frames, count++, along, up);
          if ((k * 5 + i * 3 + Math.round(site.x)) % 7 < 3 && k > 0 && netted < ROOM) place(nets, netted++, along, up);
        }
      }
    }
    around.radius = Math.max(0, around.radius) + 4;
    for (const [mesh, n] of [[roofs, bay], [frames, count], [nets, netted]]) {
      mesh.count = Math.max(1, n);
      mesh.userData.used = n;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  // Two men at work on the planks
  function crew(site) {
    return [0, 1].map((i) => {
      const along = (i - 0.5) * Math.min(4, (site.bays - 1) * BAY), level = Math.min(i + 1, site.levels - 1), [x, z] = site.at(along, 0.95);
      const body = new Customer({ x, z, facing: site.yaw + Math.PI }, Math.random, { female: false, scale: 1, girth: 1.08, hair: 0.2, look: { top: 2, bottom: 1, topHex: i ? 0xf07818 : 0xd8e020, accentHex: 0xd9dcdc, pattern: 4, glasses: 0 }, wear: ['hardhat'] });
      body.solid = false;
      guests.push(body);
      return { body, i, y: site.y + WALK + 0.2 + level * STOREY + 0.02 };
    });
  }

  return {
    sites,
    update(dt, x, z) {
      clock += dt;
      if ((wait -= dt) <= 0) {
        wait = 0.5;
        const seen = sites.filter((s) => Math.hypot(s.x - x, s.z - z) < VIEW);
        if (seen.length !== near.length || seen.some((s) => !near.includes(s))) { near = seen; build(); }
        for (const site of sites) {
          const close = Math.hypot(site.x - x, site.z - z) < (crews.has(site) ? 150 : 120) && site.levels > 1;
          if (close === crews.has(site)) continue;
          if (close) crews.set(site, crew(site));
          else { for (const { body } of crews.get(site)) { const i = guests.indexOf(body); if (i >= 0) guests.splice(i, 1); } crews.delete(site); }
        }
      }
      for (const men of crews.values()) for (const { body, i, y } of men) {
        body.update(dt, () => y);
        const t = clock * 4 + i * 2;
        body.rig.reach(0, 0.18, 1.25, 0.38);
        body.rig.reach(1, -0.12, 1.3 + Math.sin(t) * 0.12, 0.42);
      }
      for (const mesh of [roofs, frames, nets]) mesh.visible = mesh.userData.used > 0 || warmup > 0;
      if (warmup) warmup--;
    }
  };
}

export { createScaffolds, scaffoldSites };
