// Flies to a world, takes a picture where Milo lands, walks him forward a little and takes another,
// and prints what a frame costs to draw.
//
//   WORLD=town node tools/play/play.js tools/play/scenarios/look-world.js 1280 720
module.exports = async (page, h) => {
  const { toWorld, W } = require('../common')(page, h);
  const world = process.env.WORLD || 'forest';
  await toWorld(world);
  await h.shot(`${world}-arrive`);
  const here = await h.snap();
  h.log('Milo:', JSON.stringify(here && here.player));
  await h.hold('w', 2000);
  await h.wait(600);
  await h.shot(`${world}-walked`);
  h.log('a frame costs:', JSON.stringify(await W(() => window.__WONDER__.stats())));
};
