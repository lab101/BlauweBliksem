import Renderer from "./Renderer";

export class TimeStampData {
    index: number = 0;
    name = "";
    timestampWrites!: GPURenderPassTimestampWrites;
    time: number = 0;
}

// GPU time of each pass, in ms. Only asked for while `active`
export default class TimeStampQuery {
    public active: boolean = false;
    private device: GPUDevice;
    private renderer: Renderer;
    private querySet: GPUQuerySet | null = null;
    private resolveBuffer!: GPUBuffer;
    private resultBuffer!: GPUBuffer;
    private busy: boolean = false;
    private asked: boolean = false;
    // From the start of the first pass to the end of the last
    public frame: number = 0;
    private timeStamps: Array<TimeStampData> = [];

    constructor(renderer: Renderer) {
        this.renderer = renderer;
        this.device = renderer.device;
    }

    add(name: string) {
        const data = new TimeStampData();
        data.index = this.timeStamps.length * 2;
        data.name = name;
        this.timeStamps.push(data);
        return data;
    }

    // After every pass has been added
    init() {
        if (!this.renderer.useTimeStampQuery || !this.timeStamps.length) return;
        const count = this.timeStamps.length * 2, size = count * 8;
        this.querySet = this.device.createQuerySet({ type: "timestamp", count });
        this.resolveBuffer = this.device.createBuffer({ size, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
        this.resultBuffer = this.device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        for (let t of this.timeStamps) {
            t.timestampWrites = { querySet: this.querySet, beginningOfPassWriteIndex: t.index, endOfPassWriteIndex: t.index + 1 };
        }
    }

    resolve() {
        this.asked = !!this.querySet && this.active && !this.busy;
        if (!this.asked) return;
        this.renderer.commandEncoder.resolveQuerySet(this.querySet!, 0, this.timeStamps.length * 2, this.resolveBuffer, 0);
        this.renderer.commandEncoder.copyBufferToBuffer(this.resolveBuffer, 0, this.resultBuffer, 0, this.resultBuffer.size);
    }

    readback() {
        if (!this.asked) return;
        this.busy = true;
        this.resultBuffer.mapAsync(GPUMapMode.READ).then(() => {
            const times = new BigInt64Array(this.resultBuffer.getMappedRange());
            for (let t of this.timeStamps) t.time = Math.max(0, Number(times[t.index + 1] - times[t.index]) / 1e6);
            // A pass that is off keeps the time of when it last ran, so only those that always run count
            const at = (name: string, end: number) => Number(times[this.timeStamps.find((t) => t.name == name)!.index + end] ?? 0n);
            this.frame = (at("edges", 1) - at("Shadow1", 0)) / 1e6;
            this.resultBuffer.unmap();
            this.busy = false;
        }).catch(() => { });
    }

    get results() {
        return Object.fromEntries(this.timeStamps.map((t) => [t.name, t.time]));
    }
}
