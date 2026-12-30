// The colours of golden hour
const LOOK = { exposure: 1.30, contrast: 1.12, saturation: 1.16, balance: [1.045, 1.00, 0.955], bloom: 0.07, threshold: 2.20 };
const GLOW = 0.6; // the engine's bloom adds up more levels than the looks were made for

// The colours of the picture, set in the engine
class ColorGrade {
  constructor({ grading, bloom }, look = LOOK) {
    Object.assign(this, { grading, bloom, look });
    this.glow = 1; // 0 leaves the bloom out
    this.show();
  }

  show() {
    const { exposure, contrast, saturation, balance, bloom, threshold } = this.look;
    this.grading.setUniform('look', [exposure, contrast, saturation, bloom * this.glow * GLOW]);
    this.grading.setUniform('balance', [...balance, 0]);
    this.bloom.setUniform('settings', [0, threshold, 0.3, 0]);
    this.bloom.setUniform('exposure', [...balance.map((v) => v * exposure), 1]);
  }
}

const OWN_CAR = 2.8; // m around the driver's eye

// Gives the engine the motion blur, sun shafts and speed lines of this frame. seatedAt: the camera when it is in the car
function showMotion(grading, blur, shafts, lines, seatedAt = null) {
  const { middle, vehicle, strength, sharp } = blur, { sun, color } = shafts;
  grading.setUniform('blur', [middle.value.x, middle.value.y, vehicle.value.x, vehicle.value.y]);
  grading.setUniform('speed', [strength.value, sharp.value, lines.strength.value, performance.now() / 1000 % 3600]);
  grading.setUniform('sun', [sun.value.x, sun.value.y, shafts.strength.value, 0]);
  grading.setUniform('sunColor', [color.value.r, color.value.g, color.value.b, seatedAt ? seatedAt.near / OWN_CAR : 0]);
}

export { ColorGrade, showMotion };
