import * as THREE from 'three/webgpu';
import { abs, float, fract, smoothstep, time, uv, vec3 } from 'three/tsl';
import { transparentEffectMRT } from './tsl-materials.js';

const CAPACITY = 7, RADIUS = 3.6, HEIGHT = 8;

// Glowing circles on the street with light rising from them, where the player has to stop.
// Call show() for each one every frame, then flush().
function createStopCircles(scene) {
  const from = uv().sub(0.5).length().mul(2);
  const band = (at, wide) => smoothstep(wide, wide * 0.4, abs(from.sub(at)));
  const wave = fract(time.mul(0.75)).oneMinus();
  const flat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  flat.colorNode = vec3(1.5);
  flat.opacityNode = band(0.9, 0.09).add(band(wave.mul(0.8), 0.07).mul(wave).mul(0.8)).add(smoothstep(0.95, 0.9, from).mul(0.2)).min(1);
  const beam = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide });
  beam.colorNode = vec3(1.3);
  beam.opacityNode = float(1).sub(uv().y).pow(2).mul(0.34);
  const meshes = [
    [new THREE.PlaneGeometry(RADIUS * 2, RADIUS * 2).rotateX(-Math.PI / 2).translate(0, 0.05, 0), flat, 2],
    [new THREE.CylinderGeometry(RADIUS * 0.93, RADIUS * 0.93, HEIGHT, 40, 1, true).translate(0, HEIGHT / 2, 0), beam, 5]
  ].map(([geometry, material, order]) => {
    material.mrtNode = transparentEffectMRT;
    const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
    mesh.instanceMatrix.array.fill(0);
    for (let i = 0; i < CAPACITY; i++) mesh.setColorAt(i, new THREE.Color(0xffffff));
    mesh.count = 1;
    mesh.frustumCulled = false;
    mesh.renderOrder = order;
    scene.add(mesh);
    return mesh;
  });
  const matrix = new THREE.Matrix4(), color = new THREE.Color();
  let used = 0, warmup = 3;

  return {
    show(x, y, z, hex, size = 1) {
      if (used >= CAPACITY || size <= 0) return;
      matrix.makeScale(size, size, size).setPosition(x, y, z);
      color.set(hex);
      for (const mesh of meshes) {
        mesh.setMatrixAt(used, matrix);
        mesh.setColorAt(used, color);
      }
      used++;
    },
    flush() {
      if (warmup > 0) warmup--;
      for (const mesh of meshes) {
        mesh.visible = used > 0 || warmup > 0;
        if (!used) continue;
        mesh.count = used;
        mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
      }
      used = 0;
    }
  };
}

export { createStopCircles };
