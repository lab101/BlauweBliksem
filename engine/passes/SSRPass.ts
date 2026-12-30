import Renderer from "../lib/Renderer.ts";
import Camera from "./Camera.ts";
import ScreenMaterial from "./ScreenMaterial.ts";
import ScreenPass, { makeTarget } from "./ScreenPass.ts";
import { brdf, readSurface } from "./shading.ts";
import { Textures } from "./Textures.ts";

const ROUGHEST = 0.75;

// Reflections: steps that grow along the mirrored ray, then halves back to where it hit. Only for
// what is partly metal, on top of the sky that it mirrors already
class SSRMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addUniform("settings", [32, 5, 1, 0]); // steps, refinements, first step in m
        this.addData("gColor", Textures.GCOLOR);
        this.addData("gNormal", Textures.GNORMAL);
        this.addData("gMaterial", Textures.GMATERIAL);
        this.addDepth("gDepth", Textures.GDEPTH);
        this.addPicture("light", Textures.LIGHT);
        this.uniforms.addSampler("mySampler");
    }

    protected functions() {
        return readSurface + brdf + /* wgsl */ `
fn project(p : vec3f) -> vec4f { return camera.viewProjectionMatrix * vec4f(p, 1.0); }
fn toUV(p : vec4f) -> vec2f { return p.xy / p.w * vec2f(0.5, -0.5) + 0.5; }
fn sceneDistance(uv : vec2f) -> f32 { return getViewDistance(textureLoad(gDepth, vec2i(uv * vec2f(textureDimensions(gDepth))), 0)); }
`;
    }

    protected fragment() {
        return /* wgsl */ `
    let at = vec2i(pixel.xy);
    let material = textureLoad(gMaterial, at, 0);
    if (textureLoad(gNormal, at, 0).w < 0.9 || material.y < 0.004 || material.x > ${ROUGHEST}) { return vec4f(0.0); }
    let s = readSurface(at, uv);
    let far = length(s.P - camera.worldPosition.xyz);
    let fade = smoothstep(360.0, 180.0, far);
    if (fade <= 0.0) { return vec4f(0.0); }
    let R = reflect(-s.V, s.N);
    let shift = fract(52.9829189 * fract(dot(pixel.xy, vec2f(0.06711056, 0.00583715))));

    var length1 = uniforms.settings.z * (0.05 + far * 0.004);
    var last = 0.0;
    var t = length1 * (0.5 + shift);
    var found = false;
    let start = s.P + s.N * (0.02 + far * 0.002);
    for (var i = 0.0; i < uniforms.settings.x; i += 1.0) {
        let p = project(start + R * t);
        if (p.w <= 0.1) { break; }
        let q = toUV(p);
        if (any(q <= vec2f(0.0)) || any(q >= vec2f(1.0))) { break; }
        let behind = p.w - sceneDistance(q);
        if (behind > 0.0 && behind < (t - last) * 1.5 + 0.4) { found = true; break; }
        last = t;
        length1 *= 1.17;
        t += length1;
    }
    if (!found) { return vec4f(0.0); }
    var low = last;
    var high = t;
    for (var i = 0.0; i < uniforms.settings.y; i += 1.0) {
        let mid = (low + high) * 0.5;
        let p = project(start + R * mid);
        if (p.w > sceneDistance(toUV(p))) { high = mid; } else { low = mid; }
    }
    let hit = toUV(project(start + R * high));
    // What faces away from the ray is the back of something
    let facing = dot(textureLoad(gNormal, vec2i(hit * vec2f(textureDimensions(gNormal))), 0).xyz * 2.0 - 1.0, R);
    let whole = smoothstep(0.15, -0.05, facing) * smoothstep(48.0, 30.0, high);
    let edge = smoothstep(vec2f(0.0), vec2f(0.08), hit) * smoothstep(vec2f(1.0), vec2f(0.92), hit);
    let NoV = saturate(dot(s.N, s.V));
    let share = mirrored(s.F0, s.F90, s.roughness, NoV) * smoothstep(${ROUGHEST}, 0.45, s.roughness);
    let seen = min(textureSampleLevel(light, mySampler, hit, 0.0).rgb, vec3f(12.0));
    return vec4f(seen * share * (fade * whole * edge.x * edge.y * 0.85), s.roughness);`;
    }
}

// Smooths the reflections of rough surfaces while it adds them
class AddMaterial extends ScreenMaterial {
    protected inputs() {
        this.addPicture("ssr", Textures.SSR);
        this.uniforms.addSampler("mySampler");
        this.blendModes = [{
            color: { srcFactor: "one", dstFactor: "one", operation: "add" },
            alpha: { srcFactor: "zero", dstFactor: "one", operation: "add" }
        }];
    }

    protected fragment() {
        return /* wgsl */ `
    let texel = 1.0 / vec2f(textureDimensions(ssr));
    let middle = textureSampleLevel(ssr, mySampler, uv, 0.0);
    var sum = middle.rgb;
    let reach = 0.7 + middle.a * 7.0;
    for (var i = 0; i < 8; i++) {
        let a = f32(i) * 2.39996;
        sum += textureSampleLevel(ssr, mySampler, uv + vec2f(cos(a), sin(a)) * sqrt((f32(i) + 1.0) / 8.0) * reach * texel, 0.0).rgb;
    }
    return vec4f(sum / 9.0, 0.0);`;
    }
}

export default class SSRPass {
    enabled = true;
    material: SSRMaterial;
    private trace: ScreenPass<SSRMaterial>;
    private combine: ScreenPass<AddMaterial>;

    constructor(renderer: Renderer, camera: Camera) {
        this.material = new SSRMaterial(renderer, "ssr").useCamera(camera) as SSRMaterial;
        this.trace = new ScreenPass(renderer, "ssr", makeTarget(renderer, Textures.SSR, "rgba16float"), this.material);
        this.combine = new ScreenPass(renderer, "ssrCombine", renderer.getTexture(Textures.LIGHT), new AddMaterial(renderer, "ssrCombine"), { loadOp: "load" });
    }

    add() {
        if (!this.enabled) return;
        this.trace.add();
        this.combine.add();
    }
}
