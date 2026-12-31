import * as THREE from 'three/webgpu';
import { attribute, texture, uv, vec2 } from 'three/tsl';
import { iceCreamPicture } from './ice-cream-picture.js';
import { FLAVOURS } from './ice-cream-flavours.js';

const CAPACITY = 12, WIDTH = 256, HEIGHT = 176, SHARP = 2;
const KINDS = [{ text: 'TAXI!', fill: '#ffc81f', ink: '#14161c' }, { text: 'PIZZA!', fill: '#ffffff', ink: '#d8262c' }, ...FLAVOURS.map((flavour) => ({ flavour, fill: '#ffffff', ink: '#e0357c' }))];
const ICE_CREAM = 2; // the first of the flavours
const NEAR = 15; // m; further away they grow to stay readable
const LARGEST = 4.5;

// A round balloon with the ice cream in it, and lines of shouting on both sides
function iceCreamBalloon(ctx, { flavour, fill, ink }) {
  ctx.beginPath();
  ctx.ellipse(126, 70, 66, 60, 0, Math.PI * 0.66, Math.PI * 2.42);
  ctx.lineTo(112, 168);
  ctx.closePath();
  ctx.lineWidth = 13;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = ink;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 9;
  ctx.beginPath();
  for (const side of [-1, 1]) for (const a of [-0.5, 0, 0.5]) {
    const x = side * Math.cos(a), y = Math.sin(a);
    ctx.moveTo(126 + x * 86, 66 + y * 80);
    ctx.lineTo(126 + x * (a ? 106 : 114), 66 + y * 104);
  }
  ctx.stroke();
  iceCreamPicture(ctx, 124, 67, 50, flavour, 0.14);
}

function balloonTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH * SHARP;
  canvas.height = HEIGHT * KINDS.length * SHARP;
  const ctx = canvas.getContext('2d');
  ctx.scale(SHARP, SHARP);
  KINDS.forEach((kind, i) => {
    const { text, fill, ink } = kind;
    ctx.save();
    ctx.translate(0, i * HEIGHT);
    if (kind.flavour) {
      iceCreamBalloon(ctx, kind);
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 112, 46);
    ctx.moveTo(86, 114);
    ctx.lineTo(112, 168);
    ctx.lineTo(148, 114);
    ctx.lineWidth = 14;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = ink;
    ctx.stroke();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.font = 'italic 900 62px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = ink;
    ctx.fillText(text, 126, 69, 206);
    ctx.restore();
  });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

// Text balloons over people's heads. Call show() for each one every frame, then flush().
function createSpeechBalloons(scene) {
  const geometry = new THREE.PlaneGeometry(1, HEIGHT / WIDTH).translate(0.05, HEIGHT / WIDTH / 2, 0);
  const kinds = new THREE.InstancedBufferAttribute(new Float32Array(CAPACITY), 1);
  geometry.setAttribute('aKind', kinds);
  const material = new THREE.MeshBasicNodeMaterial({ alphaTest: 0.5 });
  const drawn = texture(balloonTexture(), vec2(uv().x, uv().y.sub(attribute('aKind', 'float')).sub(1).div(KINDS.length).add(1)));
  material.colorNode = drawn.rgb.mul(0.92);
  material.opacityNode = drawn.a;
  const mesh = new THREE.InstancedMesh(geometry, material, CAPACITY);
  mesh.instanceMatrix.array.fill(0);
  mesh.count = 1;
  mesh.frustumCulled = false;
  scene.add(mesh);
  const pose = new THREE.Object3D();
  let used = 0, warmup = 3;

  return {
    // grown: 0-1 while it pops up
    show(kind, x, y, z, time, camera, grown = 1) {
      if (used >= CAPACITY || grown <= 0) return;
      const far = camera.position.distanceTo(pose.position.set(x, y, z));
      // Shouts twice, then a pause
      const beat = time % 1.6, shout = beat < 0.6 ? Math.abs(Math.sin(beat / 0.3 * Math.PI)) : 0;
      pose.quaternion.copy(camera.quaternion);
      pose.rotateZ(shout * 0.09);
      pose.scale.setScalar(1.15 * Math.max(1, Math.min(LARGEST, far / NEAR)) * grown * (1 + shout * 0.16));
      pose.updateMatrix();
      mesh.setMatrixAt(used, pose.matrix);
      kinds.setX(used++, kind);
    },
    flush() {
      if (warmup > 0) warmup--;
      mesh.visible = used > 0 || warmup > 0;
      if (used) {
        mesh.count = used;
        mesh.instanceMatrix.needsUpdate = kinds.needsUpdate = true;
      }
      used = 0;
    }
  };
}

export { createSpeechBalloons, ICE_CREAM };
