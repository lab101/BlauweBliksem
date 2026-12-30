import * as THREE from 'three/webgpu';
import { Fn, abs, clamp, float, max, min, mix, normalWorldGeometry, positionWorld, smoothstep, step, texture, vec2 } from 'three/tsl';
import { FIELD, STEP, TALLEST, heightField } from './height-field.js';
import { saved } from './saved.js';

// How much of the sky every place in the city sees past the buildings around it. Worked out once when the city is
// built, for four heights above the street, kept in the four colours of one map.
const LAYERS = [0.5, 7, 22, 60]; // m
const REACH = [1, 2, 3.4, 5.4, 8.5, 13, 20, 30, 46, 70]; // how far each look goes, in squares
const WAYS = 14, ROWS = 512; // directions, rows in one go

const map = new THREE.StorageTexture(FIELD.width, FIELD.height);
map.name = 'SkyLight';
map.generateMipmaps = false;
map.minFilter = map.magFilter = THREE.LinearFilter;

const LOOK = /* wgsl */ `
@group(0) @binding(0) var heights : texture_2d<f32>;
@group(0) @binding(1) var result : texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(2) var<uniform> start : vec4u;
const LAYERS = vec4f(${LAYERS.join(', ')});
const REACH = array<f32, ${REACH.length}>(${REACH.join(', ')});
fn high(p : vec2i) -> f32 {
  let h = textureLoad(heights, clamp(p, vec2i(0), vec2i(${FIELD.width - 1}, ${FIELD.height - 1})), 0).x;
  return h * h * ${TALLEST}.0;
}
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id : vec3u) {
  let p = vec2i(id.xy + start.xy);
  if (p.x >= ${FIELD.width} || p.y >= ${FIELD.height}) { return; }
  let own = high(p);
  let turn = fract(52.9829189 * fract(dot(vec2f(p % 4), vec2f(0.06711056, 0.00583715)))) * 6.2832 / ${WAYS}.0;
  var open = vec4f(0.0);
  for (var i = 0; i < ${WAYS}; i++) {
    let a = turn + f32(i) * 6.2832 / ${WAYS}.0;
    let way = vec2f(cos(a), sin(a));
    var slope = vec4f(0.0);
    for (var k = 0; k < ${REACH.length}; k++) {
      let far = REACH[k];
      slope = max(slope, (high(p + vec2i(round(way * far))) - LAYERS) / (far * ${STEP}));
    }
    open += 1.0 / (1.0 + slope * slope);
  }
  // 0: inside a building at that height
  textureStore(result, p, select(max(open / ${WAYS}.0, vec4f(0.01)), vec4f(0.0), LAYERS < vec4f(own - 0.4)));
}`;

// Lets the light in front of a wall run on into it, so that no light from the roof shows at its foot
const SPREAD = /* wgsl */ `
@group(0) @binding(0) var looked : texture_2d<f32>;
@group(0) @binding(1) var result : texture_storage_2d<rgba8unorm, write>;
@group(0) @binding(2) var<uniform> start : vec4u;
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id : vec3u) {
  let p = vec2i(id.xy + start.xy);
  if (p.x >= ${FIELD.width} || p.y >= ${FIELD.height}) { return; }
  let own = textureLoad(looked, p, 0);
  var sum = vec4f(0.0);
  var count = vec4f(0.0);
  for (var x = -2; x <= 2; x++) { for (var y = -2; y <= 2; y++) {
    let v = textureLoad(looked, clamp(p + vec2i(x, y), vec2i(0), vec2i(${FIELD.width - 1}, ${FIELD.height - 1})), 0);
    let near = 1.0 / f32(1 + x * x + y * y);
    let there = select(vec4f(0.0), vec4f(near), v > vec4f(0.0));
    sum += v * there;
    count += there;
  } }
  // Walls first; what is left takes the light of the roof above
  var light = select(sum / max(count, vec4f(1e-4)), vec4f(-1.0), count == vec4f(0.0));
  light = select(own, light, own == vec4f(0.0));
  if (light.w < 0.0) { light.w = 1.0; }
  if (light.z < 0.0) { light.z = light.w; }
  if (light.y < 0.0) { light.y = light.z; }
  if (light.x < 0.0) { light.x = light.y; }
  textureStore(result, p, light);
}`;

function run(device, code, source, target) {
  const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code }), entryPoint: 'main' } });
  for (let row = 0; row < FIELD.height; row += ROWS) {
    const start = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(start, 0, new Uint32Array([0, row, 0, 0]));
    const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [
      { binding: 0, resource: source.createView() }, { binding: 1, resource: target.createView() }, { binding: 2, resource: { buffer: start } }
    ] });
    const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(0, group);
    pass.dispatchWorkgroups(Math.ceil(FIELD.width / 8), Math.ceil(Math.min(ROWS, FIELD.height - row) / 8));
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
}

function bakeSkyLight(renderer, colliders) {
  const { device } = renderer.backend, size = [FIELD.width, FIELD.height];
  renderer.initTexture(map);
  const heights = device.createTexture({ size, format: 'r8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  device.queue.writeTexture({ texture: heights }, saved('heights', () => heightField(colliders)), { bytesPerRow: FIELD.width }, size);
  const looked = device.createTexture({ size, format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.STORAGE_BINDING });
  run(device, LOOK, heights, looked);
  run(device, SPREAD, looked, renderer.backend.get(map).texture);
  device.queue.onSubmittedWorkDone().then(() => { heights.destroy(); looked.destroy(); });
}

// Share of the sky in sight (0..1) of the surface being drawn. beyond: the same outside the map
const skyInSight = Fn(([beyond]) => {
  const n = normalWorldGeometry, at = positionWorld.add(n.mul(1.6)), y = positionWorld.y;
  const uv = vec2(at.x.sub(FIELD.minX).div(FIELD.width * STEP), at.z.sub(FIELD.minZ).div(FIELD.height * STEP)).toVar();
  const v = texture(map, uv).level(0).toVar();
  let open = mix(v.x, v.y, clamp(y.sub(LAYERS[0]).div(LAYERS[1] - LAYERS[0]), 0, 1));
  open = mix(open, v.z, clamp(y.sub(LAYERS[1]).div(LAYERS[2] - LAYERS[1]), 0, 1));
  open = mix(open, v.w, clamp(y.sub(LAYERS[2]).div(LAYERS[3] - LAYERS[2]), 0, 1));
  open = mix(open, 1, smoothstep(LAYERS[3], 170, y));
  // A wall has only half of the sky before it, and that half counts whole
  open = min(open.mul(float(2).sub(abs(n.y))), 1);
  const edge = max(abs(uv.x.sub(0.5)), abs(uv.y.sub(0.5)));
  return mix(open, beyond, step(0.4995, edge));
});

export { bakeSkyLight, map as skyLightMap, skyInSight };
