import * as THREE from 'three/webgpu';
import { Fn, attribute, cos, float, fract, mix, rotateUV, sin, smoothstep, texture, time, uv, vec2, vec3 } from 'three/tsl';
import { cityUniforms, getSmokeCloudTexture, transparentEffectMRT } from './tsl-materials.js';

const VENTS = 7, PUFFS = 14, SEEN = 85, MOVED = 8; // of the gratings near the player

function steam({ wide, high, size: puff }) {
  const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false });
  material.mrtNode = transparentEffectMRT;
  const at = attribute('aVent', 'vec4'), seed = at.w, life = fract(time.mul(0.17).add(seed.mul(7.31)));
  // A train passes: the air comes in long breaths, each grating at its own time
  const breath = smoothstep(-0.1, 0.75, sin(time.mul(0.31).add(floorOf(seed).mul(2.4))));
  material.positionNode = Fn(() => {
    const sway = sin(life.mul(5).add(seed.mul(31))).mul(life).mul(0.35), spread = fract(seed.mul(57.7)).sub(0.5);
    return vec3(at.x.add(spread.mul(wide)).add(sway).add(life.mul(life).mul(0.8)), at.y.add(life.pow(0.8).mul(high)), at.z.add(fract(seed.mul(91.3)).sub(0.5).mul(wide)).add(cos(life.mul(4).add(seed.mul(17))).mul(life).mul(0.3)));
  })();
  const size = mix(float(0.5), 2.1, life.pow(0.7)).mul(puff);
  material.scaleNode = vec2(size, size);
  const cloud = texture(getSmokeCloudTexture(), rotateUV(uv(), seed.mul(40).add(time.mul(0.25))));
  material.colorNode = mix(mix(vec3(0.42, 0.46, 0.52), cityUniforms.uSkyHorizonColor, 0.25), mix(vec3(1), cityUniforms.uSunColor, 0.2), cloud.r.mul(0.5).add(cloud.g.mul(0.5)));
  material.opacityNode = cloud.a.mul(smoothstep(0, 0.14, life)).mul(smoothstep(1, 0.4, life)).mul(breath).mul(0.2);
  return material;
}
const floorOf = (seed) => seed.sub(fract(seed));

// Warm air rises from the gratings of the subway in the sidewalk, or from other places. vents: { x, y, z, off }
function createVentSteam(scene, vents, { wide = 1.3, high = 2.5, size = 1 } = {}) {
  const geometry = new THREE.PlaneGeometry(1, 1), at = new THREE.InstancedBufferAttribute(new Float32Array(VENTS * PUFFS * 4), 4).setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('aVent', at);
  const mesh = new THREE.Mesh(geometry, steam({ wide, high, size })), spot = { x: Infinity, z: 0 };
  mesh.name = 'VentSteam';
  mesh.count = VENTS * PUFFS;
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  scene.add(mesh);
  return {
    update({ x, z }) {
      if (Math.hypot(x - spot.x, z - spot.z) < MOVED) return;
      Object.assign(spot, { x, z });
      const near = [];
      vents.forEach((vent, i) => {
        const far = Math.hypot(vent.x - x, vent.z - z);
        if (far < SEEN && !vent.off?.()) near.push({ vent, far, i });
      });
      near.sort((a, b) => a.far - b.far).length = Math.min(near.length, VENTS);
      near.forEach(({ vent, i }, n) => { for (let k = 0; k < PUFFS; k++) at.setXYZW(n * PUFFS + k, vent.x, vent.y, vent.z, i % 97 + (k + 0.5) / PUFFS * 0.98); });
      mesh.count = Math.max(1, near.length * PUFFS);
      mesh.visible = near.length > 0;
      at.needsUpdate = true;
    }
  };
}

export { createVentSteam };
