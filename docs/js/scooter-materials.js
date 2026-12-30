import * as THREE from 'three/webgpu';
import { attribute, color, float, fwidth, length, mix, normalGeometry, positionGeometry, smoothstep, step, uniform, abs, vec3, vertexColor } from 'three/tsl';
import { wornCar } from './car-wear.js';
import { streetMirror } from './street-mirror.js';

const RED = 0xd3121c, BRAND = 0xc2141d, CREAM = 0xf7ecd8, GREEN = 0x128a43, BLACK = 0x101114;

const mainColor = uniform(new THREE.Color(RED)), red = new THREE.Color(RED);

// The driver's clothes: `cloth` holds the colour, `worn` the place on the standing body
function clothes() {
  const cloth = new THREE.MeshStandardNodeMaterial({ roughness: 0.78, metalness: 0 });
  const worn = attribute('worn', 'vec4'); // x, y, z, jacket
  const line = (y, half) => smoothstep(half + 0.002, half - 0.002, abs(worn.y.sub(y)));
  const band = line(1.235, 0.021).mul(worn.w);
  const zip = smoothstep(0.006, 0.003, abs(worn.x)).mul(smoothstep(0.03, 0.06, worn.z)).mul(worn.w);
  cloth.colorNode = mix(mix(attribute('color', 'vec3'), vec3(0.02), zip), color(CREAM), band);
  return cloth;
}

// carState: x lights the brake lamp
function createScooterMaterials() {
  const carState = uniform(new THREE.Vector4());
  const tail = new THREE.MeshStandardNodeMaterial({ color: 0x5a0505, roughness: 0.2 });
  tail.emissiveNode = color(0xff0602).mul(mix(0.6, 3.4, carState.x));
  const lamp = new THREE.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.1 });
  lamp.emissiveNode = color(0xfff3dc).mul(1.7);
  const paint = new THREE.MeshPhysicalNodeMaterial({ metalness: 0.1, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.4 });
  paint.colorNode = wornCar({ base: mix(vertexColor().rgb, mainColor, step(length(vertexColor().rgb.sub(vec3(red.r, red.g, red.b))), 0.03)), p: positionGeometry, n: normalGeometry, w: length(fwidth(positionGeometry)), seed: float(0.61), ends: [0.7, -1], low: 0.3 }).color;
  paint.aoNode = streetMirror();
  return {
    carState,
    recolor: (hex) => mainColor.value.set(hex),
    materials: {
      paint,
      matt: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.72 }),
      metal: new THREE.MeshStandardNodeMaterial({ vertexColors: true, roughness: 0.18, metalness: 1 }),
      glass: new THREE.MeshPhysicalNodeMaterial({ color: 0x07090b, roughness: 0.05, clearcoat: 1 }),
      cloth: clothes(),
      lamp, tail
    }
  };
}

export { createScooterMaterials, RED, BRAND, CREAM, GREEN, BLACK };
