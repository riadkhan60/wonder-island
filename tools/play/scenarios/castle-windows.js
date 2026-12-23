// Goes to the sleepy windows of Storybook Castle, one after another, and opens each: a picture of it shut, one while it swings open and one of the word it makes.
//
//   WINDOWS=rainbow,cupcake node tools/play/play.js tools/play/scenarios/castle-windows.js 1280 720
//
// VOICE=1 gives the page a voice that only pretends (the card with the words then has its speaker). QUALITY=low|medium|high.
module.exports = async (page, h) => {
  const { toWorld, teleport, W } = require('../common')(page, h);
  const { width } = page.viewportSize();
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  if (process.env.VOICE) await require('../pretend-voice')(page);
  await toWorld('castle');
  h.log('start', JSON.stringify(await W(() => window.__WONDER__.stats())));
  const spots = await W(() => window.__WONDER__.world.job.spots.map((s) => ({ id: s.id, x: s.x, z: s.z, turn: s.turn })));
  const wanted = (process.env.WINDOWS || 'rainbow,sunflower,starfish,snowman,cupcake,butterfly').split(',');
  for (const word of wanted) {
    const spot = spots.find((s) => s.id.endsWith(word));
    if (!spot) { h.log('no such window', word, JSON.stringify(spots)); continue; }
    // Two metres before it, looking at it.
    const yaw = spot.turn + Math.PI;
    await teleport(spot.x + Math.sin(spot.turn) * 1.9, spot.z + Math.cos(spot.turn) * 1.9, yaw);
    await W((to) => {
      const { runtime, input } = window.__WONDER__;
      const left = Math.atan2(Math.sin(to - runtime.camera.yaw), Math.cos(to - runtime.camera.yaw));
      input.cameraDragX = -left / 0.006;
      runtime.camera.yaw = to;
    }, yaw);
    await h.wait(1500);
    await h.shot(`window-${width}-${word}-a`);
    if (process.env.TOUCH) await page.locator('.pad__talk').tap();
    else await page.keyboard.press('e');
    await h.wait(450);
    await h.shot(`window-${width}-${word}-b`);
    await h.wait(2300);
    await h.shot(`window-${width}-${word}-c`);
    h.log(word, JSON.stringify(await W(() => ({ jobs: window.__WONDER__.progress.getState().progress.castle.jobs, stats: window.__WONDER__.stats() }))));
  }
};
