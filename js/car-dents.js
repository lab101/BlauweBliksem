import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const DENT = 0.42, DEEP = 0.13; // m
const CRACKS = 14;

// A star of cracks, 1 m wide, facing +z
function star() {
  const parts = [];
  const strip = (x0, y0, x1, y1, w) => {
    const long = Math.hypot(x1 - x0, y1 - y0);
    parts.push(new THREE.PlaneGeometry(long, w).rotateZ(Math.atan2(y1 - y0, x1 - x0)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0));
  };
  const rays = 11, at = (i, r) => [Math.cos(i / rays * 6.283 + Math.sin(i * 5) * 0.2) * r, Math.sin(i / rays * 6.283 + Math.sin(i * 5) * 0.2) * r];
  for (let i = 0; i < rays; i++) {
    const reach = 0.3 + (i * 7 % 5) * 0.05;
    strip(0, 0, ...at(i, reach), 0.009);
    for (const r of [0.1, 0.2]) strip(...at(i, r), ...at(i + 1, r), 0.006);
  }
  return mergeGeometries(parts);
}

// Dents in the bodywork of the player's car and cracks in its windows, until it is repaired
function createCarDents(scene) {
  const cracks = new THREE.InstancedMesh(star(), new THREE.MeshStandardNodeMaterial({ color: 0xe8f0f2, roughness: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }), CRACKS);
  cracks.count = 0;
  cracks.frustumCulled = false;
  scene.add(cracks);
  const whole = new Map(); // mesh -> its own geometry
  const ray = new THREE.Raycaster(), from = new THREE.Vector3(), way = new THREE.Vector3(), point = new THREE.Vector3(), local = new THREE.Vector3(), inward = new THREE.Vector3(), pose = new THREE.Object3D(), back = new THREE.Matrix4();
  let warmup = 3;

  // Where a blow from (x, y, z) towards the car's middle lands: { point, normal } or null
  function strike(body, x, y, z, middle) {
    from.set(x, y, z);
    way.set(middle.x - x, 0, middle.z - z).normalize();
    ray.set(from, way);
    ray.far = 3;
    const hit = ray.intersectObject(body, true).find((h) => h.face && h.object.visible);
    return hit && { point: hit.point.clone(), normal: hit.face.normal.clone().transformDirection(hit.object.matrixWorld) };
  }

  function dent(body, at, way) {
    body.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const radius = DENT / (mesh.getWorldScale(local).x || 1);
      back.copy(mesh.matrixWorld).invert();
      point.copy(at).applyMatrix4(back);
      inward.copy(way).transformDirection(back).multiplyScalar(DEEP * radius / DENT);
      let { position } = (whole.has(mesh) ? mesh : { geometry: mesh.geometry }).geometry.attributes, touched = false;
      for (let i = 0; i < position.count; i++) {
        const far = Math.hypot(position.getX(i) - point.x, position.getY(i) - point.y, position.getZ(i) - point.z);
        if (far > radius) continue;
        if (!whole.has(mesh)) {
          whole.set(mesh, mesh.geometry);
          mesh.geometry = mesh.geometry.clone();
          position = mesh.geometry.attributes.position;
        }
        const share = (1 - (far / radius) ** 2) ** 2;
        position.setXYZ(i, position.getX(i) + inward.x * share, position.getY(i) + inward.y * share, position.getZ(i) + inward.z * share);
        touched = true;
      }
      if (touched) position.needsUpdate = true;
    });
  }

  function crack({ point: at, normal }) {
    if (cracks.count >= CRACKS) return;
    pose.position.copy(at).addScaledVector(normal, 0.012);
    pose.lookAt(point.copy(pose.position).add(normal));
    pose.rotateZ(Math.random() * 6);
    pose.scale.setScalar(0.34 + Math.random() * 0.22);
    pose.updateMatrix();
    cracks.setMatrixAt(cracks.count++, pose.matrix);
    cracks.instanceMatrix.needsUpdate = true;
  }

  function repair() {
    for (const [mesh, geometry] of whole) {
      mesh.geometry.dispose();
      mesh.geometry = geometry;
    }
    whole.clear();
    cracks.count = 0;
  }

  return {
    strike, dent, crack, repair,
    update() {
      cracks.visible = cracks.count > 0 || warmup > 0;
      if (warmup > 0) warmup--;
    }
  };
}

export { createCarDents };
