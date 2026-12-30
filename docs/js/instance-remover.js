// Finds instances of the static city by their matrix, whichever culling chunk or shadow stand-in they ended up in.
function createInstanceRemover(roots, scene) {
  const meshes = [];
  const removed = [];
  const collect = (o) => {
    if (!o.isInstancedMesh || o.geometry.attributes.aTreeData) return;
    if (!o.boundingSphere) o.computeBoundingSphere();
    meshes.push(o);
  };
  for (const root of roots) root.traverse(collect);
  for (const o of scene.children) if (o.userData.shadowProxy) collect(o);

  function find(matrix, visit) {
    const m = new Float32Array(matrix.elements);
    const x = m[12], y = m[13], z = m[14];
    for (const mesh of meshes) {
      const { center, radius } = mesh.boundingSphere;
      if ((center.x - x) ** 2 + (center.z - z) ** 2 > (radius + 1) ** 2) continue;
      const a = mesh.instanceMatrix.array;
      for (let o = 0; o < mesh.count * 16; o += 16) {
        if (a[o + 12] !== x || a[o + 14] !== z || a[o + 13] !== y) continue;
        let same = true;
        for (let k = 0; k < 11 && same; k++) same = a[o + k] === m[k];
        if (same) visit(mesh, o);
      }
    }
  }

  // The visible meshes that draw `matrix`
  function parts(matrix) {
    const found = [];
    find(matrix, (mesh) => {
      if (!mesh.userData.shadowProxy) found.push({ geometry: mesh.geometry, material: mesh.material });
    });
    return found;
  }

  function remove(matrix) {
    find(matrix, (mesh, o) => {
      removed.push({ mesh, o, values: mesh.instanceMatrix.array.slice(o, o + 11) });
      mesh.instanceMatrix.array.fill(0, o, o + 11);
      mesh.instanceMatrix.addUpdateRange(o, 16);
      mesh.instanceMatrix.needsUpdate = true;
    });
  }

  // Puts everything back
  function restore() {
    for (const { mesh, o, values } of removed.reverse()) {
      mesh.instanceMatrix.array.set(values, o);
      mesh.instanceMatrix.addUpdateRange(o, 16);
      mesh.instanceMatrix.needsUpdate = true;
    }
    removed.length = 0;
  }

  return { parts, remove, restore };
}

export { createInstanceRemover };
