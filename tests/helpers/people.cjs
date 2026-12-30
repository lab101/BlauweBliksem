// Stand-ins for what pedestrian-system.js draws besides the people themselves
const plain = () => ({ kind: 'casual', female: false, wear: [], child: false, jogs: false, look: {}, scale: 1, girth: 1, hair: 0.2, pace: 1, stoop: 0, stride: 1, armSwing: 1 });
const nothing = { begin() {}, draw() {}, end() {}, walk() {}, dress: () => [] };

const peopleStubs = {
  'three/webgpu': { Group: class {} },
  './companions.js': { createCompanions: () => nothing },
  './people-wear.js': { createWear: () => nothing },
  './people-types.js': { personOf: plain }
};

module.exports = { peopleStubs };
