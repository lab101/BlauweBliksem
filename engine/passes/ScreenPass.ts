import Renderer from "../lib/Renderer.ts";
import RenderPass from "../lib/RenderPass.ts";
import ColorAttachment, { ColorAttachmentOptions } from "../lib/textures/ColorAttachment.ts";
import RenderTexture from "../lib/textures/RenderTexture.ts";
import Texture from "../lib/textures/Texture.ts";
import Blit from "../lib/blit/Blit.ts";
import Material from "../lib/material/Material.ts";

export function makeTarget(renderer: Renderer, name: string, format: GPUTextureFormat, sizeMultiplier = 1) {
    return new RenderTexture(renderer, name, {
        format, sizeMultiplier, scaleToCanvas: true,
        usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING
    });
}

// Draws one material over a whole texture
export default class ScreenPass<T extends Material> extends RenderPass {
    material: T;
    private blit: Blit;

    constructor(renderer: Renderer, label: string, target: Texture, material: T, options: Partial<ColorAttachmentOptions> = {}, timed = true) {
        super(renderer, label, timed);
        this.colorAttachments = [new ColorAttachment(target, options)];
        this.material = material;
        this.blit = new Blit(renderer, label, material);
    }

    draw() {
        this.blit.draw(this);
    }
}
