import Material from "../lib/material/Material.ts";
import Texture from "../lib/textures/Texture.ts";
import UniformGroup, { TextureUniformOptions } from "../lib/material/UniformGroup.ts";
import { ShaderType } from "../lib/material/ShaderTypes.ts";
import { CompareFunction } from "../lib/WebGPUConstants.ts";
import Camera from "./Camera.ts";

// A material that fills the screen: its fragment() gets `uv` and has the G-buffer helpers at hand
export default class ScreenMaterial extends Material {
    protected uniforms!: UniformGroup;

    setup() {
        this.addAttribute("aPos", ShaderType.vec3);
        this.addAttribute("aUV0", ShaderType.vec2);
        this.addVertexOutput("uv", ShaderType.vec2);
        this.uniforms = new UniformGroup(this.renderer, "uniforms");
        this.addUniformGroup(this.uniforms, true);
        this.depthWrite = false;
        this.depthCompare = CompareFunction.Always;
        this.inputs();
    }

    // Uniforms, textures and samplers. Only vec4 and mat4, so they need no padding
    protected inputs() { }

    protected functions() { return ""; }

    protected fragment() { return "return vec4f(0.0);"; }

    useCamera(camera: Camera) {
        this.uniformGroups.push(camera);
        return this;
    }

    // A texture that is only read texel by texel
    protected addData(name: string, texture: string) {
        this.uniforms.addTexture(name, this.renderer.getTexture(texture), { sampleType: "unfilterable-float" });
    }

    protected addDepth(name: string, texture: string) {
        this.uniforms.addTexture(name, this.renderer.getTexture(texture), { sampleType: "depth" });
    }

    protected addPicture(name: string, texture: string | Texture, options: Partial<TextureUniformOptions> = {}) {
        this.uniforms.addTexture(name, typeof texture == "string" ? this.renderer.getTexture(texture) : texture, options);
    }

    getShader() {
        return /* wgsl */ `
${this.getVertexOutputStruct()}
${this.getShaderUniforms()}
const PI = 3.141592653589793;
${this.uniformGroups.length > 1 ? cameraFunctions : ""}
${this.functions()}

@vertex
fn mainVertex(${this.getShaderAttributes()}) -> VertexOutput
{
    var output : VertexOutput;
    output.position = vec4(aPos, 1.0);
    output.uv = aUV0;
    return output;
}

@fragment
fn mainFragment(${this.getFragmentInput()} @builtin(position) pixel : vec4f) -> @location(0) vec4f
{
${this.fragment()}
}
`;
    }
}

const cameraFunctions = /* wgsl */ `
fn getWorldFromUVDepth(uv : vec2f, z : f32) -> vec3f
{
    let p = camera.inverseViewProjectionMatrix * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0);
    return p.xyz / p.w;
}
fn getViewDistance(z : f32) -> f32
{
    let p = camera.inverseProjectionMatrix * vec4f(0.0, 0.0, max(z, 1e-9), 1.0);
    return -p.z / p.w;
}
`;
