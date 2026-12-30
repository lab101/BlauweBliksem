import Renderer from "../lib/Renderer.ts";
import UniformGroup from "../lib/material/UniformGroup.ts";

const M = 16;

// The view that every pass reads
export default class Camera extends UniformGroup {
    constructor(renderer: Renderer) {
        super(renderer, "camera");
        for (const name of ["viewMatrix", "projectionMatrix", "viewProjectionMatrix", "inverseViewProjectionMatrix", "inverseProjectionMatrix"]) {
            this.addUniform(name, new Float32Array(M));
        }
        this.addUniform("worldPosition", new Float32Array(4)); // w: seconds
    }

    set(view: { [name: string]: Float32Array }) {
        for (const name in view) this.setUniform(name, view[name]);
    }
}
