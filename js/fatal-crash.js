import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const LIMIT = 110 / 3.6; // m/s: the player's own speed from which a crash is the end
const HEAD_ON = 13; // m/s straight into the thing; less is a scrape or a push
const PAUSE = 0.9; // s of explosion before the game over screen

const isFatal = (own, hit) => own > LIMIT && hit > HEAD_ON;

// The bodywork as one shape, for the wreck
function wreckShape(body) {
  const parts = [];
  body.updateMatrixWorld();
  const back = body.matrixWorld.clone().invert(), place = new THREE.Matrix4();
  body.traverse(({ isMesh, geometry, matrixWorld }) => {
    if (!isMesh || !geometry.attributes.normal) return;
    const source = geometry.index ? geometry.toNonIndexed() : geometry, part = new THREE.BufferGeometry();
    for (const name of ['position', 'normal']) part.setAttribute(name, source.attributes[name].clone());
    part.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(source.attributes.position.count * 2), 2));
    parts.push(part.applyMatrix4(place.multiplyMatrices(back, matrixWorld)));
  });
  return mergeGeometries(parts);
}

// Hitting something solid too fast blows up the player's car. onEnd: when the explosion had its moment.
class FatalCrash {
  constructor({ car, explosions, onCrash, onEnd }) {
    Object.assign(this, { car, explosions, onCrash, onEnd, left: 0, active: false, pace: 0 });
    for (const { kind, body, wheelRadius, track, wheelbase } of car.cars) {
      if (!explosions.knows(kind)) explosions.addModel(kind, wreckShape(body), { wheelRadius, wheelX: track, wheelZ: wheelbase / 2 });
    }
  }

  // At the start of a frame, as a crash changes the speed before it is reported
  measure() {
    const { speed, vx = 0, vz = 0 } = this.car;
    this.pace = Math.hypot(speed, vx, vz);
  }

  // Into something solid, at `hit` m/s
  meet(hit) {
    if (this.active || !isFatal(this.pace, hit)) return;
    const { car } = this, { x, y, z } = car.position, { heading, kind, halfWidth, halfLength } = car;
    this.active = true;
    this.left = PAUSE;
    this.onCrash();
    this.explosions.blowUp({ source: car, kind, x, y, z, yaw: heading, paint: [0.09, 0.1, 0.12], halfWidth, halfLength, gone: () => car.model.show(false) });
    car.contactShadow.visible = false;
    this.hold();
  }

  hold() {
    const { car } = this;
    car.speed = car.vx = car.vz = car.angularVel = 0;
  }

  update(dt) {
    if (!this.active) return;
    this.hold();
    if (this.left <= 0) return;
    this.left -= dt;
    if (this.left <= 0) this.onEnd();
  }

  reset() {
    if (!this.active) return;
    this.active = false;
    this.left = 0;
    this.car.model.show(true);
    this.car.contactShadow.visible = true;
  }
}

export { FatalCrash, isFatal };
