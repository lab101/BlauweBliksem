import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { swirlCone } from './ice-cream-cone.js';

// The ice cream that turns round on the road, about 1.9 m tall
function iceCreamItem() {
  const shade = new THREE.Color();
  return mergeGeometries(swirlCone({ fine: 0.7 }).map(({ geometry, tint }) => {
    const shape = geometry.index ? geometry.toNonIndexed() : geometry, colors = new Float32Array(shape.attributes.position.count * 3);
    shade.set(tint);
    for (let i = 0; i < colors.length; i += 3) shade.toArray(colors, i);
    shape.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return shape;
  })).translate(0, -0.95, 0).rotateZ(0.16);
}

export { iceCreamItem };
