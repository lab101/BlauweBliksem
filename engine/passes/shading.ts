// WGSL shared by the passes that light the G-buffer
export const readSurface = /* wgsl */ `
struct Surface { P : vec3f, N : vec3f, V : vec3f, albedo : vec3f, F0 : vec3f, F90 : f32, roughness : f32, coat : f32, ao : f32, kind : f32 }

fn readSurface(at : vec2i, uv : vec2f) -> Surface
{
    var s : Surface;
    let color = textureLoad(gColor, at, 0);
    let normal = textureLoad(gNormal, at, 0);
    let material = textureLoad(gMaterial, at, 0);
    s.P = getWorldFromUVDepth(uv, max(textureLoad(gDepth, at, 0), 1e-9));
    s.N = normalize(normal.xyz * 2.0 - 1.0 + vec3f(0.0, 1e-5, 0.0));
    s.V = normalize(camera.worldPosition.xyz - s.P);
    let base = color.rgb;
    s.albedo = base * (1.0 - material.y);
    // material.w: how strongly it shines, for what is not metal
    s.F0 = mix(vec3f(0.04) * material.w, base, material.y);
    s.F90 = mix(material.w, 1.0, material.y);
    s.roughness = max(material.x, 0.045);
    s.coat = material.z;
    s.ao = color.a;
    s.kind = normal.w;
    return s;
}
`;

export const brdf = /* wgsl */ `
fn specular(N : vec3f, V : vec3f, L : vec3f, F0 : vec3f, F90 : f32, roughness : f32) -> vec3f
{
    let H = normalize(V + L);
    let a = roughness * roughness;
    let a2 = a * a;
    let NoL = saturate(dot(N, L));
    let NoV = saturate(dot(N, V)) + 1e-4;
    let NoH = saturate(dot(N, H));
    let d = NoH * NoH * (a2 - 1.0) + 1.0;
    let D = a2 / (PI * d * d);
    let G = 0.5 / max(NoL * sqrt(a2 + (1.0 - a2) * NoV * NoV) + NoV * sqrt(a2 + (1.0 - a2) * NoL * NoL), 1e-5);
    let F = F0 + (F90 - F0) * pow(1.0 - saturate(dot(V, H)), 5.0);
    return min(F * D * G, vec3f(200.0));
}

// Light from one direction, before its colour
fn lightSurface(s : Surface, L : vec3f) -> vec3f
{
    let NoL = saturate(dot(s.N, L));
    if (NoL <= 0.0) { return vec3f(0.0); }
    var c = s.albedo / PI + specular(s.N, s.V, L, s.F0, s.F90, s.roughness);
    if (s.coat > 0.02) {
        let shine = s.coat * (0.04 + 0.96 * pow(1.0 - saturate(dot(s.N, s.V)), 5.0));
        c = c * (1.0 - shine) + specular(s.N, s.V, L, vec3f(0.04), 1.0, 0.08) * s.coat;
    }
    return c * NoL;
}

// How much of an even surrounding a surface mirrors
fn mirrored(F0 : vec3f, F90 : f32, roughness : f32, NoV : f32) -> vec3f
{
    let r = roughness * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
    let a = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y;
    let once = F0 * (a * -1.04 + r.z) + F90 * (a * 1.04 + r.w);
    // What bounces more than once between the bumps
    let lost = 1.0 - (r.z + r.w);
    let average = F0 + (1.0 - F0) * 0.047619;
    return once * (1.0 + average * lost / (1.0 - average * lost));
}

// Bright surfaces light their own corners (as three.js does it)
fn bouncedAO(ao : f32, color : vec3f) -> vec3f
{
    let a = color * 2.0404 - 0.3324;
    let b = color * -4.7951 + 0.6417;
    let c = color * 2.7552 + 0.6903;
    return max(((ao * a + b) * ao + c) * ao, vec3f(ao));
}

fn specularAO(NoV : f32, ao : f32, roughness : f32) -> f32
{
    return saturate(pow(NoV + ao, exp2(-16.0 * roughness - 1.0)) - 1.0 + ao);
}
`;
