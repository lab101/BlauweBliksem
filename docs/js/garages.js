import * as THREE from 'three/webgpu';
import { attribute, float, fract, sin, smoothstep, step, texture, time, uv, vec3, vertexColor, mix } from 'three/tsl';
import { DEPTH, DOOR, TALL, WIDTH, garageGeometry, neonGeometry, pictureGeometry } from './garage-model.js';
import { garagePicture } from './garage-picture.js';
import { paintedMaterial } from './pizza-store-model.js';
import { transparentEffectMRT } from './tsl-materials.js';

const VIEW = 520; // m

function signMaterial() {
  const map = garagePicture();
  const material = new THREE.MeshStandardNodeMaterial({ roughness: 0.6 });
  const picture = texture(map, uv()).rgb;
  // One letter of the sign now and then falters, like old neon
  const letter = step(0.465, uv().x).mul(step(uv().x, 0.544)).mul(step(0.6, uv().y)).mul(step(uv().y, 0.8));
  const falters = step(0.55, sin(time.mul(0.9)).mul(sin(time.mul(1.7)))).mul(step(0, sin(time.mul(47))));
  const isSign = step(0.6, uv().y).max(step(0.75, uv().x));
  material.colorNode = picture.mul(0.25);
  material.emissiveNode = picture.mul(mix(0.55, 2.1, isSign)).mul(letter.mul(falters).mul(0.85).oneMinus());
  return material;
}

function neonMaterial() {
  const material = new THREE.MeshBasicNodeMaterial();
  const phase = attribute('glow', 'float');
  const flash = smoothstep(0.5, 0, fract(time.mul(1.3).sub(phase))).mul(0.9).add(0.1);
  material.colorNode = vertexColor().rgb.mul(mix(flash, float(1), step(phase, -0.5))).mul(2.6);
  return material;
}

// The light of the neon on the pavement
function poolMaterial() {
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending });
  const across = uv().x.sub(0.5).abs().mul(2), out = uv().y.oneMinus();
  material.colorNode = mix(vec3(0.05, 0.6, 1), vec3(1, 0.08, 0.5), across).mul(sin(time.mul(2)).mul(0.06).add(0.5));
  material.opacityNode = smoothstep(1, 0.2, across).mul(smoothstep(1, 0, out));
  material.mrtNode = transparentEffectMRT;
  return material;
}

// The garages of the city at `sites` { x, z, heading, lane }: x, z in the middle of the wall behind it
function createGarages({ scene, sites, groundAt, addCollider }) {
  const garages = sites.map((site) => {
    const s = Math.sin(site.heading), c = Math.cos(site.heading), y = groundAt(site.x + s * 1.5, site.z + c * 1.5);
    const hx = (WIDTH / 2 - DOOR.half) / 2, hz = DEPTH / 2;
    for (const side of [-1, 1]) {
      const cx = site.x + s * hz + c * side * (DOOR.half + hx), cz = site.z + c * hz - s * side * (DOOR.half + hx);
      const ex = Math.abs(c) * hx + Math.abs(s) * hz, ez = Math.abs(s) * hx + Math.abs(c) * hz;
      addCollider({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY: 0, maxY: y + TALL, obb: { cx, cz, hx, hz, cs: c, sn: s } });
    }
    return { ...site, y };
  });
  const pool = new THREE.PlaneGeometry(WIDTH + 1, 4.2).rotateX(-Math.PI / 2).translate(0, 0.035, DEPTH + 2.1);
  const pose = new THREE.Object3D();
  const meshes = [[garageGeometry(), paintedMaterial()], [pictureGeometry(), signMaterial()], [neonGeometry(), neonMaterial()], [pool, poolMaterial()]].map(([geometry, material], i) => {
    const mesh = new THREE.InstancedMesh(geometry, material, garages.length);
    mesh.castShadow = i === 0;
    mesh.receiveShadow = i < 2;
    mesh.frustumCulled = false;
    if (i === 3) mesh.renderOrder = 2;
    garages.forEach((g, k) => {
      pose.position.set(g.x, g.y, g.z);
      pose.rotation.y = g.heading;
      pose.updateMatrix();
      mesh.setMatrixAt(k, pose.matrix);
    });
    scene.add(mesh);
    return mesh;
  });
  let warmup = 3, shown = null;

  const nearest = ({ x, z }) => garages.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));

  function update(position) {
    if (warmup > 0) warmup--;
    const near = nearest(position);
    const visible = warmup > 0 || Math.hypot(near.x - position.x, near.z - position.z) < VIEW;
    // They are far apart: only the closest one is drawn
    const other = visible && near !== shown;
    if (other) { shown = near; pose.position.set(near.x, near.y, near.z); pose.rotation.y = near.heading; pose.updateMatrix(); }
    for (const mesh of meshes) {
      mesh.visible = visible;
      mesh.count = 1;
      if (other) { mesh.setMatrixAt(0, pose.matrix); mesh.instanceMatrix.needsUpdate = true; }
    }
  }

  return { garages, nearest, update };
}

export { createGarages };
