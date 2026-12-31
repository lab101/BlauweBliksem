import * as THREE from 'three/webgpu';
import { CityRenderer } from 'city-engine';
import { Compiler } from './engine-compiler.js';
import { air } from './engine-materials.js';
import { Lamps } from './engine-lamps.js';
import { Part, SceneFeed } from './engine-scene.js';
import { SLOTS, closestPlaces } from './calling-places.js';
import { BOUNCE } from './bounce-map.js';
import { FIELD, STEP } from './height-field.js';
import { MOST } from './lamp-map.js';
import { SUN_MAP } from './sun-map.js';

const ENVIRONMENT = [ // way, up, right of the faces of a cube map
  [[1, 0, 0], [0, 1, 0], [0, 0, -1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, -1], [1, 0, 0]],
  [[0, -1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [0, 1, 0], [1, 0, 0]], [[0, 0, -1], [0, 1, 0], [-1, 0, 0]]
];
const _matrix = new THREE.Matrix4(), _bias = new THREE.Matrix4();
const colors = (color, power, w = 0) => [color.r * power, color.g * power, color.b * power, w];

function faceCamera([way, up, right]) {
  const camera = new THREE.PerspectiveCamera(90, 1, 0.1, 1e6);
  camera._reversedDepth = true;
  camera.coordinateSystem = THREE.WebGPUCoordinateSystem;
  camera.updateProjectionMatrix();
  camera.matrixAutoUpdate = camera.matrixWorldAutoUpdate = false;
  camera.matrixWorldInverse.set(right[0], right[1], right[2], 0, up[0], up[1], up[2], 0, -way[0], -way[1], -way[2], 0, 0, 0, 0, 1);
  camera.matrixWorld.copy(camera.matrixWorldInverse).invert();
  return camera;
}

// A shadow map that is drawn every other frame, with the camera it was drawn for. Only what moves far away is in it
class HalfRate {
  constructor(camera, pass) {
    Object.assign(this, { camera, pass, size: 0, projection: new THREE.Matrix4(), world: new THREE.Matrix4(), way: new THREE.Vector3(), left: 0, right: 0 });
  }

  // After the camera was set for this frame
  update(size) {
    const { camera, pass, projection, world, way } = this, now = camera.matrixWorld.elements, old = world.elements;
    // Not after a jump, where the old map shows another place
    const near = way.set(now[12] - old[12], now[13] - old[13], now[14] - old[14]).lengthSq() < 400;
    pass.kept = !pass.kept && near && size === this.size;
    if (pass.kept) {
      camera.projectionMatrix.copy(projection);
      camera.projectionMatrixInverse.copy(projection).invert();
      camera.matrixWorld.copy(world);
      camera.matrixWorldInverse.copy(world).invert();
      camera.left = this.left;
      camera.right = this.right;
      return;
    }
    this.size = size;
    projection.copy(camera.projectionMatrix);
    world.copy(camera.matrixWorld);
    this.left = camera.left;
    this.right = camera.right;
  }
}

// The city as drawn by the city engine. three.js keeps the scene and makes its shaders, but draws none of the frames
class EngineView {
  constructor({ renderer, scene, camera, lighting, container }) {
    Object.assign(this, { renderer, scene, camera, lighting });
    this.canvas = document.createElement('canvas');
    container.appendChild(this.canvas);
    this.engine = new CityRenderer(this.canvas, renderer.backend.device);
    this.compiler = new Compiler(renderer, scene, CityRenderer.formats);
    this.feed = new SceneFeed(this.compiler, this.engine);
    this.lamps = new Lamps(scene, this.engine.lamps);

    const { shadow } = lighting.sunLight;
    camera._reversedDepth = shadow.camera._reversedDepth = true;
    camera.coordinateSystem = shadow.camera.coordinateSystem = THREE.WebGPUCoordinateSystem;
    camera.updateProjectionMatrix();
    this.shadowCameras = [0, 1].map((i) => shadow.getCamera(i));
    this.view = this.compiler.addView('solid', camera);
    this.glass = this.compiler.addView('forward', camera);
    this.shadowViews = this.shadowCameras.map((cam) => this.compiler.addView('shadow', cam));
    this.farShadow = new HalfRate(this.shadowCameras[1], this.engine.shadows[1]);
    this.skyViews = ENVIRONMENT.map((face) => this.compiler.addView('skyCube', faceCamera(face)));
    this.skyPart = null;
    this.places = []; // that the player can use
    this.resize(window.innerWidth, window.innerHeight);
  }

  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
    this.canvas.style.width = `${width}px`;
    this.canvas.style.height = `${height}px`;
  }

  // The sky as a source of light, drawn again when the time of day changes
  drawSky() {
    const { lighting: { sky }, compiler, engine: { environment } } = this;
    if (!this.skyPart) {
      const material = sky.material.clone();
      material.colorNode = sky.material.colorNode;
      material.vertexNode = sky.material.vertexNode;
      material.side = THREE.DoubleSide;
      this.skyPart = new Part(this.feed, 'skyCube', sky, material, null);
    }
    if (!this.lighting.skyChanged) return;
    const disc = sky.showSunDisc.value;
    sky.showSunDisc.value = 0;
    this.skyPart.stale = true;
    const ready = this.skyPart.prepare(1);
    sky.showSunDisc.value = disc;
    if (!ready) return;
    this.lighting.skyChanged = false;
    for (const view of this.skyViews) compiler.updateView('skyCube', view);
    environment.list.clear();
    environment.list.add(this.skyPart.draw);
    environment.dirty = true;
  }

  // The shadows of all that stands still, one list of texels for each layer
  setSunMap(layers, map = SUN_MAP) {
    const { width, height, across, up, depth, bias } = map, { engine, engine: { light } } = this;
    engine.setSunMap(width, height, layers);
    light.setUniform('sunMapPlace', [across[0], up[0], 1 / (across[1] - across[0]), 1 / (up[1] - up[0])]);
    light.setUniform('sunMapDepth', [depth[0], 1 / (depth[1] - depth[0]), 1, bias]);
    this.feed.sunMap = true;
  }

  // The light that comes off the sunlit walls (bounce-map.js)
  setBounce(texels) {
    const { width, height, step, heights, most } = BOUNCE, { engine, engine: { light } } = this;
    engine.setBounce(width, height, heights.length, texels);
    light.setUniform('bouncePlace', [FIELD.minX, FIELD.minZ, 1 / (width * step), 1 / (height * step)]);
    light.setUniform('bounceHeights', heights);
    light.setUniform('bounceLight', [1, 0.82, 0.66, most]);
  }

  // The light of the street lamps (lamp-map.js)
  setLamps(map) {
    const { engine, engine: { light } } = this, { minX, minZ, width, height } = FIELD, tint = (hex) => new THREE.Color(hex).toArray();
    engine.setLampMap(width, height);
    light.setUniform('lampPlace', [minX, minZ, 1 / (width * STEP), 1 / (height * STEP)]);
    light.setUniform('lampWarm', [...tint(0xffe4b6), MOST]);
    light.setUniform('lampGreen', [...tint(0xb9e8c8), 0]);
    this.lampMap = map;
    this.writeLamps = (tile) => engine.writeLampMap(tile);
    map.changed.length = 0;
    map.drawAll(this.writeLamps);
  }

  setCamera() {
    const { camera, engine } = this;
    const view = camera.matrixWorldInverse, projection = camera.projectionMatrix, both = _matrix.multiplyMatrices(projection, view);
    const e = camera.matrixWorld.elements;
    engine.camera.set({
      viewMatrix: view.elements, projectionMatrix: projection.elements, viewProjectionMatrix: both.elements,
      inverseViewProjectionMatrix: _bias.copy(both).invert().elements, inverseProjectionMatrix: camera.projectionMatrixInverse.elements,
      worldPosition: [e[12], e[13], e[14], performance.now() / 1000]
    });
  }

  setLight() {
    const { engine: { light, ssr, shadows }, lighting } = this, { state, sunLight, hemiLight } = lighting, { shadow } = sunLight;
    const way = sunLight.position.clone().normalize(), sun = sunLight.color, environment = this.scene.environmentIntensity;
    light.setUniform('sunWay', [way.x, way.y, way.z, shadow.normalBias]);
    light.setUniform('sunColor', colors(sun, sunLight.intensity));
    light.setUniform('skyLight', colors(hemiLight.color, hemiLight.intensity, environment));
    light.setUniform('groundLight', colors(hemiLight.groundColor, hemiLight.intensity));
    light.setUniform('haze', [state.fogDensity, 900, 0.7, 0]);
    const { tone, sky, start, grow, plain, pale } = state.far;
    light.setUniform('farTone', [...tone, sky]);
    light.setUniform('farAway', [start, grow, plain, pale]);
    this.setPlaces(light);
    light.setUniform('hazeColor', colors(sun, sunLight.intensity * 0.5));
    ssr.material.setUniform('settings', [this.steps ?? 32, 5, 1, 0]);

    const [near, far] = shadow._cascadeData;
    light.setUniform('cascades', [near.y, near.z, far.y, far.z]);
    this.shadowCameras.forEach((cam, i) => light.setUniform(`shadowMatrix${i + 1}`, _matrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).elements));
    light.setUniform('shadowTexel', this.shadowCameras.map((cam) => (cam.right - cam.left) / shadow.mapSize.x).concat(0, 0));
    for (const pass of shadows) pass.size = shadow.mapSize.x;

    air.sunWay.value.copy(way);
    air.sunColor.value.copy(sun).multiplyScalar(sunLight.intensity);
    air.sky.value.copy(hemiLight.color).multiplyScalar(hemiLight.intensity);
    air.ground.value.copy(hemiLight.groundColor).multiplyScalar(hemiLight.intensity);
    air.fogColor.value.copy(state.fogColor);
    air.fogDensity.value = state.fogDensity;
    air.farTone.value.setRGB(...tone);
    air.farAway.value.set(start, grow, plain, pale);
  }

  setPlaces(light) {
    const near = closestPlaces(this.places, this.camera.position);
    for (let i = 0; i < SLOTS; i++) {
      const { place, share } = near[i] ?? {};
      light.setUniform(`place${i}`, place ? [place.x, place.y, place.z, place.reach] : [0, 0, 0, 1]);
      light.setUniform(`placeLight${i}`, place ? [...place.color.map((c) => c * place.power * share), share] : [0, 0, 0, 0]);
    }
  }

  update() {
    const { compiler, camera, scene, lighting: { sunLight }, engine } = this;
    camera.updateMatrixWorld();
    sunLight.shadow.updateMatrices(sunLight, camera);
    this.farShadow.update(sunLight.shadow.mapSize.x);
    const { width, height } = this.canvas, { scale } = engine.renderer;
    compiler.resize(Math.round(width * scale), Math.round(height * scale));
    // First what all share, so that the objects find the values of this frame
    compiler.updateView('solid', this.view);
    this.feed.update(scene, camera, this.shadowCameras);
    compiler.updateView('solid', this.view);
    compiler.updateView('forward', this.glass);
    for (const view of this.shadowViews) compiler.updateView('shadow', view);
    this.drawSky();
    this.lamps.update(camera);
    this.lampMap?.update(this.writeLamps);
    this.setCamera();
    this.setLight();
  }

  render() {
    this.update();
    this.engine.render();
  }

  // Compiles all that is in the scene behind the loading screen. onProgress: gets how much is done (0..1)
  async compile(onProgress) {
    const { scene, feed, compiler } = this, objects = [];
    scene.traverse((o) => { if (o.isMesh || o.isSprite || o.isLine || o.isPoints) objects.push(o); });
    this.camera.updateMatrixWorld();
    compiler.updateView('solid', this.view);
    let paused = performance.now();
    for (let i = 0; i < objects.length; i++) {
      const object = objects[i], entry = feed.entry(object);
      for (const item of entry.materials(feed)) {
        if (object.layers.mask & this.camera.layers.mask) feed.part(item, false);
        if (object.castShadow) feed.part(item, true);
      }
      if (performance.now() - paused < 30) continue;
      if (compiler.waiting.length > 24) await Promise.race(compiler.waiting);
      else await new Promise((resolve) => setTimeout(resolve, 0));
      onProgress(i / objects.length);
      paused = performance.now();
    }
    this.drawSky();
    await compiler.ready;
  }
}

export { EngineView };
