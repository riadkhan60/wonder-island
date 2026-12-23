// Looks at the places of Cogwheel City one after another and prints what each costs to draw.
//
//   PLACES=start,square node tools/play/play.js tools/play/scenarios/city-look.js 1280 720
//
// To look any way from anywhere, name the spots yourself, each with where Milo stands and what to look towards:
//
//   SPOTS='{"door":[-2,61,-8.2,62.5]}' node tools/play/play.js tools/play/scenarios/city-look.js 1280 720
//
// QUALITY=low (or medium) looks at the other graphics settings.
const PLACES = {
  start: [0, 64, Math.PI],
  pot: [-3.4, 58.6, -2.4],
  avenue: [0, 40, Math.PI],
  square: [0, 17, Math.PI],
  switch: [0, 5.6, Math.PI],
  gears: [-36, 5, Math.PI],
  sorting: [31.4, 6, Math.PI],
  wheel: [-44, 20, -2.2],
  roofs: [-24, 26, Math.PI],
  yard: [-33, -34, Math.PI],
  tower: [0, -33, Math.PI],
  music: [32, -39, 3.1],
  park: [16, 34, 1.9],
  glass: [-26, 56, -1.2],
  hangar: [29, 51, 0.5],
  hill: [-33, 36, -2],
  hop: [-62, -30, 0],
  grid: [-16, 45, Math.PI / 2],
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
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('city');
  const look = async (name, x, z, yaw) => {
    await teleport(x, z, yaw);
    await turnTo(yaw);
    await h.wait(1500);
    await h.shot(`city-${name}`);
    h.log(name, JSON.stringify(await W(() => window.__WONDER__.stats())));
  };
  if (process.env.SPOTS) {
    for (const [name, [x, z, toX, toZ]] of Object.entries(JSON.parse(process.env.SPOTS))) await look(name, x, z, Math.atan2(toX - x, toZ - z));
    return;
  }
  for (const name of (process.env.PLACES || Object.keys(PLACES).join(',')).split(',')) await look(name, ...PLACES[name]);
};
