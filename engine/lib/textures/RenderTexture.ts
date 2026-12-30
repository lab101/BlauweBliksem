import Texture, {TextureOptions, TextureOptionsDefault} from "./Texture";
import Renderer from "../Renderer";


export type BaseRenderTextureOptions = TextureOptions & {
    scaleToCanvas: boolean
    sizeMultiplier: number
}
export const BaseRenderTextureOptionsDefault:BaseRenderTextureOptions = {
    ...TextureOptionsDefault,
    scaleToCanvas: false,
    sizeMultiplier : 1,
}


export default class RenderTexture extends Texture {


    constructor(renderer: Renderer, label: string = "", options: Partial<BaseRenderTextureOptions>) {
        super(renderer, label, options);
        this.options = { ...BaseRenderTextureOptionsDefault,...options} as TextureOptions;

        if((this.options as BaseRenderTextureOptions).scaleToCanvas){
            this.renderer.textureHandler.addScaleToCanvasTexture(this);
        }
        this.make()
    }

    resize(width:number,height:number)
    {
        const w = Math.max(Math.round(width), 1), h = Math.max(Math.round(height), 1);
        if (this.options.width == w && this.options.height == h) return;
        this.options.width = w;
        this.options.height = h;
        this.isDirty = true;
        this.make();
    }
}
