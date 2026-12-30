import * as THREE from 'three/webgpu';

const UP = new THREE.Vector3(0, 1, 0), BACK = new THREE.Vector3(0, 0, 1);

// A flat bar from a to b, `wide` along the car's skin and `thick` off it
function bar(a, b, wide, thick = wide) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b), along = to.clone().sub(from), long = along.length();
  along.normalize();
  const side = new THREE.Vector3().crossVectors(along, Math.abs(along.y) > 0.9 ? BACK : UP).normalize(), up = new THREE.Vector3().crossVectors(along, side);
  return new THREE.BoxGeometry(wide, thick, long).applyMatrix4(new THREE.Matrix4().makeBasis(side, up, along).setPosition(from.add(to).multiplyScalar(0.5)));
}

// A plate with corners [x, y], `deep` along z
const plate = (corners, deep) => new THREE.ExtrudeGeometry(new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y))), { depth: deep, bevelEnabled: false });
const flip = (corners, side) => (side > 0 ? corners : corners.map(([x, y]) => [-x, y]).reverse());

export { bar, flip, plate };
