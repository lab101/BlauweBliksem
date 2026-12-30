import * as THREE from 'three/webgpu';
import { SUN_MAP, squeeze } from './sun-map.js';

// Only used by tools/bake.mjs: draws the shadow map of a whole world, tile by tile
const FINER = 2, TILE = 4096; // drawn this much finer than it is kept, so that thin posts are not missed; pixels at once

async function bakeSunMap({ engineView, lightingSystem, scene }, send, map = SUN_MAP) {
  const { feed, compiler, renderer } = engineView, { device } = renderer.backend;
  const { width, height, layers, across, up, depth } = map;
  const L = lightingSystem.sunLight.position.clone().normalize(), U = new THREE.Vector3(L.z, 0, -L.x).normalize(), V = new THREE.Vector3().crossVectors(L, U);
  const texelX = (across[1] - across[0]) / (width * layers), texelY = (up[1] - up[0]) / height;

  const camera = new THREE.OrthographicCamera();
  camera.matrixAutoUpdate = camera.matrixWorldAutoUpdate = false;
  camera.coordinateSystem = THREE.WebGPUCoordinateSystem;
  camera._reversedDepth = true;
  const view = compiler.addView('shadow', camera), at = compiler.passes.shadow.views.indexOf(view), draws = [];
  compiler.updateView('shadow', view);
  scene.traverse((o) => {
    if (!o.userData.inSunMap) return;
    const entry = feed.entry(o);
    entry.follow();
    for (const item of entry.materials(feed)) {
      const part = feed.part(item, true);
      if (!part.prepare(entry.stamp)) throw new Error(`${o.name} cannot be drawn`);
      draws.push({ ...part.draw, groups: compiler.bindGroups('shadow', part.made)[at] });
    }
  });
  if (!draws.length) throw new Error('Nothing casts a shadow');

  const target = device.createTexture({ size: [TILE, TILE], format: 'depth32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  const read = device.createBuffer({ size: TILE * TILE * 4, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST }), kept = TILE / FINER;
  for (let layer = 0; layer < layers; layer++) {
    const texels = new Uint16Array(width * height);
    for (let y0 = 0; y0 < height; y0 += kept) for (let x0 = 0; x0 < width; x0 += kept) {
      Object.assign(camera, { left: 0, right: kept * texelX, top: 0, bottom: -kept * texelY, near: 0, far: depth[1] - depth[0] });
      camera.updateProjectionMatrix();
      const corner = new THREE.Vector3().addScaledVector(U, across[0] + (layer * width + x0) * texelX).addScaledVector(V, up[1] - y0 * texelY).addScaledVector(L, depth[1]);
      camera.matrixWorld.makeBasis(U, V, L).setPosition(corner);
      camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
      compiler.updateView('shadow', view);
      const encoder = device.createCommandEncoder();
      const pass = encoder.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: target.createView(), depthClearValue: 0, depthLoadOp: 'clear', depthStoreOp: 'store' } });
      for (const { pipeline, groups, vertexBuffers, indexBuffer, indexFormat, count, first, instances } of draws) {
        pass.setPipeline(pipeline);
        groups.forEach((group, i) => pass.setBindGroup(i, group));
        vertexBuffers.forEach((buffer, i) => pass.setVertexBuffer(i, buffer));
        if (indexBuffer) {
          pass.setIndexBuffer(indexBuffer, indexFormat);
          pass.drawIndexed(count, instances, first, 0, 0);
        } else pass.draw(count, instances, first, 0);
      }
      pass.end();
      encoder.copyTextureToBuffer({ texture: target }, { buffer: read, bytesPerRow: TILE * 4 }, [TILE, TILE]);
      device.queue.submit([encoder.finish()]);
      await read.mapAsync(GPUMapMode.READ);
      const drawn = new Float32Array(read.getMappedRange());
      for (let y = 0; y < kept; y++) for (let x = 0; x < kept; x++) {
        const i = (y * TILE + x) * FINER;
        texels[(y0 + y) * width + x0 + x] = Math.round(Math.max(drawn[i], drawn[i + 1], drawn[i + TILE], drawn[i + TILE + 1]) * 65535);
      }
      read.unmap();
    }
    await send(layer, squeeze(texels, width));
  }
  target.destroy();
  read.destroy();
  return draws.length;
}

export { bakeSunMap };
