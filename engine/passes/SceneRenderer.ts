import RenderPass from "../lib/RenderPass.ts";

// The stretches of a draw that are in view: of its instances, or of its indices or vertices
export type Stretches = { length: number; instanced: boolean; first: Uint32Array; count: Uint32Array };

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
    stretches?: Array<Stretches | null>; // for each view, when only parts of it are drawn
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
            if (indexBuffer && index !== indexBuffer) encoder.setIndexBuffer(index = indexBuffer, item.indexFormat);
            const parts = item.stretches?.[view];
            if (parts) {
                const { first, count, instanced } = parts;
                for (let p = 0; p < parts.length; p++) {
                    if (instanced) {
                        if (indexBuffer) encoder.drawIndexed(item.count, count[p], item.first, 0, first[p]);
                        else encoder.draw(item.count, count[p], item.first, first[p]);
                    } else if (indexBuffer) encoder.drawIndexed(count[p], item.instances, first[p], 0, 0);
                    else encoder.draw(count[p], item.instances, first[p], 0);
                }
            } else if (indexBuffer) {
                encoder.drawIndexed(item.count, item.instances, item.first, 0, 0);
            } else encoder.draw(item.count, item.instances, item.first, 0);
        }
    }
}
