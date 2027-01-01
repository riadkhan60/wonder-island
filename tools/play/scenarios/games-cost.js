// What a world's action games cost to draw, in draw calls and triangles: at some moments near the start of each, and
// while walking and riding about between them.
//
//   WORLD=railway LEVELS=low,high node tools/play/play.js tools/play/scenarios/games-cost.js 1280 720
//
// GAMES=steaming,routing measures those games alone. Each figure is the dearest of six looks, half a second apart; in
// the games played at a wheel or on Shimmer, Milo is going along by then.
module.exports = async (page, h) => {
  const { W, toWorld, start, until, settled } = require('../common')(page, h);
  await W(() => window.__WONDER__.settings.getState().update({ voice: false, musicOn: false, soundOn: false }));
  await toWorld(process.env.WORLD || 'railway');
  const { games, host, vehicle } = await W(() => {
    const w = window.__WONDER__, g = w.game.getState(), v = g.shimmer || (g.drive && g.drive.kart);
    const first = w.world.npcs.find((n) => n.id === w.world.mission.host) || w.world.npcs[0];
    return { games: w.world.puzzles, host: { id: first.id, x: first.x, z: first.z }, vehicle: v && { x: v.x, z: v.z, yaw: v.yaw } };
  });
  const chosen = process.env.GAMES ? process.env.GAMES.split(',') : games;
  const dearest = async () => {
    let calls = 0, triangles = 0;
    for (let i = 0; i < 6; i++) { await h.wait(500); const s = await W(() => window.__WONDER__.stats()); calls = Math.max(calls, s.drawCalls); triangles = Math.max(triangles, s.triangles); }
    return `${calls} calls, ${triangles} triangles`;
  };
  // Shimmer flying in by herself is not a ride: the E of getting off would then start a talk with the friend close by.
  const riding = () => W(() => { const g = window.__WONDER__.game.getState(); const v = g.shimmer || g.drive; return !!v && ['driving', 'flying', 'landing'].includes(v.mode); });
  const hopOut = async () => { if (await riding()) { await page.keyboard.press('KeyE', { delay: 80 }); await until(() => { const g = window.__WONDER__.game.getState(); const v = g.shimmer || g.drive; return v.mode === 'parked'; }, null, 25000); await h.wait(500); } };
  for (const quality of (process.env.LEVELS || 'low,high').split(',')) {
    await W((level) => window.__WONDER__.settings.getState().update({ quality: level }), quality);
    await h.wait(1000);
    await W((to) => window.__WONDER__.teleport({ x: to.x, z: to.z + 2.4, yaw: Math.PI }), host);
    await settled();
    h.log(quality, `walking near ${host.id}:`, await dearest());
    if (vehicle && !process.env.GAMES) {
      const at = await W(() => { const g = window.__WONDER__.game.getState(); const v = g.shimmer || g.drive.kart; return { x: v.x, z: v.z, yaw: v.yaw }; });
      for (const side of [1, -1]) {
        const x = at.x + side * 2.4 * Math.cos(at.yaw), z = at.z - side * 2.4 * Math.sin(at.yaw);
        await W((to) => window.__WONDER__.teleport(to), { x, z, yaw: Math.atan2(at.x - x, at.z - z) });
        // With a friend just as close, E would start a talk instead: then the other side of it.
        if (await until(() => { const g = window.__WONDER__.game.getState(); return (g.nearKart || g.nearShimmer) && !g.nearbyNpc; }, null, 4000)) break;
      }
      await page.keyboard.press('KeyE', { delay: 80 });
      await h.wait(2500);
      if (await W(() => !!window.__WONDER__.game.getState().shimmer)) await h.hold('Space', 2200);
      await page.keyboard.down('ArrowUp');
      const about = [];
      for (let i = 0; i < 3; i++) about.push(await dearest());
      await page.keyboard.up('ArrowUp');
      h.log(quality, 'riding about:', (await riding()) ? about.join(' | ') : 'never hopped on');
      await hopOut();
    }
    for (const id of chosen) {
      await start(id);
      await page.keyboard.down('ArrowUp'); await h.wait(3500);
      h.log(quality, `${id}:`, await dearest());
      await page.keyboard.up('ArrowUp');
      await W(() => { const g = window.__WONDER__.game.getState(); if (g.activity) g.leaveActivity(); });
      await h.wait(1500);
      await hopOut();
    }
  }
};
