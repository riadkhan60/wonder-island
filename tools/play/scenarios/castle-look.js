// Looks at the places of Storybook Castle one after another and prints what each costs to draw.
//
//   PLACES=start,bridge node tools/play/play.js tools/play/scenarios/castle-look.js 1280 720
//
// To look any way from anywhere, name the spots yourself, each with where Milo stands and what to look towards:
//
//   SPOTS='{"hall":[-6,-12,-6,-24]}' node tools/play/play.js tools/play/scenarios/castle-look.js 1280 720
const PLACES = {
  start: [0, 72, 0, 20],
  home: [-3, 66, -8.4, 72.6],
  course: [0, 57, 40, 57],
  bridge: [0, 36, 0, 12],
  yard: [0, 9, 0, -20],
  hall: [-6, -12, -6, -24],
  library: [15, -12, 17, -22],
  garden: [8, 2, 15, 1.5],
  moat: [-38, 10, -30, 6],
  den: [-58, 6, -70, 1],
  stables: [22, 47, 31, 42],
  meadow: [-22, 52, -22, 38],
  maze: [54, -10, 69, -14],
  orchard: [2, -55, -8, -74],
  music: [-7, 9, -13, 2],
  hedge: [-45, -16, -45, -30],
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
  await toWorld('castle');
  const spots = process.env.SPOTS ? JSON.parse(process.env.SPOTS) : PLACES;
  for (const name of (process.env.PLACES || Object.keys(spots).join(',')).split(',')) {
    const [x, z, toX, toZ] = spots[name];
    const yaw = Math.atan2(toX - x, toZ - z);
    await teleport(x, z, yaw);
    await turnTo(yaw);
    await h.wait(1200);
    await h.shot(`castle-${name}`);
    h.log(name, JSON.stringify(await W(() => window.__WONDER__.stats())));
  }
};
