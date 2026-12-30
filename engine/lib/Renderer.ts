import TextureHandler from "./TextureHandler.ts";
import ColorAttachment from "./textures/ColorAttachment.ts";
import UniformGroup from "./material/UniformGroup.ts";
import Texture from "./textures/Texture.ts";
import TimeStampQuery from "./TimeStampQuery.ts";

// The renderer core, on a GPU device that it shares with whoever made the scene's shaders and buffers
export default class Renderer {
    useTimeStampQuery: boolean = false;
    public ratio: number = 1;
    public width: number = 1;
    public height: number = 1;
    // Size of the picture inside the engine, as a share of the canvas
    public scale: number = 1;

    canvas!: HTMLCanvasElement;
    public device!: GPUDevice;
    presentationFormat!: GPUTextureFormat;
    commandEncoder!: GPUCommandEncoder;
    textureHandler!: TextureHandler;
    timeStamps!: TimeStampQuery;

    private context!: GPUCanvasContext;
    private canvasColorAttachment!: ColorAttachment;
    private uniformGroups: Array<UniformGroup> = [];

    setup(canvas: HTMLCanvasElement, device: GPUDevice) {
        this.canvas = canvas;
        this.device = device;
        this.textureHandler = new TextureHandler();
        this.useTimeStampQuery = device.features.has("timestamp-query");
        this.context = canvas.getContext("webgpu") as GPUCanvasContext;
        this.presentationFormat = navigator.gpu.getPreferredCanvasFormat();
        this.context.configure({ device, format: this.presentationFormat, alphaMode: "opaque" });
        this.timeStamps = new TimeStampQuery(this);
    }

    public update(setCommands: () => void) {
        this.updateSize();
        this.canvasColorAttachment.setTarget(this.context.getCurrentTexture().createView());
        for (let u of this.uniformGroups) u.update();

        this.commandEncoder = this.device.createCommandEncoder();
        setCommands();
        this.timeStamps.resolve();
        this.device.queue.submit([this.commandEncoder.finish()]);
        this.timeStamps.readback();
    }

    addUniformGroup(uniformGroup: UniformGroup) {
        this.uniformGroups.push(uniformGroup);
    }

    removeUniformGroup(u: UniformGroup) {
        let i = this.uniformGroups.indexOf(u);
        if (i > -1) this.uniformGroups.splice(i, 1);
    }

    public setCanvasColorAttachment(canvasColorAttachment: ColorAttachment) {
        this.canvasColorAttachment = canvasColorAttachment;
    }

    getTexture(name: string) {
        return this.textureHandler.getTextureByName(name) as Texture;
    }

    updateSize() {
        const width = Math.max(1, Math.round(this.canvas.width * this.scale)), height = Math.max(1, Math.round(this.canvas.height * this.scale));
        if (this.width == width && this.height == height) return;
        this.width = width;
        this.height = height;
        this.ratio = width / height;
        this.textureHandler.resize(width, height);
    }
}
