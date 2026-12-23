// Looks at the places of Lantern Fair one after another and prints what each costs to draw.
//
//   PLACES=start,wheel node tools/play/play.js tools/play/scenarios/funfair-look.js 1280 720
//   QUALITY=low ...                      on other graphics than the best
//
// To look any way from anywhere, name the spots yourself, each with where Milo stands and what to look towards:
//
//   SPOTS='{"stage":[-24,2,-30,-15]}' node tools/play/play.js tools/play/scenarios/funfair-look.js 1280 720
const PLACES = {
  start: [-4, 76, 0, -27],
  home: [-4, 80, -11.6, 76.6],
  ball: [-9, 70, -10, 62],
  lake: [-1, 33, 0, 0],
  wheel: [0, -17, 0, -27],
  hanging: [24, -24, 28, -38.5],
  hoops: [27, 1, 27.5, -14],
  golf: [29, 24, 29, 9],
  coaster: [44, 50, 44, 35],
  carousel: [-18, 20, -29, 15],
  stage: [-28, 2, -30, -15],
  helter: [-24, -30, -37, -33],
  music: [9.5, 44, 9.5, 33],
  tree: [2, -56, 4, -73],
  drums: [40, 20, 46, 12],
  soft: [-12, 48, -12.5, 40.5],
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
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('funfair');
  const spots = process.env.SPOTS ? JSON.parse(process.env.SPOTS) : Object.fromEntries((process.env.PLACES || Object.keys(PLACES).join(',')).split(',').map((name) => [name, PLACES[name]]));
  for (const [name, [x, z, toX, toZ]] of Object.entries(spots)) {
    const yaw = Math.atan2(toX - x, toZ - z);
    await teleport(x, z, yaw);
    await turnTo(yaw);
    await h.wait(1300);
    await h.shot(`funfair-${name}`);
    const { drawCalls, triangles } = await W(() => window.__WONDER__.stats());
    h.log(name.padEnd(10), String(drawCalls).padStart(4), 'calls', String(triangles).padStart(8), 'triangles');
  }
};
