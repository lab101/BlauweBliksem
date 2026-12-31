export const Textures = {
    LIGHT: "light",
    GCOLOR: "GColor",
    GNORMAL: "GNormal",
    GMATERIAL: "GMaterial",
    GDEPTH: "GDepth",
    SHADOW1: "Shadow1",
    SHADOW2: "Shadow2",
    SUNMAP: "sunMap",
    BOUNCE: "bounce",
    LAMPMAP: "lampMap",
    SKYCUBE: "skyCube",
    DIFFUSECUBE: "diffuseCube",
    LINEAR_DEPTH: "linearDepth",
    AO: "AO",
    AO_BLUR_H: "AOBlurH",
    AO_BLUR_V: "AOBlurV",
    SSR: "SSR",
    BLOOM: "bloom",
    GRADING: "grading",
};

export const Formats = {
    LIGHT: "rgba16float" as GPUTextureFormat,
    GCOLOR: "rgba8unorm-srgb" as GPUTextureFormat,
    GNORMAL: "rgb10a2unorm" as GPUTextureFormat,
    GMATERIAL: "rgba8unorm" as GPUTextureFormat,
    GDEPTH: "depth32float" as GPUTextureFormat,
};
