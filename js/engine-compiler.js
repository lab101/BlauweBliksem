import * as THREE from 'three/webgpu';
import { modelNormalMatrix } from 'three/tsl';
import { drawFor, gBufferOutputs, patchMaterials } from './engine-materials.js';

const { RENDER, FRAME, OBJECT } = THREE.NodeUpdateType;
const noTextures = { count: 1, depthBuffer: true };

// One view of the scene: a camera with its own copy of the uniforms that all objects share
class View {
  constructor(context, target, camera) {
    Object.assign(this, { context, target, camera });
    this.groups = new Set();
  }
}

// Has three.js turn the materials and shapes of the scene into pipelines, buffers and bind groups, which the engine
// then draws by itself
class Compiler {
  constructor(renderer, scene, formats) {
    this.renderer = renderer;
    this.scene = scene;
    this.backend = renderer.backend;
    this.updates = new Set(); // nodes to update once for every view
    this.waiting = [];
    patchMaterials();
    renderer.lighting.enabled = false;
    this.lights = renderer.lighting.getNode(scene);

    const { LIGHT, GCOLOR, GNORMAL, GMATERIAL, GDEPTH } = formats, names = ['output', 'gColor', 'gNormal', 'gMaterial'];
    this.passes = {
      solid: this.pass([LIGHT, GCOLOR, GNORMAL, GMATERIAL], GDEPTH, gBufferOutputs(), names),
      forward: this.pass([LIGHT], GDEPTH),
      skyCube: this.pass([LIGHT], null),
      shadow: this.pass([], GDEPTH)
    };
    this.passes.decal = this.passes.sky = this.passes.solid;
  }

  // A stand-in for the engine's textures: three.js only needs their formats and size
  pass(formats, depthFormat, mrt = null, names = []) {
    const target = new THREE.RenderTarget(4, 4, { ...noTextures, count: Math.max(1, formats.length), depthBuffer: !!depthFormat, type: THREE.HalfFloatType });
    if (depthFormat) target.depthTexture = new THREE.DepthTexture(4, 4, THREE.FloatType);
    target.textures.forEach((texture, i) => { texture.name = names[i] ?? 'output'; });
    this.renderer.initRenderTarget(target);
    target.textures.forEach((texture, i) => { if (formats[i]) this.backend.get(texture).format = formats[i]; });
    return { target, mrt, views: [], drawsColor: formats.length > 0 };
  }

  // The views of a pass: one for each camera
  addView(name, camera) {
    const pass = this.passes[name], { target, mrt } = pass;
    // Each view takes a context of its own, as a render into it from another depth of calls would
    const context = this.renderer._renderContexts.get(target, mrt, 100 + pass.views.length, camera), data = this.renderer._textures.get(target);
    Object.assign(context, {
      textures: pass.drawsColor ? data.textures : [], depthTexture: data.depthTexture ?? null, depth: target.depthBuffer, stencil: false,
      renderTarget: target, width: target.width, height: target.height
    });
    const view = new View(context, target, camera);
    pass.views.push(view);
    return view;
  }

  // Runs `work` as if three.js was rendering into the pass
  inside(name, view, work) {
    const { renderer } = this, { target, mrt } = this.passes[name], before = [renderer.getRenderTarget(), renderer.getMRT(), renderer._currentRenderContext];
    renderer.setRenderTarget(target);
    renderer.setMRT(mrt);
    renderer._currentRenderContext = view.context;
    try {
      return drawFor(name, work);
    } finally {
      renderer.setRenderTarget(before[0]);
      renderer.setMRT(before[1]);
      renderer._currentRenderContext = before[2];
    }
  }

  // The render object of three.js for an object in a pass, with its shader, buffers and pipeline on the way
  compile(name, object, material, group) {
    const { renderer, scene, lights } = this, view = this.passes[name].views[0];
    return this.inside(name, view, () => {
      const made = renderer._objects.get(object, material, scene, view.camera, lights, view.context, null, group ? `${name}-${group.start}` : name);
      made.drawRange = object.geometry.drawRange;
      made.group = group;
      renderer._nodes.updateBefore(made);
      renderer._geometries.updateForRender(made);
      renderer._nodes.updateForRender(made);
      renderer._bindings.updateForRender(made);
      const promises = [];
      renderer._pipelines.getForRender(made, promises);
      if (promises.length) {
        const promise = Promise.all(promises).then(() => { this.waiting.splice(this.waiting.indexOf(promise), 1); });
        this.waiting.push(promise);
      }
      return made;
    });
  }

  // The GPU bind groups for every view of a pass
  bindGroups(name, made) {
    const { _bindings: bindings } = this.renderer, state = made.getNodeBuilderState(), own = bindings.getForRender(made);
    return this.passes[name].views.map((view, v) => own.map((group, i) => {
      const source = state.bindings[i];
      let used = group;
      if (source.bindings[0].groupNode.shared === true) {
        if (v) {
          used = bindings.getSharedBindGroup(source, view.context);
          if (bindings.get(used).bindGroup === undefined) bindings._createBindings([used]);
        }
        view.groups.add(used);
      }
      return this.backend.get(used).group;
    }));
  }

  // What can change about a render object: gives the uniforms to watch, and whether it needs an update every frame
  inputs(made) {
    const state = made.getNodeBuilderState(), frame = this.renderer._nodes.nodeFrame, own = new Set(), references = [], uniforms = [], textures = [], buffers = [];
    let always = state.updateBeforeNodes.length > 0 || state.updateAfterNodes.length > 0;
    for (const node of state.updateNodes) {
      const type = node.getUpdateType(frame);
      if (node.isUniformGroup) {
        if (type === RENDER || type === FRAME) this.updates.add(node);
      } else if (type === RENDER || type === FRAME) this.updates.add(node);
      else if (type === OBJECT) {
        if (node.isMaterialReferenceNode) {
          references.push(node);
          own.add(node.node);
        } else if (node === modelNormalMatrix || node.type === 'ModelNode') own.add(node.uniformNode ?? node);
        else always = true;
      }
    }
    for (const group of made.getBindings()) {
      for (const binding of group.bindings) {
        if (binding.isSampledTexture) textures.push(binding);
        else if (binding.isStorageBuffer) buffers.push(binding.attribute);
        else if (binding.groupNode?.shared !== true) {
          if (binding.isNodeUniformsGroup) {
            for (const { nodeUniform } of binding.uniforms) if (!own.has(nodeUniform.node)) uniforms.push(nodeUniform.node);
          } else if (binding.isUniformBuffer) always = true;
        }
      }
    }
    return { always, references, uniforms, textures, buffers };
  }

  // The uniforms that all objects of a view share
  updateView(name, view) {
    const { renderer, updates } = this, { _nodes: nodes, _bindings: bindings } = renderer, frame = nodes.nodeFrame;
    this.inside(name, view, () => {
      frame.renderId++;
      nodes.getNodeFrame(renderer, this.scene, null, view.camera, null);
      for (const node of updates) frame.updateNode(node);
      for (const group of view.groups) bindings._update(group, [group]);
    });
  }

  // Brings what belongs to one render object up to date
  updateObject(name, made) {
    const { renderer } = this;
    this.inside(name, this.passes[name].views[0], () => {
      renderer._nodes.updateBefore(made);
      renderer._nodes.updateForRender(made);
      renderer._bindings.updateForRender(made);
      renderer._nodes.updateAfter(made);
    });
  }

  updateAttribute(attribute, type) {
    this.renderer._attributes.update(attribute, type);
  }

  resize(width, height) {
    for (const { target } of [this.passes.solid, this.passes.forward]) {
      target.width = width;
      target.height = height;
      target.viewport.set(0, 0, width, height);
    }
  }

  get ready() {
    return Promise.all(this.waiting);
  }
}

export { Compiler };
