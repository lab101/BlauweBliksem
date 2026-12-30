import { keepClear } from './keep-clear.js';
import { childOf } from './people-types.js';
import { hairColor, PersonRig } from './pedestrians.js';

const FAR = 130, HAND = 0.4; // m: not drawn beyond; between the two
const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

// Children who walk hand in hand with a parent
function createCompanions(crowd, wear, player) {
  const known = new Map();

  function childFor(p) {
    let child = known.get(p);
    if (child) return child;
    const i = p.index, person = childOf(i), seed = i * 2.7182818 + 5.1;
    child = { rig: new PersonRig({ ...person, seed }), wear: wear.dress(person.wear, seed, hairColor(seed)), side: i % 2 ? 1 : -1, x: Infinity, z: 0 };
    known.set(p, child);
    return child;
  }

  return {
    // ground(p, x, z): height of the pavement round p
    walk(p, dt, distance, ground) {
      if (distance > FAR) return;
      const child = childFor(p), { rig, side } = child, yaw = p.rig.yaw, x = p.x + Math.cos(yaw) * side * HAND, z = p.z - Math.sin(yaw) * side * HAND;
      if (!(Math.hypot(x - child.x, z - child.z) < 2)) Object.assign(child, { x, z });
      child.x = ease(child.x, x, 9, dt);
      child.z = ease(child.z, z, 9, dt);
      keepClear(child, player);
      rig.update(dt, child.x, child.z, yaw, ground, p, 0, true);
      // The arm on the parent's side reaches up
      rig.raiseArm(side > 0 ? 1 : 0, 0.42, -0.1);
      crowd.add(rig, distance);
      wear.draw(rig, child.wear, distance);
    }
  };
}

export { createCompanions };
