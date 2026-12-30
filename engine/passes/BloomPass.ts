import Renderer from "../lib/Renderer.ts";
import Texture from "../lib/textures/Texture.ts";
import ScreenMaterial from "./ScreenMaterial.ts";
import ScreenPass, { makeTarget } from "./ScreenPass.ts";
import { Textures } from "./Textures.ts";

const LEVELS = 6;

// What is bright enough to glow
class PreBloomMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addUniform("settings", [1, 2, 0.3, 0]); // threshold, how soft it is
        this.uniforms.addUniform("exposure", [1, 1, 1, 1]);
        this.addPicture("light", Textures.LIGHT);
        this.uniforms.addSampler("mySampler");
    }

    protected fragment() {
        return /* wgsl */ `
    let texel = 0.5 / vec2f(textureDimensions(light));
    var c = vec3f(0.0);
    for (var i = 0; i < 4; i++) {
        let q = vec2f(f32(i & 1) * 2.0 - 1.0, f32(i >> 1) * 2.0 - 1.0);
        // One hot pixel must not flicker
        let v = max(textureSampleLevel(light, mySampler, uv + q * texel * 2.0, 0.0).rgb, vec3f(0.0)) * uniforms.exposure.rgb;
        c += v * min(1.0, 8.0 / max(max(v.r, v.g), max(v.b, 1e-3)));
    }
    c *= 0.25;
    let luma = dot(c, vec3f(0.2126, 0.7152, 0.0722));
    return vec4f(c * smoothstep(uniforms.settings.y, uniforms.settings.y + uniforms.settings.z, luma), 1.0);`;
    }
}

class KawaseDownMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addSampler("mySampler");
    }

    protected functions() {
        return /* wgsl */ `
fn sample_input_13_tap(uv: vec2<f32>) -> vec3<f32> {

    let a = textureSample(inputTexture, mySampler, uv, vec2<i32>(-2, 2)).rgb;
    let b = textureSample(inputTexture, mySampler, uv, vec2<i32>(0, 2)).rgb;
    let c = textureSample(inputTexture, mySampler, uv, vec2<i32>(2, 2)).rgb;
    let d = textureSample(inputTexture, mySampler, uv, vec2<i32>(-2, 0)).rgb;
    let e = textureSample(inputTexture, mySampler, uv).rgb;
    let f = textureSample(inputTexture, mySampler, uv, vec2<i32>(2, 0)).rgb;
    let g = textureSample(inputTexture, mySampler, uv, vec2<i32>(-2, -2)).rgb;
    let h = textureSample(inputTexture, mySampler, uv, vec2<i32>(0, -2)).rgb;
    let i = textureSample(inputTexture, mySampler, uv, vec2<i32>(2, -2)).rgb;
    let j = textureSample(inputTexture, mySampler, uv, vec2<i32>(-1, 1)).rgb;
    let k = textureSample(inputTexture, mySampler, uv, vec2<i32>(1, 1)).rgb;
    let l = textureSample(inputTexture, mySampler, uv, vec2<i32>(-1, -1)).rgb;
    let m = textureSample(inputTexture, mySampler, uv, vec2<i32>(1, -1)).rgb;


    var sample = (a + c + g + i) * 0.03125;
    sample += (b + d + f + h) * 0.0625;
    sample += (e + j + k + l + m) * 0.125;
    return sample;
    }
`;
    }

    protected fragment() { return "return vec4f(sample_input_13_tap(uv), 0.0);"; }
}

class KawaseUpMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addSampler("mySampler");
        const one = { srcFactor: "one", dstFactor: "one", operation: "add" } as GPUBlendComponent;
        this.blendModes = [{ color: one, alpha: one }];
    }

    protected functions() {
        return /* wgsl */ `
fn sample_input_3x3_tent(uv: vec2<f32>) -> vec3<f32> {
    let frag_size = 0.5 / vec2<f32>(textureDimensions(inputTexture));
    let x = frag_size.x;
    let y = frag_size.y;

    let a = textureSample(inputTexture, mySampler, vec2<f32>(uv.x - x, uv.y + y)).rgb;
    let b = textureSample(inputTexture, mySampler, vec2<f32>(uv.x, uv.y + y)).rgb;
    let c = textureSample(inputTexture,mySampler, vec2<f32>(uv.x + x, uv.y + y)).rgb;

    let d = textureSample(inputTexture, mySampler, vec2<f32>(uv.x - x, uv.y)).rgb;
    let e = textureSample(inputTexture, mySampler, vec2<f32>(uv.x, uv.y)).rgb;
    let f = textureSample(inputTexture, mySampler, vec2<f32>(uv.x + x, uv.y)).rgb;

    let g = textureSample(inputTexture, mySampler, vec2<f32>(uv.x - x, uv.y - y)).rgb;
    let h = textureSample(inputTexture, mySampler, vec2<f32>(uv.x, uv.y - y)).rgb;
    let i = textureSample(inputTexture, mySampler, vec2<f32>(uv.x + x, uv.y - y)).rgb;

    var sample = e * 0.25;
    sample += (b + d + f + h) * 0.125;
    sample += (a + c + g + i) * 0.0625;

    return sample;
}
`;
    }

    protected fragment() { return "return vec4f(sample_input_3x3_tent(uv), 0.0);"; }
}

// Bloom: smaller and smaller pictures, added up again on the way back
export default class BloomPass {
    material: PreBloomMaterial;
    private passes: Array<ScreenPass<any>> = [];

    constructor(renderer: Renderer) {
        const targets: Array<Texture> = [];
        for (let i = 0; i < LEVELS; i++) targets.push(makeTarget(renderer, i ? Textures.BLOOM + i : Textures.BLOOM, "rg11b10ufloat", 0.5 / 2 ** i));
        this.material = new PreBloomMaterial(renderer, "preBloom");
        this.passes.push(new ScreenPass(renderer, "preBloom", targets[0], this.material));
        const step = (material: ScreenMaterial, from: Texture, to: Texture, add: boolean) => {
            material.defaultUniformGroup.addTexture("inputTexture", from);
            this.passes.push(new ScreenPass(renderer, add ? "bloomUp" : "bloomDown", to, material, add ? { loadOp: "load" } : {}, false));
        };
        for (let i = 1; i < LEVELS; i++) step(new KawaseDownMaterial(renderer, "kawaseDown"), targets[i - 1], targets[i], false);
        for (let i = LEVELS - 1; i > 0; i--) step(new KawaseUpMaterial(renderer, "kawaseUp"), targets[i], targets[i - 1], true);
    }

    add() {
        for (const pass of this.passes) pass.add();
    }
}
