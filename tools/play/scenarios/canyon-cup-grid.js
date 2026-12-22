// The Canyon Cup's whole grid: who stands where, and pictures of the karts behind Milo as they come
// past him while he waits on the grid. Every family rides (every world's little ones are home).
//
//   WATCH=bea,digby node tools/play/play.js tools/play/scenarios/canyon-cup-grid.js 1280 720
//
// WATCH names the racers whose places on the grid are pointed out (the town's friends unless given).
module.exports = async (page, h) => {
  const W = (fn, arg) => h.eval(fn, arg);
  const until = async (fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }); return true; } catch { return false; } };
  const WATCH = (process.env.WATCH || 'bea,digby,nell,hazel,mabel,sprout,wilf').split(',');
  const closeCards = async () => {
    for (let i = 0; i < 8; i++) {
      await h.wait(400);
      if (!(await page.locator('dialog[open].sheet--party').count())) return;
      await h.wait(900);
      await page.locator('dialog[open].sheet--party').getByRole('button', { name: /keep playing/i }).first().click({ force: true });
      await h.wait(700);
    }
  };
  const chat = async () => { for (let i = 0; i < 8; i++) { if (!(await W(() => window.__WONDER__.snapshot().dialog))) break; await page.keyboard.press('KeyE'); await h.wait(500); } };
  const tp = async (x, z, yaw = Math.PI, wait = 1200) => { await W(([x, z, yaw]) => { const w = window.__WONDER__; w.teleport({ x, z, yaw }); }, [x, z, yaw]); await h.wait(wait); };

  await W(() => window.__WONDER__.settings.getState().update({ quality: 'medium', openWorlds: true, voice: false, musicOn: false, soundOn: false }));
  await W(() => window.__WONDER__.progress.getState().reset());
  await W(() => window.__WONDER__.progress.getState().apply((all) => Object.fromEntries(Object.entries(all).map(([id, world]) => [id, { ...world, mission: 'complete' }]))));
  await h.wait(800);
  await page.locator('.menu__play').click({ force: true });
  await h.wait(3000);
  await W(() => window.__WONDER__.game.getState().takeOff('canyon'));
  await h.wait(300);
  await page.waitForFunction(() => { const g = window.__WONDER__.game.getState(); return g.flight === null && g.worldReady; }, null, { timeout: 90000 });
  await closeCards();
  const ready = await until(() => window.__WONDER__.breakdown().some((m) => m.name.startsWith('the field')), null, 150000);
  h.log('the field', ready ? 'is ready' : 'was NOT ready');
  const npcs = await W(() => window.__WONDER__.world.npcs.map((n) => ({ id: n.id, x: n.x, z: n.z, yaw: n.yaw })));
  const zola = npcs.find((n) => n.id === 'zola');
  await tp(zola.x + Math.sin(zola.yaw) * 2.6, zola.z + Math.cos(zola.yaw) * 2.6, zola.yaw + Math.PI);
  await h.wait(600);
  await page.keyboard.press('KeyE'); await h.wait(500);
  await chat();
  if (!(await until(() => window.__WONDER__.game.getState().activity?.id === 'laps', null, 10000))) { h.log('the Cup DID NOT START'); return; }
  await until(() => window.__WONDER__.game.getState().activity?.game.state.said >= 1, null, 10000);
  const order = () => W(() => { const s = window.__WONDER__.game.getState().activity.game.state; return { milo: Math.round(s.milo.progress * 10) / 10, place: s.place, rivals: s.rivals.map((r) => ({ id: r.id, at: Math.round(r.progress * 10) / 10 })).sort((a, b) => b.at - a.at) }; });
  const grid = await order();
  h.log('on the grid: Milo at', grid.milo, 'place', grid.place, 'of', grid.rivals.length + 1);
  h.log('rows from the front:', grid.rivals.map((r) => `${r.id} ${r.at}`).join(', '));
  h.log('watched:', grid.rivals.filter((r) => WATCH.includes(r.id)).map((r) => `${r.id} ${r.at} (${r.at > grid.milo ? 'in front of' : 'behind'} Milo)`).join(', '));
  await h.shot('cup-grid');
  await until(() => window.__WONDER__.game.getState().activity?.game.state.phase === 'race', null, 30000);
  // Milo waits on the grid: everyone behind him comes past.
  for (let i = 1; i <= 12; i++) {
    await h.wait(650);
    const now = await order();
    const near = now.rivals.filter((r) => Math.abs(r.at - now.milo) < 9).map((r) => `${r.id} ${(r.at - now.milo).toFixed(1)}`);
    h.log(`shot ${i}: place ${now.place}; near Milo: ${near.join(', ')}`);
    await h.shot(`cup-pass-${i}`);
  }
  const after = await order();
  h.log('after waiting: place', after.place, '; behind Milo still:', after.rivals.filter((r) => r.at < after.milo).map((r) => r.id).join(', ') || 'nobody');
  h.log('drawn:', JSON.stringify(await W(() => window.__WONDER__.breakdown().filter((m) => /^(the field|kart (front|back) wheels|Milo's kart|kart shadows)/.test(m.name)).map((m) => `${m.name.replace(/ \(.*\)$/, '')}: ${m.meshes}`))));
  h.log('errors on the page:', JSON.stringify(await W(() => (window.__errors || []).slice(0, 5))));
};
