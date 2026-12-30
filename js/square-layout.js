// Which screens hang on the walls around Times Square. Each keeps the proportions of its ads, so nothing is stretched
const RATIO = { landscape: 16 / 9, portrait: 0.5, banner: 4 }, GAP = 0.9, EDGE = 0.8, TICKER = 1.7; // m

// face: { x, z, nx, nz, width, base, top, corner } in metres; corner: -1 or 1 when the lowest screen goes on round the
// left or right end of the wall. Returns screens { s, y, w, h, format, round } with s along the wall from its middle
function layoutFace({ width, base, top, corner = 0, arm = 0 }, rand) {
  const room = width - EDGE * 2, screens = [];
  let y = base, last = null;
  if (corner) {
    const h = arm * 2 / RATIO.landscape;
    screens.push({ s: corner * (width / 2 - arm / 2), y: y + h / 2, w: arm, h, format: 'landscape', round: corner });
    // Tall ones beside it
    const tall = h * RATIO.portrait, left = width - arm - GAP - EDGE, many = Math.floor((left + GAP) / (tall + GAP)), space = many ? left / many : 0;
    for (let i = 0; i < many; i++) screens.push({ s: -corner * (width / 2 - EDGE - space * (i + 0.5)), y: y + h / 2, w: tall, h, format: 'portrait' });
    y += h + GAP;
  }
  const row = (formats, h) => {
    const wide = formats.reduce((sum, f) => sum + h * RATIO[f], 0), gap = (room - wide) / formats.length;
    let s = -room / 2 + gap / 2;
    for (const format of formats) {
      const w = h * RATIO[format];
      screens.push({ s: s + w / 2, y: y + h / 2, w, h, format });
      s += w + gap;
    }
    y += h + GAP;
  };
  // Rows as high as fill the wall from side to side
  const rows = [
    ['landscape'], ['landscape', 'landscape'], ['portrait', 'landscape'], ['landscape', 'portrait'], ['portrait', 'portrait'], ['portrait', 'portrait', 'portrait'],
    ['portrait', 'landscape', 'portrait'], ['landscape', 'portrait', 'landscape'], ['portrait', 'portrait', 'portrait', 'portrait'], ['banner'], ['landscape', 'landscape', 'landscape']
  ].map((formats) => ({ formats, h: (room - GAP * (formats.length - 1)) / formats.reduce((sum, f) => sum + RATIO[f], 0) })).filter(({ h }) => h >= 3.4 && h <= 21);
  while (y < top - 3.4) {
    if (last !== 'ticker' && last && rand() < 0.3 && top - y > 9) {
      screens.push({ s: 0, y: y + TICKER / 2, w: room, h: TICKER, format: 'ticker' });
      y += TICKER + GAP;
      last = 'ticker';
      continue;
    }
    const fit = rows.filter((r) => y + r.h <= top && r.formats.join() !== last);
    if (!fit.length) break;
    // Mostly large ones
    const pick = fit.sort((a, b) => b.h - a.h)[Math.floor(rand() ** 1.4 * fit.length)];
    row(pick.formats, pick.h);
    last = pick.formats.join();
    if (rand() < 0.2) y += 3;
  }
  return screens;
}

export { layoutFace };
