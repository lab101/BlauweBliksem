import * as THREE from 'three/webgpu';

const OUTSIDE = 0.45; // how far off the screen the sun still counts, in screens
const LOW = 0.5; // height of the sun above which the air is too clear for shafts

// Light that falls between the buildings from the sun, seen in the haze
class SunShafts {
  constructor() {
    this.strength = { value: 0 };
    this.sun = { value: new THREE.Vector2(0.5, 0.5) };
    this.color = { value: new THREE.Color(1, 1, 1) };
    this.level = 1; // set by the quality
    this.point = new THREE.Vector3();
  }

  update(camera, light) {
    const p = this.point.copy(light.position).normalize();
    const height = p.y;
    p.multiplyScalar(5000).add(camera.position).applyMatrix4(camera.matrixWorldInverse);
    const ahead = p.z < 0;
    p.applyMatrix4(camera.projectionMatrix);
    const x = p.x * 0.5 + 0.5, y = 0.5 - p.y * 0.5;
    const off = Math.max(0, -x, x - 1, -y, y - 1), seen = ahead ? Math.max(0, 1 - off / OUTSIDE) : 0;
    this.sun.value.set(x, y);
    this.color.value.copy(light.color);
    this.strength.value = seen * seen * Math.max(0, 1 - height / LOW) * light.intensity * 0.09 * this.level;
  }
}

export { SunShafts };
