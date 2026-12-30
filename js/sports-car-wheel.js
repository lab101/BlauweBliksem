import * as THREE from 'three/webgpu';

const WHEEL_RADIUS = 0.345;
const AXLE = 1.3;
const HALF = 0.135;
const R = WHEEL_RADIUS;

const lathe = (points, segments = 48) => (
  new THREE.LatheGeometry(points.map(([r, x]) => new THREE.Vector2(r, x)), segments).rotateZ(-Math.PI / 2)
);

function spoke() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.028, 0.03);
  shape.lineTo(-0.016, 0.232);
  shape.lineTo(0.016, 0.232);
  shape.lineTo(0.028, 0.03);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.025, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 2 }).rotateY(Math.PI / 2);
}

// Parts of a wheel whose outside faces +x (side 1) or -x (side -1). The caliper does not spin.
function wheelParts(side) {
  const outward = (geometry) => (side > 0 ? geometry : geometry.rotateY(Math.PI));
  const spin = [
    ['rubber', lathe([[0.245, -HALF], [0.31, -HALF - 0.008], [R - 0.012, -HALF + 0.02], [R, -HALF + 0.05], [R, HALF - 0.05], [R - 0.012, HALF - 0.02], [0.31, HALF + 0.008], [0.245, HALF]])],
    ['alloy', lathe([[0.215, -HALF], [0.215, 0.04], [0.23, HALF - 0.01], [0.25, HALF + 0.002], [0.25, HALF - 0.02]])],
    ['carbon', new THREE.CylinderGeometry(0.045, 0.055, 0.05, 24).rotateZ(-Math.PI / 2).translate(HALF - 0.035, 0, 0)],
    ['disc', new THREE.CylinderGeometry(0.18, 0.18, 0.024, 36).rotateZ(Math.PI / 2).translate(0.01, 0, 0)]
  ];
  const blade = spoke();
  for (let i = 0; i < 10; i++) {
    spin.push(['alloy', blade.clone().translate(HALF - 0.055, 0, 0).rotateX((i / 10) * Math.PI * 2)]);
  }
  const caliper = new THREE.BoxGeometry(0.07, 0.17, 0.075).rotateX(-0.2 * side).translate(0.012, 0.03, 0.145 * side);
  return {
    spin: spin.map(([material, geometry]) => [material, outward(geometry)]),
    caliper: outward(caliper)
  };
}

export { WHEEL_RADIUS, AXLE, wheelParts };
