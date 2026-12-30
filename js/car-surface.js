import * as THREE from 'three/webgpu';

const LOWEST = 0.3; // m: leaves out the shadow under the car
const local = new THREE.Matrix4(), own = new THREE.Matrix4(), point = new THREE.Vector3();
const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();

const ball = new THREE.Sphere();

const shown = (object, root) => {
  for (let at = object; at && at !== root; at = at.parent) if (!at.visible) return false;
  return true;
};

// The triangles of what shows of `root` around (x, z), in its own space. Answers what lies on top at a point.
function readSurface(root, x, z, reach, skip) {
  const triangles = [];
  root.updateWorldMatrix(true, true);
  const inverse = new THREE.Matrix4().copy(root.matrixWorld).invert();
  root.traverse((mesh) => {
    if (!mesh.isMesh || mesh === skip || mesh.isSkinnedMesh || !mesh.geometry.attributes.position || !shown(mesh, root)) return;
    if (mesh.isInstancedMesh && mesh.count !== 1) return;
    local.multiplyMatrices(inverse, mesh.matrixWorld);
    if (mesh.isInstancedMesh) local.multiply(mesh.getMatrixAt(0, own) ?? own);
    const { attributes: { position }, index } = mesh.geometry;
    const { array, itemSize } = position, m = local.elements, order = index?.array;
    if (position.isInterleavedBufferAttribute) return;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    ball.copy(mesh.geometry.boundingSphere).applyMatrix4(local);
    if (Math.abs(ball.center.x - x) > ball.radius + reach || Math.abs(ball.center.z - z) > ball.radius + reach) return;
    // Plain numbers: some cars have hundreds of thousands of triangles
    const count = order ? index.count : position.count;
    for (let i = 0; i < count; i += 3) {
      let left = 0, right = 0, back = 0, front = 0;
      for (let k = 0; k < 3; k++) {
        const v = (order ? order[i + k] : i + k) * itemSize, px = array[v], py = array[v + 1], pz = array[v + 2];
        const wx = m[0] * px + m[4] * py + m[8] * pz + m[12] - x, wz = m[2] * px + m[6] * py + m[10] * pz + m[14] - z;
        if (wx > reach) right++; else if (wx < -reach) left++;
        if (wz > reach) front++; else if (wz < -reach) back++;
      }
      if (left === 3 || right === 3 || back === 3 || front === 3) continue;
      const corners = [];
      for (let k = 0; k < 3; k++) corners.push(...a.fromBufferAttribute(position, order ? order[i + k] : i + k).applyMatrix4(local).toArray());
      if (Math.max(corners[1], corners[4], corners[7]) > LOWEST) triangles.push(corners);
    }
  });

  // { y, normal } or null
  return function top(px, pz) {
    let best = null, height = LOWEST;
    for (const t of triangles) {
      const e = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]);
      if (Math.abs(e) < 1e-9) continue;
      const u = ((t[5] - t[8]) * (px - t[6]) + (t[6] - t[3]) * (pz - t[8])) / e, v = ((t[8] - t[2]) * (px - t[6]) + (t[0] - t[6]) * (pz - t[8])) / e;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const y = u * t[1] + v * t[4] + (1 - u - v) * t[7];
      if (y > height) [height, best] = [y, t];
    }
    if (!best) return null;
    a.set(best[0], best[1], best[2]);
    b.set(best[3], best[4], best[5]).sub(a);
    c.set(best[6], best[7], best[8]).sub(a);
    const normal = point.crossVectors(b, c).normalize().clone();
    return { y: height, normal: normal.y < 0 ? normal.negate() : normal };
  };
}

export { readSurface };
