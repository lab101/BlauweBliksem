import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';
import { taxiGuest } from './taxi-guest.js';

const taxiColor = uniform(new THREE.Color(0xffbe14));
taxiColor.style = uniform(0); // 8 for metallic paint, see createLoftedCarMaterial
taxiColor.guest = taxiGuest;

export { taxiColor };
