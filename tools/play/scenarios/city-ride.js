// Rides the letter tube in Cogwheel City up to the tower and down again, with a picture every so often.
//
//   node tools/play/play.js tools/play/scenarios/city-ride.js 1280 720
//   EVERY=1.5 (seconds between pictures), TOUCH=1 (a tap on the button in place of the E key)
module.exports = async (page, h) => {
  const { toWorld, teleport, W } = require('../common')(page, h);
  await toWorld('city');
  const every = Number(process.env.EVERY || 1.5) * 1000;
  const where = () => W(() => { const { runtime, game } = window.__WONDER__; const p = runtime.player; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), riding: !!game.getState().ride, near: game.getState().nearCable }; });
  for (const [name, x, z] of [['up', -8.2, 32.6], ['down', null, null]]) {
    if (x !== null) await teleport(x, z, -Math.PI / 2);
    await h.wait(1200);
    h.log(name, 'before', JSON.stringify(await where()));
    await h.shot(`ride-${name}-0`);
    if (process.env.TOUCH) await page.locator('[data-testid="action-button"], .action-button').first().tap();
    else await page.keyboard.press('KeyE');
    for (let i = 1; i <= 12; i++) {
      await h.wait(every);
      const now = await where();
      await h.shot(`ride-${name}-${i}`);
      h.log(name, i, JSON.stringify(now), JSON.stringify(await W(() => window.__WONDER__.stats())));
      if (!now.riding) break;
    }
  }
};
