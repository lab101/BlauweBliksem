import Renderer from "../Renderer";
import {IndexFormat} from "../WebGPUConstants";


import ObjectGPU from "../ObjectGPU.ts";

export default class Mesh extends ObjectGPU {

    public numVertices!: GPUSize32;

    public indexBuffer!: GPUBuffer;
    public numIndices!: GPUSize32;

    public hasIndices: boolean = false;
    indexFormat!: GPUIndexFormat;
    public positions!: Float32Array;
    public indices!: Uint16Array | Uint32Array;


    private buffers: Array<GPUBuffer> = [];
    private bufferMap: Map<string, GPUBuffer> = new Map<string, GPUBuffer>();
    normals!: Float32Array;

    constructor(renderer: Renderer, label = "") {
        super(renderer, label);


    }

    setAttribute(name: string, data: Float32Array) {
        this.createBuffer(data, name);
    }

    setPositions(positions: Float32Array) {

        this.numVertices = positions.length;
        this.positions = positions;
        this.createBuffer(positions, "aPos");
    }

    setNormals(normals: Float32Array) {
        this.createBuffer(normals, "aNormal");
        this.normals =normals;
    }

    setTangents(tangents: Float32Array) {
        this.createBuffer(tangents, "aTangent");
    }

    setColor0(colors: Float32Array) {
        this.createBuffer(colors, "aColor");
    }

    setUV0(uv0: Float32Array) {
        this.createBuffer(uv0, "aUV0");
    }

    setWeights(weights: Float32Array) {
        this.createBuffer(weights, "aWeights");
    }

    setJoints(data: Uint32Array) {
        this.createBufferI(data, "aJoints");
    }

    createBufferI(data: Uint32Array, name: string) {

        const buffer = this.device.createBuffer({
            size: data.byteLength,
            usage: GPUBufferUsage.VERTEX,
            mappedAtCreation: true,

        });
        const dst = new Uint32Array(buffer.getMappedRange());
        dst.set(data);

        buffer.unmap();
        buffer.label = "vertexBuffer_" + this.label + "_" + name;

        this.buffers.push(buffer);
        this.bufferMap.set(name, buffer);
    }



    createBuffer(data: Float32Array, name: string) {
        let bufferOld = this.getBufferByName(name);
        if (bufferOld) {
            let i = this.buffers.indexOf(bufferOld)
            this.buffers.splice(i, 1);
            bufferOld.destroy()
        }

        const buffer = this.device.createBuffer({
            size: data.byteLength,
            usage: GPUBufferUsage.VERTEX,
            mappedAtCreation: true,
        });
        const dst = new Float32Array(buffer.getMappedRange());
        dst.set(data);

        buffer.unmap();
        buffer.label = "vertexBuffer_" + this.label + "_" + name;

        this.buffers.push(buffer);
        this.bufferMap.set(name, buffer);
    }

    setIndices(indices: Uint16Array) {
        if(this.indexBuffer){
            this.indexBuffer.destroy();
        }
        this.indices = indices;
        this.indexFormat = IndexFormat.Uint16
        this.hasIndices = true;
        this.numIndices = indices.length;

        let byteLength = Math.ceil(indices.byteLength / 4) * 4;

        this.indexBuffer = this.device.createBuffer({
            size: byteLength,
            usage: GPUBufferUsage.INDEX,
            mappedAtCreation: true,
        });

        const dst = new Uint16Array(this.indexBuffer.getMappedRange());
        dst.set(indices);

        this.indexBuffer.unmap();
        this.indexBuffer.label = "indexBuffer_" + this.label;
    }

    setIndices32(indices: Uint32Array) {
        if(this.indexBuffer){
            this.indexBuffer.destroy();
        }

        this.indexFormat = IndexFormat.Uint32
        this.hasIndices = true;
        this.numIndices = indices.length;

        this.indexBuffer = this.device.createBuffer({
            size: indices.byteLength,
            usage: GPUBufferUsage.INDEX,
            mappedAtCreation: true,
        });

        const dst = new Uint32Array(this.indexBuffer.getMappedRange());
        dst.set(indices);

        this.indexBuffer.unmap();
        this.indexBuffer.label = "indexBuffer_" + this.label;
    }

    destroy() {
        if (this.indexBuffer) this.indexBuffer.destroy();
        for (let b of this.buffers) {
            b.destroy();
        }
    }

    getBufferByName(name: string) {

        return this.bufferMap.get(name);
    }


}
