import ScreenMaterial from "./ScreenMaterial.ts";
import { brdf, readSurface } from "./shading.ts";
import { Textures } from "./Textures.ts";

export const PLACES = 4;

// The light pass for a whole city: the sun with two shadow maps, the sky as light, and the haze in the air.
// Goes over the light that is there already, which the haze takes its share of
export default class LightMaterial extends ScreenMaterial {
    protected inputs() {
        const { uniforms } = this;
        for (const name of ["shadowMatrix1", "shadowMatrix2"]) uniforms.addUniform(name, new Float32Array(16));
        for (const name of [
            "sunWay", // w: normal bias in m
            "sunColor",
            "skyLight", // w: strength of the environment
            "groundLight",
            "cascades", // end of the first, where it starts to fade, end of the second, where that starts to fade
            "haze", // density, height, g
            "hazeColor",
            "farTone", // the one colour far things turn to, w: how much of the sky behind them is in it
            "farAway", // m where it starts, m over which it grows, how much of their own colour goes, how pale they get
            "shadowTexel", // m per texel of both
            "sunMapPlace", // of the shadows that were worked out ahead: from where across and up, 1 / m in all
            "sunMapDepth", // m where its depth is 0, 1 / m from there to 1, whether it is there, bias in m
            "bouncePlace", // of the light off the sunlit walls: corner, 1 / m in all
            "bounceHeights", // m of its layers
            "lampPlace", // of the light of the street lamps: corner, 1 / m in all; 0 without it
            "lampWarm", // their colour, w: what the largest value of the map stands for
            "lampGreen", // of the globes at the subway
            "bounceLight", // its part of the colour of the sun, w: what its largest value stands for; 0 without it
        ]) uniforms.addUniform(name, [0, 0, 0, 0]);
        // Places the player can use: where, w: reach in m. Their light, w: how much of their own colour they keep
        for (let i = 0; i < PLACES; i++) {
            uniforms.addUniform(`place${i}`, [0, 0, 0, 1]);
            uniforms.addUniform(`placeLight${i}`, [0, 0, 0, 0]);
        }
        this.addData("gColor", Textures.GCOLOR);
        this.addData("gNormal", Textures.GNORMAL);
        this.addData("gMaterial", Textures.GMATERIAL);
        this.addDepth("gDepth", Textures.GDEPTH);
        this.addDepth("shadow1", Textures.SHADOW1);
        this.addDepth("shadow2", Textures.SHADOW2);
        this.uniforms.addTexture("sunMap", this.renderer.getTexture(Textures.SUNMAP), { sampleType: "depth", dimension: "2d-array" });
        this.addPicture("bounce", Textures.BOUNCE, { dimension: "2d-array" });
        this.addPicture("lampMap", Textures.LAMPMAP);
        this.addPicture("ao", Textures.AO_BLUR_V);
        this.addPicture("skyCube", Textures.SKYCUBE, { dimension: "cube" });
        this.addPicture("diffuseCube", Textures.DIFFUSECUBE, { dimension: "cube" });
        uniforms.addSampler("mySampler");
        uniforms.addSampler("shadowSampler", { bindingType: "comparison" });
        this.blendModes = [{
            color: { srcFactor: "one", dstFactor: "src-alpha", operation: "add" },
            alpha: { srcFactor: "zero", dstFactor: "one", operation: "add" }
        }];
    }

    protected functions() {
        const list = (name: string) => Array.from({ length: PLACES }, (_, i) => `uniforms.${name}${i}`).join(", ");
        return readSurface + brdf + /* wgsl */ `
fn noiseAt(p : vec2f) -> f32 { return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715)))); }

fn sampleShadow(map : texture_depth_2d, matrix : mat4x4f, P : vec3f, turn : f32) -> f32
{
    let p = matrix * vec4f(P, 1.0);
    let uv = p.xy * vec2f(0.5, -0.5) + 0.5;
    if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0)) || p.z > 1.0) { return 1.0; }
    let texel = 1.0 / vec2f(textureDimensions(map));
    var sum = 0.0;
    for (var i = 0; i < 9; i++) {
        let r = sqrt((f32(i) + 0.5) / 9.0) * 1.6;
        let a = f32(i) * 2.39996 + turn;
        sum += textureSampleCompareLevel(map, shadowSampler, uv + vec2f(cos(a), sin(a)) * r * texel, p.z);
    }
    return sum / 9.0;
}

// The shadows of all that stands still in the city, side by side in the layers of one texture
fn sampleSunMap(P : vec3f, N : vec3f, turn : f32, lift : f32) -> f32
{
    let place = uniforms.sunMapPlace;
    let depth = uniforms.sunMapDepth;
    let L = uniforms.sunWay.xyz;
    let across = normalize(vec3f(L.z, 0.0, -L.x));
    let layers = f32(textureNumLayers(sunMap));
    let at = P + N * depth.w * (1.0 + 2.0 * (1.0 - saturate(dot(N, L)))) * lift;
    let u = (dot(at, across) - place.x) * place.z;
    let v = 1.0 - (dot(at, cross(L, across)) - place.y) * place.w;
    if (depth.z < 0.5 || u < 0.0 || u >= 1.0 || v < 0.0 || v > 1.0) { return 1.0; }
    let layer = i32(floor(u * layers));
    let uv = vec2f(fract(u * layers), v);
    let z = saturate((dot(at, L) - depth.x) * depth.y);
    let texel = 1.0 / vec2f(textureDimensions(sunMap));
    var sum = 0.0;
    for (var i = 0; i < 9; i++) {
        let r = sqrt((f32(i) + 0.5) / 9.0) * 1.6;
        let a = f32(i) * 2.39996 + turn;
        sum += textureSampleCompareLevel(sunMap, shadowSampler, uv + vec2f(cos(a), sin(a)) * r * texel, layer, z);
    }
    return sum / 9.0;
}

fn getShadow(P : vec3f, N : vec3f, distance : f32, turn : f32, lift : f32) -> f32
{
    let c = uniforms.cascades;
    if (distance > c.z) { return sampleSunMap(P, N, turn, lift); }
    let slope = 1.0 + 2.0 * (1.0 - saturate(dot(N, uniforms.sunWay.xyz)));
    var shadow = 1.0;
    if (distance < c.x) { shadow = sampleShadow(shadow1, uniforms.shadowMatrix1, P + N * (uniforms.sunWay.w + uniforms.shadowTexel.x * slope) * lift, turn); }
    if (distance > c.y) {
        let far = sampleShadow(shadow2, uniforms.shadowMatrix2, P + N * (uniforms.sunWay.w + uniforms.shadowTexel.y * slope) * lift, turn);
        // Whatever stands still is in the map from the file, the rest in the live one
        shadow = mix(shadow, min(mix(far, 1.0, smoothstep(c.w, c.z, distance)), sampleSunMap(P, N, turn, lift)), smoothstep(c.y, c.x, distance));
    }
    return shadow;
}

// The warm light in front of the places the player can use, w: how much of its own colour this point keeps
fn nearPlaces(P : vec3f, N : vec3f) -> vec4f
{
    var spots = array<vec4f, ${PLACES}>(${list("place")});
    var light = array<vec4f, ${PLACES}>(${list("placeLight")});
    var sum = vec4f(0.0);
    for (var i = 0; i < ${PLACES}; i++) {
        let to = spots[i].xyz - P;
        let near = saturate(1.0 - dot(to, to) / (spots[i].w * spots[i].w));
        if (near <= 0.0 || light[i].w <= 0.0) { continue; }
        let facing = dot(N, to) / max(length(to), 0.01) * 0.5 + 0.5;
        sum += vec4f(light[i].rgb * near * near * facing, light[i].w * smoothstep(0.0, 0.45, near));
    }
    return vec4f(sum.rgb, min(sum.w, 1.0));
}

// The warm light from walls in the sun on what lies in the shade
fn bouncedSun(P : vec3f, N : vec3f) -> vec3f
{
    let place = uniforms.bouncePlace;
    let H = uniforms.bounceHeights;
    let at = P + N * 2.5;
    let uv = (at.xz - place.xy) * place.zw;
    if (uniforms.bounceLight.w == 0.0 || any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec3f(0.0); }
    let y = at.y;
    var layer = 0;
    var part = saturate((y - H.x) / (H.y - H.x));
    if (y > H.z) { layer = 2; part = saturate((y - H.z) / (H.w - H.z)); }
    else if (y > H.y) { layer = 1; part = (y - H.y) / (H.z - H.y); }
    let v = mix(textureSampleLevel(bounce, mySampler, uv, layer, 0.0), textureSampleLevel(bounce, mySampler, uv, layer + 1, 0.0), part);
    let share = dot(v * v, vec4f(max(N.x, 0.0), max(N.y, 0.0), max(N.z, 0.0), max(-N.z, 0.0)));
    return uniforms.sunColor.rgb * uniforms.bounceLight.rgb * share * uniforms.bounceLight.w * (1.0 - smoothstep(H.w, 240.0, y)) / PI;
}

// The light of the street lamps, that was worked out for just above the street (js/lamp-map.js)
fn streetLamps(P : vec3f, N : vec3f) -> vec3f
{
    let place = uniforms.lampPlace;
    // In front of a wall, not in it
    let uv = (P.xz + N.xz - place.xy) * place.zw;
    if (place.z == 0.0 || P.y > 9.0 || any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec3f(0.0); }
    let v = textureSampleLevel(lampMap, mySampler, uv, 0.0);
    let across = v.xy * (255.0 / 127.0) - 128.0 / 127.0;
    let to = vec3f(across.x, sqrt(max(1.0 - dot(across, across), 0.0)), across.y);
    return mix(uniforms.lampWarm.rgb, uniforms.lampGreen.rgb, v.w) * v.z * v.z * uniforms.lampWarm.w * saturate(dot(N, to)) * smoothstep(9.0, 4.0, P.y) / PI;
}

fn halfLight(way : vec3f) -> vec3f { return mix(uniforms.groundLight.rgb, uniforms.skyLight.rgb, way.y * 0.5 + 0.5) / PI; }

// What a surface mirrors: the sky, and the light from above and below that stands in for the city
fn skyMirror(R : vec3f, roughness : f32) -> vec3f { return textureSampleLevel(skyCube, mySampler, R, roughness * 5.0).rgb * uniforms.skyLight.w + halfLight(R); }
`;
    }

    protected fragment() {
        return /* wgsl */ `
    let at = vec2i(pixel.xy);
    let s = readSurface(at, uv);
    if (s.kind < 0.2) { return vec4f(0.0, 0.0, 0.0, 1.0); }

    var light = vec3f(0.0);
    let toEye = camera.worldPosition.xyz - s.P;
    let far = length(toEye);
    let place = nearPlaces(s.P, s.N);
    if (s.kind > 0.5) {
        let viewZ = -(camera.viewMatrix * vec4f(s.P, 1.0)).z;
        let L = uniforms.sunWay.xyz;
        let sun = uniforms.sunColor.rgb;
        // Leaves (kind 2/3) let some light through from behind
        let leaf = s.kind < 0.9;
        if (dot(s.N, L) > 0.0 || leaf) {
            let shadow = getShadow(s.P, select(s.N, L, leaf), viewZ, noiseAt(pixel.xy) * 6.2832, select(1.0, 3.0, leaf));
            light += lightSurface(s, L) * sun * shadow;
            if (leaf) {
                let through = pow(saturate(dot(s.V, -normalize(L + s.N * 0.3))), 3.0) + 0.12;
                light += s.albedo * vec3f(1.1, 1.25, 0.4) * sun * shadow * through * 0.24;
            }
        }
        let shade = textureSampleLevel(ao, mySampler, uv, 0.0).x;
        let NoV = saturate(dot(s.N, s.V));
        let open = bouncedAO(s.ao, s.albedo) * shade;
        let matte = 1.0 - mirrored(vec3f(0.04) * s.F90, s.F90, s.roughness, NoV);
        light += s.albedo * matte * open * (halfLight(s.N) + bouncedSun(s.P, s.N) + textureSampleLevel(diffuseCube, mySampler, s.N, 0.0).rgb * uniforms.skyLight.w);
        let R = reflect(-s.V, s.N);
        var shine = mirrored(s.F0, s.F90, s.roughness, NoV) * skyMirror(normalize(mix(R, s.N, s.roughness * s.roughness)), s.roughness) * shade * bouncedAO(specularAO(NoV, s.ao, s.roughness), s.F0);
        if (s.coat > 0.02) {
            let F = s.coat * (0.04 + 0.96 * pow(1.0 - NoV, 5.0));
            shine = shine * (1.0 - F) + skyMirror(R, 0.06) * F * shade * specularAO(NoV, s.ao, 0.06);
        }
        light += shine + s.albedo * (place.rgb + streetLamps(s.P, s.N));
    }

    let way = -toEye / max(far, 0.001);
    let behind = textureSampleLevel(skyCube, mySampler, normalize(vec3f(way.x, max(way.y, 0.015), way.z)), 1.0).rgb;

    // Far things lose their own colour and turn pale, all towards one tone. The street and what drives there keep more
    let away = uniforms.farAway;
    let t = (1.0 - exp(-max(far - away.x, 0.0) / away.y)) * mix(0.45, 1.0, smoothstep(3.0, 16.0, s.P.y)) * (1.0 - place.w);
    let tone = mix(uniforms.farTone.rgb, min(behind, vec3f(3.0)), uniforms.farTone.w);
    let grey = dot(light, vec3f(0.2126, 0.7152, 0.0722)) / max(dot(tone, vec3f(0.2126, 0.7152, 0.0722)), 0.001);
    light = mix(light, tone * grey, t * away.z);
    let pale = t * away.w;
    light = mix(light, tone, pale);

    // The haze: the colour of the sky behind it, and sunlight scattered to the eye
    let H = uniforms.haze.y;
    let ya = max(s.P.y, 0.0);
    let yb = max(camera.worldPosition.y, 0.0);
    let ea = exp(-ya / H);
    let dy = yb - ya;
    let density = select(ea, (ea - exp(-yb / H)) * H / dy, abs(dy) > 1.0);
    let tau = uniforms.haze.x * far * density;
    let clear = exp(-tau * tau);
    let g = uniforms.haze.z;
    let k = 1.0 + g * g - dot(way, uniforms.sunWay.xyz) * 2.0 * g;
    let phase = (1.0 - g * g) / (4.0 * PI) / (k * sqrt(k));
    let scattered = uniforms.hazeColor.rgb * phase * 0.35 * (1.0 - exp(-tau)) * clear;
    return vec4f(light * clear + behind * (1.0 - clear) + scattered, clear * (1.0 - pale));`;
    }
}
