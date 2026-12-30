// Keeps track of the values that shaders use, so that only the objects whose values changed go to the GPU again

const copyOf = (value) => {
  if (value === null || typeof value !== 'object') return value;
  if (value.elements) return Float32Array.from(value.elements);
  return value.isColor ? [value.r, value.g, value.b] : [value.x, value.y, value.z, value.w];
};

// Whether `value` is no longer what `seen` holds; updates it
function changed(value, watch) {
  const { seen } = watch;
  if (value === null || typeof value !== 'object') {
    if (value === seen) return false;
    watch.seen = value;
    return true;
  }
  if (seen === null || typeof seen !== 'object') {
    watch.seen = copyOf(value);
    return true;
  }
  if (value.elements) {
    const e = value.elements;
    for (let i = 0; i < e.length; i++) if (seen[i] !== Math.fround(e[i])) {
      watch.seen = copyOf(value);
      return true;
    }
    return false;
  }
  const a = value.isColor ? value.r : value.x, b = value.isColor ? value.g : value.y, c = value.isColor ? value.b : value.z, d = value.isColor ? undefined : value.w;
  if (seen[0] === a && seen[1] === b && seen[2] === c && seen[3] === d) return false;
  seen[0] = a;
  seen[1] = b;
  seen[2] = c;
  seen[3] = d;
  return true;
}

class Watch {
  constructor() {
    this.uniforms = new Map(); // node -> { node, seen, parts }
    this.references = new Map(); // material -> property -> { material, property, seen, parts }
    this.textures = new Map(); // binding's texture node -> { node, texture, version, parts }
  }

  add(part, { uniforms, references, textures }) {
    const { material } = part.made;
    const join = (map, key, make) => {
      let watch = map.get(key);
      if (!watch) map.set(key, watch = { ...make(), parts: new Set(), leave: () => map.delete(key) });
      watch.parts.add(part);
      part.watches.push(watch);
    };
    for (const node of uniforms) join(this.uniforms, node, () => ({ node, seen: copyOf(node.value) }));
    for (const node of references) {
      if (!this.references.has(material)) this.references.set(material, new Map());
      const from = node.material ?? material;
      join(this.references.get(material), node.property, () => ({ node, from, seen: copyOf(node.getValueFromReference(from)) }));
    }
    for (const binding of textures) {
      const node = binding.textureNode;
      join(this.textures, node ?? binding, () => ({ node, texture: binding.texture, version: binding.texture.version }));
    }
  }

  remove(part) {
    for (const watch of part.watches) {
      watch.parts.delete(part);
      if (!watch.parts.size) watch.leave();
    }
    part.watches.length = 0;
  }

  // Marks every part with a value that changed since the last time
  check() {
    for (const watch of this.uniforms.values()) if (changed(watch.node.value, watch)) this.mark(watch);
    for (const properties of this.references.values()) {
      for (const watch of properties.values()) if (changed(watch.node.getValueFromReference(watch.from), watch)) this.mark(watch);
    }
    for (const watch of this.textures.values()) {
      const texture = watch.node ? watch.node.value : watch.texture;
      if (texture === watch.texture && texture.version === watch.version) continue;
      watch.texture = texture;
      watch.version = texture.version;
      this.mark(watch);
    }
  }

  mark({ parts }) {
    for (const part of parts) part.stale = true;
  }
}

export { Watch };
