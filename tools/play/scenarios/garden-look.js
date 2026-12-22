// Looks at the places of Dewdrop Garden one after another and prints what each costs to draw.
//
//   PLACES=start,village node tools/play/play.js tools/play/scenarios/garden-look.js 1280 720
const PLACES = {
  start: [0, 58, Math.PI],
  teapot: [-2, 66, -Math.PI / 2 - 0.4],
  leaf: [-9, 14, -Math.PI / 2],
  village: [38, 31, 1.5],
  stair: [24, 20, 2.2],
  can: [48, 17, 2.4],
  apple: [46, -6, 2.4],
  pond: [6, 0, Math.PI],
  bridge: [23, -28, Math.PI],
  toadstools: [-45, -1, Math.PI],
  patch: [-22, 27, -Math.PI / 2],
  flowers: [22, 6, 1.9],
  dew: [-46, -24, Math.PI],
  drum: [34, -48, Math.PI],
  drop: [13, 18, Math.PI],
};
module.exports = async (page, h) => {
  const { toWorld, teleport, W } = require('../common')(page, h);
  // The best graphics, whatever this computer can manage.
  await W(() => window.__WONDER__.settings.setState({ quality: 'high' }));
  await toWorld('garden');
  for (const name of (process.env.PLACES || Object.keys(PLACES).join(',')).split(',')) {
    const [x, z, yaw] = PLACES[name];
    await teleport(x, z, yaw);
    await h.wait(1800);
    await h.shot(`garden-${name}`);
    h.log(name, JSON.stringify(await W(() => window.__WONDER__.stats())));
  }
};
