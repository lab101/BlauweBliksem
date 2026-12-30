import ScreenMaterial from "./ScreenMaterial.ts";
import { Textures } from "./Textures.ts";

// Smooth edges (FXAA), and the picture on the canvas at whatever size that is
export default class EdgeMaterial extends ScreenMaterial {
    protected inputs() {
        this.addPicture("picture", Textures.GRADING);
        this.uniforms.addSampler("mySampler");
    }

    protected functions() {
        return /* wgsl */ `
fn at(uv : vec2f) -> vec4f { return textureSampleLevel(picture, mySampler, uv, 0.0); }
`;
    }

    protected fragment() {
        return /* wgsl */ `
    let texel = 1.0 / vec2f(textureDimensions(picture));
    let middle = at(uv);
    let nw = at(uv + vec2f(-0.75, -0.75) * texel).a;
    let ne = at(uv + vec2f(0.75, -0.75) * texel).a;
    let sw = at(uv + vec2f(-0.75, 0.75) * texel).a;
    let se = at(uv + vec2f(0.75, 0.75) * texel).a;
    let low = min(middle.a, min(min(nw, ne), min(sw, se)));
    let high = max(middle.a, max(max(nw, ne), max(sw, se)));
    if (high - low < max(0.03, high * 0.1)) { return vec4f(middle.rgb, 1.0); }
    var way = vec2f(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
    let least = max((nw + ne + sw + se) * 0.03125, 0.0078125);
    way = clamp(way / (min(abs(way.x), abs(way.y)) + least), vec2f(-8.0), vec2f(8.0)) * texel;
    let near = 0.5 * (at(uv + way * (1.0 / 3.0 - 0.5)) + at(uv + way * (2.0 / 3.0 - 0.5)));
    let wide = near * 0.5 + 0.25 * (at(uv - way * 0.5) + at(uv + way * 0.5));
    return vec4f(select(wide.rgb, near.rgb, wide.a < low || wide.a > high), 1.0);`;
    }
}
