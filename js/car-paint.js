import * as THREE from 'three/webgpu';
import { Fn, vec3, vec4, float, fract, floor, sin, dot, mix, pow, normalView, normalize, positionView, positionLocal, cameraViewMatrix, fwidth, length, smoothstep } from 'three/tsl';
import { streetMirror } from './street-mirror.js';

const GRAINS = 420; // flakes per metre

const scatter = (p) => fract(sin(vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)))).mul(43758.5453));

// Metallic paint: deep where it faces you, brighter towards its edges, with flakes that sparkle under a clear coat.
// body: the colour node. Gives a physical material.
function metallicPaint(body, options = {}) {
  const paint = new THREE.MeshPhysicalNodeMaterial({
    metalness: 0.55, roughness: 0.36, clearcoat: 1, clearcoatRoughness: 0.025, envMapIntensity: 1.7, ...options
  });
  const facing = normalView.dot(normalize(positionView).negate()).clamp(0, 1);
  const rim = pow(float(1).sub(facing), 2.2);
  paint.colorNode = body.mul(mix(1.0, 1.55, rim)).add(body.mul(0.05));
  // Each flake lies a little askew; too small to see from afar, where they only soften the shine
  const place = positionLocal.mul(GRAINS), size = length(fwidth(place));
  const close = smoothstep(1.6, 0.4, size);
  paint.normalNode = Fn(() => {
    const askew = scatter(floor(place)).sub(0.5).mul(0.34).mul(close);
    return normalize(normalView.add(cameraViewMatrix.mul(vec4(askew, 0)).xyz));
  })();
  paint.clearcoatNormalNode = normalView;
  paint.aoNode = streetMirror();
  return paint;
}

export { metallicPaint };
