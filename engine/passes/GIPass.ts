import Renderer from "../lib/Renderer.ts";
import Texture from "../lib/textures/Texture.ts";
import Camera from "./Camera.ts";
import ScreenMaterial from "./ScreenMaterial.ts";
import ScreenPass, { makeTarget } from "./ScreenPass.ts";
import { readSurface } from "./shading.ts";
import { Textures } from "./Textures.ts";

const SCALE = 0.5;

// The picture made small, without the sky: that lights everything already
class SmallMaterial extends ScreenMaterial {
    protected inputs() {
        this.addPicture("light", Textures.LIGHT);
        this.addData("gNormal", Textures.GNORMAL);
        this.uniforms.addSampler("mySampler");
    }

    protected functions() {
        return /* wgsl */ `
fn small(uv : vec2f, hottest : f32) -> vec3f
{
    let size = vec2f(textureDimensions(light));
    var sum = vec3f(0.0);
    for (var i = 0; i < 4; i++) {
        let q = uv + (vec2f(f32(i & 1), f32(i >> 1)) * 2.0 - 1.0) / size;
        if (textureLoad(gNormal, vec2i(q * size), 0).w < 0.2) { continue; }
        let c = max(textureSampleLevel(light, mySampler, q, 0.0).rgb, vec3f(0.0));
        sum += c * min(1.0, hottest / max(max(c.r, c.g), max(c.b, 1e-3)));
    }
    return sum * 0.25;
}`;
    }

    protected fragment() { return "return vec4f(small(uv, 4.0), 1.0);"; }
}

// What sends out light itself counts for more than what lamps light: neon and screens have to win from the evening sun
class GISourceMaterial extends SmallMaterial {
    protected inputs() {
        super.inputs();
        this.uniforms.addUniform("boost", [2, 28, 3, 0]); // of what the lamps light, of what glows, the brightest that counts: one glint must not light up a street
        this.addPicture("glow", Textures.GI_GLOW);
    }

    protected fragment() {
        return "return vec4f(small(uv, uniforms.boost.z) * uniforms.boost.x + textureSampleLevel(glow, mySampler, uv, 0.0).rgb * uniforms.boost.y, 1.0);";
    }
}

// Light that surfaces in the picture throw on each other. Goes over the picture in a few directions and keeps, in 32 bits,
// which part of the half circle above a point is taken already, so that thin things do not block what is behind them
class GIMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addUniform("settings", [40, 2, 12, 0]); // reach in m, directions, steps to each side
        this.uniforms.addUniform("range", [90, 150, 0.6, 0]); // m where it starts to fade, where it is gone, how thick things are in m
        this.addData("linearDepth", Textures.LINEAR_DEPTH);
        this.addData("gNormal", Textures.GNORMAL);
        this.addPicture("giSource", Textures.GI_SOURCE);
        this.uniforms.addSampler("mySampler");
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
// The bits from one share of the half circle to another
fn sectors(from1 : f32, to1 : f32) -> u32
{
    let a = u32(round(saturate(from1) * 32.0));
    let count = u32(round(saturate(to1) * 32.0)) - a;
    if (count == 0u || a > 31u) { return 0u; }
    return select((1u << count) - 1u, 0xffffffffu, count > 31u) << a;
}`;
    }

    protected fragment() {
        return /* wgsl */ `
    let P = viewPosition(uv) * 0.998;
    let far = -P.z;
    if (far > uniforms.range.y) { return vec4f(0.0); }
    let normalSize = vec2f(textureDimensions(gNormal));
    let packed = textureLoad(gNormal, vec2i(uv * normalSize), 0);
    if (packed.w < 0.5) { return vec4f(0.0); }
    let toView = mat3x3f(camera.viewMatrix[0].xyz, camera.viewMatrix[1].xyz, camera.viewMatrix[2].xyz);
    let N = normalize(toView * (packed.xyz * 2.0 - 1.0));
    let V = normalize(-P);

    // Each pixel of a square of 5 has another direction and start, the blur puts them together
    let cell = vec2i(pixel.xy) % 5;
    let a = f32((cell.x + 2 * cell.y) % 5);
    let b = f32((cell.x + 3 * cell.y) % 5);
    let turn = (a * 5.0 + b + 0.5) / 25.0;
    let shift = (b * 5.0 + a + 0.5) / 25.0;

    let size = vec2f(textureDimensions(linearDepth));
    let reach = clamp(uniforms.settings.x * camera.projectionMatrix[1][1] * 0.5 * size.y / far, 12.0, 0.45 * size.y);
    let slices = uniforms.settings.y;
    let steps = uniforms.settings.z;
    let thick = uniforms.range.z + far * 0.01;
    var sum = vec3f(0.0);
    for (var slice = 0.0; slice < slices; slice += 1.0) {
        let phi = PI / slices * (slice + turn);
        let omega = vec2f(cos(phi), sin(phi));
        let direction = vec3f(omega, 0.0);
        let ortho = normalize(direction - dot(direction, V) * V);
        let axis = normalize(cross(direction, V));
        let projected = N - axis * dot(N, axis);
        let n = sign(dot(ortho, projected)) * acos(clamp(dot(normalize(projected), V), -1.0, 1.0));
        var taken = 0u;
        for (var side = -1.0; side < 2.0; side += 2.0) {
            for (var t = 0.0; t < steps; t += 1.0) {
                let s = (t + shift) / steps;
                let q = uv + side * vec2f(omega.x, -omega.y) * (s * s * reach + 1.5) / size;
                if (any(q <= vec2f(0.0)) || any(q >= vec2f(1.0))) { break; }
                let S = viewPosition(q);
                if (S.z < -50000.0) { continue; }
                let to = S - P;
                let l = normalize(to);
                let front = side * acos(clamp(dot(l, V), -1.0, 1.0));
                let back = side * acos(clamp(dot(normalize(to - V * thick), V), -1.0, 1.0));
                let from1 = (min(front, back) - n) / PI + 0.5;
                let to1 = (max(front, back) - n) / PI + 0.5;
                let bits = sectors(from1, to1);
                let fresh = countOneBits(bits & ~taken);
                taken |= bits;
                if (fresh == 0u) { continue; }
                let facing = dot(normalize(textureLoad(gNormal, vec2i(q * normalSize), 0).xyz * 2.0 - 1.0), l * toView);
                let weight = f32(fresh) * saturate(dot(N, l)) * abs(sin(front)) * smoothstep(0.1, -0.15, facing);
                if (weight <= 0.0) { continue; }
                sum += textureSampleLevel(giSource, mySampler, q, 0.0).rgb * weight;
            }
        }
    }
    // Per direction PI / slices, per bit PI / 32
    return vec4f(sum * (PI * PI / 32.0) / slices * smoothstep(uniforms.range.y, uniforms.range.x, far), 1.0);`;
    }
}

// Averages out the noise along one direction, but not over edges
class GIBlurMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addUniform("direction", [1, 0, 0, 0]);
        this.addData("linearDepth", Textures.LINEAR_DEPTH);
        this.addData("gNormal", Textures.GNORMAL);
    }

    protected functions() {
        return /* wgsl */ `
fn normalOf(at : vec2i, scale : vec2f) -> vec3f { return textureLoad(gNormal, vec2i((vec2f(at) + 0.5) * scale), 0).xyz * 2.0 - 1.0; }`;
    }

    protected fragment() {
        return /* wgsl */ `
    let at = vec2i(pixel.xy);
    let size = vec2i(textureDimensions(source));
    let scale = vec2f(textureDimensions(gNormal)) / vec2f(size);
    let step = vec2i(uniforms.direction.xy);
    let depth = textureLoad(linearDepth, at, 0).x;
    let N = normalOf(at, scale);
    var sum = vec3f(0.0);
    var weight = 0.0;
    for (var i = -2; i <= 2; i++) {
        let p = clamp(at + step * i, vec2i(0), size - 1);
        let w = saturate(1.0 - abs(textureLoad(linearDepth, p, 0).x - depth) / (depth * 0.03 * uniforms.direction.z + 0.08)) * saturate(dot(normalOf(p, scale), N) * 2.0 - 0.8) + 0.0001;
        sum += textureLoad(source, p, 0).rgb * w;
        weight += w;
    }
    return vec4f(sum / weight, 1.0);`;
    }
}

// Lays it over the picture: on each pixel from those of the small one that lie on the same thing
class GIAddMaterial extends ScreenMaterial {
    protected inputs() {
        this.uniforms.addUniform("look", [1, 0, 0.03, 0]); // strength, 1: show nothing else, what every surface throws back at least
        this.addData("gColor", Textures.GCOLOR);
        this.addData("gNormal", Textures.GNORMAL);
        this.addData("gMaterial", Textures.GMATERIAL);
        this.addDepth("gDepth", Textures.GDEPTH);
        this.addData("linearDepth", Textures.LINEAR_DEPTH);
        this.addData("gi", Textures.GI);
        this.blendModes = [{
            color: { srcFactor: "one", dstFactor: "src-alpha", operation: "add" },
            alpha: { srcFactor: "zero", dstFactor: "one", operation: "add" }
        }];
    }

    protected functions() { return readSurface; }

    protected fragment() {
        return /* wgsl */ `
    let at = vec2i(pixel.xy);
    if (textureLoad(gNormal, at, 0).w < 0.5) { return vec4f(0.0, 0.0, 0.0, 1.0 - uniforms.look.y); }
    let depth = getViewDistance(textureLoad(gDepth, at, 0));
    if (depth > 150.0) { return vec4f(0.0, 0.0, 0.0, 1.0 - uniforms.look.y); }
    let s = readSurface(at, uv);
    let size = vec2i(textureDimensions(gi));
    let full = vec2f(textureDimensions(gNormal));
    let place = uv * vec2f(size) - 0.5;
    let base = vec2i(floor(place));
    let part = fract(place);
    var sum = vec3f(0.0);
    var weight = 0.0;
    for (var i = 0; i < 4; i++) {
        let o = vec2i(i & 1, i >> 1);
        let p = clamp(base + o, vec2i(0), size - 1);
        let b = mix(1.0 - part, part, vec2f(o));
        var w = (b.x * b.y + 0.01) / (abs(textureLoad(linearDepth, p, 0).x - depth) / depth * 50.0 + 0.05);
        w *= saturate(dot(normalize(textureLoad(gNormal, vec2i((vec2f(p) + 0.5) / vec2f(size) * full), 0).xyz * 2.0 - 1.0), s.N) * 2.0 - 0.8) + 0.02;
        sum += textureLoad(gi, p, 0).rgb * w;
        weight += w;
    }
    // Dark asphalt too takes some of a coloured light, or the street would stay black under all that neon
    return vec4f((s.albedo + uniforms.look.z) / PI * (sum / weight) * mix(1.0, s.ao, 0.7) * uniforms.look.x, 1.0 - uniforms.look.y);`;
    }
}

// The screen lights itself: neon, screens and what lamps light shine on what is around them
export default class GIPass {
    enabled = true;
    material: GIMaterial;
    look: GIAddMaterial;
    source: GISourceMaterial;
    private passes: Array<ScreenPass<any>>;
    private glow: ScreenPass<any>;
    private gather: ScreenPass<any>;

    constructor(renderer: Renderer, camera: Camera) {
        const format = "rgba16float", target = (name: string, scale = SCALE) => makeTarget(renderer, name, format, scale);
        const glow = target(Textures.GI_GLOW, SCALE / 2), source = target(Textures.GI_SOURCE, SCALE / 2), raw = target(Textures.GI_RAW), side = target(Textures.GI_SIDE), done = target(Textures.GI);
        const blur = (label: string, from: Texture, to: Texture, direction: Array<number>) => {
            const material = new GIBlurMaterial(renderer, label);
            material.defaultUniformGroup.addTexture("source", from, { sampleType: "unfilterable-float" });
            material.setUniform("direction", direction);
            return new ScreenPass(renderer, label, to, material);
        };
        this.material = new GIMaterial(renderer, "gi").useCamera(camera) as GIMaterial;
        this.look = new GIAddMaterial(renderer, "giAdd").useCamera(camera) as GIAddMaterial;
        this.glow = new ScreenPass(renderer, "giGlow", glow, new SmallMaterial(renderer, "giGlow"));
        this.source = new GISourceMaterial(renderer, "giSource");
        this.gather = new ScreenPass(renderer, "giSource", source, this.source);
        this.passes = [
            new ScreenPass(renderer, "gi", raw, this.material),
            blur("giBlurH", raw, side, [1, 0, 1, 0]),
            blur("giBlurV", side, done, [0, 1, 1, 0]),
            blur("giWideH", done, side, [2, 0, 2, 0]),
            blur("giWideV", side, done, [0, 2, 2, 0]),
            blur("giWidestH", done, side, [4, 0, 3, 0]),
            blur("giWidestV", side, done, [0, 4, 3, 0]),
            new ScreenPass(renderer, "giAdd", renderer.getTexture(Textures.LIGHT), this.look, { loadOp: "load" })
        ];
    }

    // Right after the scene, while the picture has only what gives light itself
    addGlow() {
        if (this.enabled) this.glow.add();
    }

    // After the lamps and before the sun: what the sun throws back is worked out ahead, here it would count twice
    addSource() {
        if (this.enabled) this.gather.add();
    }

    add() {
        if (this.enabled) for (const pass of this.passes) pass.add();
    }
}
