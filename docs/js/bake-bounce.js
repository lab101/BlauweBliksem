import { BOUNCE } from './bounce-map.js';
import { FIELD, STEP, TALLEST, heightField } from './height-field.js';

// Only used by tools/bake.mjs
const WAYS = 32, FAR = 48; // directions; how far each look goes, in squares
const WALL = 0.55, AGAIN = 1.45; // share of the light a wall throws back, and what the light that bounces on adds

// Above this height the sun shines on a place: the shadows fall straight along the rows
function shadowTops(heights, rise) {
  const tops = new Float32Array(heights.length), { width } = FIELD;
  for (let row = 0; row < heights.length; row += width) {
    let top = 0;
    for (let i = row; i < row + width; i++) {
      tops[i] = top; // of what stands before it
      top = Math.max(top - STEP * rise, heights[i]);
    }
  }
  return tops;
}

const CODE = /* wgsl */ `
@group(0) @binding(0) var<storage, read> high : array<f32>;
@group(0) @binding(1) var<storage, read> shade : array<f32>;
@group(0) @binding(2) var<storage, read_write> result : array<u32>;
@group(0) @binding(3) var<uniform> start : vec4u;
const SIZE = vec2i(${FIELD.width}, ${FIELD.height});
fn place(p : vec2i) -> i32 { let q = clamp(p, vec2i(0), SIZE - 1); return q.y * SIZE.x + q.x; }
@compute @workgroup_size(8, 8)
fn main(@builtin(global_invocation_id) id : vec3u) {
  let cell = id.xy + vec2u(0, start.x);
  if (cell.x >= ${BOUNCE.width} || cell.y >= ${BOUNCE.height}) { return; }
  let eye = f32(start.y) * 0.1;
  let p = vec2f(cell * 2) + 1.0;
  let to = (cell.y * ${BOUNCE.width} + cell.x);
  if (min(min(high[place(vec2i(p))], high[place(vec2i(p) - vec2i(1, 0))]), min(high[place(vec2i(p) - vec2i(0, 1))], high[place(vec2i(p) - 1)])) > eye) { result[to] = 0; return; }
  var sum = vec4f(0.0);
  // Only what lies to the east can be lit on the side towards us
  for (var i = 0; i < ${WAYS}; i++) {
    let a = (f32(i) + 0.5) / ${WAYS}.0 * 3.14159 - 1.5708;
    let way = vec2f(cos(a), sin(a));
    var horizon = -1.5;
    for (var k = 1; k <= ${FAR}; k++) {
      let at = vec2i(floor(p + way * f32(k)));
      let here = place(at);
      let far = f32(k) * ${STEP};
      let top = atan2(high[here] - eye, far);
      if (top <= horizon) { continue; }
      // A wall to the west side of this square, or one of its neighbours in the way
      let before = high[place(at - vec2i(1, 0))];
      if (high[here] > 2.0 && high[here] > before + 2.0) {
        let low = max(horizon, atan2(max(shade[here], before) - eye, far));
        if (top > low) {
          // Over the angles from low to top
          let level = 0.5 * (top - low) + 0.25 * (sin(2.0 * top) - sin(2.0 * low));
          let up = 0.5 * (pow(sin(max(top, 0.0)), 2.0) - pow(sin(max(low, 0.0)), 2.0));
          sum += vec4f(level * way.x, up, level * max(way.y, 0.0), level * max(-way.y, 0.0));
        }
      }
      horizon = top;
    }
  }
  let share = sum * ${3.14159 / WAYS} * ${WALL * AGAIN / Math.PI};
  let kept = vec4u(round(sqrt(clamp(share / ${BOUNCE.most}, vec4f(0.0), vec4f(1.0))) * 254.0)) + 1;
  result[to] = kept.x | (kept.y << 8) | (kept.z << 16) | (kept.w << 24);
}`;

// Lets the light in front of a wall run on into it. 0 is inside a building
function spread(texels, { width, height }) {
  let from = texels;
  for (let round = 0; round < 3; round++) {
    const next = from.slice();
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (from[i]) continue;
      const sum = [0, 0, 0, 0];
      let count = 0;
      for (let v = Math.max(0, y - 1); v <= Math.min(height - 1, y + 1); v++) for (let u = Math.max(0, x - 1); u <= Math.min(width - 1, x + 1); u++) {
        const j = (v * width + u) * 4;
        if (!from[j]) continue;
        count++;
        for (let k = 0; k < 4; k++) sum[k] += from[j + k];
      }
      if (count) for (let k = 0; k < 4; k++) next[i + k] = Math.round(sum[k] / count);
    }
    from = next;
  }
  return from;
}

async function bakeBounce({ engineView, lightingSystem, colliders }) {
  const { device } = engineView.renderer.backend, { x, y } = lightingSystem.sunLight.position.clone().normalize();
  const heights = Float32Array.from(heightField(colliders), (v) => (v / 255) ** 2 * TALLEST), size = BOUNCE.width * BOUNCE.height * 4;
  const filled = (data) => {
    const buffer = device.createBuffer({ size: data.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(buffer, 0, data);
    return buffer;
  };
  const high = filled(heights), shade = filled(shadowTops(heights, y / Math.abs(x)));
  const result = device.createBuffer({ size, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC }), read = device.createBuffer({ size, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  const pipeline = device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: CODE }), entryPoint: 'main' } });
  const all = new Uint8Array(size * BOUNCE.heights.length), ROWS = 256;
  for (const [layer, eye] of BOUNCE.heights.entries()) {
    for (let row = 0; row < BOUNCE.height; row += ROWS) {
      const start = device.createBuffer({ size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
      device.queue.writeBuffer(start, 0, new Uint32Array([row, eye * 10, 0, 0]));
      const group = device.createBindGroup({ layout: pipeline.getBindGroupLayout(0), entries: [high, shade, result, start].map((buffer, binding) => ({ binding, resource: { buffer } })) });
      const encoder = device.createCommandEncoder(), pass = encoder.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      pass.dispatchWorkgroups(Math.ceil(BOUNCE.width / 8), Math.ceil(Math.min(ROWS, BOUNCE.height - row) / 8));
      pass.end();
      device.queue.submit([encoder.finish()]);
      await device.queue.onSubmittedWorkDone();
    }
    const encoder = device.createCommandEncoder();
    encoder.copyBufferToBuffer(result, 0, read, 0, size);
    device.queue.submit([encoder.finish()]);
    await read.mapAsync(GPUMapMode.READ);
    all.set(spread(new Uint8Array(read.getMappedRange()).slice(), BOUNCE), layer * size);
    read.unmap();
  }
  for (const buffer of [high, shade, result, read]) buffer.destroy();
  return all;
}

export { bakeBounce, shadowTops, spread };
