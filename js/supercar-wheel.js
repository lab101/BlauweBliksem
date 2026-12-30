import * as THREE from 'three/webgpu';
import { WHEEL_RADIUS as R } from './supercar-lines.js';

const SPOKES = 7;

const lathe = (points) => new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), 48).rotateZ(-Math.PI / 2);
const slab = (corners, depth) => new THREE.ExtrudeGeometry(new THREE.Shape(corners.map(([x, y]) => new THREE.Vector2(x, y))), { depth, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1 }).rotateY(Math.PI / 2);

// Parts of a wheel whose outside faces +x (side 1) or -x (side -1). The caliper does not spin.
function wheelParts(side, front) {
  const HALF = front ? 0.135 : 0.185;
  const outward = (geometry) => (side > 0 ? geometry : geometry.rotateY(Math.PI));
  const spin = [
    ['rubber', lathe([[0.268, -HALF], [0.32, -HALF - 0.006], [R - 0.01, -HALF + 0.02], [R, -HALF + 0.05], [R, HALF - 0.05], [R - 0.01, HALF - 0.02], [0.32, HALF + 0.006], [0.268, HALF]])],
    ['carbon', lathe([[0.235, -HALF], [0.235, 0.05], [0.252, HALF - 0.012], [0.272, HALF + 0.002], [0.272, HALF - 0.02]])],
    ['carbon', new THREE.CylinderGeometry(0.03, 0.05, 0.05, 6).rotateZ(-Math.PI / 2).translate(HALF - 0.04, 0, 0)],
    ['alloy', lathe([[0.266, HALF - 0.004], [0.274, HALF + 0.004], [0.278, HALF - 0.004]])],
    ['disc', new THREE.CylinderGeometry(0.2, 0.2, 0.024, 36).rotateZ(Math.PI / 2).translate(0.01, 0, 0)]
  ];
  // Thin forked spokes with a bright edge
  for (let i = 0; i < SPOKES; i++) {
    const turn = (geometry, out) => geometry.translate(HALF - out, 0, 0).rotateX((i / SPOKES) * Math.PI * 2);
    spin.push(['carbon', turn(slab([[-0.017, 0.02], [-0.012, 0.13], [-0.058, 0.25], [-0.036, 0.256], [0, 0.155], [0.036, 0.256], [0.058, 0.25], [0.012, 0.13], [0.017, 0.02]], 0.024), 0.055)]);
    spin.push(['alloy', turn(slab([[0.012, 0.13], [0.052, 0.25], [0.057, 0.248], [0.016, 0.125]], 0.026), 0.0535)]);
  }
  const caliper = new THREE.BoxGeometry(0.07, 0.19, 0.08).rotateX(-0.2 * side).translate(0.012, 0.03, 0.16 * side);
  return { spin: spin.map(([material, geometry]) => [material, outward(geometry)]), caliper: outward(caliper) };
}

export { wheelParts };
