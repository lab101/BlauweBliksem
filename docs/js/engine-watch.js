// Keeps track of the values that shaders use, so that only the objects whose values changed go to the GPU again

const copyOf = (value) => {
  if (value === null || typeof value !== 'object') return value;
  if (value.elements) return Float32Array.from(value.elements);
  return value.isColor ? [value.r, value.g, value.b] : [value.x, value.y, value.z, value.w];
};

const PLAIN = 0, COLOR = 1, VECTOR = 2, MATRIX = 3;
const kindOf = (value) => (value === null || typeof value !== 'object' ? PLAIN : value.elements ? MATRIX : value.isColor ? COLOR : VECTOR);

// Whether `value` is no longer what `watch` has seen; updates it
function changed(value, watch) {
  // Which kind it is only has to be asked again for another object
  if (value !== watch.value) {
    const kind = kindOf(value), same = kind === watch.kind && kind !== PLAIN;
    watch.value = value;
    watch.kind = kind;
    if (!same) {
      const before = watch.seen;
      watch.seen = copyOf(value);
      return kind !== PLAIN || before !== value;
    }
  }
  const { kind, seen } = watch;
  if (kind === PLAIN) return false;
  if (kind === COLOR) {
    if (seen[0] === value.r && seen[1] === value.g && seen[2] === value.b) return false;
    seen[0] = value.r;
    seen[1] = value.g;
    seen[2] = value.b;
    return true;
  }
  if (kind === VECTOR) {
    if (seen[0] === value.x && seen[1] === value.y && seen[2] === value.z && seen[3] === value.w) return false;
    seen[0] = value.x;
    seen[1] = value.y;
    seen[2] = value.z;
    seen[3] = value.w;
    return true;
  }
  const e = value.elements;
  for (let i = 0; i < e.length; i++) if (seen[i] !== Math.fround(e[i])) {
    watch.seen = copyOf(value);
    return true;
  }
  return false;
}

const first = (value) => ({ value, kind: kindOf(value), seen: copyOf(value) });

class Watch {
  constructor() {
    this.uniforms = new Map(); // node -> { node, seen, parts }
    this.references = new Map(); // material -> property -> { material, property, seen, parts }
    this.textures = new Map(); // binding's texture node -> { node, texture, version, parts }
    this.lists = null; // all of them in a row, which is quicker to go through
  }

  add(part, { uniforms, references, textures }) {
    const { material } = part.made;
    const join = (map, key, make) => {
      let watch = map.get(key);
      if (!watch) map.set(key, watch = { ...make(), parts: new Set(), leave: () => { map.delete(key); this.lists = null; } });
      if (watch.parts.size === 0) this.lists = null;
      watch.parts.add(part);
      part.watches.push(watch);
    };
    for (const node of uniforms) join(this.uniforms, node, () => ({ node, ...first(node.value) }));
    for (const node of references) {
      if (!this.references.has(material)) this.references.set(material, new Map());
      const from = node.material ?? material;
      join(this.references.get(material), node.property, () => ({ node, from, name: node.properties.length === 1 ? node.properties[0] : null, ...first(node.getValueFromReference(from)) }));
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
    const { uniforms, references, textures } = this.lists ??= {
      uniforms: [...this.uniforms.values()], references: [...this.references.values()].flatMap((properties) => [...properties.values()]), textures: [...this.textures.values()]
    };
    for (let i = 0; i < uniforms.length; i++) if (changed(uniforms[i].node.value, uniforms[i])) this.mark(uniforms[i]);
    for (let i = 0; i < references.length; i++) {
      const watch = references[i], { name, from } = watch;
      if (changed(name === null ? watch.node.getValueFromReference(from) : from[name], watch)) this.mark(watch);
    }
    for (const watch of textures) {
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
