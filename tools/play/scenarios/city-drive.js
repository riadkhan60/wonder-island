// Milo's hover racer in Cogwheel City, driven about between games: standing in its bay, got into, driven round the
// park and over the grass, hopped, left again; and in the Hover Cup, the arrow that shows the way back to the road.
//
//   node tools/play/play.js tools/play/scenarios/city-drive.js 1280 720
//
// QUALITY sets the graphics; PARTS=drive,stray plays only some of it; TAP=1 (with TOUCH=1) plays with fingers on the
// screen. Pictures: drive-<name>.png, by touch drive-<name>-<width>.png.
module.exports = async (page, h) => {
  const { toWorld, teleport, start, W } = require('../common')(page, h);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('city');
  const parts = (process.env.PARTS || 'drive,stray').split(',');
  const look = () => W(() => {
    const { game, runtime } = window.__WONDER__;
    const s = game.getState();
    const f = (v) => +(+v).toFixed(2);
    return { vehicle: s.vehicle && { kind: s.vehicle.kind, mode: s.vehicle.mode, near: s.nearVehicle }, player: [f(runtime.player.x), f(runtime.player.z)], carry: !!runtime.carry, shot: runtime.shot && [f(runtime.shot.x), f(runtime.shot.y), f(runtime.shot.z)] };
  });
  const picture = async (name) => { h.log(name, JSON.stringify(await look()), JSON.stringify(await W(() => window.__WONDER__.stats()))); await h.shot(`drive-${name}${process.env.TAP ? `-${page.viewportSize().width}` : ''}`); };
  const fingers = process.env.TAP ? await require('../fingers')(page, { ArrowLeft: '.steer--left', ArrowRight: '.steer--right', ArrowUp: '.pedal--go', ArrowDown: '.pedal--brake', Space: '.hover-hop' }) : null;
  /** Gets in and out again: with the button that offers it, or with its key. */
  const use = () => (fingers ? page.locator('.kart-pad__action, .pad__talk').first().tap({ timeout: 5000 }) : page.keyboard.press('KeyE'));
  const hold = async (keys, ms, then) => { if (fingers) { await fingers(keys); await h.wait(ms); if (then) await then(); return fingers([]); } for (const key of keys) await page.keyboard.down(key); await h.wait(ms); if (then) await then(); for (const key of keys) await page.keyboard.up(key); };

  if (parts.includes('drive')) {
    await teleport(30, 55.4, Math.PI);
    await h.wait(1800);
    await picture('bay');
    await use();
    await h.wait(1600);
    await picture('in');
    await hold(['ArrowUp'], 1200);
    await hold(['ArrowUp', 'ArrowLeft'], 900, () => picture('turn'));
    await hold(['ArrowUp', 'Space'], 700, () => picture('hop'));
    await hold(['ArrowUp'], 1500, () => picture('away'));
    await h.wait(1800);
    await use();
    await h.wait(1800);
    await picture('out');
  }
  if (parts.includes('stray')) {
    await start('hovering');
    await h.wait(3200);
    await hold(['ArrowUp'], 1600);
    await hold(['ArrowUp', 'ArrowRight'], 1500);
    await hold(['ArrowUp'], 700);
    await h.wait(900);
    await picture('stray');
    await h.wait(700);
    await hold(['ArrowRight'], 900);
    await h.wait(800);
    await picture('stray-back');
  }
};
