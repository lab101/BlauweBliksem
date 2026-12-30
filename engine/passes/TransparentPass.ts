import Renderer from "../lib/Renderer.ts";
import RenderPass from "../lib/RenderPass.ts";
import ColorAttachment from "../lib/textures/ColorAttachment.ts";
import DepthStencilAttachment from "../lib/textures/DepthStencilAttachment.ts";
import RenderTexture from "../lib/textures/RenderTexture.ts";
import SceneRenderer, { DrawList } from "./SceneRenderer.ts";
import { Textures } from "./Textures.ts";

// Glass, smoke, glows and shade, over the lit scene
export default class TransparentPass extends RenderPass {
    list = new DrawList();

    constructor(renderer: Renderer) {
        super(renderer, "transparent", true);
        this.colorAttachments = [new ColorAttachment(renderer.getTexture(Textures.LIGHT), { loadOp: "load" })];
        this.depthStencilAttachment = new DepthStencilAttachment(renderer.getTexture(Textures.GDEPTH) as RenderTexture, { depthLoadOp: "load" });
    }

    draw() {
        SceneRenderer.draw(this, this.list);
    }
}
