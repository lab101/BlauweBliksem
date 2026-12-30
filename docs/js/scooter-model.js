import * as THREE from 'three/webgpu';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { pizzaSlice } from './pizza-model.js';
import { shell, pipe, guard, lathe } from './scooter-shapes.js';
import { RED, BRAND, CREAM, GREEN, BLACK } from './scooter-materials.js';

const WHEEL = 0.25, FRONT = 0.66, REAR = -0.56; // m
const TRUNK = { y: 1.13, z: -0.75, width: 0.48, height: 0.4 };
const STEEL = 0xd5d8db, ALLOY = 0x8f949a, IRON = 0x45484d;

const block = (w, h, d, r, x, y, z) => new RoundedBoxGeometry(w, h, d, 3, r).translate(x, y, z);

// Lists of [material, geometry, colour]; metres, facing +z

function bodywork() {
  const parts = [
    // Tail, with a dark lower half
    ['paint', shell([[0.56, 0.03, 0.07, 0.1], [0.62, -0.08, 0.125, 0.15], [0.66, -0.3, 0.155, 0.125], [0.7, -0.58, 0.14, 0.095], [0.77, -0.86, 0.085, 0.055], [0.8, -0.98, 0.03, 0.02]]), RED],
    ['matt', shell([[0.42, 0.04, 0.09, 0.06], [0.47, -0.1, 0.12, 0.08], [0.52, -0.3, 0.13, 0.06], [0.6, -0.5, 0.1, 0.05]]), BLACK],
    // Footboard
    ['paint', shell([[0.33, -0.12, 0.09, 0.03], [0.3, 0, 0.165, 0.038], [0.295, 0.2, 0.175, 0.036], [0.31, 0.38, 0.14, 0.04], [0.36, 0.45, 0.08, 0.03]], { square: 4 }), RED],
    ['matt', shell([[0.322, -0.04, 0.09, 0.014], [0.327, 0.05, 0.145, 0.014], [0.327, 0.25, 0.145, 0.014], [0.335, 0.36, 0.09, 0.014]], { square: 4 }), BLACK],
    // Leg shield, dark on the inside, with a light centre piece
    ['paint', shell([[0.31, 0.41, 0.09, 0.02], [0.42, 0.475, 0.15, 0.024], [0.62, 0.485, 0.205, 0.022], [0.8, 0.445, 0.195, 0.022], [0.93, 0.4, 0.12, 0.02]], { bow: -0.075, square: 3 }), RED],
    ['matt', shell([[0.36, 0.415, 0.08, 0.02], [0.5, 0.452, 0.14, 0.02], [0.65, 0.452, 0.165, 0.02], [0.82, 0.41, 0.14, 0.02], [0.92, 0.375, 0.08, 0.02]], { bow: -0.05, square: 3 }), BLACK],
    ['paint', shell([[0.47, 0.495, 0.02, 0.012], [0.58, 0.515, 0.05, 0.024], [0.76, 0.49, 0.062, 0.026], [0.9, 0.44, 0.055, 0.022], [0.95, 0.415, 0.03, 0.012]]), CREAM],
    // Saddle with a light piping
    ['matt', shell([[0.785, 0.05, 0.05, 0.016], [0.815, -0.02, 0.1, 0.04], [0.822, -0.2, 0.135, 0.042], [0.835, -0.36, 0.14, 0.045], [0.85, -0.48, 0.12, 0.035], [0.85, -0.52, 0.08, 0.016]]), BLACK],
    ['paint', shell([[0.775, 0.04, 0.05, 0.008], [0.79, -0.05, 0.112, 0.009], [0.79, -0.25, 0.139, 0.009], [0.805, -0.42, 0.139, 0.009], [0.82, -0.52, 0.09, 0.008]], { square: 4 }), CREAM],
    // Lamp and plate at the back
    ['tail', shell([[0.725, -0.9, 0.09, 0.018], [0.735, -0.94, 0.085, 0.02], [0.745, -0.965, 0.06, 0.014]], { square: 4 }), 0xffffff],
    ['matt', block(0.12, 0.014, 0.16, 0.006, 0, 0.64, -0.86), BLACK],
    ['paint', new RoundedBoxGeometry(0.17, 0.11, 0.012, 2, 0.005).rotateX(0.25).translate(0, 0.575, -0.945), CREAM],
    // Engine and exhaust
    ['matt', shell([[0.33, -0.02, 0.05, 0.05], [0.31, -0.15, 0.06, 0.075], [0.29, -0.4, 0.055, 0.075], [0.25, -0.62, 0.03, 0.04]], { x: -0.09, square: 3 }), 0x2b2d31],
    ['metal', new THREE.CylinderGeometry(0.05, 0.05, 0.012, 24).rotateZ(Math.PI / 2).translate(-0.152, 0.3, -0.18), IRON],
    ['metal', pipe([[0.05, 0.3, -0.05], [0.13, 0.25, -0.12], [0.15, 0.24, -0.3], [0.15, 0.27, -0.45]], 0.018), STEEL],
    ['metal', shell([[0.265, -0.42, 0.024, 0.024], [0.28, -0.47, 0.042, 0.05], [0.33, -0.74, 0.044, 0.054], [0.345, -0.82, 0.026, 0.032]], { x: 0.155 }), IRON],
    ['metal', pipe([[0.155, 0.342, -0.8], [0.155, 0.352, -0.86]], 0.02, 4), STEEL],
    // Rack
    ['metal', pipe([[0.15, 0.8, -0.5], [0.17, 0.885, -0.56], [0.17, 0.9, -0.92], [0, 0.9, -0.965], [-0.17, 0.9, -0.92], [-0.17, 0.885, -0.56], [-0.15, 0.8, -0.5]], 0.011, 60), STEEL]
  ];
  for (const side of [-1, 1]) {
    const spring = Array.from({ length: 49 }, (_, i) => {
      const a = i / 48 * Math.PI * 12;
      return [side * 0.105 + Math.cos(a) * 0.026, 0.31 + i / 48 * 0.2, -0.52 + i / 48 * 0.05 + Math.sin(a) * 0.026];
    });
    parts.push(
      ['metal', pipe(spring, 0.006, 150), STEEL],
      ['metal', pipe([[side * 0.105, 0.25, -0.55], [side * 0.105, 0.54, -0.46]], 0.011, 4), IRON],
      // Chrome line along the tail
      ['metal', pipe([[side * 0.128, 0.645, -0.08], [side * 0.159, 0.672, -0.3], [side * 0.143, 0.715, -0.58], [side * 0.09, 0.775, -0.85]], 0.006), STEEL],
      // Indicators
      ['lamp', shell([[0.6, 0.468, 0.008, 0.004], [0.69, 0.462, 0.016, 0.008], [0.79, 0.432, 0.008, 0.004]], { x: side * 0.155, around: 12, steps: 12 }), 0xffffff]
    );
  }
  return parts;
}

// Cowl, lamp, grips, levers and mirrors: these turn together
function handlebar() {
  const parts = [
    ['paint', shell([[1.0, 0.27, 0.05, 0.03], [1.0, 0.33, 0.1, 0.055], [0.99, 0.41, 0.115, 0.06], [0.975, 0.47, 0.095, 0.045], [0.97, 0.49, 0.07, 0.03]], { square: 3 }), RED],
    ['matt', block(0.19, 0.075, 0.03, 0.014, 0, 0.975, 0.475), BLACK],
    ['lamp', block(0.155, 0.042, 0.02, 0.009, 0, 0.977, 0.487), 0xffffff]
  ];
  for (const side of [-1, 1]) {
    parts.push(
      ['metal', pipe([[side * 0.05, 1.0, 0.36], [side * 0.18, 1.03, 0.36], [side * 0.35, 1.03, 0.3]], 0.012), STEEL],
      ['matt', pipe([[side * 0.235, 1.034, 0.345], [side * 0.36, 1.03, 0.296]], 0.019, 4), BLACK],
      ['metal', pipe([[side * 0.19, 1.03, 0.385], [side * 0.26, 1.03, 0.395], [side * 0.34, 1.022, 0.36]], 0.0055), STEEL],
      ['metal', pipe([[side * 0.2, 1.035, 0.36], [side * 0.23, 1.14, 0.375], [side * 0.29, 1.215, 0.36]], 0.006), STEEL],
      ['paint', shell([[1.225, 0.345, 0.04, 0.022], [1.225, 0.36, 0.058, 0.034], [1.225, 0.385, 0.03, 0.016]], { x: side * 0.31, steps: 12, around: 20 }), RED],
      ['glass', new THREE.CylinderGeometry(1, 1, 0.006, 24).rotateX(Math.PI / 2).scale(0.046, 0.026, 1).translate(side * 0.31, 1.225, 0.341), 0xffffff]
    );
  }
  return parts;
}

// The box for the pizzas: rounded, with a lid, a catch and a slice on three sides
function pizzaTrunk() {
  const { y, z, width: w, height: h } = TRUNK;
  const parts = [
    ['paint', block(w, h - 0.07, w, 0.035, 0, y - 0.035, z), CREAM],
    ['paint', block(w + 0.022, 0.08, w + 0.022, 0.03, 0, y + h / 2 - 0.04, z), BRAND],
    ['paint', block(w + 0.008, 0.045, w + 0.008, 0.02, 0, y - h / 2 + 0.05, z), GREEN],
    ['metal', block(0.07, 0.05, 0.016, 0.006, 0, y + h / 2 - 0.085, z - w / 2 - 0.008), STEEL]
  ];
  for (const turn of [-Math.PI / 2, Math.PI / 2, Math.PI]) {
    const face = (geometry, out) => geometry.translate(0, 0, w / 2 + out).rotateY(turn).translate(0, y - 0.035, z);
    parts.push(
      ['paint', face(new THREE.CylinderGeometry(0.118, 0.118, 0.006, 40).rotateX(Math.PI / 2), 0.002), BRAND],
      ['paint', face(pizzaSlice(0.17, 0.012), 0.008), null]
    );
  }
  return parts;
}

// Turns with the front wheel, around its axle
function fork() {
  const parts = [['paint', guard(WHEEL + 0.028, 0.06, 0.42, Math.PI * 0.9), RED]];
  for (const side of [-1, 1]) {
    parts.push(
      ['metal', pipe([[side * 0.07, 0, 0], [side * 0.068, 0.17, -0.06], [side * 0.045, 0.36, -0.13]], 0.015, 10), STEEL],
      ['matt', pipe([[side * 0.07, -0.015, 0.004], [side * 0.069, 0.11, -0.036]], 0.022, 4), BLACK]
    );
  }
  return parts;
}

function wheel() {
  const R = WHEEL, H = 0.043;
  const parts = [
    ['matt', lathe([[0.165, -0.034], [0.19, -H], [0.225, -H + 0.004], [0.243, -0.024], [R, 0], [0.243, 0.024], [0.225, H - 0.004], [0.19, H], [0.165, 0.034]]), 0x141415],
    ['metal', lathe([[0.15, -0.03], [0.172, -0.036], [0.176, -0.03], [0.158, -0.012], [0.158, 0.012], [0.176, 0.03], [0.172, 0.036], [0.15, 0.03], [0.146, 0], [0.15, -0.03]]), ALLOY],
    ['metal', new THREE.CylinderGeometry(0.03, 0.03, 0.1, 20).rotateZ(Math.PI / 2), STEEL],
    ['metal', new THREE.CylinderGeometry(0.092, 0.092, 0.005, 32).rotateZ(Math.PI / 2).translate(0.045, 0, 0), STEEL]
  ];
  for (let i = 0; i < 10; i++) {
    const pair = (i % 2 ? 1 : -1) * 0.13;
    parts.push(['metal', new RoundedBoxGeometry(0.026, 0.135, 0.014, 2, 0.005).translate(0, 0.087, 0).rotateX(Math.floor(i / 2) * Math.PI * 0.4 + pair), ALLOY]);
  }
  return parts;
}

export { bodywork, handlebar, pizzaTrunk, fork, wheel, WHEEL, FRONT, REAR, TRUNK };
