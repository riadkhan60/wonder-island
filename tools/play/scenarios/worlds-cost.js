// What each world costs to draw, in draw calls and triangles: on the view it starts with, on every level of picture
// quality. With ALL_OVER=14 also from every place Milo can stand on, 14 metres apart, looking eight ways from each.
//
//   node tools/play/play.js tools/play/scenarios/worlds-cost.js 1280 720 '?debug'
//   ALL_OVER=14 node tools/play/play.js tools/play/scenarios/worlds-cost.js 320 180 '?debug'
//
// The brief allows 150 draw calls and 400,000 triangles at 1280×720 on High. What is drawn depends on the shape of the
// picture and not on its size, and a small one is drawn many times as fast: 320×180 says what 1280×720 costs.
//
//   WORLDS=town,railway     only these (all of them unless told otherwise)
//   PART=1/3                a share of the worlds, so that three of these can run side by side
//   LEVELS=high             only these levels (low, medium and high; all over, low and high)
//   NEAR=20,-14,30          all over one part only: 30 metres round that place
//   WHAT=1                  the heaviest things in the dearest view, and a picture of it
//   SHOTS=1                 a picture of each starting view: tools/play/shots/cost-<world>-<level>.png
//
// Ends with an error if a view on High is over what the brief allows.
module.exports = async (page, h) => {
  const { W, until, settled } = require('../common')(page, h);
  const [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
  const all = process.env.WORLDS?.split(',') || (await W(() => window.__WONDER__.worlds.map((world) => world.id)));
  const worlds = all.filter((_, i) => i % parts === part - 1);
  const levels = (own) => process.env.LEVELS?.split(',') || own;
  const step = Number(process.env.ALL_OVER || 0);
  const over = [];
  const judge = (world, quality, calls, triangles) => { if (quality === 'high' && (calls > 150 || triangles > 400000)) over.push(world); };

  /** Milo at each place in turn, looking eight ways: what is drawn, once the picture has followed him there. */
  const allOver = async (world, quality) => {
    const size = await W(() => window.__WONDER__.world.config.size);
    const [aboutX, aboutZ, reach] = process.env.NEAR ? process.env.NEAR.split(',').map(Number) : [0, 0, size / 2];
    const views = [];
    for (let x = aboutX - reach; x <= aboutX + reach; x += step) for (let z = aboutZ - reach; z <= aboutZ + reach; z += step) {
      if (Math.hypot(x - aboutX, z - aboutZ) > reach) continue;
      const seen = await W(async ([x, z]) => {
        const { runtime, input, teleport, world, stats, game } = window.__WONDER__;
        if (world.supportHeight(x, z) <= world.config.deepWaterLimit) return null;
        const frames = (n) => new Promise((done) => { const next = () => (n-- > 0 ? requestAnimationFrame(next) : done()); next(); });
        // Nothing that is found on the way may stop the game with a card.
        game.setState({ celebrations: [] });
        teleport({ x, z, yaw: 0 });
        await frames(3);
        if (Math.hypot(runtime.player.x - x, runtime.player.z - z) > 3) return null;
        const out = [];
        for (let k = 0; k < 8; k++) {
          const yaw = (k * Math.PI) / 4;
          input.cameraDragX = -Math.atan2(Math.sin(yaw - runtime.camera.yaw), Math.cos(yaw - runtime.camera.yaw)) / 0.006;
          runtime.camera.yaw = yaw;
          await frames(3);
          const { drawCalls, triangles } = stats();
          out.push({ x: Math.round(x), z: Math.round(z), way: k * 45, calls: drawCalls, triangles });
        }
        return out;
      }, [x, z]);
      if (seen) views.push(...seen);
    }
    const dearest = (by) => views.reduce((a, b) => (b[by] > a[by] ? b : a));
    const [calls, triangles] = [dearest('calls'), dearest('triangles')];
    const at = (v) => `from ${v.x}, ${v.z} looking ${v.way}°`;
    h.log(world, quality, `all over: ${views.length} views, at most ${calls.calls} calls (${at(calls)}), at most ${triangles.triangles} triangles (${at(triangles)}), half of them under ${views.map((v) => v.triangles).sort((a, b) => a - b)[views.length >> 1]}`);
    judge(world, quality, calls.calls, triangles.triangles);
    if (!process.env.WHAT) return;
    await W(async ({ x, z, way }) => {
      const { runtime, input, teleport } = window.__WONDER__;
      const yaw = (way * Math.PI) / 180;
      teleport({ x, z, yaw: 0 });
      await new Promise((done) => setTimeout(done, 600));
      input.cameraDragX = -Math.atan2(Math.sin(yaw - runtime.camera.yaw), Math.cos(yaw - runtime.camera.yaw)) / 0.006;
      runtime.camera.yaw = yaw;
    }, triangles);
    await h.wait(1500);
    await h.shot(`cost-${world}-${quality}-dearest`);
    for (const thing of (await W(() => window.__WONDER__.breakdown())).slice(0, 24)) h.log('  ', JSON.stringify(thing));
  };

  await W(() => window.__WONDER__.settings.getState().update({ quality: 'medium', openWorlds: true, voice: false, musicOn: false, soundOn: false }));
  await W(() => window.__WONDER__.progress.getState().reset());
  await h.wait(800);
  await page.locator('.menu__play').click({ force: true });
  await h.wait(2500);
  for (const world of worlds) {
    if ((await W(() => window.__WONDER__.snapshot().world)) !== world) {
      await W((to) => window.__WONDER__.game.getState().takeOff(to), world);
      await h.wait(300);
      if (!(await until((to) => { const g = window.__WONDER__.game.getState(); return window.__WONDER__.world.id === to && g.flight === null && g.worldReady; }, world, 120000))) throw new Error(`never landed in ${world}`);
      await h.wait(1000);
    }
    await settled();
    if (!step) {
      for (const quality of levels(['low', 'medium', 'high'])) {
        await W((quality) => window.__WONDER__.settings.getState().update({ quality }), quality);
        await h.wait(1500);
        await settled();
        const { drawCalls, triangles } = await W(() => window.__WONDER__.stats());
        h.log(world, quality, `start: ${drawCalls} calls, ${triangles} triangles`);
        judge(world, quality, drawCalls, triangles);
        if (process.env.SHOTS) await h.shot(`cost-${world}-${quality}`);
      }
      continue;
    }
    // Stars are marked as found, so that none is found on the way and shown off.
    await W((id) => window.__WONDER__.progress.getState().apply((p) => ({ ...p, [id]: { ...p[id], stars: window.__WONDER__.world.stars.map((star) => star.id) } })), world);
    for (const quality of levels(['low', 'high'])) {
      await W((quality) => window.__WONDER__.settings.getState().update({ quality }), quality);
      await settled();
      await allOver(world, quality);
    }
  }
  if (over.length) throw new Error(`over what the brief allows: ${[...new Set(over)].join(', ')}`);
};
