import Renderer from "../lib/Renderer.ts";
import RenderPass from "../lib/RenderPass.ts";
import ColorAttachment from "../lib/textures/ColorAttachment.ts";
import RenderTexture from "../lib/textures/RenderTexture.ts";
import ScreenMaterial from "./ScreenMaterial.ts";
import ScreenPass from "./ScreenPass.ts";
import SceneRenderer, { DrawList } from "./SceneRenderer.ts";
import { Formats, Textures } from "./Textures.ts";

const SIZE = 128, MIPS = 6;

const faceDirection = /* wgsl */ `
fn faceDirection(uv : vec2f, face : f32) -> vec3f
{
    let p = uv * 2.0 - 1.0;
    switch (i32(face)) {
        case 0: { return normalize(vec3f(1.0, -p.y, -p.x)); }
        case 1: { return normalize(vec3f(-1.0, -p.y, p.x)); }
        case 2: { return normalize(vec3f(p.x, 1.0, p.y)); }
        case 3: { return normalize(vec3f(p.x, -1.0, -p.y)); }
        case 4: { return normalize(vec3f(p.x, -p.y, 1.0)); }
        default: { return normalize(vec3f(-p.x, -p.y, -1.0)); }
    }
}
fn radicalInverse(i : u32) -> f32 { return f32(reverseBits(i)) * 2.3283064365386963e-10; }
fn around(N : vec3f, local : vec3f) -> vec3f
{
    let up = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(N.y) > 0.99);
    let u = normalize(cross(up, N));
    return u * local.x + cross(N, u) * local.y + N * local.z;
}
`;

// Light from all over a half sphere (diffuse), or blurred the way a rough surface does (from the level before)
class FilterMaterial extends ScreenMaterial {
    diffuse = false;

    protected inputs() {
        this.uniforms.addUniform("settings", new Float32Array(4)); // face, spread
        this.uniforms.addSampler("mySampler");
    }

    protected functions() { return faceDirection; }

    protected fragment() {
        return /* wgsl */ `
    let N = faceDirection(uv, uniforms.settings.x);
    var sum = vec3f(0.0);
    var weight = 0.0;
    const COUNT = ${this.diffuse ? 96 : 32}u;
    for (var i = 0u; i < COUNT; i++) {
        let a = (f32(i) + 0.5) / f32(COUNT);
        let phi = 2.0 * PI * radicalInverse(i);
        ${this.diffuse
                ? "let c = sqrt(1.0 - a); let w = 1.0;"
                : "let s2 = uniforms.settings.y * uniforms.settings.y; let c = sqrt((1.0 - a) / (1.0 + (s2 * s2 - 1.0) * a)); let w = c;"}
        let s = sqrt(max(0.0, 1.0 - c * c));
        ${this.diffuse
                ? "let L = around(N, vec3f(cos(phi) * s, sin(phi) * s, c));"
                : "let H = around(N, vec3f(cos(phi) * s, sin(phi) * s, c)); let L = reflect(-N, H);"}
        sum += textureSampleLevel(source, mySampler, L, 0.0).rgb * w;
        weight += w;
    }
    return vec4f(sum / weight, 1.0);`;
    }
}

class SkyFacePass extends RenderPass {
    list: DrawList;
    face: number;

    constructor(renderer: Renderer, cube: RenderTexture, face: number, list: DrawList) {
        super(renderer, "skyFace" + face);
        this.face = face;
        this.list = list;
        this.colorAttachments = [new ColorAttachment(cube, { baseArrayLayer: face })];
    }

    draw() {
        SceneRenderer.draw(this, this.list, this.face);
    }
}

// The sky around the city as light: a cube with rougher and rougher levels, and one for diffuse light
export default class EnvironmentPass {
    list = new DrawList();
    dirty = true;
    private passes: Array<RenderPass> = [];

    constructor(renderer: Renderer) {
        const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING, format = Formats.LIGHT;
        const cube = new RenderTexture(renderer, Textures.SKYCUBE, { width: SIZE, height: SIZE, depthOrArrayLayers: 6, mipLevelCount: MIPS, format, usage });
        const diffuse = new RenderTexture(renderer, Textures.DIFFUSECUBE, { width: 16, height: 16, depthOrArrayLayers: 6, format, usage });
        for (let face = 0; face < 6; face++) this.passes.push(new SkyFacePass(renderer, cube, face, this.list));
        for (let level = 1; level < MIPS; level++) this.filter(renderer, cube, level, cube, level - 1, level / (MIPS - 1), false);
        this.filter(renderer, diffuse, 0, cube, 3, 1, true);
    }

    private filter(renderer: Renderer, target: RenderTexture, level: number, source: RenderTexture, from: number, roughness: number, diffuse: boolean) {
        for (let face = 0; face < 6; face++) {
            const material = new FilterMaterial(renderer, "filter");
            material.diffuse = diffuse;
            material.defaultUniformGroup.addTexture("source", source, { dimension: "cube", mip: from, mips: 1 });
            material.setUniform("settings", [face, roughness, 0, 0]);
            this.passes.push(new ScreenPass(renderer, "filter", target, material, { baseArrayLayer: face, baseMipLevel: level }, false));
        }
    }

    add() {
        if (!this.dirty || !this.list.length) return;
        this.dirty = false;
        for (const pass of this.passes) pass.add();
    }
}
