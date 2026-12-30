import * as THREE from 'three/webgpu';
import { facadeReach, partsReach } from './facade-detail.js';

// Size of the picture inside the engine, as a share of the screen
const RESOLUTION = { low: 0.6, medium: 0.8, high: 1, ultra: 1 };
const SHADOWS = { low: { size: 1024, reach: 0.8 }, medium: { size: 1536, reach: 1 }, high: { size: 2048, reach: 1 }, ultra: { size: 3072, reach: 1.2 } };
const LIGHTS = { low: 38, medium: 70, high: Infinity, ultra: Infinity }; // m around the camera
const REFLECTIONS = { low: 0, medium: 20, high: 32, ultra: 48 }; // steps of a reflection
const SHADING = { low: false, medium: true, high: true, ultra: true };
const BOUNCE = { low: null, medium: [40, 1, 10], high: [40, 2, 12], ultra: [40, 3, 16] }; // light from surface to surface: reach in m, directions, steps
const SHAFTS = { low: 0, medium: 1, high: 1, ultra: 1 };
const BUILDINGS = { low: 0, medium: 110, high: 220, ultra: 400 }; // m to which walls have depth
const PARTS = { low: 60, medium: 110, high: 170, ultra: 220 }; // m to which things stick out of them
const PEOPLE = { low: 0.5, medium: 0.75, high: 1, ultra: 1.25 }; // share of the usual crowd
const PARKED = -1000; // m, out of every light cluster

const fade = (far, reach) => THREE.MathUtils.smoothstep(reach - far, 0, reach * 0.35);

// Puts the chosen levels to work in the engine
class RenderQuality {
  constructor({ scene, player, view, grade, sun, shafts, grass, people }) {
    Object.assign(this, { view, grade, sun, shafts, grass, people });
    this.reach = Infinity;
    this.bounceOn = true;
    // The city's lamps wait in a pool below the ground until they are needed
    this.lights = [];
    scene.traverse((o) => { if ((o.isSpotLight || o.isPointLight) && !player.getObjectById(o.id)) this.lights.push(o); });
  }

  apply({ resolution, shadows, lights, reflections, shading, bounce, buildings, grass, people }) {
    const { sun, view, grade } = this, { engine } = view;
    engine.renderer.scale = RESOLUTION[resolution];

    sun.shadow.mapSize.set(SHADOWS[shadows].size, SHADOWS[shadows].size);
    sun.shadow.reach = SHADOWS[shadows].reach;
    this.reach = LIGHTS[lights];
    facadeReach.value = BUILDINGS[buildings];
    partsReach.value = PARTS[buildings];
    this.grass?.setLevel(grass);
    this.people?.(PEOPLE[people]);

    view.steps = REFLECTIONS[reflections];
    engine.ssr.enabled = view.steps > 0;
    this.shafts.level = SHAFTS[shading];
    this.bounce = BOUNCE[bounce];
    // It reads the depth that the shading makes
    engine.ao.enabled = SHADING[shading] || !!this.bounce;
    this.showBounce();
    grade.glow = SHADING[shading] ? 1 : 0;
    grade.show();
  }

  showBounce(on = this.bounceOn) {
    const { gi } = this.view.engine;
    this.bounceOn = on;
    gi.enabled = on && !!this.bounce;
    if (gi.enabled) gi.material.setUniform('settings', [...this.bounce, 0]);
  }

  // After the city has lit its lamps for this frame
  update({ x, y, z }) {
    if (this.reach === Infinity) return;
    for (const light of this.lights) {
      if (!light.intensity) continue;
      const { position } = light, part = fade(Math.hypot(position.x - x, position.y - y, position.z - z), this.reach);
      if (part > 0) light.intensity *= part;
      else {
        light.intensity = 0;
        position.y = PARKED;
      }
    }
  }
}

export { RenderQuality };
