import Renderer from "../lib/Renderer.ts";
import RenderPass from "../lib/RenderPass.ts";
import ColorAttachment from "../lib/textures/ColorAttachment.ts";
import DepthStencilAttachment from "../lib/textures/DepthStencilAttachment.ts";
import SceneRenderer, { DrawList } from "./SceneRenderer.ts";
import { makeTarget } from "./ScreenPass.ts";
import { Formats, Textures } from "./Textures.ts";

// The solid scene: what it sends out itself, its colour, normal and material. Then what lies flat on it, then the sky
export default class GBufferPass extends RenderPass {
    solid = new DrawList();
    decals = new DrawList();
    sky = new DrawList();

    constructor(renderer: Renderer) {
        super(renderer, "gBuffer", true);
        this.colorAttachments = [Textures.LIGHT, Textures.GCOLOR, Textures.GNORMAL, Textures.GMATERIAL].map((name, i) =>
            new ColorAttachment(makeTarget(renderer, name, [Formats.LIGHT, Formats.GCOLOR, Formats.GNORMAL, Formats.GMATERIAL][i])));
        this.depthStencilAttachment = new DepthStencilAttachment(makeTarget(renderer, Textures.GDEPTH, Formats.GDEPTH));
    }

    draw() {
        SceneRenderer.draw(this, this.solid);
        SceneRenderer.draw(this, this.decals);
        SceneRenderer.draw(this, this.sky);
    }
}
