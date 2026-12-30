// Lettering of the ice cream van of Wobbly Cone, a brand of this city only. What stays open shows the van's paint
const SIZE = 2048;
const PLUM = '#5b2145', CREAM = '#fff4dc', ROSE = '#ff5d92', MINT = '#7fdcb8', SUN = '#ffc93c', CHOC = '#6b3a22', WAFFLE = '#e3a04f', SKY = '#66c6ee';
// Places [x, y, width, height] in pixels
const PLACES = { left: [0, 0, 2048, 860], right: [0, 860, 2048, 640], front: [0, 1510, 620, 270], rear: [630, 1510, 620, 520], menu: [1260, 1510, 420, 520], sign: [1690, 1510, 350, 250], plate: [1690, 1780, 256, 128], badge: [0, 1790, 230, 230], board: [240, 1790, 380, 230] };
const uv = ([x, y, w, h]) => [x / SIZE, 1 - (y + h) / SIZE, w / SIZE, h / SIZE];
const SHEET = Object.fromEntries(Object.entries(PLACES).map(([name, place]) => [name, uv(place)]));

const font = (c, style, size) => { c.font = `${style} ${size}px "Arial Rounded MT Bold", Inter, Arial, sans-serif`; };

function scoop(c, x, y, r, tint, shade) {
  c.fillStyle = tint;
  c.beginPath();
  c.arc(x, y, r, Math.PI, 0);
  for (let i = 0; i < 4; i++) c.arc(x + r * (0.75 - i * 0.5), y, r * 0.25, 0, Math.PI);
  c.fill();
  c.fillStyle = shade;
  c.beginPath();
  c.ellipse(x - r * 0.38, y - r * 0.5, r * 0.2, r * 0.12, -0.7, 0, 7);
  c.fill();
}

// A cone with scoops, leaning a little
function cone(c, x, y, size, scoops, lean = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(lean);
  c.scale(size, size);
  c.fillStyle = WAFFLE;
  c.beginPath();
  c.moveTo(-0.5, 0);
  c.lineTo(0.5, 0);
  c.quadraticCurveTo(0.08, 1.4, 0, 1.45);
  c.quadraticCurveTo(-0.08, 1.4, -0.5, 0);
  c.fill();
  c.save();
  c.clip();
  c.strokeStyle = '#b8742c';
  c.lineWidth = 0.035;
  for (let i = -8; i < 9; i++) for (const s of [-1, 1]) { c.beginPath(); c.moveTo(i * 0.2, -0.1); c.lineTo(i * 0.2 + s * 0.9, 1.5); c.stroke(); }
  c.restore();
  scoops.forEach(([tint, shade], i) => scoop(c, (i % 2 ? 0.08 : -0.05), -0.02 - i * 0.55, 0.56 - i * 0.05, tint, shade));
  const top = -0.55 * scoops.length - 0.12;
  c.fillStyle = '#d7203c';
  c.beginPath();
  c.arc(0.02, top + 0.08, 0.14, 0, 7);
  c.fill();
  c.strokeStyle = '#5c8a35';
  c.lineWidth = 0.04;
  c.beginPath();
  c.moveTo(0.02, top - 0.04);
  c.quadraticCurveTo(0.08, top - 0.24, 0.24, top - 0.28);
  c.stroke();
  c.restore();
}

function lolly(c, x, y, size, tints, lean) {
  c.save();
  c.translate(x, y);
  c.rotate(lean);
  c.scale(size, size);
  c.fillStyle = '#e9c48e';
  c.fillRect(-0.07, 0.5, 0.14, 0.55);
  c.beginPath();
  c.roundRect(-0.34, -0.8, 0.68, 1.4, [0.34, 0.34, 0.08, 0.08]);
  c.save();
  c.clip();
  tints.forEach((tint, i) => { c.fillStyle = tint; c.fillRect(-0.4, -0.8 + i * 1.4 / tints.length, 0.8, 1.4 / tints.length + 0.01); });
  c.fillStyle = 'rgba(255,255,255,0.45)';
  c.fillRect(-0.24, -0.6, 0.08, 0.95);
  c.restore();
  c.restore();
}

function sprinkles(c, x, y, w, h, count, seed = 3) {
  let s = seed;
  const next = () => (s = (s * 16807) % 2147483647) / 2147483647;
  c.lineCap = 'round';
  c.lineWidth = 7;
  for (let i = 0; i < count; i++) {
    const px = x + next() * w, py = y + next() * h, a = next() * 7;
    c.strokeStyle = [ROSE, MINT, SUN, SKY, PLUM][Math.floor(next() * 5)];
    c.beginPath();
    c.moveTo(px, py);
    c.lineTo(px + Math.cos(a) * 15, py + Math.sin(a) * 15);
    c.stroke();
  }
}

// Cream that runs down over the paint from `y`
function drips(c, w, y, step, long) {
  c.fillStyle = CREAM;
  c.beginPath();
  c.moveTo(0, y - 6);
  const count = Math.round(w / step);
  for (let i = 0; i < count; i++) {
    const x = i * w / count, d = w / count, drop = y + long * (0.35 + 0.65 * Math.abs(Math.sin(i * 2.4 + 1)));
    c.lineTo(x, y + 8);
    c.quadraticCurveTo(x + d * 0.1, drop * 0.5 + y * 0.5, x + d * 0.18, drop);
    c.quadraticCurveTo(x + d * 0.42, drop + d * 0.34, x + d * 0.66, drop);
    c.quadraticCurveTo(x + d * 0.74, y + 12, x + d, y + 8);
  }
  c.lineTo(w, y - 6);
  c.fill();
}

function name(c, x, y, size) {
  c.save();
  c.translate(x, y);
  c.textAlign = 'center';
  c.lineJoin = 'round';
  font(c, '900', size);
  for (const [text, dy, tint] of [['Wobbly', 0, ROSE], ['Cone', size * 0.92, PLUM]]) {
    let at = -c.measureText(text).width / 2;
    [...text].forEach((letter, i) => {
      const wide = c.measureText(letter).width;
      c.save();
      c.translate(at + wide / 2, dy + Math.sin(i * 1.9 + dy) * size * 0.07);
      c.rotate(Math.sin(i * 2.3 + 1) * 0.12);
      c.strokeStyle = '#ffffff';
      c.lineWidth = size * 0.17;
      c.strokeText(letter, 0, 0);
      c.fillStyle = tint;
      c.fillText(letter, 0, 0);
      c.restore();
      at += wide;
    });
  }
  c.restore();
}

// waist: how far down (0..1) the two colours of the body meet
function iceCreamArt(waist) {
  return (c) => {
    const cell = (place, draw) => {
      const [x, y, w, h] = PLACES[place];
      c.save();
      c.beginPath();
      c.rect(x, y, w, h);
      c.clip();
      c.translate(x, y);
      draw(w, h);
      c.restore();
    };
    cell('left', (w, h) => {
      const line = h * waist;
      drips(c, w, line, 92, 74);
      sprinkles(c, 560, 60, 1400, line - 90, 60);
      name(c, 1080, 262, 156);
      cone(c, 1500, 262, 118, [['#ffb3cd', '#ffe1ec'], ['#bff0dc', '#ecfff7'], ['#fff0b8', '#fffbe8']], 0.14);
      lolly(c, 1735, 172, 78, ['#ff4f6d', '#ff9f45', '#ffd84d'], 0.2);
      lolly(c, 610, 300, 112, ['#66c6ee', '#ffffff', '#ff5d92'], -0.18);
      c.fillStyle = CHOC;
      c.textAlign = 'center';
      font(c, '800', 42);
      c.fillText('melts hearts since breakfast', 1080, 494, 640);
      c.fillStyle = 'rgba(255,255,255,0.92)';
      font(c, '900', 58);
      c.fillText('SOFT SERVE  •  SUNDAES  •  LOLLIES', 1024, h * 0.86, 1000);
    });
    cell('right', (w, h) => {
      drips(c, w, h * waist, 92, 56);
      cone(c, 122, 175, 96, [['#ffb3cd', '#ffe1ec'], ['#bff0dc', '#ecfff7']], -0.12);
      c.fillStyle = 'rgba(255,255,255,0.92)';
      c.textAlign = 'center';
      font(c, '900', 50);
      c.fillText('QUEUE HERE FOR HAPPINESS', 850, h * 0.88, 700);
    });
    cell('front', (w, h) => drips(c, w, h * waist, 62, 24));
    cell('rear', (w, h) => {
      const line = h * waist;
      drips(c, w, line, 62, 46);
      c.textAlign = 'center';
      c.fillStyle = PLUM;
      font(c, '900', 26);
      c.fillText('I BRAKE FOR', 198, 262, 150);
      c.fillText('SPRINKLES', 198, 294, 150);
      c.save();
      c.translate(424, 274);
      c.rotate(0.06);
      c.fillStyle = SUN;
      c.beginPath();
      c.roundRect(-76, -36, 152, 74, 12);
      c.fill();
      c.fillStyle = PLUM;
      font(c, '900', 22);
      c.fillText('MIND THE', 0, -5, 130);
      c.fillText('LITTLE ONES', 0, 24, 136);
      c.restore();
    });
    cell('menu', (w, h) => {
      c.fillStyle = CREAM;
      c.fillRect(0, 0, w, h);
      c.fillStyle = ROSE;
      c.fillRect(0, 0, w, 84);
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      font(c, '900', 52);
      c.fillText('MENU', w / 2, 60);
      const list = [['Wobbly Classic', '3.50', '#fff0b8'], ['Pink Panic', '4.00', '#ffb3cd'], ['Mint Condition', '4.50', '#bff0dc'], ['Choc Landing', '5.00', '#8a5230'], ['Triple Trouble', '6.50', '#66c6ee'], ['Lolly Folly', '2.50', '#ff9f45']];
      list.forEach(([text, price, tint], i) => {
        const y = 128 + i * 64;
        cone(c, 38, y - 8, 21, [[tint, '#ffffff']]);
        c.fillStyle = PLUM;
        c.textAlign = 'left';
        font(c, '800', 33);
        c.fillText(text, 70, y + 10, 240);
        c.textAlign = 'right';
        c.fillText(`$${price}`, w - 16, y + 10);
      });
    });
    cell('sign', (w, h) => {
      c.fillStyle = PLUM;
      c.fillRect(0, 0, w, h);
      c.fillStyle = SUN;
      c.textAlign = 'center';
      font(c, '900', 74);
      c.fillText('ICE', w / 2, 100);
      c.fillText('CREAM', w / 2, 190, w - 30);
    });
    cell('plate', (w, h) => {
      c.fillStyle = '#f3c21c';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#1d2c56';
      c.fillRect(0, 0, w, 24);
      c.textAlign = 'center';
      font(c, '900', 58);
      c.fillText('2 SCOOPS', w / 2, 90, w - 16);
    });
    cell('badge', (w) => {
      c.fillStyle = '#ffffff';
      c.beginPath();
      c.arc(w / 2, w / 2, w / 2 - 4, 0, 7);
      c.fill();
      cone(c, w / 2, 108, 66, [['#ff8fb4', '#ffe1ec']]);
    });
    // The board inside with what there is on top
    cell('board', (w, h) => {
      c.fillStyle = '#2b2f33';
      c.fillRect(0, 0, w, h);
      sprinkles(c, 10, 10, w - 20, h - 20, 40, 11);
      c.fillStyle = '#ffffff';
      c.textAlign = 'center';
      font(c, '800', 42);
      ['sprinkles 50c', 'hot fudge 75c', 'extra wobble: free'].forEach((text, i) => c.fillText(text, w / 2, 70 + i * 60, w - 30));
    });
  };
}

export { SHEET, SIZE, cone, iceCreamArt };
