// The Canyon Cup with the whole field: how long the racers take to be got ready after Milo lands (and how the frames
// go meanwhile), the start, and what the field costs to draw on each picture-quality level as the race gets going.
//
//   FULL=1 LEVELS=low,medium,high node tools/play/play.js tools/play/scenarios/canyon-cup-field.js 960 540
//
//   LEVELS=medium   the picture-quality levels, one after the other   SHOTS=1   pictures as well
//   FULL=1          every world's little ones are home, so every family rides
//   EARLY=1         start the Cup the moment Milo lands, before the racers are ready: Zola waits at her first word
module.exports = async (page, h) => {
  const W = (fn, arg) => h.eval(fn, arg);
  const until = async (fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }); return true; } catch { return false; } };
  const landed = async () => { await page.waitForFunction(() => { const g = window.__WONDER__.game.getState(); return g.flight === null && g.worldReady; }, null, { timeout: 90000 }); };
  const stats = () => W(() => { const s = window.__WONDER__.stats(); return { drawCalls: s.drawCalls, triangles: s.triangles, geometries: s.geometries }; });
  const karts = () => W(() => window.__WONDER__.breakdown().filter((m) => /^(the field|kart (front|back) wheels|Milo's kart|kart shadows)/.test(m.name)).map((m) => `${m.name.replace(/ \(.*\)$/, '')}: ${m.meshes} × = ${m.triangles}`));
  const fieldIn = () => W(() => window.__WONDER__.breakdown().some((m) => m.name.startsWith('the field (')));
  const levels = (process.env.LEVELS || 'medium').split(',');
  const tp = async (x, z, yaw = Math.PI, wait = 1200) => { await W(([x, z, yaw]) => { const w = window.__WONDER__; w.teleport({ x, z, yaw }); let d = yaw - w.runtime.camera.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); w.input.cameraDragX = -d / 0.006; }, [x, z, yaw]); await h.wait(wait); };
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
  // Gaps between frames, from now until asked: how smoothly the game goes while the racers are got ready.
  const watchFrames = () => W(() => { const w = window; w.__gaps = []; let last = performance.now(); const tick = (t) => { w.__gaps.push(t - last); last = t; if (w.__gaps) w.__frame = requestAnimationFrame(tick); }; w.__frame = requestAnimationFrame(tick); });
  const frames = () => W(() => { const w = window; cancelAnimationFrame(w.__frame); const g = w.__gaps.slice(1).sort((a, b) => a - b); w.__gaps = null; const at = (q) => Math.round(g[Math.min(g.length - 1, Math.floor(q * g.length))]); return { frames: g.length, median: at(0.5), p95: at(0.95), worst: Math.round(g[g.length - 1] || 0) }; });

  await W((quality) => window.__WONDER__.settings.getState().update({ quality, openWorlds: true, voice: false, musicOn: false, soundOn: false }), levels[0]);
  await W(() => window.__WONDER__.progress.getState().reset());
  if (process.env.FULL === '1') {
    await W(() => window.__WONDER__.progress.getState().apply((all) => Object.fromEntries(Object.entries(all).map(([id, world]) => [id, { ...world, mission: 'complete' }]))));
  }
  await h.wait(800);
  await page.locator('.menu__play').click({ force: true });
  await h.wait(3000);
  await W(() => window.__WONDER__.game.getState().takeOff('canyon'));
  await h.wait(300);
  await landed();
  const arrived = Date.now();
  await watchFrames();
  await closeCards();
  const npcs = await W(() => window.__WONDER__.world.npcs.map((n) => ({ id: n.id, x: n.x, z: n.z, yaw: n.yaw })));
  const front = (id, d = 2.6) => { const n = npcs.find((n) => n.id === id); return [n.x + Math.sin(n.yaw) * d, n.z + Math.cos(n.yaw) * d, n.yaw + Math.PI]; };

  const startCup = async () => {
    await tp(...front('zola'));
    await h.wait(600);
    await page.keyboard.press('KeyE'); await h.wait(500);
    await chat();
    return until(() => window.__WONDER__.game.getState().activity?.id === 'laps', null, 10000);
  };
  const cup = () => W(() => { const a = window.__WONDER__.game.getState().activity; return a && a.id === 'laps' ? { phase: a.game.state.phase, said: a.game.state.said, waited: Math.round(a.game.state.waited * 10) / 10, rivals: a.game.state.rivals.length, riding: null } : null; });

  if (process.env.EARLY === '1') {
    // Straight to the Cup: Zola holds her first word until every racer can be drawn.
    if (!(await startCup())) { h.log('the Cup DID NOT START'); return; }
    const begun = Date.now();
    const seen = [];
    const most = { drawCalls: 0, triangles: 0 };
    for (let i = 0; i < 400; i++) {
      const c = await cup();
      const now = await stats();
      for (const what of Object.keys(most)) most[what] = Math.max(most[what], now[what]);
      const key = c ? `${c.phase}/${c.said}` : 'none';
      if (!seen.length || seen[seen.length - 1].key !== key) seen.push({ key, at: (Date.now() - begun) / 1000, waited: c?.waited, field: await fieldIn() });
      if (c?.phase === 'race') break;
      if (i === 8 && process.env.SHOTS === '1') await h.shot('cup-early-waiting');
      await h.wait(150);
    }
    h.log('start, as it went:', JSON.stringify(seen));
    h.log('most drawn meanwhile:', JSON.stringify(most));
    h.log('frames while waiting:', JSON.stringify(await frames()));
    await h.wait(1500);
    if (process.env.SHOTS === '1') await h.shot('cup-early-off');
    h.log('drawn:', JSON.stringify(await karts()));
    return;
  }

  // The racers are got ready in the background while Milo is about the canyon.
  const ready = await until(() => window.__WONDER__.breakdown().some((m) => m.name.startsWith('the field (')), null, 120000);
  h.log(`the field ${ready ? 'was ready' : 'was NOT ready'} ${((Date.now() - arrived) / 1000).toFixed(1)} s after landing`);
  h.log('frames meanwhile:', JSON.stringify(await frames()));
  await watchFrames();
  await h.wait(3000);
  h.log('frames after:', JSON.stringify(await frames()));
  h.log('walking about:', JSON.stringify(await stats()), JSON.stringify(await karts()));

  for (const level of levels) {
    await W((quality) => window.__WONDER__.settings.getState().update({ quality }), level);
    await h.wait(2500);
    await until(() => !window.__WONDER__.busy?.(), null, 120000);
    if (!(await startCup())) { h.log(level, 'the Cup DID NOT START'); continue; }
    await until(() => window.__WONDER__.game.getState().activity?.game.state.said >= 1, null, 10000);
    await h.wait(400);
    h.log(level, 'on the grid:', JSON.stringify(await cup()), JSON.stringify(await stats()));
    h.log(level, '  drawn:', JSON.stringify(await karts()));
    h.log(level, '  friends standing about:', JSON.stringify(await W(() => window.__WONDER__.snapshot().nearbyNpc)));
    if (process.env.SHOTS === '1') await h.shot(`cup-grid-${level}`);
    await until(() => window.__WONDER__.game.getState().activity?.game.state.phase === 'race', null, 30000);
    await W(() => { window.__WONDER__.input.stick.y = 1; });
    await h.wait(1500);
    h.log(level, 'off they go:', JSON.stringify(await stats()));
    h.log(level, '  drawn:', JSON.stringify(await karts()));
    if (process.env.SHOTS === '1') await h.shot(`cup-off-${level}`);
    await watchFrames();
    await h.wait(4000);
    h.log(level, 'racing:', JSON.stringify(await stats()), JSON.stringify(await frames()));
    h.log(level, '  drawn:', JSON.stringify(await karts()));
    if (process.env.SHOTS === '1') await h.shot(`cup-race-${level}`);
    await W(() => { window.__WONDER__.input.stick.y = 0; });
    await page.locator('.hud__leave').click({ force: true });
    await until(() => window.__WONDER__.game.getState().activity === null, null, 30000);
    await h.wait(1500);
    await closeCards();
    const mode = await W(() => window.__WONDER__.game.getState().drive?.mode ?? null);
    if (mode === 'driving') await page.keyboard.press('KeyE');
    if (mode === 'driving' || mode === 'stopping') await until(() => window.__WONDER__.game.getState().drive?.mode === 'parked', null, 15000);
    await tp(...front('zola', 4));
    h.log(level, 'after the Cup, beside Zola:', JSON.stringify(await W(() => window.__WONDER__.snapshot().nearbyNpc)), JSON.stringify(await karts()));
    if (process.env.SHOTS === '1') await h.shot(`cup-after-${level}`);
  }
};
