// Looks at the places of Dewdrop Garden one after another and prints what each costs to draw.
//
//   PLACES=start,village node tools/play/play.js tools/play/scenarios/garden-look.js 1280 720
//
// The camera keeps looking north unless it is turned, as it is for a player who stands still. To look
// any way from anywhere, name the spots yourself, each with where Milo stands and what to look towards:
//
//   SPOTS='{"door":[-2,61,-8.2,62.5]}' node tools/play/play.js tools/play/scenarios/garden-look.js 1280 720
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
  /** Turns the camera to look a way. It goes back to where a player last turned it, so it is turned as a drag would. */
  const turnTo = (yaw) => W((to) => {
    const { runtime, input } = window.__WONDER__;
    const left = Math.atan2(Math.sin(to - runtime.camera.yaw), Math.cos(to - runtime.camera.yaw));
    input.cameraDragX = -left / 0.006;
    runtime.camera.yaw = to;
  }, yaw);
  // The best graphics, whatever this computer can manage.
  await W(() => window.__WONDER__.settings.setState({ quality: 'high' }));
  await toWorld('garden');
  if (process.env.SPOTS) {
    for (const [name, [x, z, toX, toZ]] of Object.entries(JSON.parse(process.env.SPOTS))) {
      const yaw = Math.atan2(toX - x, toZ - z);
      await teleport(x, z, yaw);
      await turnTo(yaw);
      await h.wait(1200);
      await h.shot(`garden-${name}`);
      h.log(name, JSON.stringify(await W(() => window.__WONDER__.stats())));
    }
    return;
  }
  for (const name of (process.env.PLACES || Object.keys(PLACES).join(',')).split(',')) {
    const [x, z, yaw] = PLACES[name];
    await teleport(x, z, yaw);
    await h.wait(1800);
    await h.shot(`garden-${name}`);
    h.log(name, JSON.stringify(await W(() => window.__WONDER__.stats())));
  }
};
