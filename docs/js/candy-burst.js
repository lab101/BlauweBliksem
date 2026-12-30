import * as THREE from 'three/webgpu';
import { vertexColor } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { candyGeometry } from './candy-model.js';

const TIME = 1.5; // s
const POP = 0.22, LEAVE = 0.3;
const DISTANCE = 1.2; // m in front of the camera
const COLORS = [0xff3b5c, 0xffc81f, 0x36d67a, 0x3da5ff, 0xb45cff, 0xff8a2a];
const COUNT = 6; // of each shape

const smooth = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const overshoot = (t) => { const k = Math.max(0, Math.min(1, t)) - 1; return 1 + 2.7 * k * k * k + 1.7 * k * k; };

function lollipopGeometry() {
  const parts = [new THREE.CylinderGeometry(1, 1, 0.42, 40, 1, true).rotateX(Math.PI / 2), new THREE.CylinderGeometry(0.1, 0.1, 2.2, 8).translate(0, -2, 0)];
  const swirl = (x, y) => ((Math.atan2(y, x) / (Math.PI * 2) + Math.hypot(x, y) * 0.9 + 2) * 3 % 1 > 0.5 ? 1 : 0.45);
  const shades = [() => 0.8, () => 0.95, swirl, swirl];
  // A swirl on both faces
  for (const side of [-1, 1]) {
    parts.push(new THREE.RingGeometry(0.001, 1, 40, 9).rotateY(side > 0 ? 0 : Math.PI).translate(0, 0, side * 0.21));
  }
  return mergeGeometries(parts.map((geometry, k) => {
    const g = geometry.toNonIndexed(), { position } = g.attributes;
    const colors = new Float32Array(position.count * 3);
    for (let i = 0; i < position.count; i++) colors.fill(shades[k](position.getX(i), position.getY(i)), i * 3, i * 3 + 3);
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return g;
  }));
}

// Sweets that pop up around the big message on screen, turn and fly off
function createCandyBurst(scene, message) {
  const material = new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.25, side: THREE.DoubleSide });
  material.emissiveNode = vertexColor().rgb.mul(0.12);
  const meshes = [candyGeometry(1, 2), lollipopGeometry().scale(0.95, 0.95, 0.95)].map((geometry, k) => {
    const mesh = new THREE.InstancedMesh(geometry, material, COUNT);
    mesh.instanceMatrix.array.fill(0);
    for (let i = 0; i < COUNT; i++) mesh.setColorAt(i, new THREE.Color(COLORS[(i * 2 + k) % COLORS.length]));
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  const pose = new THREE.Object3D(), matrix = new THREE.Matrix4();
  let age = Infinity, warmup = 3, box = null;

  // The words in units of half the screen's height, from its middle
  function measure() {
    const range = document.createRange();
    range.selectNodeContents(message);
    const { width } = range.getBoundingClientRect();
    const height = message.offsetHeight, unit = window.innerHeight / 2;
    // The animation has shrunk the words at this point, so their real width follows from the scale
    const scale = message.getBoundingClientRect().width / message.offsetWidth || 1;
    return { y: 1 - (message.offsetTop + height / 2) / unit, halfW: width / scale / 2 / unit, halfH: height / 2 / unit };
  }

  function show() {
    age = 0;
    box = measure();
  }

  function update(dt, camera) {
    age += dt;
    if (warmup > 0) warmup--;
    const active = age < TIME;
    for (const mesh of meshes) mesh.visible = active || warmup > 0;
    if (!active) return;
    camera.updateMatrixWorld();
    const unit = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * DISTANCE;
    const total = COUNT * meshes.length;
    const leave = smooth((age - TIME + LEAVE) / LEAVE);
    const edge = camera.aspect - 0.09;
    for (let i = 0; i < total; i++) {
      const mesh = meshes[i % 2], angle = (i + 0.5) / total * Math.PI * 2 + age * 0.22;
      const out = (0.55 + 0.45 * overshoot((age - i * 0.012) / POP)) * (1 + leave * 0.5);
      const x = Math.max(-edge, Math.min(edge, Math.cos(angle) * (box.halfW + 0.12) * out));
      const y = box.y + Math.sin(angle) * (box.halfH + 0.1) * out + Math.sin(age * 5 + i) * 0.012;
      pose.position.set(x * unit, y * unit, -DISTANCE);
      pose.rotation.set(Math.sin(age * 3 + i) * 0.5, age * (i % 4 < 2 ? 4 : -4) * (i % 2 ? 0.45 : 1) + i, Math.sin(i * 2.4) * 0.7);
      pose.scale.setScalar(Math.max(0, overshoot((age - i * 0.012) / POP)) * (1 - leave) * unit * (i % 2 ? 0.05 : 0.052) + 1e-6);
      pose.updateMatrix();
      mesh.setMatrixAt(i >> 1, matrix.multiplyMatrices(camera.matrixWorld, pose.matrix));
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true;
  }

  return { show, update };
}

export { createCandyBurst };
