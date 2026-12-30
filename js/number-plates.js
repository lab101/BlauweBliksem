import * as THREE from 'three/webgpu';

const TEXTS = {
  sports: 'BLIKSEM', supercar: 'TEMPEST', taxi: '7Y48', scooter: 'EXTRA CH', monster: 'CRUNCH', police: 'UNIT 19', suv: 'MUDPIE', bus: 'BB1',
  pickup: 'HAYRIDE', van: 'PARCELS', minivan: 'RWETHERE', sedan: 'QUALIFY', icecream: '2 SCOOPS'
};

function plateTexture(text) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffb81c';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#0d2244';
  ctx.fillRect(6, 6, 244, 24);
  ctx.fillStyle = '#ffb81c';
  ctx.font = '800 15px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('NEW YORK', 128, 23);
  ctx.fillStyle = '#0d2244';
  ctx.font = '900 48px JetBrains Mono, monospace';
  ctx.fillText(text, 128, 82, 236);
  ctx.font = '700 13px Inter, Arial, sans-serif';
  ctx.fillText('EMPIRE STATE', 128, 114);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 16;
  return map;
}

const createPlateMaterial = (kind) => new THREE.MeshStandardNodeMaterial({ map: plateTexture(TEXTS[kind]), roughness: 0.28 });

export { createPlateMaterial };
