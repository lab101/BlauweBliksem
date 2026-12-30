import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { personAppearance } from './pedestrians.js';

// Who sits in the back of the player's taxi, for its glass (cabinInterior in cars.js)
const taxiGuest = {
  present: uniform(0), pick: uniform(0),
  skin: uniform(new THREE.Color()), hair: uniform(new THREE.Color()), cloth: uniform(new THREE.Color())
};

// Colours are packed as square roots, a byte each
const unpack = (packed, color) => {
  const part = (i) => ((Math.floor(packed / 256 ** i) % 256) / 255) ** 2;
  color.value.setRGB(part(0), part(1), part(2));
};

// customer: who got in, or null for an empty seat
function seatGuest(customer) {
  taxiGuest.present.value = customer ? 1 : 0;
  if (!customer) return;
  const [skin, hair, cloth] = personAppearance(customer.seed, customer.rig.female, customer.look);
  unpack(skin, taxiGuest.skin);
  unpack(hair, taxiGuest.hair);
  unpack(cloth, taxiGuest.cloth);
  taxiGuest.pick.value = customer.seed * 0.618 % 1;
}

export { taxiGuest, seatGuest };
