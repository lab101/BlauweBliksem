import * as THREE from 'three/webgpu';
import { Fn, cameraPosition, float, max, mix, normalize, positionWorld, uniform, vec4 } from 'three/tsl';
import { SkyMesh } from 'three/addons/objects/SkyMesh.js';
import { openCountry } from './street-mirror.js';
import { cityUniforms } from './tsl-materials.js';
import { mirrorLight } from './window-mirror.js';
import { TRACK } from './track-map.js';
import { sunWay } from './track-sun-map.js';

const NEAR = { reach: 30, ahead: 9, deep: 160 }, WHOLE = { reach: 170, ahead: 90, deep: 700 }; // m around the car that its live shadow covers, in front of it, and along the sunlight
const EXPOSURE = 0.3;

// The shadow of what moves, drawn live around the car. Everything else has its shadow in the baked map. The engine asks for
// two maps: the first stays empty
class CarShadow {
  constructor(way) {
    this.way = way;
    this.mapSize = new THREE.Vector2(2048, 2048);
    this.normalBias = 0.02;
    this.camera = new THREE.OrthographicCamera();
    this.cameras = [this.camera, this.camera.clone()];
    for (const camera of this.cameras) {
      camera._reversedDepth = true;
      camera.coordinateSystem = THREE.WebGPUCoordinateSystem;
      camera.matrixAutoUpdate = camera.matrixWorldAutoUpdate = false;
    }
    this.cover(NEAR);
    // Starts fading before the first metre: only the second map and the baked one count
    this._cascadeData = [{ y: 0.001, z: 0 }, { y: 1e6, z: 1e6 - 1 }];
    this.focus = new THREE.Vector3();
    this.right = new THREE.Vector3(way.z, 0, -way.x).normalize();
    this.up = new THREE.Vector3().crossVectors(way, this.right);
  }

  // Without the baked map also what stands still needs a live shadow, further around and less sharp
  cover({ reach, ahead, deep } = WHOLE) {
    Object.assign(this, { reach, ahead, deep });
    for (const camera of this.cameras) {
      Object.assign(camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 0, far: deep });
      camera.updateProjectionMatrix();
    }
  }

  getCamera(i) { return this.cameras[i]; }

  follow({ position, heading }) {
    this.focus.set(position.x + Math.sin(heading) * this.ahead, position.y, position.z + Math.cos(heading) * this.ahead);
  }

  updateMatrices() {
    const { focus, right, up, way, mapSize, reach, deep } = this, texel = 2 * reach / mapSize.x;
    // In whole texels, so that the edges stand still
    const a = Math.round(focus.dot(right) / texel) * texel, b = Math.round(focus.dot(up) / texel) * texel, c = focus.dot(way) + deep / 2;
    for (const camera of this.cameras) {
      // The unused one looks at nothing, far below the ground
      const down = camera === this.camera ? 1e5 : 0;
      camera.matrixWorld.makeBasis(right, up, way).setPosition(right.x * a + up.x * b + way.x * c, right.y * a + up.y * b + way.y * c - down, right.z * a + up.z * b + way.z * c);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    }
  }
}

// The sky, sun and air of the desert, in the shape EngineView asks for. Nothing in it ever changes
class TrackLighting {
  constructor(scene, light = TRACK.light) {
    const { x, y, z } = sunWay(light.sun), way = new THREE.Vector3(x, y, z);
    this.state = { fogColor: new THREE.Color(light.haze.color), fogDensity: light.haze.density, far: { ...light.far } };
    this.sky = new SkyMesh();
    this.sky.scale.setScalar(200000);
    this.sky.rayleigh.value = 1.9;
    this.sky.mieCoefficient.value = 0.021;
    this.sky.mieDirectionalG.value = 0.74;
    this.sky.cloudScale.value = 0.00016;
    this.sky.cloudSpeed.value = 0.000012;
    this.sky.cloudCoverage.value = light.clouds.cover;
    this.sky.cloudDensity.value = light.clouds.density;
    this.sky.cloudElevation.value = 0.5;
    this.sky.sunPosition.value.copy(way);
    // Dust hangs over the horizon
    const raw = this.sky.material.colorNode, low = uniform(new THREE.Color(0xd9a877)), high = uniform(new THREE.Color(0x2f5688));
    this.sky.material.colorNode = Fn(() => {
      const up = max(normalize(positionWorld.sub(cameraPosition)).y, 0), down = float(1).sub(up), dust = down.pow(9);
      const sky = raw.rgb.mul(EXPOSURE).add(mix(high, low, down.pow(4)).mul(0.42));
      return vec4(mix(sky, low.mul(1.5), dust.mul(0.62)), 1);
    })();
    this.sky.material.userData.sky = true;
    this.skyChanged = true;
    scene.add(this.sky);

    this.sunLight = new THREE.Object3D();
    this.sunLight.position.copy(way);
    Object.assign(this.sunLight, { color: new THREE.Color(light.sunColor), intensity: light.sunPower, shadow: new CarShadow(way) });
    this.hemiLight = { color: new THREE.Color(light.sky), groundColor: new THREE.Color(light.ground), intensity: light.skyPower };
    this.hemiLight.groundColor.multiplyScalar(light.groundPower / light.skyPower);
    scene.environmentIntensity = light.environment;

    // What the cars' paint and lamps go by
    const { uSunColor, uSkyTopColor, uSkyHorizonColor, uSkySunDir, uInteriorGlow, uRoadWetness, uCanyonBounce } = cityUniforms;
    uSunColor.value.set(light.sunColor);
    uSkyTopColor.value.set(0x3f74b8);
    uSkyHorizonColor.value.set(light.haze.color);
    uSkySunDir.value.copy(way);
    uInteriorGlow.value = 0;
    uRoadWetness.value = 0;
    uCanyonBounce.value = 0.5;
    openCountry.value = mirrorLight.value = 1;
  }

  update(car) {
    this.sunLight.shadow.follow(car);
  }
}

export { TrackLighting };
