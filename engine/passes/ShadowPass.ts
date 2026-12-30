import Renderer from "../lib/Renderer.ts";
import RenderPass from "../lib/RenderPass.ts";
import DepthStencilAttachment from "../lib/textures/DepthStencilAttachment.ts";
import RenderTexture from "../lib/textures/RenderTexture.ts";
import SceneRenderer, { DrawList } from "./SceneRenderer.ts";
import { Formats } from "./Textures.ts";

export default class ShadowPass extends RenderPass {
    list = new DrawList();
    kept = false; // stays as it was drawn before
    private view: number;
    private map: RenderTexture;

    constructor(renderer: Renderer, name: string, view: number, size = 2048) {
        super(renderer, name, true);
        this.view = view;
        this.map = new RenderTexture(renderer, name, {
            width: size, height: size, format: Formats.GDEPTH,
            usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING
        });
        this.depthStencilAttachment = new DepthStencilAttachment(this.map);
    }

    set size(size: number) {
        this.map.resize(size, size);
    }

    add() {
        if (!this.kept) super.add();
    }

    draw() {
        SceneRenderer.draw(this, this.list, this.view);
    }
}
