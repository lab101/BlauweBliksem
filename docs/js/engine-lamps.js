import * as THREE from 'three/webgpu';

const FAINT = 0.3; // too weak to see at golden hour, but as much work as a strong one

const _place = new THREE.Vector3(), _aim = new THREE.Vector3();

// Gives the engine the lamps of the scene that are on and in sight
class Lamps {
  constructor(scene, pass) {
    this.scene = scene;
    this.pass = pass;
    this.lights = null;
  }

  find() {
    this.lights = [];
    this.scene.traverse((o) => { if (o.isSpotLight || o.isPointLight) this.lights.push(o); });
  }

  update(camera) {
    if (!this.lights) this.find();
    const { pass } = this, [places, tints, ways, cones] = pass.data, most = places.length / 4;
    const eye = camera.matrixWorld.elements;
    let n = 0;
    for (const light of this.lights) {
      if (n === most) break;
      if (light.intensity < FAINT || !this.shown(light)) continue;
      const reach = light.distance || 40;
      _place.setFromMatrixPosition(light.matrixWorld);
      // Behind the camera, or below the ground where unused lamps wait
      if (_place.y < -500) continue;
      const ahead = -(eye[8] * (_place.x - eye[12]) + eye[9] * (_place.y - eye[13]) + eye[10] * (_place.z - eye[14]));
      if (ahead < -reach) continue;
      const o = n++ * 4, { r, g, b } = light.color;
      places.set([_place.x, _place.y, _place.z, reach], o);
      tints.set([r * light.intensity, g * light.intensity, b * light.intensity, light.decay], o);
      if (light.isSpotLight) {
        _aim.setFromMatrixPosition(light.target.matrixWorld).sub(_place).normalize();
        ways.set([_aim.x, _aim.y, _aim.z, Math.cos(light.angle)], o);
        cones.set([Math.cos(light.angle * (1 - light.penumbra)), 1, 0, 0], o);
      } else {
        ways.set([0, -1, 0, -1], o);
        cones.set([1, 0, 0, 0], o);
      }
    }
    pass.count = n;
  }

  shown(light) {
    for (let o = light; o; o = o.parent) if (!o.visible) return false;
    return true;
  }
}

export { Lamps };
