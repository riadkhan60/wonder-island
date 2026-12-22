// Looks at Whistle Junction from places all over it, as a child sees it with the camera behind Milo.
//
//   node tools/play/play.js tools/play/scenarios/railway-look.js 1280 720
module.exports = async (page, h) => {
  const { toWorld, teleport, W } = require('../common')(page, h);
  await toWorld('railway');
  await h.shot('railway-arrive');
  h.log('a frame costs:', JSON.stringify(await W(() => window.__WONDER__.stats())));
  const places = {
    platform: [-10, 42, Math.PI - 0.3], yard: [-37, 24, Math.PI], shed: [-45, 9, 2.4], tunnel: [-56, -6, Math.PI], inside: [-56, -20, Math.PI], viaduct: [52, -8, 2.7], line: [0, -34, Math.PI],
    halts: [13, 20, Math.PI + 0.1], box: [22, 28, Math.PI / 2], home: [-4, 54, -0.6], trunks: [24, 63, 1.4], ferns: [-34, -24, -2.4], hill: [-24, 56, -1.2], music: [34, 27, 1.8],
  };
  const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(places);
  for (const name of only) {
    await teleport(...places[name]);
    await h.wait(900);
    // A star or a sticker found on the way is celebrated: say thank you and carry on.
    for (let i = 0; i < 4 && (await page.getByRole('button', { name: 'Keep playing' }).count()); i++) { await page.getByRole('button', { name: 'Keep playing' }).first().click({ force: true }); await h.wait(500); }
    await h.wait(700);
    await h.shot(`railway-${name}`);
    h.log(name, JSON.stringify(await W(() => window.__WONDER__.stats())));
  }
};
