// Plays the whole of Whistle Junction, from arriving to the last sticker, on
// Milo's own feet: every star, gem and fawn walked to, every bell polished,
// all three tunes copied, every friend spoken to; then flies away by balloon
// and back, and loads the page again, to see that everything was kept. The
// six games are played by `railway-rounds.js`; here their rounds are given.
//
//   SKIP=story,stars,gems ONLY=friends node tools/play/play.js tools/play/scenarios/railway-whole.js 1280 720
module.exports = async (page, h) => {
  const { toWorld, W, teleport, until } = require('../common')(page, h);
  await toWorld('railway');
  const world = await W(() => {
    const w = window.__WONDER__.worlds.find((one) => one.id === 'railway');
    const spots = (list) => list.map((s) => ({ id: s.id, x: s.x, y: s.y ?? 0, z: s.z }));
    return { stars: spots(w.stars), gems: spots(w.hunt.items), fawns: spots(w.mission.littleOnes), bells: spots(w.job.spots), chimes: w.chimes.map((c) => ({ x: c.x, z: c.z, note: c.note })), music: { x: w.music.x, z: w.music.z }, balloon: { x: w.balloon.x, z: w.balloon.z }, npcs: spots(w.npcs) };
  });
  h.log('to do:', Object.entries(world).map(([k, v]) => `${k} ${Array.isArray(v) ? v.length : ''}`).join(', '));
  const progress = () => W(() => window.__WONDER__.progress.getState().progress.railway);
  // Thanks for a card, and stays: some offer a flight to a world that has just opened.
  const clear = async () => {
    for (let i = 0; i < 8; i++) {
      const more = await page.evaluate(() => { const all = [...document.querySelectorAll('dialog[open].sheet--party button')]; const b = all.find((one) => /keep playing|stay|not now/i.test(one.textContent)) ?? all.find((one) => !/fly/i.test(one.textContent)); if (b) b.click(); return !!b; });
      if (!more) return;
      await h.wait(450);
    }
  };
  const milo = () => W(() => { const p = window.__WONDER__.runtime.player; return { x: p.x, y: p.y, z: p.z }; });
  const walk = (to, within = 0.5, timeout = 45) => W(([t, w, s]) => window.__WONDER__.walkTo(t.x, t.z, { within: w, timeout: s, hop: true }), [to, within, timeout]);
  /** Walks to a place; if something stands in the way, starts again from another side of it, as a child would go round. */
  const reach = async (spot, done, within = 0.5) => {
    for (let side = -1; side < 6; side++) {
      if (side >= 0) {
        const a = (side / 6) * Math.PI * 2;
        await teleport(spot.x + Math.sin(a) * 6, spot.z + Math.cos(a) * 6); await h.wait(500);
      }
      await clear();
      await walk(spot, within, side < 0 ? 40 : 10);
      // A bounce takes a moment to carry Milo up to the star that hangs over the mailbags.
      for (let i = 0; i < 6; i++) {
        await h.wait(350);
        await clear();
        if (await done()) return side;
      }
    }
    return null;
  };
  const near = async (list) => { const m = await milo(); return list.slice().sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; };
  const tour = async (what, list, got, act) => {
    const left = list.slice(); const round = [], missed = [];
    while (left.length) {
      const spot = await near(left); left.splice(left.indexOf(spot), 1);
      const how = await reach(spot, async () => { if (act) await act(spot); return got(spot); }, act ? 1.6 : 0.5);
      if (how === null) { missed.push(spot.id); const t = await W(() => { const x = window.__WONDER__.snapshot(); delete x.progress; return x; }); h.log('  missed', spot.id, 'at', spot.x.toFixed(1), spot.y.toFixed(1), spot.z.toFixed(1), JSON.stringify(t)); await h.shot(`rw-missed-${missed.length}`); } else if (how >= 0) round.push(spot.id);
      if (process.env.FEW && missed.length >= +process.env.FEW) break;
    }
    h.log(`${what}: ${list.length - missed.length}/${list.length}`, round.length ? `going round for ${round.join(', ')}` : '', missed.length ? `MISSED ${missed.join(', ')}` : '');
  };
  const chat = async () => {
    await page.keyboard.press('e', { delay: 90 }); await h.wait(500);
    let lines = 0;
    while (lines < 14 && (await W(() => window.__WONDER__.game.getState().dialog !== null))) { lines++; await page.keyboard.press('e', { delay: 90 }); await h.wait(500); }
    return lines;
  };
  const skip = (process.env.SKIP ?? '').split(',');
  // The story: Daphne asks, the fawns are found and follow, and she is told.
  if (!skip.includes('story')) {
  const daphne = world.npcs.find((n) => n.id === 'daphne');
  await reach(daphne, async () => (await W(() => window.__WONDER__.game.getState().nearbyNpc)) === 'daphne', 2.2);
  h.log('Daphne says', await chat(), 'lines; mission', (await progress()).mission);
  await tour('fawns', world.fawns, async (s) => (await progress()).found.includes(s.id));
  await h.shot('rw-fawns');
  await reach(daphne, async () => (await progress()).mission === 'complete' || W(() => window.__WONDER__.game.getState().dialog !== null), 1.8);
  h.log('home:', await chat(), 'lines; mission', (await progress()).mission);
  await h.wait(1500); await h.shot('rw-home'); await clear();
  }
  if (!skip.includes('stars')) await tour('stars', world.stars, async (s) => (await progress()).stars.includes(s.id));
  if (!skip.includes('gems')) await tour('gems', world.gems, async (s) => (await progress()).treasures.includes(s.id));
  // The other friends: spoken to, and their game left at once.
  for (const npc of world.npcs) {
    if (npc.id === 'daphne') continue;
    const there = await reach(npc, async () => (await W(() => window.__WONDER__.game.getState().nearbyNpc)) === npc.id, 2.2);
    const lines = await chat(); await h.wait(800);
    const began = await W(() => window.__WONDER__.game.getState().activity?.id ?? null);
    await W(() => window.__WONDER__.game.getState().leaveActivity()); await h.wait(700);
    // A driving game leaves Milo in the engine: down he gets.
    await W(() => { const g = window.__WONDER__.game.getState(); if (g.drive?.mode === 'driving') g.hopKart(); }); await h.wait(2500);
    h.log(npc.id, there === null ? 'NOT REACHED' : 'spoken to', lines, 'lines; begins', began);
  }
  if (process.env.ONLY === 'friends') return;
  const bells = world.bells.slice();
  const last = bells.pop();
  const polish = async () => { await page.keyboard.press('e', { delay: 90 }); await h.wait(700); await clear(); };
  await tour('bells', bells, async (s) => (await progress()).jobs.includes(s.id), polish);
  // The music box: each tune listened to, then walked note by note.
  await reach(world.music, async () => W(() => window.__WONDER__.game.getState().nearMusic), 1.8);
  for (let round = 0; round < 3; round++) {
    await walk(world.music, 1.8); await page.keyboard.press('e', { delay: 90 });
    await until(() => window.__WONDER__.game.getState().tune?.phase === 'copy' || window.__WONDER__.game.getState().tune?.phase === 'turn', null, 60000);
    for (let guard = 0; guard < 40; guard++) {
      const t = await W(() => { const x = window.__WONDER__.game.getState().tune; return x && { phase: x.phase, notes: [...x.notes], index: x.index }; });
      if (!t || (t.phase !== 'copy' && t.phase !== 'turn')) break;
      const stone = world.chimes.find((c) => c.note === t.notes[t.index]);
      const before = t.index;
      // The same stone twice: off it and on again.
      if (Math.hypot(stone.x - (await milo()).x, stone.z - (await milo()).z) < 0.9) await walk({ x: stone.x + 0.9 * Math.sign(world.music.x - stone.x || 1), z: stone.z + 0.9 }, 0.35, 5);
      await walk(stone, 0.3, 12);
      await until((i) => { const x = window.__WONDER__.game.getState().tune; return !x || x.index !== i; }, before, 2500);
    }
    await h.wait(1800); await clear();
    h.log('tune', round + 1, (await progress()).tunes, 'copied');
  }
  await h.shot('rw-tunes');
  // The six games' rounds, then the last bell: the last thing to do here.
  await W(() => window.__WONDER__.progress.getState().apply((p) => ({ ...p, railway: { ...p.railway, puzzles: Object.fromEntries(Object.keys(p.railway.puzzles).map((id) => [id, 3])) } })));
  await h.wait(800); await clear();
  await reach(last, async () => { if ((await progress()).jobs.includes(last.id)) return true; await page.keyboard.press('e', { delay: 90 }); await h.wait(1600); await h.shot('rw-last'); return (await progress()).jobs.includes(last.id); }, 1.6);
  for (let i = 0; i < 6 && (await W(() => window.__WONDER__.game.getState().celebrations.length)); i++) { await h.shot(`rw-last-${i}`); await clear(); }
  const all = JSON.stringify(await progress());
  h.log('at the end:', all.slice(0, 900));
  // Away by balloon, and back.
  const fly = async (id) => {
    const b = await W((i) => { const w = window.__WONDER__.worlds.find((one) => one.id === i); return { x: w.balloon.x, z: w.balloon.z }; }, await W(() => window.__WONDER__.world.id));
    await reach(b, async () => W(() => window.__WONDER__.game.getState().nearBalloon), 2.4);
    await page.keyboard.press('e', { delay: 90 }); await h.wait(1500);
    await h.shot(`rw-ticket-${id}`);
    await page.locator(`button.world__tile[value="${id}"]`).click({ timeout: 5000 }).catch(async () => W((to) => { const g = window.__WONDER__.game.getState(); g.closePanel(); return g.takeOff(to); }, id));
    const there = await until((to) => window.__WONDER__.world.id === to && window.__WONDER__.game.getState().worldReady && window.__WONDER__.game.getState().phase === 'playing' && !window.__WONDER__.game.getState().flight, id, 120000);
    await h.wait(2500); await clear();
    h.log('flew to', id, there);
  };
  await W(() => window.__WONDER__.settings.setState({ openWorlds: true }));
  await fly('forest'); await h.shot('rw-forest');
  await fly('railway'); await h.shot('rw-back');
  h.log('kept after flying:', JSON.stringify(await progress()) === all);
  await page.reload(); await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
  h.log('kept after loading the page again:', JSON.stringify(await progress()) === all, 'in', await W(() => window.__WONDER__.progress.getState().world));
};
