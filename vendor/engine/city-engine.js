// engine/lib/TextureHandler.ts
var TextureHandler = class {
  texturesByLabel = /* @__PURE__ */ new Map();
  textures = [];
  scaleToCanvasTextures = [];
  constructor() {
  }
  addTexture(texture) {
    this.textures.push(texture);
    this.texturesByLabel.set(texture.label, texture);
  }
  addScaleToCanvasTexture(texture) {
    this.scaleToCanvasTextures.push(texture);
  }
  resize(width, height) {
    for (let t of this.scaleToCanvasTextures) {
      let options = t.options;
      t.resize(width * options.sizeMultiplier, height * options.sizeMultiplier);
    }
  }
  removeTexture(texture) {
    let index = this.textures.indexOf(texture);
    if (index > -1) this.textures.splice(index, 1);
    index = this.scaleToCanvasTextures.indexOf(texture);
    if (index > -1) this.scaleToCanvasTextures.splice(index, 1);
    this.texturesByLabel.delete(texture.label);
  }
  getTextureByName(name) {
    let t = this.texturesByLabel.get(name);
    if (!t) {
      console.log("Texture not found:", name);
    }
    return t;
  }
};

// engine/lib/TimeStampQuery.ts
var TimeStampData = class {
  index = 0;
  name = "";
  timestampWrites;
  time = 0;
};
var TimeStampQuery = class {
  active = false;
  device;
  renderer;
  querySet = null;
  resolveBuffer;
  resultBuffer;
  busy = false;
  asked = false;
  // From the start of the first pass to the end of the last
  frame = 0;
  timeStamps = [];
  constructor(renderer) {
    this.renderer = renderer;
    this.device = renderer.device;
  }
  add(name) {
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
    this.renderer.commandEncoder.resolveQuerySet(this.querySet, 0, this.timeStamps.length * 2, this.resolveBuffer, 0);
    this.renderer.commandEncoder.copyBufferToBuffer(this.resolveBuffer, 0, this.resultBuffer, 0, this.resultBuffer.size);
  }
  readback() {
    if (!this.asked) return;
    this.busy = true;
    this.resultBuffer.mapAsync(GPUMapMode.READ).then(() => {
      const times = new BigInt64Array(this.resultBuffer.getMappedRange());
      for (let t of this.timeStamps) t.time = Math.max(0, Number(times[t.index + 1] - times[t.index]) / 1e6);
      const at = (name, end) => Number(times[this.timeStamps.find((t) => t.name == name).index + end] ?? 0n);
      this.frame = (at("edges", 1) - at("Shadow1", 0)) / 1e6;
      this.resultBuffer.unmap();
      this.busy = false;
    }).catch(() => {
    });
  }
  get results() {
    return Object.fromEntries(this.timeStamps.map((t) => [t.name, t.time]));
  }
};

// engine/lib/Renderer.ts
var Renderer = class {
  useTimeStampQuery = false;
  ratio = 1;
  width = 1;
  height = 1;
  // Size of the picture inside the engine, as a share of the canvas
  scale = 1;
  canvas;
  device;
  presentationFormat;
  commandEncoder;
  textureHandler;
  timeStamps;
  context;
  canvasColorAttachment;
  uniformGroups = [];
  setup(canvas, device) {
    this.canvas = canvas;
    this.device = device;
    this.textureHandler = new TextureHandler();
    this.useTimeStampQuery = device.features.has("timestamp-query");
    this.context = canvas.getContext("webgpu");
    this.presentationFormat = navigator.gpu.getPreferredCanvasFormat();
    this.context.configure({ device, format: this.presentationFormat, alphaMode: "opaque" });
    this.timeStamps = new TimeStampQuery(this);
  }
  update(setCommands) {
    this.updateSize();
    this.canvasColorAttachment.setTarget(this.context.getCurrentTexture().createView());
    for (let u of this.uniformGroups) u.update();
    this.commandEncoder = this.device.createCommandEncoder();
    setCommands();
    this.timeStamps.resolve();
    this.device.queue.submit([this.commandEncoder.finish()]);
    this.timeStamps.readback();
  }
  addUniformGroup(uniformGroup) {
    this.uniformGroups.push(uniformGroup);
  }
  removeUniformGroup(u) {
    let i = this.uniformGroups.indexOf(u);
    if (i > -1) this.uniformGroups.splice(i, 1);
  }
  setCanvasColorAttachment(canvasColorAttachment) {
    this.canvasColorAttachment = canvasColorAttachment;
  }
  getTexture(name) {
    return this.textureHandler.getTextureByName(name);
  }
  updateSize() {
    const width = Math.max(1, Math.round(this.canvas.width * this.scale)), height = Math.max(1, Math.round(this.canvas.height * this.scale));
    if (this.width == width && this.height == height) return;
    this.width = width;
    this.height = height;
    this.ratio = width / height;
    this.textureHandler.resize(width, height);
  }
};

// engine/lib/WebGPUConstants.ts
var PrimitiveTopology = {
  PointList: "point-list",
  LineList: "line-list",
  LineStrip: "line-strip",
  TriangleList: "triangle-list",
  TriangleStrip: "triangle-strip"
};
var CompareFunction = {
  Never: "never",
  Less: "less",
  Equal: "equal",
  LessEqual: "less-equal",
  Greater: "greater",
  NotEqual: "not-equal",
  GreaterEqual: "greater-equal",
  Always: "always"
};
var StoreOp = {
  Store: "store",
  Discard: "discard"
};
var LoadOp = {
  Load: "load",
  Clear: "clear"
};
var CullMode = {
  None: "none",
  Front: "front",
  Back: "back"
};
var IndexFormat = {
  Uint16: "uint16",
  Uint32: "uint32"
};
var TextureFormat = {
  // 8-bit formats
  R8Unorm: "r8unorm",
  R8Snorm: "r8snorm",
  R8Uint: "r8uint",
  R8Sint: "r8sint",
  // 16-bit formats
  R16Uint: "r16uint",
  R16Sint: "r16sint",
  R16Float: "r16float",
  RG8Unorm: "rg8unorm",
  RG8Snorm: "rg8snorm",
  RG8Uint: "rg8uint",
  RG8Sint: "rg8sint",
  // 32-bit formats
  R32Uint: "r32uint",
  R32Sint: "r32sint",
  R32Float: "r32float",
  RG16Uint: "rg16uint",
  RG16Sint: "rg16sint",
  RG16Float: "rg16float",
  RGBA8Unorm: "rgba8unorm",
  RGBA8UnormSRGB: "rgba8unorm-srgb",
  RGBA8Snorm: "rgba8snorm",
  RGBA8Uint: "rgba8uint",
  RGBA8Sint: "rgba8sint",
  BGRA8Unorm: "bgra8unorm",
  BGRA8UnormSRGB: "bgra8unorm-srgb",
  // Packed 32-bit formats
  RGB9E5UFloat: "rgb9e5ufloat",
  //hdr
  RGB10A2Unorm: "rgb10a2unorm",
  RG11B10UFloat: "rg11b10ufloat",
  // 64-bit formats
  RG32Uint: "rg32uint",
  RG32Sint: "rg32sint",
  RG32Float: "rg32float",
  RGBA16Uint: "rgba16uint",
  RGBA16Sint: "rgba16sint",
  RGBA16Float: "rgba16float",
  // 128-bit formats
  RGBA32Uint: "rgba32uint",
  RGBA32Sint: "rgba32sint",
  RGBA32Float: "rgba32float",
  // Depth and stencil formats
  Stencil8: "stencil8",
  Depth16Unorm: "depth16unorm",
  Depth24Plus: "depth24plus",
  Depth24PlusStencil8: "depth24plus-stencil8",
  Depth32Float: "depth32float",
  // 'depth32float-stencil8' extension
  Depth32FloatStencil8: "depth32float-stencil8",
  // BC compressed formats usable if 'texture-compression-bc' is both
  // supported by the device/user agent and enabled in requestDevice.
  BC1RGBAUnorm: "bc1-rgba-unorm",
  BC1RGBAUnormSRGB: "bc1-rgba-unorm-srgb",
  BC2RGBAUnorm: "bc2-rgba-unorm",
  BC2RGBAUnormSRGB: "bc2-rgba-unorm-srgb",
  BC3RGBAUnorm: "bc3-rgba-unorm",
  BC3RGBAUnormSRGB: "bc3-rgba-unorm-srgb",
  BC4RUnorm: "bc4-r-unorm",
  BC4RSnorm: "bc4-r-snorm",
  BC5RGUnorm: "bc5-rg-unorm",
  BC5RGSnorm: "bc5-rg-snorm",
  BC6HRGBUFloat: "bc6h-rgb-ufloat",
  BC6HRGBFloat: "bc6h-rgb-float",
  BC7RGBAUnorm: "bc7-rgba-unorm",
  BC7RGBAUnormSRGB: "bc7-rgba-srgb",
  // ETC2 compressed formats usable if 'texture-compression-etc2' is both
  // supported by the device/user agent and enabled in requestDevice.
  ETC2RGB8Unorm: "etc2-rgb8unorm",
  ETC2RGB8UnormSRGB: "etc2-rgb8unorm-srgb",
  ETC2RGB8A1Unorm: "etc2-rgb8a1unorm",
  ETC2RGB8A1UnormSRGB: "etc2-rgb8a1unorm-srgb",
  ETC2RGBA8Unorm: "etc2-rgba8unorm",
  ETC2RGBA8UnormSRGB: "etc2-rgba8unorm-srgb",
  EACR11Unorm: "eac-r11unorm",
  EACR11Snorm: "eac-r11snorm",
  EACRG11Unorm: "eac-rg11unorm",
  EACRG11Snorm: "eac-rg11snorm",
  // ASTC compressed formats usable if 'texture-compression-astc' is both
  // supported by the device/user agent and enabled in requestDevice.
  ASTC4x4Unorm: "astc-4x4-unorm",
  ASTC4x4UnormSRGB: "astc-4x4-unorm-srgb",
  ASTC5x4Unorm: "astc-5x4-unorm",
  ASTC5x4UnormSRGB: "astc-5x4-unorm-srgb",
  ASTC5x5Unorm: "astc-5x5-unorm",
  ASTC5x5UnormSRGB: "astc-5x5-unorm-srgb",
  ASTC6x5Unorm: "astc-6x5-unorm",
  ASTC6x5UnormSRGB: "astc-6x5-unorm-srgb",
  ASTC6x6Unorm: "astc-6x6-unorm",
  ASTC6x6UnormSRGB: "astc-6x6-unorm-srgb",
  ASTC8x5Unorm: "astc-8x5-unorm",
  ASTC8x5UnormSRGB: "astc-8x5-unorm-srgb",
  ASTC8x6Unorm: "astc-8x6-unorm",
  ASTC8x6UnormSRGB: "astc-8x6-unorm-srgb",
  ASTC8x8Unorm: "astc-8x8-unorm",
  ASTC8x8UnormSRGB: "astc-8x8-unorm-srgb",
  ASTC10x5Unorm: "astc-10x5-unorm",
  ASTC10x5UnormSRGB: "astc-10x5-unorm-srgb",
  ASTC10x6Unorm: "astc-10x6-unorm",
  ASTC10x6UnormSRGB: "astc-10x6-unorm-srgb",
  ASTC10x8Unorm: "astc-10x8-unorm",
  ASTC10x8UnormSRGB: "astc-10x8-unorm-srgb",
  ASTC10x10Unorm: "astc-10x10-unorm",
  ASTC10x10UnormSRGB: "astc-10x10-unorm-srgb",
  ASTC12x10Unorm: "astc-12x10-unorm",
  ASTC12x10UnormSRGB: "astc-12x10-unorm-srgb",
  ASTC12x12Unorm: "astc-12x12-unorm",
  ASTC12x12UnormSRGB: "astc-12x12-unorm-srgb"
};
var AddressMode = {
  ClampToEdge: "clamp-to-edge",
  Repeat: "repeat",
  MirrorRepeat: "mirror-repeat"
};
var SamplerBindingType = {
  Filtering: "filtering",
  NonFiltering: "non-filtering",
  Comparison: "comparison"
};
var TextureDimension = {
  OneD: "1d",
  TwoD: "2d",
  ThreeD: "3d"
};
var TextureViewDimension = {
  OneD: "1d",
  TwoD: "2d",
  TwoDArray: "2d-array",
  Cube: "cube",
  CubeArray: "cube-array",
  ThreeD: "3d"
};
var TextureSampleType = {
  Float: "float",
  UnfilterableFloat: "unfilterable-float",
  Depth: "depth",
  Sint: "sint",
  Uint: "uint"
};

// engine/lib/MathUtils.ts
var _lut = ["00", "01", "02", "03", "04", "05", "06", "07", "08", "09", "0a", "0b", "0c", "0d", "0e", "0f", "10", "11", "12", "13", "14", "15", "16", "17", "18", "19", "1a", "1b", "1c", "1d", "1e", "1f", "20", "21", "22", "23", "24", "25", "26", "27", "28", "29", "2a", "2b", "2c", "2d", "2e", "2f", "30", "31", "32", "33", "34", "35", "36", "37", "38", "39", "3a", "3b", "3c", "3d", "3e", "3f", "40", "41", "42", "43", "44", "45", "46", "47", "48", "49", "4a", "4b", "4c", "4d", "4e", "4f", "50", "51", "52", "53", "54", "55", "56", "57", "58", "59", "5a", "5b", "5c", "5d", "5e", "5f", "60", "61", "62", "63", "64", "65", "66", "67", "68", "69", "6a", "6b", "6c", "6d", "6e", "6f", "70", "71", "72", "73", "74", "75", "76", "77", "78", "79", "7a", "7b", "7c", "7d", "7e", "7f", "80", "81", "82", "83", "84", "85", "86", "87", "88", "89", "8a", "8b", "8c", "8d", "8e", "8f", "90", "91", "92", "93", "94", "95", "96", "97", "98", "99", "9a", "9b", "9c", "9d", "9e", "9f", "a0", "a1", "a2", "a3", "a4", "a5", "a6", "a7", "a8", "a9", "aa", "ab", "ac", "ad", "ae", "af", "b0", "b1", "b2", "b3", "b4", "b5", "b6", "b7", "b8", "b9", "ba", "bb", "bc", "bd", "be", "bf", "c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "ca", "cb", "cc", "cd", "ce", "cf", "d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "da", "db", "dc", "dd", "de", "df", "e0", "e1", "e2", "e3", "e4", "e5", "e6", "e7", "e8", "e9", "ea", "eb", "ec", "ed", "ee", "ef", "f0", "f1", "f2", "f3", "f4", "f5", "f6", "f7", "f8", "f9", "fa", "fb", "fc", "fd", "fe", "ff"];
var MathUtils = class {
  static generateUUID() {
    const d0 = Math.random() * 4294967295 | 0;
    const d1 = Math.random() * 4294967295 | 0;
    const uuid = _lut[d0 & 255] + _lut[d0 >> 8 & 255] + _lut[d0 >> 16 & 255] + _lut[d0 >> 24 & 255] + "-" + _lut[d1 & 255] + _lut[d1 >> 8 & 255] + "-" + _lut[d1 >> 16 & 15 | 64] + _lut[d1 >> 24 & 255];
    return uuid.toLowerCase();
  }
};

// engine/lib/ObjectGPU.ts
var ObjectGPU = class {
  label;
  renderer;
  UUID;
  constructor(renderer, label = "") {
    this.renderer = renderer;
    this.label = label;
    this.UUID = MathUtils.generateUUID();
  }
  get device() {
    return this.renderer.device;
  }
};

// engine/lib/textures/Texture.ts
var TextureOptionsDefault = {
  width: 1,
  height: 1,
  depthOrArrayLayers: 1,
  format: TextureFormat.RGBA8Unorm,
  usage: 16,
  sampleCount: 1,
  mipLevelCount: 1,
  dimension: TextureDimension.TwoD,
  hasMipMap: false
};
var Texture = class extends ObjectGPU {
  textureGPU;
  options;
  isDirty = true;
  // Goes up each time the GPU texture is replaced, so views and bind groups know when to follow
  version = 0;
  constructor(renderer, label = "", options) {
    super(renderer, label);
    this.options = { ...TextureOptionsDefault, ...options };
    this.renderer.textureHandler.addTexture(this);
  }
  make() {
    if (!this.isDirty) return;
    if (this.textureGPU) this.textureGPU.destroy();
    this.isDirty = false;
    this.version++;
    this.textureGPU = this.device.createTexture({
      label: this.label,
      size: [this.options.width, this.options.height, this.options.depthOrArrayLayers],
      sampleCount: this.options.sampleCount,
      format: this.options.format,
      usage: this.options.usage,
      mipLevelCount: this.options.mipLevelCount,
      dimension: this.options.dimension
    });
  }
  getView(descriptor = {}) {
    return this.textureGPU.createView(descriptor);
  }
  writeTexture(f, width, height, bytesPerRow, depthOrArrayLayers = 1) {
    this.renderer.device.queue.writeTexture(
      { texture: this.textureGPU },
      f,
      { bytesPerRow, rowsPerImage: height },
      [width, height, depthOrArrayLayers]
    );
  }
  destroy() {
    this.textureGPU.destroy();
    this.renderer.textureHandler.removeTexture(this);
  }
};

// engine/lib/textures/DefaultTextures.ts
var DefaultTextures = class {
  static white;
  static red;
  static black;
  static grid;
  static normal;
  static mre;
  static cube;
  static depth;
  static magicNoise;
  static transparent;
  static getMRE(render) {
    if (this.mre) return this.mre;
    this.mre = new Texture(render, "defaultWhite", {
      format: TextureFormat.RGBA8Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    this.mre.make();
    let f = new Uint8ClampedArray(4);
    f[0] = 0;
    f[1] = 180;
    f[2] = 0;
    f[3] = 255;
    this.mre.writeTexture(f, 1, 1, 4);
    return this.mre;
  }
  static getDepth(render) {
    if (this.depth) return this.depth;
    this.depth = new Texture(render, "defaultWhite", {
      format: TextureFormat.Depth16Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    this.depth.make();
    return this.depth;
  }
  static getWhite(render) {
    if (this.white) return this.white;
    this.white = new Texture(render, "defaultWhite", {
      format: TextureFormat.RGBA8Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    this.white.make();
    let f = new Uint8ClampedArray(4);
    f.fill(255);
    this.white.writeTexture(f, 1, 1, 4);
    return this.white;
  }
  static getTransparent(renderer) {
    if (this.transparent) return this.transparent;
    this.transparent = new Texture(renderer, "defaultTransparent", {
      format: TextureFormat.RGBA8Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
    });
    this.transparent.make();
    let f = new Uint8ClampedArray(4);
    f.fill(0);
    this.transparent.writeTexture(f, 1, 1, 4);
    return this.transparent;
  }
  static getCube(render) {
    if (this.cube) return this.cube;
    this.cube = new Texture(render, "defaultCube", {
      format: TextureFormat.RGBA8Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
      width: 1,
      height: 1,
      depthOrArrayLayers: 6
    });
    this.cube.make();
    let f = new Uint8ClampedArray(4);
    f[0] = 255;
    f[1] = 0;
    f[2] = 255;
    f[3] = 255;
    this.cube.writeTexture(f, 1, 1, 4);
    return this.cube;
  }
  static getBlack(render) {
    if (this.black) return this.black;
    this.black = new Texture(render, "defaultBlack", {
      format: TextureFormat.RGBA8Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    this.black.make();
    let f = new Uint8ClampedArray(4);
    f.fill(0);
    this.black.writeTexture(f, 1, 1, 4);
    return this.black;
  }
  static getRed(render) {
    if (this.red) return this.red;
    this.red = new Texture(render, "defaultRed", {
      format: TextureFormat.RGBA8Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    this.red.make();
    let f = new Uint8ClampedArray(4);
    f[0] = 100;
    f[1] = 100;
    f[2] = 100;
    f[3] = 255;
    this.red.writeTexture(f, 1, 1, 4);
    return this.red;
  }
  static getNormal(render) {
    if (this.normal) return this.normal;
    this.normal = new Texture(render, "defaultNormal", {
      format: TextureFormat.RGBA8Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    this.normal.make();
    let f = new Uint8ClampedArray(4);
    f[0] = 128;
    f[1] = 128;
    f[2] = 255;
    f[3] = 255;
    this.normal.writeTexture(f, 1, 1, 4);
    return this.normal;
  }
  static getGrid(render) {
    if (this.grid) return this.grid;
    this.grid = new Texture(render, "defaultGrid", {
      width: 20,
      height: 20,
      format: TextureFormat.RGBA8Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    this.grid.make();
    let f = new Uint8ClampedArray(20 * 20 * 4);
    let count = 0;
    for (let x = 0; x < 20; x++) {
      for (let y = 0; y < 20; y++) {
        let countColor = x + y;
        let s = Math.floor((countColor % 2 * 0.5 + 0.3) * 256);
        f[count++] = s;
        f[count++] = s;
        f[count++] = s;
        f[count++] = 255;
      }
    }
    this.grid.writeTexture(f, 20, 20, 4 * 20);
    return this.grid;
  }
  static getMagicNoise(render) {
    if (this.magicNoise) return this.magicNoise;
    let size = 5;
    this.magicNoise = new Texture(render, "magicNoise", {
      width: size,
      height: size,
      format: TextureFormat.RGBA8Unorm,
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST
    });
    this.magicNoise.make();
    const magicSquare = this.generateMagicSquare(size);
    const noiseSquareSize = magicSquare.length;
    const data = new Uint8Array(noiseSquareSize * 4);
    for (let inx = 0; inx < noiseSquareSize; ++inx) {
      const iAng = magicSquare[inx];
      const angle = 2 * Math.PI * iAng / noiseSquareSize;
      const randomVec = { x: Math.cos(angle), y: Math.sin(angle) };
      data[inx * 4] = (randomVec.x * 0.5 + 0.5) * 255;
      data[inx * 4 + 1] = (randomVec.y * 0.5 + 0.5) * 255;
      data[inx * 4 + 2] = 127;
      data[inx * 4 + 3] = 255;
    }
    this.magicNoise.writeTexture(data, size, size, 4 * size);
    return this.magicNoise;
  }
  static generateMagicSquare(size) {
    const noiseSize = Math.floor(size) % 2 === 0 ? Math.floor(size) + 1 : Math.floor(size);
    const noiseSquareSize = noiseSize * noiseSize;
    const magicSquare = Array(noiseSquareSize).fill(0);
    let i = Math.floor(noiseSize / 2);
    let j = noiseSize - 1;
    for (let num = 1; num <= noiseSquareSize; ) {
      if (i === -1 && j === noiseSize) {
        j = noiseSize - 2;
        i = 0;
      } else {
        if (j === noiseSize) {
          j = 0;
        }
        if (i < 0) {
          i = noiseSize - 1;
        }
      }
      if (magicSquare[i * noiseSize + j] !== 0) {
        j -= 2;
        i++;
        continue;
      } else {
        magicSquare[i * noiseSize + j] = num++;
      }
      j++;
      i--;
    }
    return magicSquare;
  }
};

// engine/lib/material/ShaderTypes.ts
var ShaderType = {
  auto: "auto",
  f: "f",
  vec2: "vec2f",
  vec3: "vec3f",
  vec4: "vec4f",
  vec4i: "vec4i",
  mat4: "mat4x4f"
};
function getShaderTextForShaderType(type, arrayLength = 1) {
  let t = "";
  switch (type) {
    case ShaderType.f:
      t = "<f32>";
      break;
    case ShaderType.vec2:
      t = "vec2f";
      break;
    case ShaderType.vec3:
      t = "vec3f";
      break;
    case ShaderType.vec4:
      t = "vec4f";
      break;
    case ShaderType.vec4i:
      t = "vec4i";
      break;
    case ShaderType.mat4:
      if (arrayLength == 1) {
        t = "mat4x4f";
      }
      break;
    default:
      console.warn("no default value");
  }
  return t;
}
function getFormatForShaderType(type) {
  let format = "";
  switch (type) {
    case ShaderType.f:
      format = "float32";
      break;
    case ShaderType.vec2:
      format = "float32x2";
      break;
    case ShaderType.vec3:
      format = "float32x3";
      break;
    case ShaderType.vec4:
      format = "float32x4";
      break;
    case ShaderType.vec4i:
      format = "sint32x4";
      break;
    case ShaderType.mat4:
      format = "float32x4";
      break;
    default:
      console.warn("no default value");
  }
  return format;
}
function getSizeForShaderType(type, arrayLength = 1) {
  let size = 0;
  switch (type) {
    case ShaderType.f:
      size = 1;
      break;
    case ShaderType.vec2:
      size = 2;
      break;
    case ShaderType.vec3:
      size = 3;
      break;
    case ShaderType.vec4:
      size = 4;
      break;
    case ShaderType.vec4i:
      size = 4;
      break;
    case ShaderType.mat4:
      size = 16;
      break;
    default:
      console.warn("no default size");
  }
  return size * arrayLength;
}

// engine/lib/material/Attribute.ts
var Attribute = class {
  name;
  type;
  slot = 0;
  format;
  arrayLength;
  size;
  stepMode;
  constructor(name, type, arrayLength = 1, stepMode) {
    this.name = name;
    this.type = type;
    this.stepMode = stepMode;
    this.arrayLength = arrayLength;
    this.format = getFormatForShaderType(type);
    this.size = getSizeForShaderType(type, arrayLength);
  }
  getShaderText() {
    if (this.type == "f") {
      return "@location(" + this.slot + ") " + this.name + " : f32 ,";
    } else {
      return "@location(" + this.slot + ") " + this.name + " :" + getShaderTextForShaderType(this.type, this.arrayLength) + ",";
    }
  }
};

// engine/lib/material/Material.ts
var VertexOutput = class {
  name;
  type;
  constructor(name, type) {
    this.name = name;
    this.type = type;
  }
};
var Material = class extends ObjectGPU {
  pipeLine;
  attributes = [];
  vertexOutputs = [];
  depthWrite = true;
  topology = PrimitiveTopology.TriangleList;
  cullMode = CullMode.Back;
  depthCompare = CompareFunction.Greater;
  blendModes;
  logShader = false;
  uniformGroups = [];
  pipeLineLayout;
  colorTargets = [];
  depthStencilState;
  needsDepth = true;
  shader;
  defaultUniformGroup;
  constructor(renderer, label = "") {
    super(renderer, label);
    this.setup();
  }
  setUniform(name, value) {
    this.defaultUniformGroup.setUniform(name, value);
  }
  setTexture(name, value) {
    this.defaultUniformGroup.setTexture(name, value);
  }
  makePipeLine(pass) {
    if (this.pipeLine) return;
    this.makeShader();
    this.colorTargets = [];
    let count = 0;
    for (let a of pass.colorAttachments) {
      let s = { format: a.renderTexture.options.format };
      if (this.blendModes) {
        s.blend = this.blendModes[count];
      }
      count++;
      this.colorTargets.push(s);
    }
    this.needsDepth = false;
    if (pass.depthStencilAttachment) {
      this.needsDepth = true;
      this.depthStencilState = {
        depthWriteEnabled: this.depthWrite,
        depthCompare: this.depthCompare,
        format: pass.depthStencilAttachment.renderTexture.options.format
      };
    }
    this.makePipeLineLayout();
    this.pipeLine = this.device.createRenderPipeline(this.getPipeLineDescriptor(pass));
  }
  getShaderUniforms() {
    let s = "";
    let count = 0;
    for (let u of this.uniformGroups) {
      s += u.getShaderText(count);
      count++;
    }
    return s;
  }
  addUniformGroup(uniformGroup, def = false) {
    this.uniformGroups.push(uniformGroup);
    if (def) {
      this.defaultUniformGroup = uniformGroup;
    }
  }
  addAttribute(name, type, arrayLength = 1, stepMode = "vertex") {
    let at = new Attribute(name, type, arrayLength, stepMode);
    at.slot = this.attributes.length;
    this.attributes.push(at);
  }
  addVertexOutput(name, type) {
    this.vertexOutputs.push(new VertexOutput(name, type));
  }
  getVertexOutputStruct() {
    let a = "struct VertexOutput\n{\n";
    let loc = 0;
    for (let o of this.vertexOutputs) {
      a += "   @location(" + loc + ") " + o.name + " : " + getShaderTextForShaderType(o.type) + ",\n";
      loc++;
    }
    a += "   @builtin(position) position : vec4f\n}";
    return a;
  }
  getFragmentInput() {
    let a = "";
    let loc = 0;
    for (let o of this.vertexOutputs) {
      a += " @location(" + loc + ") " + o.name + " : " + getShaderTextForShaderType(o.type) + ",";
      loc++;
    }
    return a;
  }
  getShaderAttributes() {
    let a = "";
    for (let atr of this.attributes) {
      a += atr.getShaderText();
    }
    return a;
  }
  getShader() {
    return "";
  }
  setup() {
  }
  makeShader() {
    if (this.shader) return;
    if (this.logShader) {
      this.logShaderCode();
    }
    this.shader = this.device.createShaderModule({
      label: "shader_" + this.label,
      code: this.getShader()
    });
    return this.shader;
  }
  getPipeLineDescriptor(pass) {
    let desc = {
      label: "Material_pipeLine" + this.label,
      layout: this.pipeLineLayout,
      vertex: {
        module: this.shader,
        entryPoint: "mainVertex",
        buffers: this.getVertexBufferLayout()
      },
      primitive: {
        topology: this.topology,
        cullMode: this.cullMode
      },
      multisample: {
        count: pass.sampleCount
      }
    };
    if (this.needsDepth) {
      desc.depthStencil = this.depthStencilState;
    }
    if (this.colorTargets.length) {
      desc.fragment = {
        module: this.shader,
        entryPoint: "mainFragment",
        targets: this.colorTargets
      };
    }
    return desc;
  }
  makePipeLineLayout() {
    let layouts = [];
    for (let u of this.uniformGroups) {
      layouts.push(u.bindGroupLayout);
    }
    this.pipeLineLayout = this.device.createPipelineLayout({
      label: "Material_pipelineLayout_" + this.label,
      bindGroupLayouts: layouts
    });
  }
  getVertexBufferLayout() {
    let bufferLayout = [];
    for (let atr of this.attributes) {
      let vertexAtr = {
        shaderLocation: atr.slot,
        offset: 0,
        format: atr.format
      };
      bufferLayout.push({
        arrayStride: atr.size * 4,
        stepMode: atr.stepMode,
        attributes: [
          vertexAtr
        ]
      });
    }
    return bufferLayout;
  }
  logShaderCode() {
    console.log("vvvv", this.label, "vvvvvvvvvvvvvvvvvvvvvvvvvvvv");
    let s = this.getShader();
    let a = s.split("\n");
    let count = 1;
    let r = "";
    for (let l of a) {
      r += count + ": " + l + "\n";
      count++;
    }
    console.log(r);
    console.log("^^^^", this.label, "^^^^^^^^^^^^^^^^^^^^^^^^");
  }
};

// engine/lib/material/UniformGroup.ts
var TextureUniformOptionsDefault = {
  usage: GPUShaderStage.FRAGMENT,
  sampleType: TextureSampleType.Float,
  dimension: TextureDimension.TwoD,
  mip: 0,
  mips: void 0
};
var SamplerUniformOptionsDefault = {
  usage: GPUShaderStage.FRAGMENT,
  filter: "linear",
  addressMode: AddressMode.ClampToEdge,
  maxAnisotropy: 1,
  bindingType: SamplerBindingType.Filtering
};
var UniformGroup = class extends ObjectGPU {
  // public static instance: UniformGroup
  bindGroupLayout;
  bindGroup;
  isBindGroupDirty = true;
  uniforms = [];
  textureUniforms = [];
  storageTextureUniforms = [];
  samplerUniforms = [];
  buffer;
  visibility = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE;
  isBufferDirty = true;
  bufferData;
  nameInShader;
  typeInShader;
  hasUniformBuffer = true;
  markDelete = false;
  autoUpdate = true;
  constructor(renderer, nameInShader, autoUpdate = true) {
    super(renderer, nameInShader);
    this.nameInShader = nameInShader;
    this.typeInShader = this.nameInShader.charAt(0).toUpperCase() + this.nameInShader.slice(1);
    this.autoUpdate = autoUpdate;
    if (autoUpdate) this.renderer.addUniformGroup(this);
  }
  addUniform(name, value, usage = GPUShaderStage.FRAGMENT, format = ShaderType.auto, arraySize = 1) {
    const found = this.uniforms.find((element) => element.name == name);
    if (found) {
      console.log("uniform already exist " + this.label + " " + name);
      return;
    }
    let size = 0;
    if (format == ShaderType.auto) {
      if (typeof value == "number") {
        size = 1;
      } else {
        size = value.length;
      }
    } else {
      size = getSizeForShaderType(format, arraySize);
    }
    let u = {
      name,
      data: value,
      size,
      offset: 0,
      usage,
      dirty: true,
      isSet: false
    };
    this.uniforms.push(u);
  }
  addStorageTexture(name, value, format = TextureFormat.RGBA8Unorm, baseMipLevel = 0) {
    this.storageTextureUniforms.push({
      name,
      texture: value,
      usage: GPUShaderStage.COMPUTE,
      access: "write-only",
      dimension: TextureDimension.TwoD,
      format,
      baseMipLevel
    });
  }
  addTexture(name, value, options = {}) {
    let opt = { ...TextureUniformOptionsDefault, ...options };
    this.textureUniforms.push({
      name,
      sampleType: opt.sampleType,
      texture: value,
      version: -1,
      usage: opt.usage,
      dimension: opt.dimension,
      mip: opt.mip,
      mips: opt.mips
    });
  }
  //usage = GPUShaderStage.FRAGMENT, filter: GPUFilterMode = FilterMode.Linear, addressMode = AddressMode.ClampToEdge, maxAnisotropy: number = 1,bindingType=SamplerBindingType.Filtering
  addSampler(name, options = {}) {
    let opt = { ...SamplerUniformOptionsDefault, ...options };
    if (opt.bindingType == SamplerBindingType.Comparison) {
      let sampler = this.renderer.device.createSampler({ compare: "greater-equal", magFilter: "linear", minFilter: "linear" });
      this.samplerUniforms.push({ name, sampler, usage: opt.usage, bindingType: opt.bindingType });
    } else {
      let sampler = this.renderer.device.createSampler({
        magFilter: opt.filter,
        minFilter: opt.filter,
        mipmapFilter: opt.filter,
        addressModeU: opt.addressMode,
        addressModeV: opt.addressMode,
        maxAnisotropy: opt.maxAnisotropy
      });
      this.samplerUniforms.push({ name, sampler, usage: opt.usage, bindingType: opt.bindingType });
    }
  }
  setUniform(name, value) {
    const found = this.uniforms.find((element) => element.name == name);
    if (found) {
      found.data = value;
      this.isBufferDirty = true;
      if (this.bufferData) {
        if (found.size == 1) {
          this.bufferData[found.offset] = found.data;
        } else {
          this.bufferData.set(found.data, found.offset);
        }
        found.isSet = true;
      }
    } else {
      console.log("uniform not found", name, value, this.label);
    }
  }
  setTexture(name, value) {
    const found = this.textureUniforms.find((element) => element.name == name);
    if (found) {
      found.texture = value;
      this.isBindGroupDirty = true;
    } else {
      console.log("uniform texture not found", name, value, this.label);
    }
  }
  update() {
    this.updateData();
    for (let t of this.textureUniforms) {
      if (!t.texture) {
        console.log("texture not found:", t.name, "in", this.label);
      }
      if (t.texture.version != t.version) {
        t.version = t.texture.version;
        this.isBindGroupDirty = true;
      }
    }
    if (this.bindGroup) {
      if (this.isBindGroupDirty) {
        this.updateBindGroup();
        this.isBindGroupDirty = false;
      }
    }
    if (!this.bindGroup) {
      this.makeBuffer();
      this.makeBindGroupLayout();
      this.updateBindGroup();
    } else if (this.buffer) {
      if (this.isBufferDirty) {
        this.updateBuffer();
      }
    }
    this.isBufferDirty = false;
    this.isBindGroupDirty = false;
  }
  updateBuffer() {
    this.device.queue.writeBuffer(
      this.buffer,
      0,
      this.bufferData.buffer,
      this.bufferData.byteOffset,
      this.bufferData.byteLength
    );
  }
  getShaderText(id) {
    let bindingCount = 0;
    let a = "";
    if (this.hasUniformBuffer) {
      bindingCount++;
      a += /* wgsl */
      `      
struct ${this.typeInShader}
{
${this.getUniformStruct()}
}
@group(${id}) @binding(0)  var<uniform> ${this.nameInShader} : ${this.typeInShader} ;
`;
    }
    let textureText = "";
    if (this.textureUniforms.length) {
      for (let s of this.textureUniforms) {
        let textureType = "";
        if (s.dimension == TextureViewDimension.Cube) {
          if (s.sampleType == "depth") {
            textureType = "texture_depth_cube";
          } else {
            textureType = "texture_cube<f32>";
          }
        } else if (s.dimension == TextureViewDimension.TwoD) {
          if (s.sampleType == "depth") {
            textureType = "texture_depth_2d";
          } else if (s.sampleType == "uint") {
            textureType = "texture_2d<u32>";
          } else {
            textureType = "texture_2d<f32>";
          }
        } else if (s.dimension == TextureViewDimension.TwoDArray) {
          textureType = s.sampleType == "depth" ? "texture_depth_2d_array" : "texture_2d_array<f32>";
        } else {
          console.log("implement correct texture type");
        }
        textureText += `@group(${id}) @binding(${bindingCount})  var ` + s.name + `:` + textureType + `;
`;
        bindingCount++;
      }
    }
    if (this.samplerUniforms.length) {
      for (let s of this.samplerUniforms) {
        if (s.bindingType == SamplerBindingType.Comparison) {
          textureText += `@group(${id}) @binding(${bindingCount})  var ` + s.name + `:sampler_comparison;
`;
        } else {
          textureText += `@group(${id}) @binding(${bindingCount})  var ` + s.name + `:sampler;
`;
        }
        bindingCount++;
      }
    }
    a += textureText;
    return a;
  }
  makeBindGroupLayout() {
    let bindingCount = 0;
    let entriesLayout = [];
    if (this.hasUniformBuffer) {
      entriesLayout.push({
        binding: bindingCount,
        visibility: this.visibility,
        buffer: {}
      });
      bindingCount++;
    }
    for (let t of this.textureUniforms) {
      entriesLayout.push({
        binding: bindingCount,
        visibility: t.usage,
        texture: {
          sampleType: t.sampleType,
          viewDimension: t.dimension,
          multisampled: false
        }
      });
      bindingCount++;
    }
    for (let t of this.storageTextureUniforms) {
      entriesLayout.push({
        binding: bindingCount,
        visibility: t.usage,
        storageTexture: {
          access: t.access,
          format: t.format,
          viewDimension: t.dimension
        }
      });
      bindingCount++;
    }
    for (let t of this.samplerUniforms) {
      entriesLayout.push({
        binding: bindingCount,
        visibility: t.usage,
        sampler: { type: t.bindingType }
      });
      bindingCount++;
    }
    let bindGroupLayoutDescriptor = {
      label: "BindGroupLayout_" + this.label,
      entries: entriesLayout
    };
    this.bindGroupLayout = this.device.createBindGroupLayout(bindGroupLayoutDescriptor);
  }
  destroy() {
    if (this.hasUniformBuffer) {
      this.buffer.destroy();
    }
    this.markDelete = true;
    if (this.autoUpdate) {
      this.renderer.removeUniformGroup(this);
    }
  }
  updateData() {
  }
  makeBuffer() {
    let dataSize = 0;
    if (this.uniforms.length == 0) {
      this.hasUniformBuffer = false;
      return;
    }
    for (let u of this.uniforms) {
      u.offset = dataSize;
      dataSize += u.size;
    }
    dataSize = Math.ceil(dataSize / 16) * 16;
    this.bufferData = new Float32Array(dataSize);
    for (let u of this.uniforms) {
      if (u.size == 1) {
        this.bufferData[u.offset] = u.data;
      } else {
        this.bufferData.set(u.data, u.offset);
      }
    }
    this.buffer = this.device.createBuffer({
      size: this.bufferData.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    });
    this.buffer.label = "uniformBuffer_" + this.label;
    this.device.queue.writeBuffer(
      this.buffer,
      0,
      this.bufferData.buffer,
      this.bufferData.byteOffset,
      this.bufferData.byteLength
    );
  }
  updateBindGroup() {
    let entries = [];
    let bindingCount = 0;
    if (this.hasUniformBuffer) {
      entries.push(
        {
          binding: bindingCount,
          resource: {
            buffer: this.buffer
          }
        }
      );
      bindingCount++;
    }
    for (let t of this.textureUniforms) {
      entries.push(
        {
          binding: bindingCount,
          resource: t.texture.textureGPU.createView({ dimension: t.dimension, baseMipLevel: t.mip, mipLevelCount: t.mips })
        }
      );
      bindingCount++;
    }
    for (let t of this.storageTextureUniforms) {
      entries.push(
        {
          binding: bindingCount,
          resource: t.texture.textureGPU.createView({
            dimension: t.dimension,
            mipLevelCount: 1,
            baseMipLevel: t.baseMipLevel
          })
        }
      );
      bindingCount++;
    }
    for (let t of this.samplerUniforms) {
      entries.push(
        {
          binding: bindingCount,
          resource: t.sampler
        }
      );
      bindingCount++;
    }
    this.bindGroup = this.device.createBindGroup({
      label: "BindGroup_" + this.label,
      layout: this.bindGroupLayout,
      entries
    });
  }
  getUniformStruct() {
    let uniformText = "";
    for (let uniform of this.uniforms) {
      uniformText += "   " + uniform.name + " : ";
      if (uniform.size == 1) uniformText += "f32,";
      else if (uniform.size == 2) uniformText += "vec2 <f32>,";
      else if (uniform.size == 3) uniformText += "vec3 <f32>,";
      else if (uniform.size == 4) uniformText += "vec4 <f32>,";
      else if (uniform.size == 9) uniformText += "mat3x3 <f32>,";
      else if (uniform.size == 16) uniformText += "mat4x4 <f32>,";
      uniformText += "\n";
    }
    return uniformText;
  }
};

// engine/passes/ScreenMaterial.ts
var ScreenMaterial = class extends Material {
  uniforms;
  setup() {
    this.addAttribute("aPos", ShaderType.vec3);
    this.addAttribute("aUV0", ShaderType.vec2);
    this.addVertexOutput("uv", ShaderType.vec2);
    this.uniforms = new UniformGroup(this.renderer, "uniforms");
    this.addUniformGroup(this.uniforms, true);
    this.depthWrite = false;
    this.depthCompare = CompareFunction.Always;
    this.inputs();
  }
  // Uniforms, textures and samplers. Only vec4 and mat4, so they need no padding
  inputs() {
  }
  functions() {
    return "";
  }
  fragment() {
    return "return vec4f(0.0);";
  }
  useCamera(camera) {
    this.uniformGroups.push(camera);
    return this;
  }
  // A texture that is only read texel by texel
  addData(name, texture) {
    this.uniforms.addTexture(name, this.renderer.getTexture(texture), { sampleType: "unfilterable-float" });
  }
  addDepth(name, texture) {
    this.uniforms.addTexture(name, this.renderer.getTexture(texture), { sampleType: "depth" });
  }
  addPicture(name, texture, options = {}) {
    this.uniforms.addTexture(name, typeof texture == "string" ? this.renderer.getTexture(texture) : texture, options);
  }
  getShader() {
    return (
      /* wgsl */
      `
${this.getVertexOutputStruct()}
${this.getShaderUniforms()}
const PI = 3.141592653589793;
${this.uniformGroups.length > 1 ? cameraFunctions : ""}
${this.functions()}

@vertex
fn mainVertex(${this.getShaderAttributes()}) -> VertexOutput
{
    var output : VertexOutput;
    output.position = vec4(aPos, 1.0);
    output.uv = aUV0;
    return output;
}

@fragment
fn mainFragment(${this.getFragmentInput()} @builtin(position) pixel : vec4f) -> @location(0) vec4f
{
${this.fragment()}
}
`
    );
  }
};
var cameraFunctions = (
  /* wgsl */
  `
fn getWorldFromUVDepth(uv : vec2f, z : f32) -> vec3f
{
    let p = camera.inverseViewProjectionMatrix * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0);
    return p.xyz / p.w;
}
fn getViewDistance(z : f32) -> f32
{
    let p = camera.inverseProjectionMatrix * vec4f(0.0, 0.0, max(z, 1e-9), 1.0);
    return -p.z / p.w;
}
`
);

// engine/lib/RenderPass.ts
var RenderPass = class extends ObjectGPU {
  colorAttachments = [];
  depthStencilAttachment;
  passEncoder;
  sampleCount = 1;
  renderPassDescriptor;
  isDirty = true;
  timeStampData;
  constructor(renderer, label, useTimeStamp = false) {
    super(renderer, label);
    if (useTimeStamp) {
      this.timeStampData = renderer.timeStamps.add(label);
    }
  }
  setDirty() {
    this.isDirty = true;
  }
  add() {
    this.updateDescriptor();
    this.passEncoder = this.renderer.commandEncoder.beginRenderPass(
      this.renderPassDescriptor
    );
    this.draw();
    this.passEncoder.end();
  }
  addToCommandEncoder(commandEncoder) {
    this.updateDescriptor();
    this.passEncoder = commandEncoder.beginRenderPass(
      this.renderPassDescriptor
    );
    this.draw();
    this.passEncoder.end();
  }
  draw() {
  }
  updateDescriptor() {
    let dirty = this.isDirty;
    if (this.depthStencilAttachment && this.depthStencilAttachment.isDirty()) {
      dirty = true;
    }
    for (let c of this.colorAttachments) {
      if (c.isDirty()) {
        dirty = true;
      }
    }
    if (!dirty) return;
    let attachments = [];
    for (let c of this.colorAttachments) {
      attachments.push(c.getAttachment());
    }
    this.renderPassDescriptor = {
      label: this.label,
      colorAttachments: attachments
    };
    if (this.depthStencilAttachment)
      this.renderPassDescriptor.depthStencilAttachment = this.depthStencilAttachment.getAttachment();
    if (this.timeStampData && this.timeStampData.timestampWrites) {
      this.renderPassDescriptor.timestampWrites = this.timeStampData.timestampWrites;
    }
    this.isDirty = false;
  }
};

// engine/lib/textures/ColorAttachment.ts
var ColorAttachmentOptionsDefault = {
  clearValue: { r: 0, g: 0, b: 0, a: 0 },
  loadOp: LoadOp.Clear,
  storeOp: StoreOp.Store,
  baseArrayLayer: 0,
  arrayLayerCount: 1,
  baseMipLevel: 0
};
var ColorAttachment = class {
  options;
  renderTexture;
  target = null;
  dirty = true;
  version = -1;
  constructor(renderTexture, options = ColorAttachmentOptionsDefault) {
    this.renderTexture = renderTexture;
    this.options = { ...ColorAttachmentOptionsDefault, ...options };
  }
  setTarget(target) {
    this.dirty = true;
    this.target = target;
  }
  getAttachment() {
    this.dirty = false;
    this.version = this.renderTexture.version;
    let p = {
      view: this.renderTexture.getView({ baseArrayLayer: this.options.baseArrayLayer, arrayLayerCount: this.options.arrayLayerCount, baseMipLevel: this.options.baseMipLevel, mipLevelCount: 1, dimension: "2d" }),
      //.textureGPU.createView(),
      clearValue: this.options.clearValue,
      loadOp: this.options.loadOp,
      storeOp: this.options.storeOp
    };
    if (this.target) {
      p.view = this.target;
    }
    return p;
  }
  isDirty() {
    if (this.dirty) return true;
    return this.renderTexture.version != this.version;
  }
};

// engine/lib/textures/RenderTexture.ts
var BaseRenderTextureOptionsDefault = {
  ...TextureOptionsDefault,
  scaleToCanvas: false,
  sizeMultiplier: 1
};
var RenderTexture = class extends Texture {
  constructor(renderer, label = "", options) {
    super(renderer, label, options);
    this.options = { ...BaseRenderTextureOptionsDefault, ...options };
    if (this.options.scaleToCanvas) {
      this.renderer.textureHandler.addScaleToCanvasTexture(this);
    }
    this.make();
  }
  resize(width, height) {
    const w = Math.max(Math.round(width), 1), h = Math.max(Math.round(height), 1);
    if (this.options.width == w && this.options.height == h) return;
    this.options.width = w;
    this.options.height = h;
    this.isDirty = true;
    this.make();
  }
};

// engine/lib/mesh/Mesh.ts
var Mesh = class extends ObjectGPU {
  numVertices;
  indexBuffer;
  numIndices;
  hasIndices = false;
  indexFormat;
  positions;
  indices;
  buffers = [];
  bufferMap = /* @__PURE__ */ new Map();
  normals;
  constructor(renderer, label = "") {
    super(renderer, label);
  }
  setAttribute(name, data) {
    this.createBuffer(data, name);
  }
  setPositions(positions) {
    this.numVertices = positions.length;
    this.positions = positions;
    this.createBuffer(positions, "aPos");
  }
  setNormals(normals) {
    this.createBuffer(normals, "aNormal");
    this.normals = normals;
  }
  setTangents(tangents) {
    this.createBuffer(tangents, "aTangent");
  }
  setColor0(colors) {
    this.createBuffer(colors, "aColor");
  }
  setUV0(uv0) {
    this.createBuffer(uv0, "aUV0");
  }
  setWeights(weights) {
    this.createBuffer(weights, "aWeights");
  }
  setJoints(data) {
    this.createBufferI(data, "aJoints");
  }
  createBufferI(data, name) {
    const buffer = this.device.createBuffer({
      size: data.byteLength,
      usage: GPUBufferUsage.VERTEX,
      mappedAtCreation: true
    });
    const dst = new Uint32Array(buffer.getMappedRange());
    dst.set(data);
    buffer.unmap();
    buffer.label = "vertexBuffer_" + this.label + "_" + name;
    this.buffers.push(buffer);
    this.bufferMap.set(name, buffer);
  }
  createBuffer(data, name) {
    let bufferOld = this.getBufferByName(name);
    if (bufferOld) {
      let i = this.buffers.indexOf(bufferOld);
      this.buffers.splice(i, 1);
      bufferOld.destroy();
    }
    const buffer = this.device.createBuffer({
      size: data.byteLength,
      usage: GPUBufferUsage.VERTEX,
      mappedAtCreation: true
    });
    const dst = new Float32Array(buffer.getMappedRange());
    dst.set(data);
    buffer.unmap();
    buffer.label = "vertexBuffer_" + this.label + "_" + name;
    this.buffers.push(buffer);
    this.bufferMap.set(name, buffer);
  }
  setIndices(indices) {
    if (this.indexBuffer) {
      this.indexBuffer.destroy();
    }
    this.indices = indices;
    this.indexFormat = IndexFormat.Uint16;
    this.hasIndices = true;
    this.numIndices = indices.length;
    let byteLength = Math.ceil(indices.byteLength / 4) * 4;
    this.indexBuffer = this.device.createBuffer({
      size: byteLength,
      usage: GPUBufferUsage.INDEX,
      mappedAtCreation: true
    });
    const dst = new Uint16Array(this.indexBuffer.getMappedRange());
    dst.set(indices);
    this.indexBuffer.unmap();
    this.indexBuffer.label = "indexBuffer_" + this.label;
  }
  setIndices32(indices) {
    if (this.indexBuffer) {
      this.indexBuffer.destroy();
    }
    this.indexFormat = IndexFormat.Uint32;
    this.hasIndices = true;
    this.numIndices = indices.length;
    this.indexBuffer = this.device.createBuffer({
      size: indices.byteLength,
      usage: GPUBufferUsage.INDEX,
      mappedAtCreation: true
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
  getBufferByName(name) {
    return this.bufferMap.get(name);
  }
};

// engine/lib/mesh/geometry/Quad.ts
var Quad = class extends Mesh {
  constructor(renderer) {
    super(renderer, "Quad");
    const positionData = new Float32Array([
      -1,
      -1,
      0,
      //0
      -1,
      1,
      0,
      //1
      1,
      1,
      0,
      //2
      1,
      -1,
      0
      //3
    ]);
    this.setPositions(positionData);
    const uvData = new Float32Array([
      0,
      1,
      //0
      0,
      0,
      //1
      1,
      0,
      //2
      1,
      1
      //3
    ]);
    this.setUV0(uvData);
    const indices = new Uint16Array([0, 2, 1, 2, 0, 3]);
    this.setIndices(indices);
  }
};

// engine/lib/blit/Blit.ts
var Blit = class {
  material;
  mesh;
  renderer;
  constructor(renderer, label, material) {
    this.renderer = renderer;
    this.material = material;
    this.mesh = new Quad(renderer);
  }
  draw(pass) {
    const passEncoder = pass.passEncoder;
    this.material.makePipeLine(pass);
    passEncoder.setPipeline(this.material.pipeLine);
    for (let i = 0; i < this.material.uniformGroups.length; i++) {
      let label = this.material.uniformGroups[i].label;
      let uniformGroup;
      uniformGroup = this.material.uniformGroups[i];
      passEncoder.setBindGroup(i, uniformGroup.bindGroup);
    }
    for (let attribute of this.material.attributes) {
      let buffer = this.mesh.getBufferByName(attribute.name);
      if (buffer) {
        passEncoder.setVertexBuffer(
          attribute.slot,
          buffer
        );
      }
    }
    passEncoder.setIndexBuffer(this.mesh.indexBuffer, this.mesh.indexFormat);
    passEncoder.drawIndexed(
      this.mesh.numIndices,
      1,
      0,
      0
    );
  }
};

// engine/passes/ScreenPass.ts
function makeTarget(renderer, name, format, sizeMultiplier = 1) {
  return new RenderTexture(renderer, name, {
    format,
    sizeMultiplier,
    scaleToCanvas: true,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING
  });
}
var ScreenPass = class extends RenderPass {
  material;
  blit;
  constructor(renderer, label, target, material, options = {}, timed = true) {
    super(renderer, label, timed);
    this.colorAttachments = [new ColorAttachment(target, options)];
    this.material = material;
    this.blit = new Blit(renderer, label, material);
  }
  draw() {
    this.blit.draw(this);
  }
};

// engine/passes/Textures.ts
var Textures = {
  LIGHT: "light",
  GCOLOR: "GColor",
  GNORMAL: "GNormal",
  GMATERIAL: "GMaterial",
  GDEPTH: "GDepth",
  SHADOW1: "Shadow1",
  SHADOW2: "Shadow2",
  SUNMAP: "sunMap",
  BOUNCE: "bounce",
  SKYCUBE: "skyCube",
  DIFFUSECUBE: "diffuseCube",
  LINEAR_DEPTH: "linearDepth",
  AO: "AO",
  AO_BLUR_H: "AOBlurH",
  AO_BLUR_V: "AOBlurV",
  GI_GLOW: "GIGlow",
  GI_SOURCE: "GISource",
  GI_RAW: "GIRaw",
  GI_SIDE: "GISide",
  GI: "GI",
  SSR: "SSR",
  BLOOM: "bloom",
  GRADING: "grading"
};
var Formats = {
  LIGHT: "rgba16float",
  GCOLOR: "rgba8unorm-srgb",
  GNORMAL: "rgb10a2unorm",
  GMATERIAL: "rgba8unorm",
  GDEPTH: "depth32float"
};

// engine/passes/AOPass.ts
var SCALE = 0.5;
var LinearDepthMaterial = class extends ScreenMaterial {
  inputs() {
    this.addDepth("gDepth", Textures.GDEPTH);
  }
  fragment() {
    return (
      /* wgsl */
      `
    let size = vec2f(textureDimensions(gDepth));
    return vec4f(min(getViewDistance(textureLoad(gDepth, vec2i(uv * size), 0)), 60000.0));`
    );
  }
};
var AOMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addUniform("settings", [2, 0, 0, 0]);
    this.addPicture("noise", DefaultTextures.getMagicNoise(this.renderer));
    this.addData("linearDepth", Textures.LINEAR_DEPTH);
    this.addData("gNormal", Textures.GNORMAL);
  }
  functions() {
    return (
      /* wgsl */
      `
const HALF_PI = 1.5707964;
fn viewPosition(uv : vec2f) -> vec3f
{
    let size = vec2i(textureDimensions(linearDepth));
    let d = textureLoad(linearDepth, clamp(vec2i(uv * vec2f(size)), vec2i(0), size - 1), 0).x;
    return vec3f((uv.x * 2.0 - 1.0) * d / camera.projectionMatrix[0][0], (1.0 - uv.y * 2.0) * d / camera.projectionMatrix[1][1], -d);
}
fn fastAcos(v : f32) -> f32
{
    let x = abs(v);
    let r = (-0.156583 * x + HALF_PI) * sqrt(max(0.0, 1.0 - x));
    return select(PI - r, r, v >= 0.0);
}`
    );
  }
  fragment() {
    return (
      /* wgsl */
      `
    let P = viewPosition(uv) * 0.998;
    if (-P.z > 250.0) { return vec4f(1.0); }
    let normalSize = vec2f(textureDimensions(gNormal));
    let packed = textureLoad(gNormal, vec2i(uv * normalSize), 0);
    if (packed.w < 0.2) { return vec4f(1.0); }
    let N = normalize((camera.viewMatrix * vec4f(packed.xyz * 2.0 - 1.0, 0.0)).xyz);
    let V = normalize(-P);

    let radius = uniforms.settings.x;
    let falloffRange = 0.615 * radius;
    let falloffFrom = radius * 0.385;
    let size = vec2f(textureDimensions(linearDepth));
    let index = textureLoad(noise, vec2i(pixel.xy) % 5, 0).xy;
    let turn = index.x;
    let shift = index.y;
    // Not wider than a tenth of the screen when something is right in front of the camera
    let spread = min(0.5 * radius * vec2f(camera.projectionMatrix[0][0], camera.projectionMatrix[1][1]) / -P.z, vec2f(0.1, 0.1 * size.x / size.y));

    const SLICES = 2.0;
    const STEPS = 4.0;
    var visibility = 0.0;
    for (var slice = 0.0; slice < SLICES; slice += 1.0) {
        let phi = PI / SLICES * (slice + turn);
        let omega = vec2f(cos(phi), sin(phi));
        let direction = vec3f(omega, 0.0);
        let ortho = direction - dot(direction, V) * V;
        let axis = normalize(cross(direction, V));
        let projected = N - axis * dot(N, axis);
        let len = max(length(projected), 1e-4);
        let cosN = saturate(dot(projected, V) / len);
        let n = sign(dot(ortho, projected)) * fastAcos(cosN);
        let low1 = cos(n + HALF_PI);
        let low2 = cos(n - HALF_PI);
        var h1 = low1;
        var h2 = low2;
        for (var t = 0.0; t < STEPS; t += 1.0) {
            var s = (t + fract(shift + (slice + t * STEPS) * 0.618034)) / STEPS;
            s *= s;
            let offset = max(s * length(spread * size), 1.4) / length(omega * spread * size) * vec2f(omega.x, -omega.y) * spread;
            let d1 = viewPosition(uv + offset) - P;
            let d2 = viewPosition(uv - offset) - P;
            let l1 = length(d1);
            let l2 = length(d2);
            h1 = max(h1, mix(low1, dot(d1 / l1, V), saturate((falloffFrom + falloffRange - l1) / falloffRange)));
            h2 = max(h2, mix(low2, dot(d2 / l2, V), saturate((falloffFrom + falloffRange - l2) / falloffRange)));
        }
        let a1 = fastAcos(h1);
        let a2 = -fastAcos(h2);
        visibility += len * ((cosN + 2.0 * a1 * sin(n) - cos(2.0 * a1 - n)) + (cosN + 2.0 * a2 * sin(n) - cos(2.0 * a2 - n))) / 4.0;
    }
    return vec4f(mix(saturate(visibility / SLICES), 1.0, smoothstep(150.0, 250.0, -P.z)));`
    );
  }
};
var AOBlurMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addUniform("direction", [1, 0, 0, 0]);
    this.addData("linearDepth", Textures.LINEAR_DEPTH);
  }
  fragment() {
    return (
      /* wgsl */
      `
    let at = vec2i(pixel.xy);
    let size = vec2i(textureDimensions(source));
    let step = vec2i(uniforms.direction.xy);
    let depth = textureLoad(linearDepth, at, 0).x;
    var sum = 0.0;
    var weight = 0.0;
    for (var i = -2; i <= 2; i++) {
        let p = clamp(at + step * i, vec2i(0), size - 1);
        let w = saturate(1.0 - abs(textureLoad(linearDepth, p, 0).x - depth) / (depth * 0.02 + 0.05)) + 0.001;
        sum += textureLoad(source, p, 0).x * w;
        weight += w;
    }
    return vec4f(sum / weight);`
    );
  }
};
var AOPass = class {
  enabled = true;
  passes;
  clear;
  constructor(renderer, camera) {
    const depth = makeTarget(renderer, Textures.LINEAR_DEPTH, "r32float", SCALE);
    const [raw, h, v] = [Textures.AO, Textures.AO_BLUR_H, Textures.AO_BLUR_V].map((name) => makeTarget(renderer, name, "r8unorm", SCALE));
    const blur = (label, source, target, direction) => {
      const material = new AOBlurMaterial(renderer, label);
      material.defaultUniformGroup.addTexture("source", source, { sampleType: "unfilterable-float" });
      material.setUniform("direction", direction);
      return new ScreenPass(renderer, label, target, material);
    };
    this.passes = [
      new ScreenPass(renderer, "linearDepth", depth, new LinearDepthMaterial(renderer, "linearDepth").useCamera(camera)),
      new ScreenPass(renderer, "ao", raw, new AOMaterial(renderer, "ao").useCamera(camera)),
      blur("aoBlurH", raw, h, [1, 0, 0, 0]),
      blur("aoBlurV", h, v, [0, 1, 0, 0])
    ];
    this.clear = new ScreenPass(renderer, "aoOff", v, new WhiteMaterial(renderer, "white"));
  }
  add() {
    if (this.enabled) for (const pass of this.passes) pass.add();
    else this.clear.add();
  }
};
var WhiteMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addUniform("unused", [0, 0, 0, 0]);
  }
  fragment() {
    return "return vec4f(1.0);";
  }
};

// engine/passes/BloomPass.ts
var LEVELS = 6;
var PreBloomMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addUniform("settings", [1, 2, 0.3, 0]);
    this.uniforms.addUniform("exposure", [1, 1, 1, 1]);
    this.addPicture("light", Textures.LIGHT);
    this.uniforms.addSampler("mySampler");
  }
  fragment() {
    return (
      /* wgsl */
      `
    let texel = 0.5 / vec2f(textureDimensions(light));
    var c = vec3f(0.0);
    for (var i = 0; i < 4; i++) {
        let q = vec2f(f32(i & 1) * 2.0 - 1.0, f32(i >> 1) * 2.0 - 1.0);
        // One hot pixel must not flicker
        let v = max(textureSampleLevel(light, mySampler, uv + q * texel * 2.0, 0.0).rgb, vec3f(0.0)) * uniforms.exposure.rgb;
        c += v * min(1.0, 8.0 / max(max(v.r, v.g), max(v.b, 1e-3)));
    }
    c *= 0.25;
    let luma = dot(c, vec3f(0.2126, 0.7152, 0.0722));
    return vec4f(c * smoothstep(uniforms.settings.y, uniforms.settings.y + uniforms.settings.z, luma), 1.0);`
    );
  }
};
var KawaseDownMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addSampler("mySampler");
  }
  functions() {
    return (
      /* wgsl */
      `
fn sample_input_13_tap(uv: vec2<f32>) -> vec3<f32> {

    let a = textureSample(inputTexture, mySampler, uv, vec2<i32>(-2, 2)).rgb;
    let b = textureSample(inputTexture, mySampler, uv, vec2<i32>(0, 2)).rgb;
    let c = textureSample(inputTexture, mySampler, uv, vec2<i32>(2, 2)).rgb;
    let d = textureSample(inputTexture, mySampler, uv, vec2<i32>(-2, 0)).rgb;
    let e = textureSample(inputTexture, mySampler, uv).rgb;
    let f = textureSample(inputTexture, mySampler, uv, vec2<i32>(2, 0)).rgb;
    let g = textureSample(inputTexture, mySampler, uv, vec2<i32>(-2, -2)).rgb;
    let h = textureSample(inputTexture, mySampler, uv, vec2<i32>(0, -2)).rgb;
    let i = textureSample(inputTexture, mySampler, uv, vec2<i32>(2, -2)).rgb;
    let j = textureSample(inputTexture, mySampler, uv, vec2<i32>(-1, 1)).rgb;
    let k = textureSample(inputTexture, mySampler, uv, vec2<i32>(1, 1)).rgb;
    let l = textureSample(inputTexture, mySampler, uv, vec2<i32>(-1, -1)).rgb;
    let m = textureSample(inputTexture, mySampler, uv, vec2<i32>(1, -1)).rgb;


    var sample = (a + c + g + i) * 0.03125;
    sample += (b + d + f + h) * 0.0625;
    sample += (e + j + k + l + m) * 0.125;
    return sample;
    }
`
    );
  }
  fragment() {
    return "return vec4f(sample_input_13_tap(uv), 0.0);";
  }
};
var KawaseUpMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addSampler("mySampler");
    const one = { srcFactor: "one", dstFactor: "one", operation: "add" };
    this.blendModes = [{ color: one, alpha: one }];
  }
  functions() {
    return (
      /* wgsl */
      `
fn sample_input_3x3_tent(uv: vec2<f32>) -> vec3<f32> {
    let frag_size = 0.5 / vec2<f32>(textureDimensions(inputTexture));
    let x = frag_size.x;
    let y = frag_size.y;

    let a = textureSample(inputTexture, mySampler, vec2<f32>(uv.x - x, uv.y + y)).rgb;
    let b = textureSample(inputTexture, mySampler, vec2<f32>(uv.x, uv.y + y)).rgb;
    let c = textureSample(inputTexture,mySampler, vec2<f32>(uv.x + x, uv.y + y)).rgb;

    let d = textureSample(inputTexture, mySampler, vec2<f32>(uv.x - x, uv.y)).rgb;
    let e = textureSample(inputTexture, mySampler, vec2<f32>(uv.x, uv.y)).rgb;
    let f = textureSample(inputTexture, mySampler, vec2<f32>(uv.x + x, uv.y)).rgb;

    let g = textureSample(inputTexture, mySampler, vec2<f32>(uv.x - x, uv.y - y)).rgb;
    let h = textureSample(inputTexture, mySampler, vec2<f32>(uv.x, uv.y - y)).rgb;
    let i = textureSample(inputTexture, mySampler, vec2<f32>(uv.x + x, uv.y - y)).rgb;

    var sample = e * 0.25;
    sample += (b + d + f + h) * 0.125;
    sample += (a + c + g + i) * 0.0625;

    return sample;
}
`
    );
  }
  fragment() {
    return "return vec4f(sample_input_3x3_tent(uv), 0.0);";
  }
};
var BloomPass = class {
  material;
  passes = [];
  constructor(renderer) {
    const targets = [];
    for (let i = 0; i < LEVELS; i++) targets.push(makeTarget(renderer, i ? Textures.BLOOM + i : Textures.BLOOM, "rg11b10ufloat", 0.5 / 2 ** i));
    this.material = new PreBloomMaterial(renderer, "preBloom");
    this.passes.push(new ScreenPass(renderer, "preBloom", targets[0], this.material));
    const step = (material, from, to, add) => {
      material.defaultUniformGroup.addTexture("inputTexture", from);
      this.passes.push(new ScreenPass(renderer, add ? "bloomUp" : "bloomDown", to, material, add ? { loadOp: "load" } : {}, false));
    };
    for (let i = 1; i < LEVELS; i++) step(new KawaseDownMaterial(renderer, "kawaseDown"), targets[i - 1], targets[i], false);
    for (let i = LEVELS - 1; i > 0; i--) step(new KawaseUpMaterial(renderer, "kawaseUp"), targets[i], targets[i - 1], true);
  }
  add() {
    for (const pass of this.passes) pass.add();
  }
};

// engine/passes/Camera.ts
var M = 16;
var Camera = class extends UniformGroup {
  constructor(renderer) {
    super(renderer, "camera");
    for (const name of ["viewMatrix", "projectionMatrix", "viewProjectionMatrix", "inverseViewProjectionMatrix", "inverseProjectionMatrix"]) {
      this.addUniform(name, new Float32Array(M));
    }
    this.addUniform("worldPosition", new Float32Array(4));
  }
  set(view) {
    for (const name in view) this.setUniform(name, view[name]);
  }
};

// engine/passes/EdgeMaterial.ts
var EdgeMaterial = class extends ScreenMaterial {
  inputs() {
    this.addPicture("picture", Textures.GRADING);
    this.uniforms.addSampler("mySampler");
  }
  functions() {
    return (
      /* wgsl */
      `
fn at(uv : vec2f) -> vec4f { return textureSampleLevel(picture, mySampler, uv, 0.0); }
`
    );
  }
  fragment() {
    return (
      /* wgsl */
      `
    let texel = 1.0 / vec2f(textureDimensions(picture));
    let middle = at(uv);
    let nw = at(uv + vec2f(-0.75, -0.75) * texel).a;
    let ne = at(uv + vec2f(0.75, -0.75) * texel).a;
    let sw = at(uv + vec2f(-0.75, 0.75) * texel).a;
    let se = at(uv + vec2f(0.75, 0.75) * texel).a;
    let low = min(middle.a, min(min(nw, ne), min(sw, se)));
    let high = max(middle.a, max(max(nw, ne), max(sw, se)));
    if (high - low < max(0.03, high * 0.1)) { return vec4f(middle.rgb, 1.0); }
    var way = vec2f(-((nw + ne) - (sw + se)), (nw + sw) - (ne + se));
    let least = max((nw + ne + sw + se) * 0.03125, 0.0078125);
    way = clamp(way / (min(abs(way.x), abs(way.y)) + least), vec2f(-8.0), vec2f(8.0)) * texel;
    let near = 0.5 * (at(uv + way * (1.0 / 3.0 - 0.5)) + at(uv + way * (2.0 / 3.0 - 0.5)));
    let wide = near * 0.5 + 0.25 * (at(uv - way * 0.5) + at(uv + way * 0.5));
    return vec4f(select(wide.rgb, near.rgb, wide.a < low || wide.a > high), 1.0);`
    );
  }
};

// engine/passes/SceneRenderer.ts
var DrawList = class {
  items = [];
  length = 0;
  clear() {
    this.length = 0;
  }
  add(item) {
    this.items[this.length++] = item;
  }
};
var SceneRenderer = class _SceneRenderer {
  static draws = 0;
  static draw(pass, list, view = 0) {
    const encoder = pass.passEncoder, bound = [null, null, null, null], buffers = [];
    let pipeline = null, index = null;
    _SceneRenderer.draws += list.length;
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
};

// engine/passes/EnvironmentPass.ts
var SIZE = 128;
var MIPS = 6;
var faceDirection = (
  /* wgsl */
  `
fn faceDirection(uv : vec2f, face : f32) -> vec3f
{
    let p = uv * 2.0 - 1.0;
    switch (i32(face)) {
        case 0: { return normalize(vec3f(1.0, -p.y, -p.x)); }
        case 1: { return normalize(vec3f(-1.0, -p.y, p.x)); }
        case 2: { return normalize(vec3f(p.x, 1.0, p.y)); }
        case 3: { return normalize(vec3f(p.x, -1.0, -p.y)); }
        case 4: { return normalize(vec3f(p.x, -p.y, 1.0)); }
        default: { return normalize(vec3f(-p.x, -p.y, -1.0)); }
    }
}
fn radicalInverse(i : u32) -> f32 { return f32(reverseBits(i)) * 2.3283064365386963e-10; }
fn around(N : vec3f, local : vec3f) -> vec3f
{
    let up = select(vec3f(0.0, 1.0, 0.0), vec3f(1.0, 0.0, 0.0), abs(N.y) > 0.99);
    let u = normalize(cross(up, N));
    return u * local.x + cross(N, u) * local.y + N * local.z;
}
`
);
var FilterMaterial = class extends ScreenMaterial {
  diffuse = false;
  inputs() {
    this.uniforms.addUniform("settings", new Float32Array(4));
    this.uniforms.addSampler("mySampler");
  }
  functions() {
    return faceDirection;
  }
  fragment() {
    return (
      /* wgsl */
      `
    let N = faceDirection(uv, uniforms.settings.x);
    var sum = vec3f(0.0);
    var weight = 0.0;
    const COUNT = ${this.diffuse ? 96 : 32}u;
    for (var i = 0u; i < COUNT; i++) {
        let a = (f32(i) + 0.5) / f32(COUNT);
        let phi = 2.0 * PI * radicalInverse(i);
        ${this.diffuse ? "let c = sqrt(1.0 - a); let w = 1.0;" : "let s2 = uniforms.settings.y * uniforms.settings.y; let c = sqrt((1.0 - a) / (1.0 + (s2 * s2 - 1.0) * a)); let w = c;"}
        let s = sqrt(max(0.0, 1.0 - c * c));
        ${this.diffuse ? "let L = around(N, vec3f(cos(phi) * s, sin(phi) * s, c));" : "let H = around(N, vec3f(cos(phi) * s, sin(phi) * s, c)); let L = reflect(-N, H);"}
        sum += textureSampleLevel(source, mySampler, L, 0.0).rgb * w;
        weight += w;
    }
    return vec4f(sum / weight, 1.0);`
    );
  }
};
var SkyFacePass = class extends RenderPass {
  list;
  face;
  constructor(renderer, cube, face, list) {
    super(renderer, "skyFace" + face);
    this.face = face;
    this.list = list;
    this.colorAttachments = [new ColorAttachment(cube, { baseArrayLayer: face })];
  }
  draw() {
    SceneRenderer.draw(this, this.list, this.face);
  }
};
var EnvironmentPass = class {
  list = new DrawList();
  dirty = true;
  passes = [];
  constructor(renderer) {
    const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING, format = Formats.LIGHT;
    const cube = new RenderTexture(renderer, Textures.SKYCUBE, { width: SIZE, height: SIZE, depthOrArrayLayers: 6, mipLevelCount: MIPS, format, usage });
    const diffuse = new RenderTexture(renderer, Textures.DIFFUSECUBE, { width: 16, height: 16, depthOrArrayLayers: 6, format, usage });
    for (let face = 0; face < 6; face++) this.passes.push(new SkyFacePass(renderer, cube, face, this.list));
    for (let level = 1; level < MIPS; level++) this.filter(renderer, cube, level, cube, level - 1, level / (MIPS - 1), false);
    this.filter(renderer, diffuse, 0, cube, 3, 1, true);
  }
  filter(renderer, target, level, source, from, roughness, diffuse) {
    for (let face = 0; face < 6; face++) {
      const material = new FilterMaterial(renderer, "filter");
      material.diffuse = diffuse;
      material.defaultUniformGroup.addTexture("source", source, { dimension: "cube", mip: from, mips: 1 });
      material.setUniform("settings", [face, roughness, 0, 0]);
      this.passes.push(new ScreenPass(renderer, "filter", target, material, { baseArrayLayer: face, baseMipLevel: level }, false));
    }
  }
  add() {
    if (!this.dirty || !this.list.length) return;
    this.dirty = false;
    for (const pass of this.passes) pass.add();
  }
};

// engine/lib/textures/DepthStencilAttachment.ts
var DepthStencilAttachmentOptionsDefault = {
  depthClearValue: 0,
  depthLoadOp: LoadOp.Clear,
  depthStoreOp: StoreOp.Store,
  depthReadOnly: false,
  stencilClearValue: 0,
  stencilLoadOp: LoadOp.Clear,
  stencilStoreOp: StoreOp.Store,
  stencilReadOnly: false,
  baseArrayLayer: 0,
  arrayLayerCount: 1
};
var DepthStencilAttachment = class {
  options;
  renderTexture;
  version = -1;
  constructor(renderTexture, options = DepthStencilAttachmentOptionsDefault) {
    this.renderTexture = renderTexture;
    this.options = { ...DepthStencilAttachmentOptionsDefault, ...options };
  }
  getAttachment() {
    this.version = this.renderTexture.version;
    if (this.options.depthReadOnly) {
      return {
        view: this.renderTexture.getView({ baseArrayLayer: this.options.baseArrayLayer, arrayLayerCount: this.options.arrayLayerCount }),
        depthReadOnly: this.options.depthReadOnly
      };
    }
    return {
      view: this.renderTexture.getView({ baseArrayLayer: this.options.baseArrayLayer, arrayLayerCount: this.options.arrayLayerCount }),
      depthClearValue: this.options.depthClearValue,
      depthLoadOp: this.options.depthLoadOp,
      depthStoreOp: this.options.depthStoreOp,
      depthReadOnly: this.options.depthReadOnly
    };
  }
  isDirty() {
    return this.renderTexture.version != this.version;
  }
};

// engine/passes/GBufferPass.ts
var GBufferPass = class extends RenderPass {
  solid = new DrawList();
  decals = new DrawList();
  sky = new DrawList();
  constructor(renderer) {
    super(renderer, "gBuffer", true);
    this.colorAttachments = [Textures.LIGHT, Textures.GCOLOR, Textures.GNORMAL, Textures.GMATERIAL].map((name, i) => new ColorAttachment(makeTarget(renderer, name, [Formats.LIGHT, Formats.GCOLOR, Formats.GNORMAL, Formats.GMATERIAL][i])));
    this.depthStencilAttachment = new DepthStencilAttachment(makeTarget(renderer, Textures.GDEPTH, Formats.GDEPTH));
  }
  draw() {
    SceneRenderer.draw(this, this.solid);
    SceneRenderer.draw(this, this.decals);
    SceneRenderer.draw(this, this.sky);
  }
};

// engine/passes/shading.ts
var readSurface = (
  /* wgsl */
  `
struct Surface { P : vec3f, N : vec3f, V : vec3f, albedo : vec3f, F0 : vec3f, F90 : f32, roughness : f32, coat : f32, ao : f32, kind : f32 }

fn readSurface(at : vec2i, uv : vec2f) -> Surface
{
    var s : Surface;
    let color = textureLoad(gColor, at, 0);
    let normal = textureLoad(gNormal, at, 0);
    let material = textureLoad(gMaterial, at, 0);
    s.P = getWorldFromUVDepth(uv, max(textureLoad(gDepth, at, 0), 1e-9));
    s.N = normalize(normal.xyz * 2.0 - 1.0 + vec3f(0.0, 1e-5, 0.0));
    s.V = normalize(camera.worldPosition.xyz - s.P);
    let base = color.rgb;
    s.albedo = base * (1.0 - material.y);
    // material.w: how strongly it shines, for what is not metal
    s.F0 = mix(vec3f(0.04) * material.w, base, material.y);
    s.F90 = mix(material.w, 1.0, material.y);
    s.roughness = max(material.x, 0.045);
    s.coat = material.z;
    s.ao = color.a;
    s.kind = normal.w;
    return s;
}
`
);
var brdf = (
  /* wgsl */
  `
fn specular(N : vec3f, V : vec3f, L : vec3f, F0 : vec3f, F90 : f32, roughness : f32) -> vec3f
{
    let H = normalize(V + L);
    let a = roughness * roughness;
    let a2 = a * a;
    let NoL = saturate(dot(N, L));
    let NoV = saturate(dot(N, V)) + 1e-4;
    let NoH = saturate(dot(N, H));
    let d = NoH * NoH * (a2 - 1.0) + 1.0;
    let D = a2 / (PI * d * d);
    let G = 0.5 / max(NoL * sqrt(a2 + (1.0 - a2) * NoV * NoV) + NoV * sqrt(a2 + (1.0 - a2) * NoL * NoL), 1e-5);
    let F = F0 + (F90 - F0) * pow(1.0 - saturate(dot(V, H)), 5.0);
    return min(F * D * G, vec3f(200.0));
}

// Light from one direction, before its colour
fn lightSurface(s : Surface, L : vec3f) -> vec3f
{
    let NoL = saturate(dot(s.N, L));
    if (NoL <= 0.0) { return vec3f(0.0); }
    var c = s.albedo / PI + specular(s.N, s.V, L, s.F0, s.F90, s.roughness);
    if (s.coat > 0.02) {
        let shine = s.coat * (0.04 + 0.96 * pow(1.0 - saturate(dot(s.N, s.V)), 5.0));
        c = c * (1.0 - shine) + specular(s.N, s.V, L, vec3f(0.04), 1.0, 0.08) * s.coat;
    }
    return c * NoL;
}

// How much of an even surrounding a surface mirrors
fn mirrored(F0 : vec3f, F90 : f32, roughness : f32, NoV : f32) -> vec3f
{
    let r = roughness * vec4f(-1.0, -0.0275, -0.572, 0.022) + vec4f(1.0, 0.0425, 1.04, -0.04);
    let a = min(r.x * r.x, exp2(-9.28 * NoV)) * r.x + r.y;
    let once = F0 * (a * -1.04 + r.z) + F90 * (a * 1.04 + r.w);
    // What bounces more than once between the bumps
    let lost = 1.0 - (r.z + r.w);
    let average = F0 + (1.0 - F0) * 0.047619;
    return once * (1.0 + average * lost / (1.0 - average * lost));
}

// Bright surfaces light their own corners (as three.js does it)
fn bouncedAO(ao : f32, color : vec3f) -> vec3f
{
    let a = color * 2.0404 - 0.3324;
    let b = color * -4.7951 + 0.6417;
    let c = color * 2.7552 + 0.6903;
    return max(((ao * a + b) * ao + c) * ao, vec3f(ao));
}

fn specularAO(NoV : f32, ao : f32, roughness : f32) -> f32
{
    return saturate(pow(NoV + ao, exp2(-16.0 * roughness - 1.0)) - 1.0 + ao);
}
`
);

// engine/passes/GIPass.ts
var SCALE2 = 0.5;
var SmallMaterial = class extends ScreenMaterial {
  inputs() {
    this.addPicture("light", Textures.LIGHT);
    this.addData("gNormal", Textures.GNORMAL);
    this.uniforms.addSampler("mySampler");
  }
  functions() {
    return (
      /* wgsl */
      `
fn small(uv : vec2f, hottest : f32) -> vec3f
{
    let size = vec2f(textureDimensions(light));
    var sum = vec3f(0.0);
    for (var i = 0; i < 4; i++) {
        let q = uv + (vec2f(f32(i & 1), f32(i >> 1)) * 2.0 - 1.0) / size;
        if (textureLoad(gNormal, vec2i(q * size), 0).w < 0.2) { continue; }
        let c = max(textureSampleLevel(light, mySampler, q, 0.0).rgb, vec3f(0.0));
        sum += c * min(1.0, hottest / max(max(c.r, c.g), max(c.b, 1e-3)));
    }
    return sum * 0.25;
}`
    );
  }
  fragment() {
    return "return vec4f(small(uv, 4.0), 1.0);";
  }
};
var GISourceMaterial = class extends SmallMaterial {
  inputs() {
    super.inputs();
    this.uniforms.addUniform("boost", [2, 28, 3, 0]);
    this.addPicture("glow", Textures.GI_GLOW);
  }
  fragment() {
    return "return vec4f(small(uv, uniforms.boost.z) * uniforms.boost.x + textureSampleLevel(glow, mySampler, uv, 0.0).rgb * uniforms.boost.y, 1.0);";
  }
};
var GIMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addUniform("settings", [40, 2, 12, 0]);
    this.uniforms.addUniform("range", [90, 150, 0.6, 0]);
    this.addData("linearDepth", Textures.LINEAR_DEPTH);
    this.addData("gNormal", Textures.GNORMAL);
    this.addPicture("giSource", Textures.GI_SOURCE);
    this.uniforms.addSampler("mySampler");
  }
  functions() {
    return (
      /* wgsl */
      `
const HALF_PI = 1.5707964;
fn viewPosition(uv : vec2f) -> vec3f
{
    let size = vec2i(textureDimensions(linearDepth));
    let d = textureLoad(linearDepth, clamp(vec2i(uv * vec2f(size)), vec2i(0), size - 1), 0).x;
    return vec3f((uv.x * 2.0 - 1.0) * d / camera.projectionMatrix[0][0], (1.0 - uv.y * 2.0) * d / camera.projectionMatrix[1][1], -d);
}
// The bits from one share of the half circle to another
fn sectors(from1 : f32, to1 : f32) -> u32
{
    let a = u32(round(saturate(from1) * 32.0));
    let count = u32(round(saturate(to1) * 32.0)) - a;
    if (count == 0u || a > 31u) { return 0u; }
    return select((1u << count) - 1u, 0xffffffffu, count > 31u) << a;
}`
    );
  }
  fragment() {
    return (
      /* wgsl */
      `
    let P = viewPosition(uv) * 0.998;
    let far = -P.z;
    if (far > uniforms.range.y) { return vec4f(0.0); }
    let normalSize = vec2f(textureDimensions(gNormal));
    let packed = textureLoad(gNormal, vec2i(uv * normalSize), 0);
    if (packed.w < 0.5) { return vec4f(0.0); }
    let toView = mat3x3f(camera.viewMatrix[0].xyz, camera.viewMatrix[1].xyz, camera.viewMatrix[2].xyz);
    let N = normalize(toView * (packed.xyz * 2.0 - 1.0));
    let V = normalize(-P);

    // Each pixel of a square of 5 has another direction and start, the blur puts them together
    let cell = vec2i(pixel.xy) % 5;
    let a = f32((cell.x + 2 * cell.y) % 5);
    let b = f32((cell.x + 3 * cell.y) % 5);
    let turn = (a * 5.0 + b + 0.5) / 25.0;
    let shift = (b * 5.0 + a + 0.5) / 25.0;

    let size = vec2f(textureDimensions(linearDepth));
    let reach = clamp(uniforms.settings.x * camera.projectionMatrix[1][1] * 0.5 * size.y / far, 12.0, 0.45 * size.y);
    let slices = uniforms.settings.y;
    let steps = uniforms.settings.z;
    let thick = uniforms.range.z + far * 0.01;
    var sum = vec3f(0.0);
    for (var slice = 0.0; slice < slices; slice += 1.0) {
        let phi = PI / slices * (slice + turn);
        let omega = vec2f(cos(phi), sin(phi));
        let direction = vec3f(omega, 0.0);
        let ortho = normalize(direction - dot(direction, V) * V);
        let axis = normalize(cross(direction, V));
        let projected = N - axis * dot(N, axis);
        let n = sign(dot(ortho, projected)) * acos(clamp(dot(normalize(projected), V), -1.0, 1.0));
        var taken = 0u;
        for (var side = -1.0; side < 2.0; side += 2.0) {
            for (var t = 0.0; t < steps; t += 1.0) {
                let s = (t + shift) / steps;
                let q = uv + side * vec2f(omega.x, -omega.y) * (s * s * reach + 1.5) / size;
                if (any(q <= vec2f(0.0)) || any(q >= vec2f(1.0))) { break; }
                let S = viewPosition(q);
                if (S.z < -50000.0) { continue; }
                let to = S - P;
                let l = normalize(to);
                let front = side * acos(clamp(dot(l, V), -1.0, 1.0));
                let back = side * acos(clamp(dot(normalize(to - V * thick), V), -1.0, 1.0));
                let from1 = (min(front, back) - n) / PI + 0.5;
                let to1 = (max(front, back) - n) / PI + 0.5;
                let bits = sectors(from1, to1);
                let fresh = countOneBits(bits & ~taken);
                taken |= bits;
                if (fresh == 0u) { continue; }
                let facing = dot(normalize(textureLoad(gNormal, vec2i(q * normalSize), 0).xyz * 2.0 - 1.0), l * toView);
                let weight = f32(fresh) * saturate(dot(N, l)) * abs(sin(front)) * smoothstep(0.1, -0.15, facing);
                if (weight <= 0.0) { continue; }
                sum += textureSampleLevel(giSource, mySampler, q, 0.0).rgb * weight;
            }
        }
    }
    // Per direction PI / slices, per bit PI / 32
    return vec4f(sum * (PI * PI / 32.0) / slices * smoothstep(uniforms.range.y, uniforms.range.x, far), 1.0);`
    );
  }
};
var GIBlurMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addUniform("direction", [1, 0, 0, 0]);
    this.addData("linearDepth", Textures.LINEAR_DEPTH);
    this.addData("gNormal", Textures.GNORMAL);
  }
  functions() {
    return (
      /* wgsl */
      `
fn normalOf(at : vec2i, scale : vec2f) -> vec3f { return textureLoad(gNormal, vec2i((vec2f(at) + 0.5) * scale), 0).xyz * 2.0 - 1.0; }`
    );
  }
  fragment() {
    return (
      /* wgsl */
      `
    let at = vec2i(pixel.xy);
    let size = vec2i(textureDimensions(source));
    let scale = vec2f(textureDimensions(gNormal)) / vec2f(size);
    let step = vec2i(uniforms.direction.xy);
    let depth = textureLoad(linearDepth, at, 0).x;
    let N = normalOf(at, scale);
    var sum = vec3f(0.0);
    var weight = 0.0;
    for (var i = -2; i <= 2; i++) {
        let p = clamp(at + step * i, vec2i(0), size - 1);
        let w = saturate(1.0 - abs(textureLoad(linearDepth, p, 0).x - depth) / (depth * 0.03 * uniforms.direction.z + 0.08)) * saturate(dot(normalOf(p, scale), N) * 2.0 - 0.8) + 0.0001;
        sum += textureLoad(source, p, 0).rgb * w;
        weight += w;
    }
    return vec4f(sum / weight, 1.0);`
    );
  }
};
var GIAddMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addUniform("look", [1, 0, 0.03, 0]);
    this.addData("gColor", Textures.GCOLOR);
    this.addData("gNormal", Textures.GNORMAL);
    this.addData("gMaterial", Textures.GMATERIAL);
    this.addDepth("gDepth", Textures.GDEPTH);
    this.addData("linearDepth", Textures.LINEAR_DEPTH);
    this.addData("gi", Textures.GI);
    this.blendModes = [{
      color: { srcFactor: "one", dstFactor: "src-alpha", operation: "add" },
      alpha: { srcFactor: "zero", dstFactor: "one", operation: "add" }
    }];
  }
  functions() {
    return readSurface;
  }
  fragment() {
    return (
      /* wgsl */
      `
    let at = vec2i(pixel.xy);
    if (textureLoad(gNormal, at, 0).w < 0.5) { return vec4f(0.0, 0.0, 0.0, 1.0 - uniforms.look.y); }
    let depth = getViewDistance(textureLoad(gDepth, at, 0));
    if (depth > 150.0) { return vec4f(0.0, 0.0, 0.0, 1.0 - uniforms.look.y); }
    let s = readSurface(at, uv);
    let size = vec2i(textureDimensions(gi));
    let full = vec2f(textureDimensions(gNormal));
    let place = uv * vec2f(size) - 0.5;
    let base = vec2i(floor(place));
    let part = fract(place);
    var sum = vec3f(0.0);
    var weight = 0.0;
    for (var i = 0; i < 4; i++) {
        let o = vec2i(i & 1, i >> 1);
        let p = clamp(base + o, vec2i(0), size - 1);
        let b = mix(1.0 - part, part, vec2f(o));
        var w = (b.x * b.y + 0.01) / (abs(textureLoad(linearDepth, p, 0).x - depth) / depth * 50.0 + 0.05);
        w *= saturate(dot(normalize(textureLoad(gNormal, vec2i((vec2f(p) + 0.5) / vec2f(size) * full), 0).xyz * 2.0 - 1.0), s.N) * 2.0 - 0.8) + 0.02;
        sum += textureLoad(gi, p, 0).rgb * w;
        weight += w;
    }
    // Dark asphalt too takes some of a coloured light, or the street would stay black under all that neon
    return vec4f((s.albedo + uniforms.look.z) / PI * (sum / weight) * mix(1.0, s.ao, 0.7) * uniforms.look.x, 1.0 - uniforms.look.y);`
    );
  }
};
var GIPass = class {
  enabled = true;
  material;
  look;
  source;
  passes;
  glow;
  gather;
  constructor(renderer, camera) {
    const format = "rgba16float", target = (name, scale = SCALE2) => makeTarget(renderer, name, format, scale);
    const glow = target(Textures.GI_GLOW, SCALE2 / 2), source = target(Textures.GI_SOURCE, SCALE2 / 2), raw = target(Textures.GI_RAW), side = target(Textures.GI_SIDE), done = target(Textures.GI);
    const blur = (label, from, to, direction) => {
      const material = new GIBlurMaterial(renderer, label);
      material.defaultUniformGroup.addTexture("source", from, { sampleType: "unfilterable-float" });
      material.setUniform("direction", direction);
      return new ScreenPass(renderer, label, to, material);
    };
    this.material = new GIMaterial(renderer, "gi").useCamera(camera);
    this.look = new GIAddMaterial(renderer, "giAdd").useCamera(camera);
    this.glow = new ScreenPass(renderer, "giGlow", glow, new SmallMaterial(renderer, "giGlow"));
    this.source = new GISourceMaterial(renderer, "giSource");
    this.gather = new ScreenPass(renderer, "giSource", source, this.source);
    this.passes = [
      new ScreenPass(renderer, "gi", raw, this.material),
      blur("giBlurH", raw, side, [1, 0, 1, 0]),
      blur("giBlurV", side, done, [0, 1, 1, 0]),
      blur("giWideH", done, side, [2, 0, 2, 0]),
      blur("giWideV", side, done, [0, 2, 2, 0]),
      blur("giWidestH", done, side, [4, 0, 3, 0]),
      blur("giWidestV", side, done, [0, 4, 3, 0]),
      new ScreenPass(renderer, "giAdd", renderer.getTexture(Textures.LIGHT), this.look, { loadOp: "load" })
    ];
  }
  // Right after the scene, while the picture has only what gives light itself
  addGlow() {
    if (this.enabled) this.glow.add();
  }
  // After the lamps and before the sun: what the sun throws back is worked out ahead, here it would count twice
  addSource() {
    if (this.enabled) this.gather.add();
  }
  add() {
    if (this.enabled) for (const pass of this.passes) pass.add();
  }
};

// engine/passes/GradingMaterial.ts
var BLUR_TAPS = 10;
var SHAFT_TAPS = 24;
var GradingMaterial = class extends ScreenMaterial {
  inputs() {
    for (const name of [
      "look",
      // exposure, contrast, saturation, bloom
      "balance",
      "blur",
      // where the street runs to, the player's vehicle
      "speed",
      // blur, radius kept sharp, speed lines, seconds
      "sun",
      // place on screen, strength of the shafts
      "sunColor",
      // and the depth from where on the driver's own car stays sharp, 0 for none
      "heat"
      // how far hot air bends the light, in screens, and the height of the horizon on screen
    ]) this.uniforms.addUniform(name, name === "heat" ? [0, 0, 0, 0] : [1, 1, 1, 0]);
    this.addPicture("light", Textures.LIGHT);
    this.addPicture("bloom", Textures.BLOOM);
    this.addDepth("gDepth", Textures.GDEPTH);
    this.uniforms.addSampler("mySampler");
  }
  functions() {
    return (
      /* wgsl */
      `
const m1 = mat3x3f(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777);
const m2 = mat3x3f(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
fn acesTonemap(color : vec3f) -> vec3f
{
    let v = m1 * (color / 0.6);
    let a = v * (v + 0.0245786) - 0.000090537;
    let b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return saturate(m2 * (a / b));
}
fn toSRGB(c : vec3f) -> vec3f { return select(1.055 * pow(c, vec3f(1.0 / 2.4)) - 0.055, c * 12.92, c <= vec3f(0.0031308)); }
fn luminance(c : vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }
fn hash(n : f32) -> f32 { return fract(sin(n * 127.1) * 43758.5453); }
fn sceneAt(uv : vec2f) -> vec3f { return max(textureSampleLevel(light, mySampler, uv, 0.0).rgb, vec3f(0.0)); }

// Air that trembles over hot ground, only on what is far away
fn throughHeat(uv : vec2f) -> vec2f
{
    let size = vec2f(textureDimensions(gDepth));
    let up = uniforms.heat.y - uv.y;
    let near = exp(-abs(up) * select(26.0, 60.0, up > 0.0));
    let t = uniforms.speed.w;
    let wave = sin(uv.y * 410.0 + t * 7.3 + sin(uv.x * 37.0 + t * 1.7) * 2.2) + sin(uv.y * 233.0 - uv.x * 71.0 + t * 4.9) * 0.7;
    let to = uv + vec2f(wave, wave * 0.45) * uniforms.heat.x * near;
    let far = max(textureLoad(gDepth, vec2i(uv * size), 0), textureLoad(gDepth, vec2i(clamp(to, vec2f(0.0), vec2f(0.999)) * size), 0));
    return mix(uv, to, smoothstep(0.0036, 0.0009, far));
}

// 1 for what stands still around the driver
fn ownCar(uv : vec2f) -> f32
{
    let size = vec2f(textureDimensions(gDepth));
    return select(0.0, 1.0, textureLoad(gDepth, vec2i(clamp(uv, vec2f(0.0), vec2f(0.9999)) * size), 0) > uniforms.sunColor.w);
}

fn blurred(uv : vec2f, wide : vec2f, shift : f32) -> vec3f
{
    let away = uv - uniforms.blur.xy;
    let edge = smoothstep(0.16, 0.75, length(away * wide));
    let clear = smoothstep(uniforms.speed.y, uniforms.speed.y * 1.25 + 0.05, length((uv - uniforms.blur.zw) * wide));
    let reach = away * uniforms.speed.x * min(edge, clear);
    let inside = uniforms.sunColor.w > 0.0;
    if (inside && ownCar(uv) > 0.5) { return sceneAt(uv); }
    var sum = vec4f(0.0);
    for (var i = 0.0; i < ${BLUR_TAPS}.0; i += 1.0) {
        let at = uv - reach * (i + shift) / ${BLUR_TAPS}.0;
        // What moves by is not mixed with the car it is seen from
        var share = 1.0;
        if (inside) { share = 1.0 - ownCar(at); }
        sum += vec4f(sceneAt(at), 1.0) * share;
    }
    if (sum.w < 0.5) { return sceneAt(uv); }
    return sum.rgb / sum.w;
}

fn sunShafts(uv : vec2f, wide : vec2f, shift : f32) -> vec3f
{
    let to = uniforms.sun.xy - uv;
    let size = vec2f(textureDimensions(gDepth));
    var sum = 0.0;
    var hold = 1.0;
    for (var i = 0.0; i < ${SHAFT_TAPS}.0; i += 1.0) {
        let at = uv + to * (i + shift) / ${SHAFT_TAPS}.0 * 0.92;
        if (all(at > vec2f(0.0)) && all(at < vec2f(1.0)) && textureLoad(gDepth, vec2i(at * size), 0) < 1e-7) {
            sum += exp(length((uniforms.sun.xy - at) * wide) * -3.2) * hold;
        }
        hold *= 0.945;
    }
    return uniforms.sunColor.rgb * sum * uniforms.sun.z / ${SHAFT_TAPS}.0 * exp(length(to * wide) * -1.1);
}

fn speedLines(uv : vec2f, wide : vec2f) -> f32
{
    let away = (uv - uniforms.blur.xy) * wide;
    let far = length(away);
    let side = abs(uv - 0.5) * 2.0;
    let rim = smoothstep(0.62, 1.0, length(side * side));
    let turn = atan2(away.y, away.x) / (PI * 2.0) + 0.5;
    var layers = array<vec3f, 2>(vec3f(110.0, 2.3, 3.7), vec3f(64.0, 1.5, 11.3));
    var sum = 0.0;
    for (var i = 0; i < 2; i++) {
        let layer = layers[i];
        let place = turn * layer.x;
        let cell = floor(place);
        let random = hash(cell + layer.z);
        let flight = uniforms.speed.w * layer.y * (random * 0.6 + 0.7) + random * 17.0;
        let chance = hash(cell * 3.1 + floor(flight) * 7.7 + layer.z);
        let at = fract(flight) * 1.5 + 0.15;
        let along = smoothstep(at - chance * 0.35 - 0.2, at, far) * smoothstep(at + 0.02, at, far);
        let thin = smoothstep(chance * 0.16 + 0.08, 0.0, abs(fract(place) - 0.5));
        sum += along * thin * smoothstep(0.55, 0.6, chance);
    }
    return min(sum, 1.0) * rim * uniforms.speed.z * 0.55;
}
`
    );
  }
  fragment() {
    return (
      /* wgsl */
      `
    let size = vec2f(textureDimensions(light));
    let wide = vec2f(size.x / size.y, 1.0);
    let shift = fract(sin(dot(pixel.xy, vec2f(12.9898, 78.233))) * 43758.5453);
    var color : vec3f;
    var place = uv;
    if (uniforms.heat.x > 0.0) { place = throughHeat(uv); }
    if (uniforms.speed.x > 0.001) { color = blurred(place, wide, shift); } else { color = sceneAt(place); }
    color = color * uniforms.look.x * uniforms.balance.rgb + textureSampleLevel(bloom, mySampler, uv, 0.0).rgb * uniforms.look.w;
    if (uniforms.sun.z > 0.002) { color += sunShafts(uv, wide, shift); }

    // Cool shadows and warm lights, contrast around middle grey, and eyes that get used to the shade
    let luma = luminance(color);
    color *= mix(vec3f(0.965, 1.005, 1.045), vec3f(1.0), smoothstep(0.02, 0.6, luma)) * mix(vec3f(1.0), vec3f(1.035, 1.005, 0.965), smoothstep(0.6, 3.0, luma));
    color *= pow(max(luma, 0.0001) / 0.18, uniforms.look.y - 1.0);
    color *= 1.0 + 0.4 * smoothstep(0.26, 0.015, luma);
    let high = max(max(color.r, color.g), color.b);
    let chroma = high - min(min(color.r, color.g), color.b);
    color = max(mix(vec3f(luminance(color)), color, uniforms.look.z + 0.1 * (1.0 - chroma / max(high, 0.0001))), vec3f(0.0));

    let radius = length((uv - 0.5) * wide) / length(wide * 0.5);
    let strength = mix(0.5, 0.72, smoothstep(0.01, 0.16, luminance(color)));
    color *= 1.0 - smoothstep(0.3, 1.08, radius) * strength;
    if (uniforms.speed.z > 0.004 && (uniforms.sunColor.w <= 0.0 || ownCar(uv) < 0.5)) { color = mix(color, vec3f(1.0), speedLines(uv, wide)); }
    let shown = toSRGB(acesTonemap(color));
    // A grain too fine to see keeps the sky free of bands; the brightness is for the edge pass
    return vec4f(shown + (shift - 0.5) / 255.0, luminance(shown));`
    );
  }
};

// engine/passes/LampPass.ts
var ATTRIBUTES = ["lampPlace", "lampColor", "lampWay", "lampCone"];
var LampMaterial = class extends Material {
  setup() {
    this.addAttribute("aPos", ShaderType.vec3);
    for (const name of ATTRIBUTES) this.addAttribute(name, ShaderType.vec4, 1, "instance");
    for (const name of ATTRIBUTES) this.addVertexOutput(name.replace("lamp", "l"), ShaderType.vec4);
    const uniforms = new UniformGroup(this.renderer, "uniforms");
    this.addUniformGroup(uniforms, true);
    for (const [name, texture] of [["gColor", Textures.GCOLOR], ["gNormal", Textures.GNORMAL], ["gMaterial", Textures.GMATERIAL]]) {
      uniforms.addTexture(name, this.renderer.getTexture(texture), { sampleType: TextureSampleType.UnfilterableFloat });
    }
    uniforms.addTexture("gDepth", this.renderer.getTexture(Textures.GDEPTH), { sampleType: "depth" });
    this.cullMode = "front";
    this.depthWrite = false;
    this.depthCompare = "less-equal";
    const one = { srcFactor: "one", dstFactor: "one", operation: "add" };
    this.blendModes = [{ color: one, alpha: { srcFactor: "zero", dstFactor: "one", operation: "add" } }];
  }
  getShader() {
    return (
      /* wgsl */
      `
${this.getVertexOutputStruct()}
${this.getShaderUniforms()}
const PI = 3.141592653589793;
fn getWorldFromUVDepth(uv : vec2f, z : f32) -> vec3f
{
    let p = camera.inverseViewProjectionMatrix * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, z, 1.0);
    return p.xyz / p.w;
}
${readSurface}
${brdf}
@vertex
fn mainVertex(${this.getShaderAttributes()}) -> VertexOutput
{
    var output : VertexOutput;
    var middle = lampPlace.xyz;
    var size = lampPlace.w;
    let c = lampWay.w;
    if (lampCone.y > 0.5 && c > 0.0) {
        let ahead = size * select(c, 0.5 / c, c > 0.7071);
        size *= select(sqrt(1.0 - c * c), 0.5 / c, c > 0.7071);
        middle += lampWay.xyz * ahead;
    }
    output.position = camera.viewProjectionMatrix * vec4f(middle + aPos * size, 1.0);
    output.lPlace = lampPlace;
    output.lColor = lampColor;
    output.lWay = lampWay;
    output.lCone = lampCone;
    return output;
}

@fragment
fn mainFragment(${this.getFragmentInput()} @builtin(position) pixel : vec4f) -> @location(0) vec4f
{
    let s = readSurface(vec2i(pixel.xy), pixel.xy / vec2f(textureDimensions(gColor)));
    if (s.kind < 0.5) { discard; }
    let to = lPlace.xyz - s.P;
    let far = length(to);
    if (far > lPlace.w) { discard; }
    let L = to / max(far, 0.01);
    var power = pow(max(far, 0.1), -lColor.w);
    let edge = far / lPlace.w;
    let window = saturate(1.0 - edge * edge * edge * edge);
    power *= window * window;
    if (lCone.y > 0.5) {
        power *= smoothstep(lWay.w, lCone.x, dot(-L, lWay.xyz));
        if (power <= 0.0) { discard; }
    }
    return vec4f(lightSurface(s, L) * lColor.rgb * power, 0.0);
}
`
    );
  }
};
function ball() {
  const t = (1 + Math.sqrt(5)) / 2, k = 1.26 / Math.hypot(1, t);
  const p = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
  const faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
  return new Float32Array(faces.flatMap((i) => p[i].map((v) => v * k)));
}
var LampPass = class _LampPass extends RenderPass {
  static MOST = 512;
  count = 0;
  data = ATTRIBUTES.map(() => new Float32Array(_LampPass.MOST * 4));
  buffers;
  shape;
  vertices;
  material;
  constructor(renderer, camera) {
    super(renderer, "lamps", true);
    this.colorAttachments = [new ColorAttachment(renderer.getTexture(Textures.LIGHT), { loadOp: "load" })];
    this.depthStencilAttachment = new DepthStencilAttachment(renderer.getTexture(Textures.GDEPTH), { depthReadOnly: true });
    this.material = new LampMaterial(renderer, "lamps");
    this.material.uniformGroups.push(camera);
    const shape = ball(), usage = GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST;
    this.vertices = shape.length / 3;
    this.shape = this.device.createBuffer({ size: shape.byteLength, usage });
    this.device.queue.writeBuffer(this.shape, 0, shape);
    this.buffers = this.data.map((d) => this.device.createBuffer({ size: d.byteLength, usage }));
  }
  draw() {
    const { count, passEncoder, material } = this;
    material.makePipeLine(this);
    if (!count) return;
    this.buffers.forEach((buffer, i) => this.device.queue.writeBuffer(buffer, 0, this.data[i], 0, count * 4));
    passEncoder.setPipeline(material.pipeLine);
    material.uniformGroups.forEach((group, i) => passEncoder.setBindGroup(i, group.bindGroup));
    passEncoder.setVertexBuffer(0, this.shape);
    this.buffers.forEach((buffer, i) => passEncoder.setVertexBuffer(i + 1, buffer));
    passEncoder.draw(this.vertices, count);
  }
};

// engine/passes/LightMaterial.ts
var PLACES = 4;
var LightMaterial = class extends ScreenMaterial {
  inputs() {
    const { uniforms } = this;
    for (const name of ["shadowMatrix1", "shadowMatrix2"]) uniforms.addUniform(name, new Float32Array(16));
    for (const name of [
      "sunWay",
      // w: normal bias in m
      "sunColor",
      "skyLight",
      // w: strength of the environment
      "groundLight",
      "cascades",
      // end of the first, where it starts to fade, end of the second, where that starts to fade
      "haze",
      // density, height, g
      "hazeColor",
      "farTone",
      // the one colour far things turn to, w: how much of the sky behind them is in it
      "farAway",
      // m where it starts, m over which it grows, how much of their own colour goes, how pale they get
      "shadowTexel",
      // m per texel of both
      "sunMapPlace",
      // of the shadows that were worked out ahead: from where across and up, 1 / m in all
      "sunMapDepth",
      // m where its depth is 0, 1 / m from there to 1, whether it is there, bias in m
      "bouncePlace",
      // of the light off the sunlit walls: corner, 1 / m in all
      "bounceHeights",
      // m of its layers
      "bounceLight"
      // its part of the colour of the sun, w: what its largest value stands for; 0 without it
    ]) uniforms.addUniform(name, [0, 0, 0, 0]);
    for (let i = 0; i < PLACES; i++) {
      uniforms.addUniform(`place${i}`, [0, 0, 0, 1]);
      uniforms.addUniform(`placeLight${i}`, [0, 0, 0, 0]);
    }
    this.addData("gColor", Textures.GCOLOR);
    this.addData("gNormal", Textures.GNORMAL);
    this.addData("gMaterial", Textures.GMATERIAL);
    this.addDepth("gDepth", Textures.GDEPTH);
    this.addDepth("shadow1", Textures.SHADOW1);
    this.addDepth("shadow2", Textures.SHADOW2);
    this.uniforms.addTexture("sunMap", this.renderer.getTexture(Textures.SUNMAP), { sampleType: "depth", dimension: "2d-array" });
    this.addPicture("bounce", Textures.BOUNCE, { dimension: "2d-array" });
    this.addPicture("ao", Textures.AO_BLUR_V);
    this.addPicture("skyCube", Textures.SKYCUBE, { dimension: "cube" });
    this.addPicture("diffuseCube", Textures.DIFFUSECUBE, { dimension: "cube" });
    uniforms.addSampler("mySampler");
    uniforms.addSampler("shadowSampler", { bindingType: "comparison" });
    this.blendModes = [{
      color: { srcFactor: "one", dstFactor: "src-alpha", operation: "add" },
      alpha: { srcFactor: "zero", dstFactor: "one", operation: "add" }
    }];
  }
  functions() {
    const list = (name) => Array.from({ length: PLACES }, (_, i) => `uniforms.${name}${i}`).join(", ");
    return readSurface + brdf + /* wgsl */
    `
fn noiseAt(p : vec2f) -> f32 { return fract(52.9829189 * fract(dot(p, vec2f(0.06711056, 0.00583715)))); }

fn sampleShadow(map : texture_depth_2d, matrix : mat4x4f, P : vec3f, turn : f32) -> f32
{
    let p = matrix * vec4f(P, 1.0);
    let uv = p.xy * vec2f(0.5, -0.5) + 0.5;
    if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0)) || p.z > 1.0) { return 1.0; }
    let texel = 1.0 / vec2f(textureDimensions(map));
    var sum = 0.0;
    for (var i = 0; i < 9; i++) {
        let r = sqrt((f32(i) + 0.5) / 9.0) * 1.6;
        let a = f32(i) * 2.39996 + turn;
        sum += textureSampleCompareLevel(map, shadowSampler, uv + vec2f(cos(a), sin(a)) * r * texel, p.z);
    }
    return sum / 9.0;
}

// The shadows of all that stands still in the city, side by side in the layers of one texture
fn sampleSunMap(P : vec3f, N : vec3f, turn : f32, lift : f32) -> f32
{
    let place = uniforms.sunMapPlace;
    let depth = uniforms.sunMapDepth;
    let L = uniforms.sunWay.xyz;
    let across = normalize(vec3f(L.z, 0.0, -L.x));
    let layers = f32(textureNumLayers(sunMap));
    let at = P + N * depth.w * (1.0 + 2.0 * (1.0 - saturate(dot(N, L)))) * lift;
    let u = (dot(at, across) - place.x) * place.z;
    let v = 1.0 - (dot(at, cross(L, across)) - place.y) * place.w;
    if (depth.z < 0.5 || u < 0.0 || u >= 1.0 || v < 0.0 || v > 1.0) { return 1.0; }
    let layer = i32(floor(u * layers));
    let uv = vec2f(fract(u * layers), v);
    let z = saturate((dot(at, L) - depth.x) * depth.y);
    let texel = 1.0 / vec2f(textureDimensions(sunMap));
    var sum = 0.0;
    for (var i = 0; i < 9; i++) {
        let r = sqrt((f32(i) + 0.5) / 9.0) * 1.6;
        let a = f32(i) * 2.39996 + turn;
        sum += textureSampleCompareLevel(sunMap, shadowSampler, uv + vec2f(cos(a), sin(a)) * r * texel, layer, z);
    }
    return sum / 9.0;
}

fn getShadow(P : vec3f, N : vec3f, distance : f32, turn : f32, lift : f32) -> f32
{
    let c = uniforms.cascades;
    if (distance > c.z) { return sampleSunMap(P, N, turn, lift); }
    let slope = 1.0 + 2.0 * (1.0 - saturate(dot(N, uniforms.sunWay.xyz)));
    var shadow = 1.0;
    if (distance < c.x) { shadow = sampleShadow(shadow1, uniforms.shadowMatrix1, P + N * (uniforms.sunWay.w + uniforms.shadowTexel.x * slope) * lift, turn); }
    if (distance > c.y) {
        let far = sampleShadow(shadow2, uniforms.shadowMatrix2, P + N * (uniforms.sunWay.w + uniforms.shadowTexel.y * slope) * lift, turn);
        // Whatever stands still is in the map from the file, the rest in the live one
        shadow = mix(shadow, min(mix(far, 1.0, smoothstep(c.w, c.z, distance)), sampleSunMap(P, N, turn, lift)), smoothstep(c.y, c.x, distance));
    }
    return shadow;
}

// The warm light in front of the places the player can use, w: how much of its own colour this point keeps
fn nearPlaces(P : vec3f, N : vec3f) -> vec4f
{
    var spots = array<vec4f, ${PLACES}>(${list("place")});
    var light = array<vec4f, ${PLACES}>(${list("placeLight")});
    var sum = vec4f(0.0);
    for (var i = 0; i < ${PLACES}; i++) {
        let to = spots[i].xyz - P;
        let near = saturate(1.0 - dot(to, to) / (spots[i].w * spots[i].w));
        if (near <= 0.0 || light[i].w <= 0.0) { continue; }
        let facing = dot(N, to) / max(length(to), 0.01) * 0.5 + 0.5;
        sum += vec4f(light[i].rgb * near * near * facing, light[i].w * smoothstep(0.0, 0.45, near));
    }
    return vec4f(sum.rgb, min(sum.w, 1.0));
}

// The warm light from walls in the sun on what lies in the shade
fn bouncedSun(P : vec3f, N : vec3f) -> vec3f
{
    let place = uniforms.bouncePlace;
    let H = uniforms.bounceHeights;
    let at = P + N * 2.5;
    let uv = (at.xz - place.xy) * place.zw;
    if (uniforms.bounceLight.w == 0.0 || any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec3f(0.0); }
    let y = at.y;
    var layer = 0;
    var part = saturate((y - H.x) / (H.y - H.x));
    if (y > H.z) { layer = 2; part = saturate((y - H.z) / (H.w - H.z)); }
    else if (y > H.y) { layer = 1; part = (y - H.y) / (H.z - H.y); }
    let v = mix(textureSampleLevel(bounce, mySampler, uv, layer, 0.0), textureSampleLevel(bounce, mySampler, uv, layer + 1, 0.0), part);
    let share = dot(v * v, vec4f(max(N.x, 0.0), max(N.y, 0.0), max(N.z, 0.0), max(-N.z, 0.0)));
    return uniforms.sunColor.rgb * uniforms.bounceLight.rgb * share * uniforms.bounceLight.w * (1.0 - smoothstep(H.w, 240.0, y)) / PI;
}

fn halfLight(way : vec3f) -> vec3f { return mix(uniforms.groundLight.rgb, uniforms.skyLight.rgb, way.y * 0.5 + 0.5) / PI; }

// What a surface mirrors: the sky, and the light from above and below that stands in for the city
fn skyMirror(R : vec3f, roughness : f32) -> vec3f { return textureSampleLevel(skyCube, mySampler, R, roughness * 5.0).rgb * uniforms.skyLight.w + halfLight(R); }
`;
  }
  fragment() {
    return (
      /* wgsl */
      `
    let at = vec2i(pixel.xy);
    let s = readSurface(at, uv);
    if (s.kind < 0.2) { return vec4f(0.0, 0.0, 0.0, 1.0); }

    var light = vec3f(0.0);
    let toEye = camera.worldPosition.xyz - s.P;
    let far = length(toEye);
    let place = nearPlaces(s.P, s.N);
    if (s.kind > 0.5) {
        let viewZ = -(camera.viewMatrix * vec4f(s.P, 1.0)).z;
        let L = uniforms.sunWay.xyz;
        let sun = uniforms.sunColor.rgb;
        // Leaves (kind 2/3) let some light through from behind
        let leaf = s.kind < 0.9;
        if (dot(s.N, L) > 0.0 || leaf) {
            let shadow = getShadow(s.P, select(s.N, L, leaf), viewZ, noiseAt(pixel.xy) * 6.2832, select(1.0, 3.0, leaf));
            light += lightSurface(s, L) * sun * shadow;
            if (leaf) {
                let through = pow(saturate(dot(s.V, -normalize(L + s.N * 0.3))), 3.0) + 0.12;
                light += s.albedo * vec3f(1.1, 1.25, 0.4) * sun * shadow * through * 0.24;
            }
        }
        let shade = textureSampleLevel(ao, mySampler, uv, 0.0).x;
        let NoV = saturate(dot(s.N, s.V));
        let open = bouncedAO(s.ao, s.albedo) * shade;
        let matte = 1.0 - mirrored(vec3f(0.04) * s.F90, s.F90, s.roughness, NoV);
        light += s.albedo * matte * open * (halfLight(s.N) + bouncedSun(s.P, s.N) + textureSampleLevel(diffuseCube, mySampler, s.N, 0.0).rgb * uniforms.skyLight.w);
        let R = reflect(-s.V, s.N);
        var shine = mirrored(s.F0, s.F90, s.roughness, NoV) * skyMirror(normalize(mix(R, s.N, s.roughness * s.roughness)), s.roughness) * shade * bouncedAO(specularAO(NoV, s.ao, s.roughness), s.F0);
        if (s.coat > 0.02) {
            let F = s.coat * (0.04 + 0.96 * pow(1.0 - NoV, 5.0));
            shine = shine * (1.0 - F) + skyMirror(R, 0.06) * F * shade * specularAO(NoV, s.ao, 0.06);
        }
        light += shine + s.albedo * place.rgb;
    }

    let way = -toEye / max(far, 0.001);
    let behind = textureSampleLevel(skyCube, mySampler, normalize(vec3f(way.x, max(way.y, 0.015), way.z)), 1.0).rgb;

    // Far things lose their own colour and turn pale, all towards one tone. The street and what drives there keep more
    let away = uniforms.farAway;
    let t = (1.0 - exp(-max(far - away.x, 0.0) / away.y)) * mix(0.45, 1.0, smoothstep(3.0, 16.0, s.P.y)) * (1.0 - place.w);
    let tone = mix(uniforms.farTone.rgb, min(behind, vec3f(3.0)), uniforms.farTone.w);
    let grey = dot(light, vec3f(0.2126, 0.7152, 0.0722)) / max(dot(tone, vec3f(0.2126, 0.7152, 0.0722)), 0.001);
    light = mix(light, tone * grey, t * away.z);
    let pale = t * away.w;
    light = mix(light, tone, pale);

    // The haze: the colour of the sky behind it, and sunlight scattered to the eye
    let H = uniforms.haze.y;
    let ya = max(s.P.y, 0.0);
    let yb = max(camera.worldPosition.y, 0.0);
    let ea = exp(-ya / H);
    let dy = yb - ya;
    let density = select(ea, (ea - exp(-yb / H)) * H / dy, abs(dy) > 1.0);
    let tau = uniforms.haze.x * far * density;
    let clear = exp(-tau * tau);
    let g = uniforms.haze.z;
    let k = 1.0 + g * g - dot(way, uniforms.sunWay.xyz) * 2.0 * g;
    let phase = (1.0 - g * g) / (4.0 * PI) / (k * sqrt(k));
    let scattered = uniforms.hazeColor.rgb * phase * 0.35 * (1.0 - exp(-tau)) * clear;
    return vec4f(light * clear + behind * (1.0 - clear) + scattered, clear * (1.0 - pale));`
    );
  }
};

// engine/passes/SSRPass.ts
var ROUGHEST = 0.75;
var SSRMaterial = class extends ScreenMaterial {
  inputs() {
    this.uniforms.addUniform("settings", [32, 5, 1, 0]);
    this.addData("gColor", Textures.GCOLOR);
    this.addData("gNormal", Textures.GNORMAL);
    this.addData("gMaterial", Textures.GMATERIAL);
    this.addDepth("gDepth", Textures.GDEPTH);
    this.addPicture("light", Textures.LIGHT);
    this.uniforms.addSampler("mySampler");
  }
  functions() {
    return readSurface + brdf + /* wgsl */
    `
fn project(p : vec3f) -> vec4f { return camera.viewProjectionMatrix * vec4f(p, 1.0); }
fn toUV(p : vec4f) -> vec2f { return p.xy / p.w * vec2f(0.5, -0.5) + 0.5; }
fn sceneDistance(uv : vec2f) -> f32 { return getViewDistance(textureLoad(gDepth, vec2i(uv * vec2f(textureDimensions(gDepth))), 0)); }
`;
  }
  fragment() {
    return (
      /* wgsl */
      `
    let at = vec2i(pixel.xy);
    let material = textureLoad(gMaterial, at, 0);
    if (textureLoad(gNormal, at, 0).w < 0.9 || material.y < 0.004 || material.x > ${ROUGHEST}) { return vec4f(0.0); }
    let s = readSurface(at, uv);
    let far = length(s.P - camera.worldPosition.xyz);
    let fade = smoothstep(360.0, 180.0, far);
    if (fade <= 0.0) { return vec4f(0.0); }
    let R = reflect(-s.V, s.N);
    let shift = fract(52.9829189 * fract(dot(pixel.xy, vec2f(0.06711056, 0.00583715))));

    var length1 = uniforms.settings.z * (0.05 + far * 0.004);
    var last = 0.0;
    var t = length1 * (0.5 + shift);
    var found = false;
    let start = s.P + s.N * (0.02 + far * 0.002);
    for (var i = 0.0; i < uniforms.settings.x; i += 1.0) {
        let p = project(start + R * t);
        if (p.w <= 0.1) { break; }
        let q = toUV(p);
        if (any(q <= vec2f(0.0)) || any(q >= vec2f(1.0))) { break; }
        let behind = p.w - sceneDistance(q);
        if (behind > 0.0 && behind < (t - last) * 1.5 + 0.4) { found = true; break; }
        last = t;
        length1 *= 1.17;
        t += length1;
    }
    if (!found) { return vec4f(0.0); }
    var low = last;
    var high = t;
    for (var i = 0.0; i < uniforms.settings.y; i += 1.0) {
        let mid = (low + high) * 0.5;
        let p = project(start + R * mid);
        if (p.w > sceneDistance(toUV(p))) { high = mid; } else { low = mid; }
    }
    let hit = toUV(project(start + R * high));
    // What faces away from the ray is the back of something
    let facing = dot(textureLoad(gNormal, vec2i(hit * vec2f(textureDimensions(gNormal))), 0).xyz * 2.0 - 1.0, R);
    let whole = smoothstep(0.15, -0.05, facing) * smoothstep(48.0, 30.0, high);
    let edge = smoothstep(vec2f(0.0), vec2f(0.08), hit) * smoothstep(vec2f(1.0), vec2f(0.92), hit);
    let NoV = saturate(dot(s.N, s.V));
    let share = mirrored(s.F0, s.F90, s.roughness, NoV) * smoothstep(${ROUGHEST}, 0.45, s.roughness);
    let seen = min(textureSampleLevel(light, mySampler, hit, 0.0).rgb, vec3f(12.0));
    return vec4f(seen * share * (fade * whole * edge.x * edge.y * 0.85), s.roughness);`
    );
  }
};
var AddMaterial = class extends ScreenMaterial {
  inputs() {
    this.addPicture("ssr", Textures.SSR);
    this.uniforms.addSampler("mySampler");
    this.blendModes = [{
      color: { srcFactor: "one", dstFactor: "one", operation: "add" },
      alpha: { srcFactor: "zero", dstFactor: "one", operation: "add" }
    }];
  }
  fragment() {
    return (
      /* wgsl */
      `
    let texel = 1.0 / vec2f(textureDimensions(ssr));
    let middle = textureSampleLevel(ssr, mySampler, uv, 0.0);
    var sum = middle.rgb;
    let reach = 0.7 + middle.a * 7.0;
    for (var i = 0; i < 8; i++) {
        let a = f32(i) * 2.39996;
        sum += textureSampleLevel(ssr, mySampler, uv + vec2f(cos(a), sin(a)) * sqrt((f32(i) + 1.0) / 8.0) * reach * texel, 0.0).rgb;
    }
    return vec4f(sum / 9.0, 0.0);`
    );
  }
};
var SSRPass = class {
  enabled = true;
  material;
  trace;
  combine;
  constructor(renderer, camera) {
    this.material = new SSRMaterial(renderer, "ssr").useCamera(camera);
    this.trace = new ScreenPass(renderer, "ssr", makeTarget(renderer, Textures.SSR, "rgba16float"), this.material);
    this.combine = new ScreenPass(renderer, "ssrCombine", renderer.getTexture(Textures.LIGHT), new AddMaterial(renderer, "ssrCombine"), { loadOp: "load" });
  }
  add() {
    if (!this.enabled) return;
    this.trace.add();
    this.combine.add();
  }
};

// engine/passes/ShadowPass.ts
var ShadowPass = class extends RenderPass {
  list = new DrawList();
  view;
  map;
  constructor(renderer, name, view, size = 2048) {
    super(renderer, name, true);
    this.view = view;
    this.map = new RenderTexture(renderer, name, {
      width: size,
      height: size,
      format: Formats.GDEPTH,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING
    });
    this.depthStencilAttachment = new DepthStencilAttachment(this.map);
  }
  set size(size) {
    this.map.resize(size, size);
  }
  draw() {
    SceneRenderer.draw(this, this.list, this.view);
  }
};

// engine/passes/TransparentPass.ts
var TransparentPass = class extends RenderPass {
  list = new DrawList();
  constructor(renderer) {
    super(renderer, "transparent", true);
    this.colorAttachments = [new ColorAttachment(renderer.getTexture(Textures.LIGHT), { loadOp: "load" })];
    this.depthStencilAttachment = new DepthStencilAttachment(renderer.getTexture(Textures.GDEPTH), { depthLoadOp: "load" });
  }
  draw() {
    SceneRenderer.draw(this, this.list);
  }
};

// engine/CityRenderer.ts
var CityRenderer = class {
  renderer = new Renderer();
  camera;
  environment;
  shadows;
  sunMap;
  bounce;
  gBuffer;
  ao;
  lamps;
  light;
  gi;
  ssr;
  transparent;
  bloom;
  grading;
  draws = 0;
  passes;
  constructor(canvas, device) {
    const { renderer } = this;
    renderer.setup(canvas, device);
    this.camera = new Camera(renderer);
    this.environment = new EnvironmentPass(renderer);
    this.shadows = [Textures.SHADOW1, Textures.SHADOW2].map((name, i) => new ShadowPass(renderer, name, i));
    this.sunMap = new Texture(renderer, Textures.SUNMAP, { depthOrArrayLayers: 2, format: "depth16unorm", usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    this.sunMap.make();
    this.bounce = new Texture(renderer, Textures.BOUNCE, { depthOrArrayLayers: 2, usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    this.bounce.make();
    this.gBuffer = new GBufferPass(renderer);
    this.ao = new AOPass(renderer, this.camera);
    this.lamps = new LampPass(renderer, this.camera);
    this.light = new LightMaterial(renderer, "light").useCamera(this.camera);
    const lit = new ScreenPass(renderer, "light", renderer.getTexture(Textures.LIGHT), this.light, { loadOp: "load" });
    this.gi = new GIPass(renderer, this.camera);
    this.ssr = new SSRPass(renderer, this.camera);
    this.transparent = new TransparentPass(renderer);
    this.bloom = new BloomPass(renderer);
    this.grading = new GradingMaterial(renderer, "grading");
    const graded = new ScreenPass(renderer, "grading", makeTarget(renderer, Textures.GRADING, "rgba8unorm"), this.grading);
    const canvasTexture = new RenderTexture(renderer, "canvas", { format: renderer.presentationFormat, usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const shown = new ScreenPass(renderer, "edges", canvasTexture, new EdgeMaterial(renderer, "edges"));
    renderer.setCanvasColorAttachment(shown.colorAttachments[0]);
    renderer.timeStamps.init();
    this.passes = [this.environment, ...this.shadows, this.gBuffer, { add: () => this.gi.addGlow() }, this.ao, this.lamps, { add: () => this.gi.addSource() }, lit, this.gi, this.ssr, this.transparent, this.bloom, graded, shown];
  }
  static formats = Formats;
  get gpuTimes() {
    const { results, frame } = this.renderer.timeStamps;
    return { ...results, frame };
  }
  // layers: the depth seen from the sun, 16 bits a texel
  setSunMap(width, height, layers) {
    const { sunMap, renderer: { device } } = this;
    Object.assign(sunMap.options, { width, height, depthOrArrayLayers: layers.length });
    sunMap.isDirty = true;
    sunMap.make();
    layers.forEach((layer, z) => device.queue.writeTexture({ texture: sunMap.textureGPU, origin: [0, 0, z] }, layer, { bytesPerRow: width * 2 }, [width, height]));
  }
  // The light that comes off the sunlit walls, for a few heights after each other
  setBounce(width, height, depthOrArrayLayers, texels) {
    const { bounce } = this;
    Object.assign(bounce.options, { width, height, depthOrArrayLayers });
    bounce.isDirty = true;
    bounce.make();
    bounce.writeTexture(texels, width, height, width * 4, depthOrArrayLayers);
  }
  // The next frames measure how long each pass takes on the GPU
  set measuring(on) {
    this.renderer.timeStamps.active = on;
  }
  render() {
    SceneRenderer.draws = 0;
    this.renderer.update(() => {
      for (const pass of this.passes) pass.add();
    });
    this.draws = SceneRenderer.draws;
  }
};
export {
  CityRenderer
};
