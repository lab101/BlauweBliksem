import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vertexColor } from 'three/tsl';
import { PROPS } from './street-scene-models.js';

const ROOM = 32; // of each thing at once, unless said otherwise

// Draws the things of the scenes on the street, one draw for each kind. map: a picture on them, instead of a glow
function createSceneProps(scene, models = PROPS, map = null, room = ROOM) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide });
  if (map) material.colorNode = vertexColor().rgb.mul(texture(map, uv()).rgb);
  else material.emissiveNode = vertexColor().rgb.mul(attribute('glow', 'float'));
  const around = new THREE.Sphere(new THREE.Vector3(), 1), pose = new THREE.Object3D(), kinds = {};
  let warmup = 3;
  pose.rotation.order = 'YXZ';
  for (const [name, make] of Object.entries(models)) {
    const mesh = new THREE.InstancedMesh(make(), material, room);
    mesh.name = 'StreetProps';
    mesh.instanceMatrix.array.fill(0);
    mesh.castShadow = name !== 'carpet';
    mesh.receiveShadow = true;
    mesh.boundingSphere = around;
    scene.add(mesh);
    kinds[name] = { mesh, count: 0 };
  }
  return {
    material,
    geometry: (kind) => kinds[kind].mesh.geometry,
    // things: { kind, x, y, z, yaw, pitch, roll, size }
    draw(things) {
      around.makeEmpty();
      for (const one of Object.values(kinds)) one.count = 0;
      for (const { kind, x, y, z, yaw = 0, pitch = 0, roll = 0, size = 1 } of things) {
        const one = kinds[kind];
        if (!one || one.count >= room) continue;
        pose.position.set(x, y, z);
        pose.rotation.set(pitch, yaw, roll);
        pose.scale.setScalar(size);
        pose.updateMatrix();
        around.expandByPoint(pose.position);
        one.mesh.setMatrixAt(one.count++, pose.matrix);
      }
      around.radius = Math.max(0, around.radius) + 3;
      for (const { mesh, count } of Object.values(kinds)) {
        mesh.visible = count > 0 || warmup > 0;
        mesh.count = Math.max(1, count);
        mesh.instanceMatrix.needsUpdate = true;
      }
      if (warmup > 0) warmup--;
    }
  };
}

export { createSceneProps };
