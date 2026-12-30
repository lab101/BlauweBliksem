import * as THREE from 'three/webgpu';
import { uniform } from 'three/tsl';

const RED = [1.15, 0.012, 0.006], GREEN = [0.015, 0.8, 0.09], OFF = [0.03, 0.008, 0.006];

// The lamps under the start: one more red for each count, all green to go
class StartLights {
  constructor(scene, { x, y, z, turn }) {
    this.group = new THREE.Group();
    this.group.position.set(x, y, z);
    this.group.rotation.y = turn;
    const shape = new THREE.CircleGeometry(0.33, 24).rotateY(Math.PI);
    this.colors = Array.from({ length: 4 }, (_, i) => {
      const color = uniform(new THREE.Color(...OFF)), material = new THREE.MeshBasicNodeMaterial();
      material.colorNode = color;
      const lamp = new THREE.Mesh(shape, material);
      lamp.position.x = 1.62 - i * 1.08;
      this.group.add(lamp);
      return color.value;
    });
    scene.add(this.group);
  }

  // count: 3, 2, 1, 0 to go, or null for off
  show(count) {
    this.colors.forEach((color, i) => color.setRGB(...(count === null ? OFF : count === 0 ? GREEN : i <= 3 - count ? RED : OFF)));
  }
}

export { StartLights };
