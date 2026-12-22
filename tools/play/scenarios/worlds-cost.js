// What each world costs to draw, in draw calls and triangles: on the view it starts with, on every picture-quality
// level. With AROUND=1 also from its middle looking eight ways and from four places near its edge looking in, on Low
// and on High, since nobody stands still in a big world.
//
//   node tools/play/play.js tools/play/scenarios/worlds-cost.js 1280 720 '?debug'
//
//   WORLDS=town,railway     only these (all of them unless told otherwise)
//   PART=1/3                a share of the worlds, so that three of these can run side by side
//   AROUND=1                the other views too
//   SHOTS=1                 a picture of each starting view: tools/play/shots/cost-<world>-<level>.png
module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  const [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
  const all = process.env.WORLDS?.split(',') || (await W(() => window.__WONDER__.worlds.map((world) => world.id)));
  const worlds = all.filter((_, i) => i % parts === part - 1);
  const cost = () => W(() => { const s = window.__WONDER__.stats(); return { calls: s.drawCalls, triangles: s.triangles }; });
  const say = (s) => `${s.calls} calls, ${s.triangles} triangles`;
  const level = (quality, ms) => W((quality) => window.__WONDER__.settings.getState().update({ quality }), quality).then(() => h.wait(ms));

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
      await h.wait(2500);
    }
    for (const quality of ['low', 'medium', 'high']) {
      await level(quality, 3000);
      h.log(world, quality, 'start:', say(await cost()));
      if (process.env.SHOTS) await h.shot(`cost-${world}-${quality}`);
    }
    if (!process.env.AROUND) continue;
    const reach = await W(() => window.__WONDER__.world.config.size * 0.27);
    const views = Array.from({ length: 8 }, (_, i) => ({ from: 'middle', x: 0, z: 0, yaw: (i * Math.PI) / 4 }));
    for (let i = 0; i < 4; i++) { const way = (i * Math.PI) / 2 + 0.4; views.push({ from: 'edge', x: Math.sin(way) * reach, z: Math.cos(way) * reach, yaw: way + Math.PI }); }
    for (const quality of ['low', 'high']) {
      await level(quality, 1500);
      const seen = { middle: [], edge: [] };
      for (const { from, x, z, yaw } of views) {
        await W((to) => {
          const w = window.__WONDER__;
          w.teleport(to);
          w.input.cameraDragX = -Math.atan2(Math.sin(to.yaw - w.runtime.camera.yaw), Math.cos(to.yaw - w.runtime.camera.yaw)) / 0.006;
        }, { x, z, yaw });
        await h.wait(1300);
        seen[from].push(await cost());
      }
      const range = (list, key) => `${Math.min(...list.map((s) => s[key]))} to ${Math.max(...list.map((s) => s[key]))}`;
      for (const from of ['middle', 'edge']) h.log(world, quality, `${from}:`, `${range(seen[from], 'calls')} calls, ${range(seen[from], 'triangles')} triangles`);
    }
  }
};
