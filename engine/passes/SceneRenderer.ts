import RenderPass from "../lib/RenderPass.ts";

// One draw of the scene, with all it needs on the GPU ready. `groups` has a set of bind groups for each view
export type DrawItem = {
    pipeline: GPURenderPipeline;
    groups: Array<Array<GPUBindGroup>>;
    vertexBuffers: Array<GPUBuffer>;
    indexBuffer: GPUBuffer | null;
    indexFormat: GPUIndexFormat;
    count: number;
    first: number;
    instances: number;
};

// A list that keeps its array from frame to frame
export class DrawList {
    items: Array<DrawItem> = [];
    length: number = 0;

    clear() {
        this.length = 0;
    }

    add(item: DrawItem) {
        this.items[this.length++] = item;
    }
}

// The model renderer's loop for draw items: state that stays the same is not set again
export default class SceneRenderer {
    static draws = 0;

    static draw(pass: RenderPass, list: DrawList, view: number = 0) {
        const encoder = pass.passEncoder, bound: Array<GPUBindGroup | null> = [null, null, null, null], buffers: Array<GPUBuffer | null> = [];
        let pipeline: GPURenderPipeline | null = null, index: GPUBuffer | null = null;
        SceneRenderer.draws += list.length;
        for (let i = 0; i < list.length; i++) {
            const item = list.items[i], groups = item.groups[view];
            if (item.pipeline !== pipeline) encoder.setPipeline(pipeline = item.pipeline);
            for (let g = 0; g < groups.length; g++) {
                if (bound[g] !== groups[g]) encoder.setBindGroup(g, bound[g] = groups[g]);
            }
            const { vertexBuffers, indexBuffer } = item;
            for (let v = 0; v < vertexBuffers.length; v++) {
                if (buffers[v] !== vertexBuffers[v]) encoder.setVertexBuffer(v, buffers[v] = vertexBuffers[v]);
            }
            if (indexBuffer) {
                if (index !== indexBuffer) encoder.setIndexBuffer(index = indexBuffer, item.indexFormat);
                encoder.drawIndexed(item.count, item.instances, item.first, 0, 0);
            } else encoder.draw(item.count, item.instances, item.first, 0);
        }
    }
}
