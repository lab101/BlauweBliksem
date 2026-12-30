import RenderTexture from "./RenderTexture";
import {LoadOp, StoreOp} from "../WebGPUConstants";
import Texture from "./Texture.ts";


export type ColorAttachmentOptions = {
    clearValue: GPUColor
    loadOp: GPULoadOp;
    storeOp: GPUStoreOp
    baseArrayLayer:GPUIntegerCoordinate,
    arrayLayerCount :GPUIntegerCoordinate,
    baseMipLevel: GPUIntegerCoordinate,
}
export const ColorAttachmentOptionsDefault: ColorAttachmentOptions = {
    clearValue: {r: 0.0, g: 0.0, b: 0.0, a: 0.0},
    loadOp: LoadOp.Clear,
    storeOp: StoreOp.Store,
    baseArrayLayer:0,
    arrayLayerCount :1,
    baseMipLevel: 0,
}
export default class ColorAttachment {
    public options: ColorAttachmentOptions
    public renderTexture: Texture;
    private target: GPUTextureView|null = null;
    private dirty: boolean =true;
    private version: number = -1;

    constructor(renderTexture: Texture, options: Partial<ColorAttachmentOptions> = ColorAttachmentOptionsDefault) {
        this.renderTexture = renderTexture;
        this.options = {...ColorAttachmentOptionsDefault, ...options};
    }

    setTarget(target: GPUTextureView) {
        this.dirty = true;
        this.target = target;
    }

    getAttachment(): GPURenderPassColorAttachment {


        this.dirty = false;
        this.version = this.renderTexture.version;
        let p: GPURenderPassColorAttachment = {
            view: this.renderTexture.getView({baseArrayLayer:this.options.baseArrayLayer,arrayLayerCount:this.options.arrayLayerCount,baseMipLevel:this.options.baseMipLevel,mipLevelCount:1,dimension:'2d'}),//.textureGPU.createView(),

            clearValue: this.options.clearValue,
            loadOp: this.options.loadOp,
            storeOp: this.options.storeOp,
        }
        if (this.target) {
            p.view = this.target;
        }
        return p;
    }

    public isDirty(): boolean {
        if (this.dirty) return true;
        return this.renderTexture.version != this.version;
    }

}
