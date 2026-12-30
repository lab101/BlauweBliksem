// The speedometer of every vehicle: how far it goes (km/h, before the nitro band), what it looks like
const GAUGES = {
  sports: { look: 'race', max: 220, step: 20, red: 200, from: -130, to: 130, face: '#0d0e11', ink: '#ffffff', needle: '#ff3b2c', rim: '#3a3e45', number: 14, revs: 'inside' },
  supercar: { look: 'race', max: 280, step: 20, label: 40, red: 260, from: -130, to: 130, face: '#07090d', ink: '#ffffff', needle: '#ffb300', rim: '#4a3a10', number: 15, revs: 'inside' },
  taxi: { look: 'classic', max: 160, step: 20, red: 999, from: -108, to: 108, face: '#17181a', ink: '#ffe9b0', needle: '#ff7a1a', rim: '#0a0a0b', number: 17, drop: 26, name: 'TAXI', plate: '#ffc107', plateInk: '#141414' },
  scooter: { look: 'retro', max: 120, step: 20, red: 999, from: -125, to: 125, face: '#f7f1df', ink: '#27323a', needle: '#d3202a', rim: '#dfe4e8', number: 21, name: 'Pizza', nameInk: '#d3202a' },
  monster: { look: 'race', max: 140, step: 20, red: 110, from: -130, to: 130, face: '#14110c', ink: '#ffffff', needle: '#ff3b2c', rim: '#f0b400', number: 17, revs: 'inside' },
  police: { look: 'classic', max: 200, step: 20, red: 999, from: -135, to: 135, face: '#0b1220', ink: '#d9ecff', needle: '#ffffff', rim: '#5b6b80', number: 14, minor: 10, name: 'CALIBRATED', accent: '#2f8dff' },
  suv: { look: 'field', max: 150, step: 30, red: 999, from: -120, to: 120, face: '#20261e', ink: '#dfe6c8', needle: '#ff9d2e', rim: '#4a5440', number: 19, name: '4 × 4' },
  bus: { look: 'heavy', max: 100, step: 10, red: 80, from: -140, to: 140, face: '#101316', ink: '#eef2f5', needle: '#ff5a1f', rim: '#7d868e', number: 16, name: 'NEW YORK BUS' },
  pickup: { look: 'strip', max: 160, step: 20, face: '#1b1713', ink: '#f3e6c4', needle: '#ff4a22', rim: '#c9ccd0', wood: '#6b3f20' },
  van: { look: 'plain', max: 140, step: 20, red: 999, from: -95, to: 95, face: '#2a2d31', ink: '#e4e7ea', needle: '#ff6a3a', rim: '#1b1d20', number: 18, drop: 34 },
  minivan: { look: 'lcd', max: 170, face: '#0a1512', ink: '#7dffb8', dim: '#123527' },
  sedan: { look: 'elegant', max: 190, step: 20, red: 999, from: -128, to: 128, face: '#10151d', ink: '#f2f5f8', needle: '#e9eef4', rim: '#b9c0c8', number: 14, revs: 'inside', accent: '#5fa8ff' },
  icecream: { look: 'sweet', max: 130, step: 10, label: 20, red: 999, from: -125, to: 125, face: '#fff3e6', ink: '#7a3b56', needle: '#ff5fa2', rim: '#ff9fc6', number: 18, name: 'Gelato' }
};

// Everything that is not a car
const PLAIN = { look: 'race', red: 9999, from: -130, to: 130, face: '#0d0e11', ink: '#ffffff', needle: '#ff3b2c', rim: '#3a3e45', number: 16 };
const MODES = {
  person: { ...PLAIN, max: 40, step: 10 }, cyclist: { ...PLAIN, max: 80, step: 10 }, helicopter: { ...PLAIN, max: 200, step: 20 }, boat: { ...PLAIN, max: 60, step: 10 }, bus: { ...PLAIN, max: 60, step: 10 }
};

const BAND = 0.13; // share of the scale beyond `max`, for nitro

// 0..1 along the scale. top: the highest speed with nitro
function shareOf({ max }, kmh, top) {
  if (!top || top <= max) return Math.min(1, Math.max(0, kmh / max));
  return kmh <= max ? Math.max(0, kmh / max) * (1 - BAND) : 1 - BAND + BAND * Math.min(1, (kmh - max) / (top - max));
}

export { BAND, GAUGES, MODES, shareOf };
