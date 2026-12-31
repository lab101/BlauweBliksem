import Renderer from "./lib/Renderer.ts";
import AOPass from "./passes/AOPass.ts";
import BloomPass from "./passes/BloomPass.ts";
import Camera from "./passes/Camera.ts";
import EdgeMaterial from "./passes/EdgeMaterial.ts";
import EnvironmentPass from "./passes/EnvironmentPass.ts";
import GBufferPass from "./passes/GBufferPass.ts";
import GradingMaterial from "./passes/GradingMaterial.ts";
import LampPass from "./passes/LampPass.ts";
import LightMaterial from "./passes/LightMaterial.ts";
import SSRPass from "./passes/SSRPass.ts";
import SceneRenderer from "./passes/SceneRenderer.ts";
import ScreenPass, { makeTarget } from "./passes/ScreenPass.ts";
import ShadowPass from "./passes/ShadowPass.ts";
import TransparentPass from "./passes/TransparentPass.ts";
import { Formats, Textures } from "./passes/Textures.ts";
import Texture from "./lib/textures/Texture.ts";
import RenderTexture from "./lib/textures/RenderTexture.ts";

// The renderer with the city's passes. Whoever owns the scene fills the draw lists and sets the uniforms
export default class CityRenderer {
    renderer = new Renderer();
    camera: Camera;
    environment: EnvironmentPass;
    shadows: Array<ShadowPass>;
    private sunMap: Texture;
    private bounce: Texture;
    private lampMap: Texture;
    gBuffer: GBufferPass;
    ao: AOPass;
    lamps: LampPass;
    light: LightMaterial;
    ssr: SSRPass;
    transparent: TransparentPass;
    bloom: BloomPass;
    grading: GradingMaterial;
    draws = 0;
    private passes: Array<{ add(): void }>;

    constructor(canvas: HTMLCanvasElement, device: GPUDevice) {
        const { renderer } = this;
        renderer.setup(canvas, device);
        this.camera = new Camera(renderer);
        this.environment = new EnvironmentPass(renderer);
        this.shadows = [Textures.SHADOW1, Textures.SHADOW2].map((name, i) => new ShadowPass(renderer, name, i));
        // Empty until the file is there
        this.sunMap = new Texture(renderer, Textures.SUNMAP, { depthOrArrayLayers: 2, format: "depth16unorm", usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
        this.sunMap.make();
        this.bounce = new Texture(renderer, Textures.BOUNCE, { depthOrArrayLayers: 2, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
        this.bounce.make();
        this.lampMap = new Texture(renderer, Textures.LAMPMAP, { usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
        this.lampMap.make();
        this.gBuffer = new GBufferPass(renderer);
        this.ao = new AOPass(renderer, this.camera);
        this.lamps = new LampPass(renderer, this.camera);
        this.light = new LightMaterial(renderer, "light").useCamera(this.camera) as LightMaterial;
        const lit = new ScreenPass(renderer, "light", renderer.getTexture(Textures.LIGHT), this.light, { loadOp: "load" });
        this.ssr = new SSRPass(renderer, this.camera);
        this.transparent = new TransparentPass(renderer);
        this.bloom = new BloomPass(renderer);
        this.grading = new GradingMaterial(renderer, "grading");
        const graded = new ScreenPass(renderer, "grading", makeTarget(renderer, Textures.GRADING, "rgba8unorm"), this.grading);
        // Stands for the canvas, whose texture is another one each frame
        const canvasTexture = new RenderTexture(renderer, "canvas", { format: renderer.presentationFormat, usage: GPUTextureUsage.RENDER_ATTACHMENT });
        const shown = new ScreenPass(renderer, "edges", canvasTexture, new EdgeMaterial(renderer, "edges"));
        renderer.setCanvasColorAttachment(shown.colorAttachments[0]);
        renderer.timeStamps.init();
        this.passes = [this.environment, ...this.shadows, this.gBuffer, this.ao, this.lamps, lit, this.ssr, this.transparent, this.bloom, graded, shown];
    }

    static formats = Formats;

    get gpuTimes() {
        const { results, frame } = this.renderer.timeStamps;
        return { ...results, frame };
    }

    // layers: the depth seen from the sun, 16 bits a texel
    setSunMap(width: number, height: number, layers: Array<Uint16Array>) {
        const { sunMap, renderer: { device } } = this;
        Object.assign(sunMap.options, { width, height, depthOrArrayLayers: layers.length });
        sunMap.isDirty = true;
        sunMap.make();
        layers.forEach((layer, z) => device.queue.writeTexture({ texture: sunMap.textureGPU, origin: [0, 0, z] }, layer as BufferSource, { bytesPerRow: width * 2 }, [width, height]));
    }

    // The light that comes off the sunlit walls, for a few heights after each other
    setBounce(width: number, height: number, depthOrArrayLayers: number, texels: Uint8Array) {
        const { bounce } = this;
        Object.assign(bounce.options, { width, height, depthOrArrayLayers });
        bounce.isDirty = true;
        bounce.make();
        bounce.writeTexture(texels, width, height, width * 4, depthOrArrayLayers);
    }

    // The light of the street lamps from above. It comes in pieces, also later when one of them breaks
    setLampMap(width: number, height: number) {
        const { lampMap } = this;
        Object.assign(lampMap.options, { width, height });
        lampMap.isDirty = true;
        lampMap.make();
    }

    writeLampMap({ x, y, width, height, texels }: { x: number, y: number, width: number, height: number, texels: Uint8Array }) {
        this.renderer.device.queue.writeTexture({ texture: this.lampMap.textureGPU, origin: [x, y] }, texels as BufferSource, { bytesPerRow: width * 4 }, [width, height]);
    }

    // The next frames measure how long each pass takes on the GPU
    set measuring(on: boolean) {
        this.renderer.timeStamps.active = on;
    }

    render() {
        SceneRenderer.draws = 0;
        this.renderer.update(() => {
            for (const pass of this.passes) pass.add();
        });
        this.draws = SceneRenderer.draws;
    }
}
