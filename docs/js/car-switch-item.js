import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const TURN = 1.1; // s that each vehicle shows
const LENGTH = 1.7, LARGEST = 0.62, RADIUS = 1.12, TUBE = 0.07, GAP = 0.5;

// Two arrows round, about 2.4 m across
function switchArrows() {
  const parts = [];
  for (const start of [0, Math.PI]) {
    const arc = Math.PI - GAP, end = start + arc;
    parts.push(
      new THREE.TorusGeometry(RADIUS, TUBE, 10, 28, arc).rotateZ(start),
      new THREE.SphereGeometry(TUBE, 10, 8).translate(Math.cos(start) * RADIUS, Math.sin(start) * RADIUS, 0),
      new THREE.ConeGeometry(0.2, 0.36, 14).translate(0, 0.14, 0).rotateZ(end).translate(Math.cos(end) * RADIUS, Math.sin(end) * RADIUS, 0)
    );
  }
  return mergeGeometries(parts);
}

// The vehicle that shows at a moment: every normal one in turn, but not the one the player is in
function shownAt(cars, current, elapsed) {
  const choice = cars.filter((car) => !car.special && car !== current);
  return choice[Math.floor(elapsed / TURN) % choice.length];
}

function miniature(car) {
  const root = new THREE.Group();
  root.name = 'Miniature ' + car.kind;
  const hidden = !car.body.visible;
  if (hidden) car.show(true);
  root.add(car.body.clone());
  if (!car.leans) for (const { steerPivot } of car.wheels) root.add(steerPivot.clone());
  if (hidden) car.show(false);
  root.traverse((part) => { part.castShadow = false; });
  root.userData.size = Math.min(LARGEST, LENGTH / 2 / car.halfLength);
  root.visible = false;
  return root;
}

// Small copies of the player's vehicles, one at a time inside the arrows on the road
function createCarShowcase({ scene, cars, current }) {
  const models = new Map(cars.filter((car) => !car.special).map((car) => [car, miniature(car)]));
  for (const model of models.values()) scene.add(model);
  let shown = null;

  return {
    get car() { return shown; },
    show(x, y, z, angle, size, elapsed) {
      const next = shownAt(cars, current(), elapsed);
      if (next !== shown) {
        if (shown) models.get(shown).visible = false;
        shown = next;
      }
      const model = models.get(shown), since = (elapsed % TURN) / TURN;
      model.visible = true;
      model.position.set(x, y - 0.36, z);
      model.rotation.y = angle;
      model.scale.setScalar(model.userData.size * size * (1 - 0.6 * Math.exp(-since * 14)));
      model.updateMatrixWorld(); // the scene does not do this by itself
    },
    hide() {
      if (shown) models.get(shown).visible = false;
      shown = null;
    }
  };
}

export { createCarShowcase, shownAt, switchArrows, TURN };
