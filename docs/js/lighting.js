import * as THREE from 'three/webgpu';
import { Fn, float, vec4, uniform, mix, positionWorld, cameraPosition, normalize, max } from 'three/tsl';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { SunLightNode } from 'three/addons/lights/SunLightNode.js';
import { cityUniforms } from './tsl-materials.js';
import { mirrorLight } from './window-mirror.js';

// Atmospheric sky, environment lighting, and the sunlight of golden hour.

// The sun sits where it really is over New York (40.7° N) on one day in late May / mid-July, when the
// low evening sun lines up with the cross streets ("Manhattanhenge"). Its position is an elevation above the horizon
// and a compass bearing in degrees from true north; the street grid, and with it the world's -z axis, points 29°
// east of true north.
const GRID_BEARING = 29.02;
function skyDirection(elevation, bearing) {
  const el = elevation * Math.PI / 180;
  const az = (bearing - GRID_BEARING) * Math.PI / 180;
  return new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az));
}

// Earth's atmosphere (SkyMesh's Earth preset)
const RAYLEIGH = 3;
const MIE_DIRECTIONAL_G = 0.7;

// The cascades reach upstream far enough for a 550 m tower's shadow down to this sun elevation (golden hour is 6°)
const SHADOW_MIN_SUN_Y = Math.sin(5 * Math.PI / 180);

// Golden hour, the only light of the game: whatever stands still has its light and shadow baked for this sun
const GOLDEN = {
  sunDir: skyDirection(6, 299), // 19:50, straight down the cross streets
  lightColor: 0xffbb78, // the sun through 9 air masses
  lightIntensity: 5.0,
  hemiSky: 0x9abbe6,
  hemiGround: 0xc88a62, // Warm terracotta / limestone upward canyon bounce
  hemiIntensity: 1.95,
  skyTop: 0x2c568c,
  skyHorizon: 0xebd1b5,
  fogColor: 0xdcc5ae,
  fogDensity: 0.00024,
  // Far buildings share one colour, so that the street, the cars and the pickups come first
  far: { tone: [0.72, 0.51, 0.4], sky: 0.3, start: 60, grow: 280, plain: 0.9, pale: 0.66 },
  interiorGlow: 0.62, // lamps and headlights are just on
  roadWetness: 0.05,
  envIntensity: 0.86,
  mirror: 0.8, // of the windows
  canyonBounce: 0.62,
  mieCoefficient: 0.03, // the evening haze
  cloudCoverage: 0.44,
  cloudDensity: 0.46,
  skyExposure: 0.25,
  glowZenith: 0x46588c, // the low sun's multiply scattered blue, without which the sky away from it turns teal
  glowHorizon: 0x7c7489
};

// The view the shadow maps are fitted to. The camera's angle widens a little with speed; following that would resize the
// shadow maps every frame and make all edges crawl, so this one is wider and changes in large steps only.
const FOV_STEP = 15, FOV_SPARE = 1;
function steadyShadowCamera() {
  const camera = new THREE.PerspectiveCamera();
  camera.matrixAutoUpdate = camera.matrixWorldAutoUpdate = false;
  let shape = '';
  return (view) => {
    if (!view.isPerspectiveCamera) return view;
    if (view.fov > camera.fov || view.fov < camera.fov - FOV_STEP - 3 || !shape) camera.fov = Math.ceil((view.fov + FOV_SPARE) / FOV_STEP) * FOV_STEP;
    camera.matrixWorld.copy(view.matrixWorld);
    const now = [camera.fov, view.aspect, view.near, view.far, view.coordinateSystem, view.reversedDepth].join();
    if (now !== shape) {
      shape = now;
      Object.assign(camera, { aspect: view.aspect, near: view.near, far: view.far, coordinateSystem: view.coordinateSystem, _reversedDepth: view.reversedDepth });
      camera.updateProjectionMatrix();
    }
    return camera;
  };
}

class LightingSystem {
  constructor(scene) {
    this.scene = scene;
    this.state = { fogColor: new THREE.Color(GOLDEN.fogColor), fogDensity: GOLDEN.fogDensity, far: { ...GOLDEN.far } };

    SunLight.registerNode(SunLightNode);

    // Physical Preetham SkyMesh + Beer-Powder Clouds (from three/addons/objects/SkyMesh.js). Its unit box must contain
    // the camera wherever it flies over the 1:1 harbour (Manhattan alone is 13.6 km long; it renders at the far plane
    // whatever its size)
    this.sky = new SkyMesh();
    this.sky.scale.setScalar(200000);
    this.sky.rayleigh.value = RAYLEIGH;
    this.sky.mieCoefficient.value = GOLDEN.mieCoefficient;
    this.sky.mieDirectionalG.value = MIE_DIRECTIONAL_G;
    this.sky.cloudScale.value = 0.00018;
    this.sky.cloudSpeed.value = 0.000015;
    this.sky.cloudCoverage.value = GOLDEN.cloudCoverage;
    this.sky.cloudDensity.value = GOLDEN.cloudDensity;
    this.sky.sunPosition.value.copy(GOLDEN.sunDir);
    this.sky.cloudElevation.value = 0.52;

    // The sky light SkyMesh leaves out, added under it: its single scattering misses the light scattered more than once,
    // the blue that fills the sky away from a low sun
    const glowZenith = uniform(new THREE.Color(GOLDEN.glowZenith)), glowHorizon = uniform(new THREE.Color(GOLDEN.glowHorizon));
    const rawSkyNode = this.sky.material.colorNode;
    this.sky.material.colorNode = Fn(() => {
      const down = float(1.0).sub(max(normalize(positionWorld.sub(cameraPosition)).y, 0.0));
      const glow = mix(glowZenith, glowHorizon, down.mul(down).mul(down).mul(down));
      return vec4(rawSkyNode.rgb.mul(GOLDEN.skyExposure).add(glow), float(1.0));
    })();

    this.scene.add(this.sky);

    this.sky.material.userData.sky = true;
    this.skyChanged = true; // the engine then draws the sky's light and reflections

    // Two-cascade sunlight points from its position toward the origin; no target object is needed.
    this.sunLight = new SunLight(GOLDEN.lightColor, GOLDEN.lightIntensity);
    this.sunLight.position.copy(GOLDEN.sunDir);
    this.sunLight.castShadow = true;
    // Two cascades share a 4096x2048 atlas (2048px tiles), cutting shadow-map texel fill by 56% vs 3072px tiles.
    const tile = 2048;
    this.sunLight.shadow.mapSize.set(tile, tile);
    this.sunLight.shadow.camera.near = 0.5;
    this.sunLight.shadow.camera.far = 220;
    // Suppress shadow acne along the surface normal in world units
    // so short casters like cars, curbs, tree trunks, and pedestrians keep crisp contact shadows
    this.sunLight.shadow.normalBias = 0.05;
    // SunLightShadow raises its caster ceiling by camera.far (220 m), which slices tall skyscrapers (up to One WTC
    // at 541 m) when their shadows reach several blocks downstream. Shift each cascade camera upstream along its
    // local +Z (sun) axis so every Manhattan tower stays in front of the cascade near plane, whose shadow
    // reaches 5.2 km.
    const origUpdateMatrices = this.sunLight.shadow.updateMatrices;
    const steady = steadyShadowCamera();
    this.sunLight.shadow.updateMatrices = function (light, viewCamera) {
      if (viewCamera === undefined) return;
      origUpdateMatrices.call(this, light, steady(viewCamera));
      const extra = Math.ceil(550 / Math.max(SHADOW_MIN_SUN_Y, this.getCamera(0).matrixWorld.elements[9]));
      for (let i = 0; i < this.getViewportCount(); i++) {
        const cam = this.getCamera(i);
        cam.translateZ(extra);
        cam.far += extra;
        cam.updateProjectionMatrix();
        cam.updateMatrixWorld();
        this._updateMatrix(cam, this._matrices[i], this._frustums[i], this._viewports[i]);
      }
    };
    this.sunLight.updateMatrixWorld();
    this.scene.add(this.sunLight);

    // Subtle Hemisphere Sky + Warm Terracotta/Limestone Ground Bounce Fill
    // (Kept intentionally lower than sunLight so urban canyon shadows remain deep and crisp)
    this.hemiLight = new THREE.HemisphereLight(GOLDEN.hemiSky, GOLDEN.hemiGround, GOLDEN.hemiIntensity);
    this.hemiLight.position.set(0, 300, 0);
    this.scene.add(this.hemiLight);

    const { uSunColor, uSkyTopColor, uSkyHorizonColor, uSkySunDir, uInteriorGlow, uRoadWetness, uCanyonBounce } = cityUniforms;
    uSunColor.value.set(GOLDEN.lightColor);
    uSkyTopColor.value.set(GOLDEN.skyTop);
    uSkyHorizonColor.value.set(GOLDEN.skyHorizon);
    uSkySunDir.value.copy(GOLDEN.sunDir);
    uInteriorGlow.value = GOLDEN.interiorGlow;
    uRoadWetness.value = GOLDEN.roadWetness;
    uCanyonBounce.value = GOLDEN.canyonBounce;
    mirrorLight.value = GOLDEN.mirror;
    this.scene.environmentIntensity = GOLDEN.envIntensity;
  }

  update(focusPos) {
    // SunLightShadow automatically fits & texel-snaps its 2 cascades to the view camera frustum
    // every frame inside SunShadowNode.renderShadow(), splitting [near, far] halfway between a uniform and a
    // logarithmic split (the near cascade ends at ~far / 4). Keep far at 300 m at street level so the near cascade
    // stays sharp, and expand it with altitude (helicopter / observatory) so shadows reach all the way down to street level.
    const altitude = focusPos && Number.isFinite(focusPos.y) ? Math.max(0, focusPos.y) : 0;
    // In steps: every change of reach moves the grid of the shadow map.
    const { shadow } = this.sunLight, wanted = Math.max(220, Math.min(600, 200 + altitude * 1.5));
    if (!this.shadowFar || wanted > this.shadowFar || wanted < this.shadowFar - 90) this.shadowFar = wanted <= 220 ? 220 : Math.min(600, 220 + Math.ceil((wanted - 220) / 60) * 60);
    shadow.camera.far = this.shadowFar * (shadow.reach ?? 1);
  }
}

export { LightingSystem };
