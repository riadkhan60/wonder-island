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
  // A child runs at it and jumps from so many metres before its middle, holding on all the way: he should land on its back and be bounced.
  for (const [name, dx, dz] of [['south', 0, 1], ['east', 1, 0]]) {
    for (const from of [3.6, 3, 2.4, 1.9]) {
      await teleport(animal.x + dx * 7, animal.z + dz * 7, Math.atan2(-dx, -dz));
      await h.wait(500);
      await W((to) => {
        const wonder = window.__WONDER__;
        window.__bounced = 0;
        window.__top = 0;
        window.__stop = wonder.events.on('bounce', () => { window.__bounced++; });
        let jumped = false;
        window.__watch = setInterval(() => {
          const { x, y, z } = wonder.runtime.player;
          window.__top = Math.max(window.__top, y - to.y);
          if (!jumped && Math.hypot(x - to.x, z - to.z) < to.from) { jumped = true; wonder.jump(); }
        }, 4);
      }, { ...animal, from });
      await W((to) => window.__WONDER__.walkTo(to.x, to.z, { hop: false, timeout: 3, within: 0.25 }), animal);
      await h.wait(400);
      h.log('running at it from the', name, 'and jumping', from, 'm before its middle:', 'bounced', await W(() => { clearInterval(window.__watch); window.__stop(); return window.__bounced; }), 'times, highest', (await W(() => window.__top)).toFixed(2));
    }
  }
};
