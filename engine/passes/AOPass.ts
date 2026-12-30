import Renderer from "../lib/Renderer.ts";
import DefaultTextures from "../lib/textures/DefaultTextures.ts";
import Camera from "./Camera.ts";
import ScreenMaterial from "./ScreenMaterial.ts";
import ScreenPass, { makeTarget } from "./ScreenPass.ts";
import { Textures } from "./Textures.ts";

const SCALE = 0.5;

class LinearDepthMaterial extends ScreenMaterial {
    protected inputs() {
        this.addDepth("gDepth", Textures.GDEPTH);
    }

    protected fragment() {
        return /* wgsl */ `
    let size = vec2f(textureDimensions(gDepth));
    return vec4f(min(getViewDistance(textureLoad(gDepth, vec2i(uv * size), 0)), 60000.0));`;
    }
}

// Ground truth ambient occlusion, over a depth in metres
class AOMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addUniform("settings", [2.0, 0, 0, 0]); // radius in m
        this.addPicture("noise", DefaultTextures.getMagicNoise(this.renderer));
        this.addData("linearDepth", Textures.LINEAR_DEPTH);
        this.addData("gNormal", Textures.GNORMAL);
    }

    protected functions() {
        return /* wgsl */ `
const HALF_PI = 1.5707964;
fn viewPosition(uv : vec2f) -> vec3f
{
    let size = vec2i(textureDimensions(linearDepth));
    let d = textureLoad(linearDepth, clamp(vec2i(uv * vec2f(size)), vec2i(0), size - 1), 0).x;
    return vec3f((uv.x * 2.0 - 1.0) * d / camera.projectionMatrix[0][0], (1.0 - uv.y * 2.0) * d / camera.projectionMatrix[1][1], -d);
}
fn fastAcos(v : f32) -> f32
{
    let x = abs(v);
    let r = (-0.156583 * x + HALF_PI) * sqrt(max(0.0, 1.0 - x));
    return select(PI - r, r, v >= 0.0);
}`;
    }

    protected fragment() {
        return /* wgsl */ `
    let P = viewPosition(uv) * 0.998;
    if (-P.z > 250.0) { return vec4f(1.0); }
    let normalSize = vec2f(textureDimensions(gNormal));
    let packed = textureLoad(gNormal, vec2i(uv * normalSize), 0);
    if (packed.w < 0.2) { return vec4f(1.0); }
    let N = normalize((camera.viewMatrix * vec4f(packed.xyz * 2.0 - 1.0, 0.0)).xyz);
    let V = normalize(-P);

    let radius = uniforms.settings.x;
    let falloffRange = 0.615 * radius;
    let falloffFrom = radius * 0.385;
    let size = vec2f(textureDimensions(linearDepth));
    let index = textureLoad(noise, vec2i(pixel.xy) % 5, 0).xy;
    let turn = index.x;
    let shift = index.y;
    // Not wider than a tenth of the screen when something is right in front of the camera
    let spread = min(0.5 * radius * vec2f(camera.projectionMatrix[0][0], camera.projectionMatrix[1][1]) / -P.z, vec2f(0.1, 0.1 * size.x / size.y));

    const SLICES = 2.0;
    const STEPS = 4.0;
    var visibility = 0.0;
    for (var slice = 0.0; slice < SLICES; slice += 1.0) {
        let phi = PI / SLICES * (slice + turn);
        let omega = vec2f(cos(phi), sin(phi));
        let direction = vec3f(omega, 0.0);
        let ortho = direction - dot(direction, V) * V;
        let axis = normalize(cross(direction, V));
        let projected = N - axis * dot(N, axis);
        let len = max(length(projected), 1e-4);
        let cosN = saturate(dot(projected, V) / len);
        let n = sign(dot(ortho, projected)) * fastAcos(cosN);
        let low1 = cos(n + HALF_PI);
        let low2 = cos(n - HALF_PI);
        var h1 = low1;
        var h2 = low2;
        for (var t = 0.0; t < STEPS; t += 1.0) {
            var s = (t + fract(shift + (slice + t * STEPS) * 0.618034)) / STEPS;
            s *= s;
            let offset = max(s * length(spread * size), 1.4) / length(omega * spread * size) * vec2f(omega.x, -omega.y) * spread;
            let d1 = viewPosition(uv + offset) - P;
            let d2 = viewPosition(uv - offset) - P;
            let l1 = length(d1);
            let l2 = length(d2);
            h1 = max(h1, mix(low1, dot(d1 / l1, V), saturate((falloffFrom + falloffRange - l1) / falloffRange)));
            h2 = max(h2, mix(low2, dot(d2 / l2, V), saturate((falloffFrom + falloffRange - l2) / falloffRange)));
        }
        let a1 = fastAcos(h1);
        let a2 = -fastAcos(h2);
        visibility += len * ((cosN + 2.0 * a1 * sin(n) - cos(2.0 * a1 - n)) + (cosN + 2.0 * a2 * sin(n) - cos(2.0 * a2 - n))) / 4.0;
    }
    return vec4f(mix(saturate(visibility / SLICES), 1.0, smoothstep(150.0, 250.0, -P.z)));`;
    }
}

// Averages out the noise along one direction, but not over edges
class AOBlurMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addUniform("direction", [1, 0, 0, 0]);
        this.addData("linearDepth", Textures.LINEAR_DEPTH);
    }

    protected fragment() {
        return /* wgsl */ `
    let at = vec2i(pixel.xy);
    let size = vec2i(textureDimensions(source));
    let step = vec2i(uniforms.direction.xy);
    let depth = textureLoad(linearDepth, at, 0).x;
    var sum = 0.0;
    var weight = 0.0;
    for (var i = -2; i <= 2; i++) {
        let p = clamp(at + step * i, vec2i(0), size - 1);
        let w = saturate(1.0 - abs(textureLoad(linearDepth, p, 0).x - depth) / (depth * 0.02 + 0.05)) + 0.001;
        sum += textureLoad(source, p, 0).x * w;
        weight += w;
    }
    return vec4f(sum / weight);`;
    }
}

export default class AOPass {
    enabled = true;
    private passes: Array<ScreenPass<any>>;
    private clear: ScreenPass<any>;

    constructor(renderer: Renderer, camera: Camera) {
        const depth = makeTarget(renderer, Textures.LINEAR_DEPTH, "r32float", SCALE);
        const [raw, h, v] = [Textures.AO, Textures.AO_BLUR_H, Textures.AO_BLUR_V].map((name) => makeTarget(renderer, name, "r8unorm", SCALE));
        const blur = (label: string, source: any, target: any, direction: Array<number>) => {
            const material = new AOBlurMaterial(renderer, label);
            material.defaultUniformGroup.addTexture("source", source, { sampleType: "unfilterable-float" });
            material.setUniform("direction", direction);
            return new ScreenPass(renderer, label, target, material);
        };
        this.passes = [
            new ScreenPass(renderer, "linearDepth", depth, new LinearDepthMaterial(renderer, "linearDepth").useCamera(camera)),
            new ScreenPass(renderer, "ao", raw, new AOMaterial(renderer, "ao").useCamera(camera)),
            blur("aoBlurH", raw, h, [1, 0, 0, 0]),
            blur("aoBlurV", h, v, [0, 1, 0, 0])
        ];
        this.clear = new ScreenPass(renderer, "aoOff", v, new WhiteMaterial(renderer, "white"));
    }

    add() {
        if (this.enabled) for (const pass of this.passes) pass.add();
        else this.clear.add();
    }
}

class WhiteMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addUniform("unused", [0, 0, 0, 0]);
    }

    protected fragment() { return "return vec4f(1.0);"; }
}
