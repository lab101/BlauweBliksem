const moves = (material) => [material].flat().some((m) => m.positionNode || m.alphaTest || m.alphaTestNode || m.maskNode);

// Marks all that casts a shadow and never moves: those shadows can be worked out ahead (sun-map.js). `roots`: the parts
// of the city that stand still. Trees wave, and show more leaves from nearby
function markStill(scene, roots) {
  for (const o of [...roots, ...scene.children.filter((child) => child.userData.shadowProxy)]) o.userData.still = true; // (scene-rows.js)
  const mark = (o) => {
    if (o.isMesh && o.castShadow && !moves(o.material) && !o.geometry.attributes.aTreeData) o.userData.inSunMap = true;
  };
  for (const o of scene.children) if (o.userData.shadowProxy) mark(o);
  for (const root of roots) root.traverse(mark);
}

export { markStill };
