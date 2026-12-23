// Pumps up a soft animal of Lantern Fair while Milo stands on it, walks him off, and has him jump up and bounce on it.
//
//   node tools/play/play.js tools/play/scenarios/funfair-pump.js 1280 720
module.exports = async (page, h) => {
  const { toWorld, teleport, tap, W } = require('../common')(page, h);
  await toWorld('funfair');
  const animal = await W(() => { const s = window.__WONDER__.world.job.spots[0]; return { x: s.x, y: s.y, z: s.z }; });
  const milo = () => W(() => { const p = window.__WONDER__.runtime.player; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), up: p.grounded, carried: !!window.__WONDER__.runtime.carry }; });
  h.log('the animal lies at', JSON.stringify(animal));
  await teleport(animal.x + 0.2, animal.z + 0.1, Math.PI);
  await h.wait(1200);
  h.log('standing on it:', JSON.stringify(await milo()));
  await h.shot('funfair-pump-flat');
  await tap('e');
  for (let i = 0; i < 6; i++) { h.log('  rising:', JSON.stringify(await milo())); if (i === 1) await h.shot('funfair-pump-rising'); await h.wait(110); }
  await h.wait(900);
  h.log('on its back:', JSON.stringify(await milo()));
  await h.shot('funfair-pump-full');
  let top = 0;
  for (let i = 0; i < 24; i++) { const at = await milo(); top = Math.max(top, at.y - animal.y); await h.wait(90); }
  h.log('highest over the ground while bouncing:', top.toFixed(2));
  await h.shot('funfair-pump-bounce');
  // Off it, and up again by himself.
  await h.hold('s', 900);
  await h.wait(1500);
  const off = await milo();
  h.log('walked off:', JSON.stringify(off));
  await W((to) => window.__WONDER__.walkTo(to.x, to.z, { hop: false, timeout: 2.5, within: 0.4 }), animal);
  h.log('walking into it:', JSON.stringify(await milo()));
  // A child runs at it and jumps: from each side in turn, he should land on its back and be bounced.
  for (const [name, dx, dz] of [['south', 0, 3.4], ['east', 3.4, 0], ['north', 0, -3.4], ['west', -3.4, 0]]) {
    await teleport(animal.x + dx, animal.z + dz, Math.atan2(-dx, -dz));
    await h.wait(700);
    await W((to) => { window.__bounced = 0; window.__stop = window.__WONDER__.events.on('bounce', () => { window.__bounced++; }); }, animal);
    const going = W((to) => window.__WONDER__.walkTo(to.x, to.z, { hop: true, timeout: 4, within: 0.25 }), animal);
    top = 0;
    for (let i = 0; i < 30; i++) { const at = await milo(); top = Math.max(top, at.y - animal.y); await h.wait(80); }
    await going;
    h.log('running at it from the', name + ':', 'bounced', await W(() => { window.__stop(); return window.__bounced; }), 'times, highest', top.toFixed(2), JSON.stringify(await milo()));
  }
  await h.shot('funfair-pump-again');
};
