// Floats over the castle in one of Esme's bubbles: gets in at a hoop with the button, watches the whole way, and comes down.
//
//   FROM=den,courtyard,maze [DOWN=1] [TOUCH=1] [EVERY=3000] node tools/play/play.js tools/play/scenarios/castle-bubble.js 1280 720
//
// DOWN=1 asks to come down as soon as the bubble is on its way. Pictures bubble-<from>-a (at the hoop), -b, -c … (on the way), -z (down again).
module.exports = async (page, h) => {
  const { W, toWorld, teleport, until } = require('../common')(page, h);
  // The button of the moment: the round one on a touch screen, or E.
  const press = () => (process.env.TOUCH ? page.locator('.pad__talk').tap({ timeout: 4000 }) : page.keyboard.press('KeyE'));
  const every = Number(process.env.EVERY || 3500);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('castle');
  // The stars are marked as found, so that no card comes up beside a hoop.
  await W(() => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, stars: window.__WONDER__.world.stars.map((star) => star.id) } } })));
  const state = () => W(() => {
    const { bubble, nearBubble } = window.__WONDER__.game.getState();
    const p = window.__WONDER__.runtime.player;
    const f = (v) => +(+v).toFixed(1);
    return { to: bubble && bubble.to, along: bubble && f(bubble.along), near: nearBubble, milo: [f(p.x), f(p.y), f(p.z)] };
  });
  const stands = { den: [-59.2, 7.6, -0.7], courtyard: [5.4, 8, 0.64], maze: [68.8, -13.6, 2.42] };
  for (const from of (process.env.FROM || 'den').split(',')) {
    const [x, z, yaw] = stands[from];
    await teleport(x, z, yaw);
    await h.wait(2600);
    await h.shot(`bubble-${from}-a`);
    h.log(from, 'at the hoop', JSON.stringify(await state()), JSON.stringify(await W(() => window.__WONDER__.stats())));
    await press();
    const began = Date.now();
    await until(() => window.__WONDER__.game.getState().bubble !== null, null, 3000);
    await h.wait(700);
    await h.shot(`bubble-${from}-b`);
    if (process.env.DOWN) {
      await until(() => window.__WONDER__.game.getState().bubble.along > 5, null, 9000);
      await h.shot(`bubble-${from}-button`);
      await press();
    }
    for (const name of 'cdefghijkl') {
      await h.wait(every);
      const now = await state();
      if (now.to === null) break;
      await h.shot(`bubble-${from}-${name}`);
      h.log(name, JSON.stringify(now), JSON.stringify(await W(() => window.__WONDER__.stats())));
    }
    await until(() => window.__WONDER__.game.getState().bubble === null, null, 45000);
    await h.wait(350);
    await h.shot(`bubble-${from}-y`);
    await h.wait(1800);
    await h.shot(`bubble-${from}-z`);
    h.log(from, 'down again after', ((Date.now() - began) / 1000).toFixed(1), JSON.stringify(await state()));
  }
};
