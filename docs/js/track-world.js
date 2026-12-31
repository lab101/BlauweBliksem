import * as THREE from 'three/webgpu';
import { createBarriers } from './track-barriers.js';
import { createBuildings } from './track-buildings.js';
import { TrackGround } from './track-ground.js';
import { racingLine } from './track-line.js';
import { GroundLight, bladeMaterial, buildMaterial, groundMaterial, pictureMaterial, roadMaterial, rockMaterial } from './track-materials.js';
import { DryGrass } from './track-grass.js';
import { createPlants } from './track-plants.js';
import { createRocks } from './track-rocks.js';
import { signSheet } from './track-signs.js';
import { landChunks, outskirts, roadPieces } from './track-terrain.js';

const POST = (x, z, r, ground) => ({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY: -50, maxY: ground.land(x, z) + 6 });

// Everything of the circuit that stands still, and what one can bump into
function buildTrackWorld(scene) {
  const ground = new TrackGround(), groundLight = new GroundLight(ground.map.land), still = new THREE.Group(), colliders = [];
  const materials = { build: buildMaterial(), rock: rockMaterial(), picture: pictureMaterial(signSheet()) };
  still.name = 'TrackStill';
  still.userData.still = true; // (scene-rows.js)
  const soil = groundMaterial(groundLight), line = racingLine(ground.path, ground.map.halfWidth);
  still.add(landChunks(ground, soil), outskirts(ground, soil), roadPieces(ground, line, roadMaterial(groundLight, ground.path.length)));

  const rocks = createRocks(ground, materials.rock), barriers = createBarriers(ground, materials.build), buildings = createBuildings(ground, materials);
  const free = (x, z, r) => rocks.solid.every((o) => Math.hypot(o.x - x, o.z - z) > o.r * 1.25 + r) && buildings.sites.every((o) => Math.hypot(o.x - x, o.z - z) > o.r + r + 1.5);
  const plants = createPlants(ground, materials, free);
  plants.group.name = 'TrackPlants'; // comes last: the bake spends less on it
  still.add(rocks.group, barriers.group, buildings.group, plants.group);
  for (const { x, z, r } of plants.solid) colliders.push(POST(x, z, r, ground));
  for (const { x, z, r } of rocks.solid) if (Math.hypot(x, z) < 1400) colliders.push(POST(x, z, r * 0.7, ground));
  colliders.push(...barriers.colliders, ...buildings.colliders);
  still.updateMatrixWorld(true);
  still.traverse((o) => {
    if (!o.isMesh) return;
    o.matrixAutoUpdate = false;
    if (o.castShadow) o.userData.inSunMap = true;
  });

  const grass = new DryGrass(ground, bladeMaterial(groundLight));
  for (const wheel of buildings.rotors) wheel.userData.pace = 0.7 + Math.abs(Math.sin(wheel.position.x)) * 0.8;
  scene.add(still, grass.group, ...buildings.rotors);
  // The ground throws shadows too: hills onto the road
  for (const { children } of still.children.slice(0, 1)) for (const o of children) o.userData.inSunMap = o.castShadow = true;
  return { ground, line, still, grass, colliders, groundLight, materials, rotors: buildings.rotors, free };
}

// The meshes whose corners carry baked light, always in the same order
function litMeshes(still) {
  const list = [];
  still.traverse((o) => { if (o.isMesh && o.geometry.attributes.baked) list.push(o); });
  return list;
}

export { buildTrackWorld, litMeshes };
