import * as THREE from 'three/webgpu';
import { Fn, abs, attribute, float, mix, positionGeometry, positionLocal, smoothstep, time, uv, vec2, vec3 } from 'three/tsl';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hoops } from './stadium-layout.js';
import { tableNoise } from './tsl-materials.js';

const TONGUES = 64, TUBE = 0.2, SEEN = 420, SPARKS = 90; // per hoop, m, m, m
const LAMP = 90;

function flameMaterial() {
  const material = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const seed = attribute('seed', 'float'), sway = positionGeometry.y.mul(positionGeometry.y).mul(0.32);
  material.positionNode = positionLocal.add(vec3(time.mul(3.1).add(seed.mul(17)).sin(), 0, time.mul(2.7).add(seed.mul(29)).cos()).mul(sway));
  material.colorNode = Fn(() => {
    const at = uv(), up = at.y, rise = time.mul(2.3).add(seed.mul(31));
    const wild = tableNoise(vec2(at.x.mul(3).add(seed.mul(57)), up.mul(2.4).sub(rise))).x.mul(0.6).add(tableNoise(vec2(at.x.mul(7).add(seed.mul(13)), up.mul(5).sub(rise.mul(1.7)))).y.mul(0.4));
    const wide = float(1).sub(up).pow(0.7).mul(0.95).mul(smoothstep(0, 0.12, up).mul(0.4).add(0.6)), edge = smoothstep(0, 0.45, wide.sub(abs(at.x.sub(0.5)).mul(2)).add(wild.sub(0.5).mul(0.9)));
    const heat = edge.mul(smoothstep(1, 0.35, up.add(wild.mul(0.4)))).toVar();
    return mix(vec3(1, 0.08, 0.005), mix(vec3(1, 0.36, 0.03), vec3(1, 0.82, 0.36), smoothstep(0.55, 1, heat)), smoothstep(0.1, 0.6, heat)).mul(heat).mul(1.15);
  })();
  return material;
}

// The rings on their posts, in one piece
function frames() {
  const parts = hoops.flatMap(({ x, y, z, r, turned }) => {
    const turn = (g) => (turned ? g : g.rotateY(Math.PI / 2)).translate(x, 0, z), list = [turn(new THREE.TorusGeometry(r, TUBE, 12, 72).translate(0, y, 0))];
    for (const s of [-1, 1]) {
      list.push(turn(new THREE.CylinderGeometry(0.16, 0.2, y, 14).translate(s * (r + 0.3), y / 2, 0)), turn(new THREE.CylinderGeometry(0.7, 0.8, 0.3, 18).translate(s * (r + 0.3), 0.4, 0)));
      for (const lean of [-1, 1]) list.push(turn(new THREE.CylinderGeometry(0.07, 0.07, 3.6, 8).rotateX(lean * 0.6).translate(s * (r + 0.3), 1.6, -lean * 1)));
    }
    return list;
  });
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.MeshStandardNodeMaterial({ color: 0x1b1c1f, roughness: 0.55, metalness: 0.6 }));
  mesh.castShadow = true;
  return mesh;
}

function flames() {
  const one = new THREE.PlaneGeometry(1, 1, 1, 4).translate(0, 0.5, 0), geometry = mergeGeometries([one, one.clone().rotateY(Math.PI / 2)]);
  const seeds = new Float32Array(hoops.length * TONGUES), mesh = new THREE.InstancedMesh(geometry, flameMaterial(), seeds.length), pose = new THREE.Object3D();
  hoops.forEach(({ x, y, z, r, turned }, h) => {
    for (let i = 0; i < TONGUES; i++) {
      const n = h * TONGUES + i, a = i / TONGUES * Math.PI * 2, side = Math.cos(a) * r, dice = (n * 0.618) % 1;
      seeds[n] = dice;
      pose.position.set(x + (turned ? side : 0), y + Math.sin(a) * r - 0.16, z + (turned ? 0 : side));
      pose.scale.set(1.05 + dice * 0.35, 1.3 + ((n * 0.37) % 1) * 0.9, 1.05 + dice * 0.35);
      pose.updateMatrix();
      mesh.setMatrixAt(n, pose.matrix);
    }
  });
  geometry.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 1));
  mesh.frustumCulled = false;
  return mesh;
}

class FireHoops {
  constructor() {
    this.group = new THREE.Group();
    this.flames = flames();
    this.lamps = hoops.map(({ x, y, z }) => {
      const lamp = new THREE.PointLight(0xff7a24, 0, 34, 1.6);
      lamp.position.set(x, y, z);
      return lamp;
    });
    this.group.add(frames(), this.flames, ...this.lamps);
    this.time = 0;
  }

  update(dt, eye, night, particles) {
    this.time += dt;
    hoops.forEach(({ x, y, z, r, turned }, i) => {
      const away = Math.hypot(eye.x - x, eye.z - z), near = away < SEEN, t = this.time;
      this.lamps[i].intensity = near ? LAMP * (0.12 + night * 0.88) * (0.85 + 0.1 * Math.sin(t * 13 + i * 2) + 0.07 * Math.sin(t * 23.7 + i)) : 0;
      if (away > SPARKS || !particles || Math.random() > dt * 9) return;
      const a = Math.random() * Math.PI * 2, side = Math.cos(a) * r;
      particles.sparks(1, { x: x + (turned ? side : 0), y: y + Math.sin(a) * r, z: z + (turned ? 0 : side), ground: 0.3, burst: 0.8, up: 2.2, life: [0.5, 1.2] });
    });
  }
}

export { FireHoops };
