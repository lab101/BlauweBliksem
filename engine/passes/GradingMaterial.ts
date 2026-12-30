import ScreenMaterial from "./ScreenMaterial.ts";
import { Textures } from "./Textures.ts";

const BLUR_TAPS = 10, SHAFT_TAPS = 24;

// The light as a camera would show it: speed blur, bloom, sun shafts, colours, darker corners and speed lines
export default class GradingMaterial extends ScreenMaterial {
    protected inputs() {
        for (const name of [
            "look", // exposure, contrast, saturation, bloom
            "balance",
            "blur", // where the street runs to, the player's vehicle
            "speed", // blur, radius kept sharp, speed lines, seconds
            "sun", // place on screen, strength of the shafts
            "sunColor", // and the depth from where on the driver's own car stays sharp, 0 for none
            "heat" // how far hot air bends the light, in screens, and the height of the horizon on screen
        ]) this.uniforms.addUniform(name, name === "heat" ? [0, 0, 0, 0] : [1, 1, 1, 0]);
        this.addPicture("light", Textures.LIGHT);
        this.addPicture("bloom", Textures.BLOOM);
        this.addDepth("gDepth", Textures.GDEPTH);
        this.uniforms.addSampler("mySampler");
    }

    protected functions() {
        return /* wgsl */ `
const m1 = mat3x3f(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const m2 = mat3x3f(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
fn acesTonemap(color : vec3f) -> vec3f
{
    let v = m1 * (color / 0.6);
    let a = v * (v + 0.0245786) - 0.000090537;
    let b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return saturate(m2 * (a / b));
}
fn toSRGB(c : vec3f) -> vec3f { return select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308)); }
fn luminance(c : vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn hash(n : f32) -> f32 { return fract(sin(n * 127.1) * 43758.5453); }
fn sceneAt(uv : vec2f) -> vec3f { return max(textureSampleLevel(light, mySampler, uv, 0.0).rgb, vec3f(0.0)); }

// Air that trembles over hot ground, only on what is far away
fn throughHeat(uv : vec2f) -> vec2f
{
    let size = vec2f(textureDimensions(gDepth));
    let up = uniforms.heat.y - uv.y;
    let near = exp(-abs(up) * select(26.0, 60.0, up > 0.0));
    let t = uniforms.speed.w;
    let wave = sin(uv.y * 410.0 + t * 7.3 + sin(uv.x * 37.0 + t * 1.7) * 2.2) + sin(uv.y * 233.0 - uv.x * 71.0 + t * 4.9) * 0.7;
    let to = uv + vec2f(wave, wave * 0.45) * uniforms.heat.x * near;
    let far = max(textureLoad(gDepth, vec2i(uv * size), 0), textureLoad(gDepth, vec2i(clamp(to, vec2f(0.0), vec2f(0.999)) * size), 0));
    return mix(uv, to, smoothstep(0.0036, 0.0009, far));
}

// 1 for what stands still around the driver
fn ownCar(uv : vec2f) -> f32
{
    let size = vec2f(textureDimensions(gDepth));
    return select(0.0, 1.0, textureLoad(gDepth, vec2i(clamp(uv, vec2f(0.0), vec2f(0.9999)) * size), 0) > uniforms.sunColor.w);
}

fn blurred(uv : vec2f, wide : vec2f, shift : f32) -> vec3f
{
    let away = uv - uniforms.blur.xy;
    let edge = smoothstep(0.16, 0.75, length(away * wide));
    let clear = smoothstep(uniforms.speed.y, uniforms.speed.y * 1.25 + 0.05, length((uv - uniforms.blur.zw) * wide));
    let reach = away * uniforms.speed.x * min(edge, clear);
    let inside = uniforms.sunColor.w > 0.0;
    if (inside && ownCar(uv) > 0.5) { return sceneAt(uv); }
    var sum = vec4f(0.0);
    for (var i = 0.0; i < ${BLUR_TAPS}.0; i += 1.0) {
        let at = uv - reach * (i + shift) / ${BLUR_TAPS}.0;
        // What moves by is not mixed with the car it is seen from
        var share = 1.0;
        if (inside) { share = 1.0 - ownCar(at); }
        sum += vec4f(sceneAt(at), 1.0) * share;
    }
    if (sum.w < 0.5) { return sceneAt(uv); }
    return sum.rgb / sum.w;
}

fn sunShafts(uv : vec2f, wide : vec2f, shift : f32) -> vec3f
{
    let to = uniforms.sun.xy - uv;
    let size = vec2f(textureDimensions(gDepth));
    var sum = 0.0;
    var hold = 1.0;
    for (var i = 0.0; i < ${SHAFT_TAPS}.0; i += 1.0) {
        let at = uv + to * (i + shift) / ${SHAFT_TAPS}.0 * 0.92;
        if (all(at > vec2f(0.0)) && all(at < vec2f(1.0)) && textureLoad(gDepth, vec2i(at * size), 0) < 1e-7) {
            sum += exp(length((uniforms.sun.xy - at) * wide) * -3.2) * hold;
        }
        hold *= 0.945;
    }
    return uniforms.sunColor.rgb * sum * uniforms.sun.z / ${SHAFT_TAPS}.0 * exp(length(to * wide) * -1.1);
}

fn speedLines(uv : vec2f, wide : vec2f) -> f32
{
    let away = (uv - uniforms.blur.xy) * wide;
    let far = length(away);
    let side = abs(uv - 0.5) * 2.0;
    let rim = smoothstep(0.62, 1.0, length(side * side));
    let turn = atan2(away.y, away.x) / (PI * 2.0) + 0.5;
    var layers = array<vec3f, 2>(vec3f(110.0, 2.3, 3.7), vec3f(64.0, 1.5, 11.3));
    var sum = 0.0;
    for (var i = 0; i < 2; i++) {
        let layer = layers[i];
        let place = turn * layer.x;
        let cell = floor(place);
        let random = hash(cell + layer.z);
        let flight = uniforms.speed.w * layer.y * (random * 0.6 + 0.7) + random * 17.0;
        let chance = hash(cell * 3.1 + floor(flight) * 7.7 + layer.z);
        let at = fract(flight) * 1.5 + 0.15;
        let along = smoothstep(at - chance * 0.35 - 0.2, at, far) * smoothstep(at + 0.02, at, far);
        let thin = smoothstep(chance * 0.16 + 0.08, 0.0, abs(fract(place) - 0.5));
        sum += along * thin * smoothstep(0.55, 0.6, chance);
    }
    return min(sum, 1.0) * rim * uniforms.speed.z * 0.55;
}
`;
    }

    protected fragment() {
        return /* wgsl */ `
    let size = vec2f(textureDimensions(light));
    let wide = vec2f(size.x / size.y, 1.0);
    let shift = fract(sin(dot(pixel.xy, vec2f(12.9898, 78.233))) * 43758.5453);
    var color : vec3f;
    var place = uv;
    if (uniforms.heat.x > 0.0) { place = throughHeat(uv); }
    if (uniforms.speed.x > 0.001) { color = blurred(place, wide, shift); } else { color = sceneAt(place); }
    color = color * uniforms.look.x * uniforms.balance.rgb + textureSampleLevel(bloom, mySampler, uv, 0.0).rgb * uniforms.look.w;
    if (uniforms.sun.z > 0.002) { color += sunShafts(uv, wide, shift); }

    // Cool shadows and warm lights, contrast around middle grey, and eyes that get used to the shade
    let luma = luminance(color);
    color *= mix(vec3f(0.965, 1.005, 1.045), vec3f(1.0), smoothstep(0.02, 0.6, luma)) * mix(vec3f(1.0), vec3f(1.035, 1.005, 0.965), smoothstep(0.6, 3.0, luma));
    color *= pow(max(luma, 0.0001) / 0.18, uniforms.look.y - 1.0);
    color *= 1.0 + 0.4 * smoothstep(0.26, 0.015, luma);
    let high = max(max(color.r, color.g), color.b);
    let chroma = high - min(min(color.r, color.g), color.b);
    color = max(mix(vec3f(luminance(color)), color, uniforms.look.z + 0.1 * (1.0 - chroma / max(high, 0.0001))), vec3f(0.0));

    let radius = length((uv - 0.5) * wide) / length(wide * 0.5);
    let strength = mix(0.5, 0.72, smoothstep(0.01, 0.16, luminance(color)));
    color *= 1.0 - smoothstep(0.3, 1.08, radius) * strength;
    if (uniforms.speed.z > 0.004 && (uniforms.sunColor.w <= 0.0 || ownCar(uv) < 0.5)) { color = mix(color, vec3f(1.0), speedLines(uv, wide)); }
    let shown = toSRGB(acesTonemap(color));
    // A grain too fine to see keeps the sky free of bands; the brightness is for the edge pass
    return vec4f(shown + (shift - 0.5) / 255.0, luminance(shown));`;
    }
}
