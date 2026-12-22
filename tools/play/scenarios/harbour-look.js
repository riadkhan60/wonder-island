// Looks at Puffin Harbour from chosen places in the air and takes a picture of each.
//
//   VIEWS=quay,shop node tools/play/play.js tools/play/scenarios/harbour-look.js 1280 720
const VIEWS = {
  bay: [0, 48, 82, 0, 0, -10],
  mouth: [-24, 16, -38, 4, 1, -66],
  quay: [16, 9, 12, 14, 2, 38],
  west: [-30, 12, -4, -60, 1, -10],
  east: [30, 10, 6, 62, 2, 4],
  hill: [-20, 9, 34, -44, 5, 54],
  shop: [22, 4.5, 29, 22, 1.8, 38.5],
  market: [40, 4.5, 28, 40, 1.8, 39],
  office: [48, 7, 24, 61, 3, 20],
  boatyard: [48, 5, -2, 62, 2, -5],
  chart: [-48, 5, 9, -61, 3, 2],
  burrow: [-50, 4.5, -36, -60, 1, -31],
  home: [-1, 3.5, 66, -8.2, 1, 61.5],
  rock: [-12, 7, -10, -25, 1, -24],
  music: [52, 5, -36, 61, 1, -36],
  net: [0, 0, 0, 0, 0, 0],
};
module.exports = async (page, h) => {
  const { toWorld, W } = require('../common')(page, h);
  await toWorld('harbour');
  for (const name of (process.env.VIEWS || Object.keys(VIEWS).slice(0, 6).join(',')).split(',')) {
    let v = VIEWS[name];
    if (name === 'net') {
      const s = await W(() => window.__WONDER__.world.job.spots[0]);
      v = [s.x + 1.6, s.y + 1.3, s.z + 1.6, s.x, s.y + 0.6, s.z];
    }
    // Held, for the harbour's own games put the usual camera back on every frame they are not played.
    await page.evaluate(([x, y, z, lookX, lookY, lookZ]) => { Object.defineProperty(window.__WONDER__.runtime, 'shot', { configurable: true, get: () => ({ x, y, z, lookX, lookY, lookZ }), set() {} }); }, v);
    await h.wait(700);
    await h.shot(`harbour-${name}`);
  }
  h.log('a frame costs:', JSON.stringify(await W(() => window.__WONDER__.stats())));
};
