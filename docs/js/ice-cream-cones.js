import * as THREE from 'three/webgpu';
import { attribute, mix, vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './motorcycle-model.js';
import { swirlCone } from './ice-cream-cone.js';
import { FLAVOURS } from './ice-cream-flavours.js';

const CAPACITY = 24, SIZE = 0.19, GRIP = 0.42; // GRIP: where a hand holds it, of its own height in m
const ICE = 0xffffff;

function coneGeometry() {
  // `glow` tells which parts take the colour of the flavour
  return mergeGeometries(swirlCone({ ice: ICE, fine: 0.6 }).map(({ geometry, tint }) => {
    const part = paint(geometry, tint, tint === ICE ? 1 : 0);
    part.setAttribute('ice', part.getAttribute('glow'));
    return part.deleteAttribute('glow');
  })).translate(0, -GRIP, 0).scale(SIZE, SIZE, SIZE);
}

// Ice creams on their way from the van and in children's hands
function createIceCreamCones(scene) {
  const geometry = coneGeometry(), flavours = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY * 3), 3);
  geometry.setAttribute('flavour', flavours);
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.5 });
  material.colorNode = mix(vertexColor().rgb, attribute('flavour', 'vec3'), attribute('ice', 'float'));
  const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
  mesh.instanceMatrix.array.fill(0);
  mesh.castShadow = true;
  mesh.frustumCulled = false;
  mesh.count = 1;
  scene.add(mesh);
  const colors = FLAVOURS.map(({ ice }) => new THREE.Color(ice)), pose = new THREE.Object3D(), flights = [];
  pose.rotation.order = 'YXZ';
  let used = 0, warmup = 3;

  function draw({ x, y, z, heading, tip = 0 }, flavour) {
    if (used >= CAPACITY) return;
    pose.position.set(x, y, z);
    pose.rotation.set(tip, heading, 0);
    pose.updateMatrix();
    mesh.setMatrixAt(used, pose.matrix);
    colors[flavour].toArray(flavours.array, used * 3);
    used++;
  }

  return {
    // from: a place; to(): where it is wanted by now
    hand(flavour, from, to, seconds, done) { flights.push({ flavour, from, to, seconds, done, age: 0 }); },
    clear() { flights.length = 0; },
    // held: [{ flavour, x, y, z, heading, tip }]
    update(dt, held) {
      used = 0;
      for (const flight of [...flights]) {
        const { flavour, from, to, seconds, done } = flight, t = Math.min(1, (flight.age += dt) / seconds), end = to();
        if (t === 1) {
          flights.splice(flights.indexOf(flight), 1);
          done();
        } else draw({ x: from.x + (end.x - from.x) * t, y: from.y + (end.y - from.y) * t + Math.sin(t * Math.PI) * 0.28, z: from.z + (end.z - from.z) * t, heading: end.heading + t * Math.PI * 2 }, flavour);
      }
      for (const cone of held) draw(cone, cone.flavour);
      if (warmup > 0) warmup--;
      mesh.visible = used > 0 || warmup > 0;
      if (!used) return;
      mesh.count = used;
      mesh.instanceMatrix.needsUpdate = flavours.needsUpdate = true;
    }
  };
}

export { createIceCreamCones };
