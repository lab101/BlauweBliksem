import Renderer from "../lib/Renderer.ts";
import RenderPass from "../lib/RenderPass.ts";
import Material from "../lib/material/Material.ts";
import UniformGroup from "../lib/material/UniformGroup.ts";
import { ShaderType } from "../lib/material/ShaderTypes.ts";
import { TextureSampleType } from "../lib/WebGPUConstants.ts";
import ColorAttachment from "../lib/textures/ColorAttachment.ts";
import DepthStencilAttachment from "../lib/textures/DepthStencilAttachment.ts";
import RenderTexture from "../lib/textures/RenderTexture.ts";
import Camera from "./Camera.ts";
import { brdf, readSurface } from "./shading.ts";
import { Textures } from "./Textures.ts";

const ATTRIBUTES = ["lampPlace", "lampColor", "lampWay", "lampCone"]; // xyz + reach, rgb + decay, direction + cos of the outer angle, cos of the inner angle

// Street lamps, headlights and the like: each lights what is inside its ball, a spotlight what is inside the smallest
// ball around its cone
class LampMaterial extends Material {
    setup() {
        this.addAttribute("aPos", ShaderType.vec3);
        for (const name of ATTRIBUTES) this.addAttribute(name, ShaderType.vec4, 1, "instance");
        for (const name of ATTRIBUTES) this.addVertexOutput(name.replace("lamp", "l"), ShaderType.vec4);
        const uniforms = new UniformGroup(this.renderer, "uniforms");
        this.addUniformGroup(uniforms, true);
        for (const [name, texture] of [["gColor", Textures.GCOLOR], ["gNormal", Textures.GNORMAL], ["gMaterial", Textures.GMATERIAL]]) {
            uniforms.addTexture(name, this.renderer.getTexture(texture), { sampleType: TextureSampleType.UnfilterableFloat });
        }
        uniforms.addTexture("gDepth", this.renderer.getTexture(Textures.GDEPTH), { sampleType: "depth" });
        // Only its far side, and only where something stands in front of that: works with the camera inside too
        this.cullMode = "front";
        this.depthWrite = false;
        this.depthCompare = "less-equal";
        const one = { srcFactor: "one", dstFactor: "one", operation: "add" } as GPUBlendComponent;
        this.blendModes = [{ color: one, alpha: { srcFactor: "zero", dstFactor: "one", operation: "add" } }];
    }

    getShader() {
        return /* wgsl */ `
${this.getVertexOutputStruct()}
${this.getShaderUniforms()}
const PI = 3.141592653589793;
fn getWorldFromUVDepth(uv : vec2f, z : f32) -> vec3f
{
    let p = camera.inverseViewProjectionMatrix * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0);
    return p.xyz / p.w;
}
${readSurface}
${brdf}
@vertex
fn mainVertex(${this.getShaderAttributes()}) -> VertexOutput
{
    var output : VertexOutput;
    var middle = lampPlace.xyz;
    var size = lampPlace.w;
    let c = lampWay.w;
    if (lampCone.y > 0.5 && c > 0.0) {
        let ahead = size * select(c, 0.5 / c, c > 0.7071);
        size *= select(sqrt(1.0 - c * c), 0.5 / c, c > 0.7071);
        middle += lampWay.xyz * ahead;
    }
    output.position = camera.viewProjectionMatrix * vec4f(middle + aPos * size, 1.0);
    output.lPlace = lampPlace;
    output.lColor = lampColor;
    output.lWay = lampWay;
    output.lCone = lampCone;
    return output;
}

@fragment
fn mainFragment(${this.getFragmentInput()} @builtin(position) pixel : vec4f) -> @location(0) vec4f
{
    let s = readSurface(vec2i(pixel.xy), pixel.xy / vec2f(textureDimensions(gColor)));
    if (s.kind < 0.5) { discard; }
    let to = lPlace.xyz - s.P;
    let far = length(to);
    if (far > lPlace.w) { discard; }
    let L = to / max(far, 0.01);
    var power = pow(max(far, 0.1), -lColor.w);
    let edge = far / lPlace.w;
    let window = saturate(1.0 - edge * edge * edge * edge);
    power *= window * window;
    if (lCone.y > 0.5) {
        power *= smoothstep(lWay.w, lCone.x, dot(-L, lWay.xyz));
        if (power <= 0.0) { discard; }
    }
    return vec4f(lightSurface(s, L) * lColor.rgb * power, 0.0);
}
`;
    }
}

// A ball of triangles that holds the unit sphere
function ball() {
    const t = (1 + Math.sqrt(5)) / 2, k = 1.26 / Math.hypot(1, t);
    const p = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    const faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    return new Float32Array(faces.flatMap((i) => p[i].map((v) => v * k)));
}

export default class LampPass extends RenderPass {
    static MOST = 512;
    count = 0;
    data = ATTRIBUTES.map(() => new Float32Array(LampPass.MOST * 4));
    private buffers: Array<GPUBuffer>;
    private shape: GPUBuffer;
    private vertices: number;
    private material: LampMaterial;

    constructor(renderer: Renderer, camera: Camera) {
        super(renderer, "lamps", true);
        this.colorAttachments = [new ColorAttachment(renderer.getTexture(Textures.LIGHT), { loadOp: "load" })];
        this.depthStencilAttachment = new DepthStencilAttachment(renderer.getTexture(Textures.GDEPTH) as RenderTexture, { depthReadOnly: true });
        this.material = new LampMaterial(renderer, "lamps");
        this.material.uniformGroups.push(camera);
        const shape = ball(), usage = GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST;
        this.vertices = shape.length / 3;
        this.shape = this.device.createBuffer({ size: shape.byteLength, usage });
        this.device.queue.writeBuffer(this.shape, 0, shape);
        this.buffers = this.data.map((d) => this.device.createBuffer({ size: d.byteLength, usage }));
    }

    draw() {
        const { count, passEncoder, material } = this;
        material.makePipeLine(this);
        if (!count) return;
        this.buffers.forEach((buffer, i) => this.device.queue.writeBuffer(buffer, 0, this.data[i], 0, count * 4));
        passEncoder.setPipeline(material.pipeLine);
        material.uniformGroups.forEach((group, i) => passEncoder.setBindGroup(i, group.bindGroup));
        passEncoder.setVertexBuffer(0, this.shape);
        this.buffers.forEach((buffer, i) => passEncoder.setVertexBuffer(i + 1, buffer));
        passEncoder.draw(this.vertices, count);
    }
}
