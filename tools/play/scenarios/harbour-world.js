// Puffin Harbour from the balloon to the last sticker, all but its games: arrives by the balloon's own card, talks to
// Marnie and the six others, walks to every star, gem, puffling and net, sails to the stars on the water, copies the
// three tunes, brings the pufflings home, flies to the forest and back, loads the page again, and says what is kept.
module.exports = async (page, h) => {
  const { W, until, tap } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const game = (fn, arg) => W(fn, arg);
  const wonder = () => game(() => { const s = window.__WONDER__.snapshot(); const p = s.progress.harbour; return { phase: s.phase, world: s.world, player: s.player, npc: s.nearbyNpc, job: s.nearbyJob, music: s.nearMusic, balloon: s.nearBalloon, tune: s.tune, dialog: s.dialog, stars: p.stars.length, treasures: p.treasures.length, found: p.found.length, mission: p.mission, jobs: p.jobs.length, tunes: p.tunes }; });
  /** Puts away reward cards and turns the pages of what a friend says. */
  const clear = async () => {
    for (let i = 0; i < 24; i++) {
      const card = page.locator('.sheet--party button').last();
      if (await card.count()) { await card.click({ timeout: 3000 }).catch(() => {}); await h.wait(900); continue; }
      if ((await wonder()).dialog) { await page.keyboard.press('KeyE', { delay: 60 }); await h.wait(500); continue; }
      return;
    }
  };
  const act = async () => {
    const button = page.locator('.pad__talk, .kart-pad__action').first();
    if (touch && (await button.count())) await button.tap().catch(() => {}); else await page.keyboard.press('KeyE', { delay: 80 });
    await h.wait(500);
  };
  const walk = (x, z, within = 0.4, timeout = 14) => W(({ x, z, within, timeout }) => window.__WONDER__.walkTo(x, z, { within, timeout }), { x, z, within, timeout });
  const put = async (x, z, yaw = 0) => { await W((to) => window.__WONDER__.teleport(to), { x, z, yaw }); await h.wait(450); };

  const bits = process.env.ONLY === 'bits';
  // ONLY=ticket stops on arriving; ONLY=friends stops when everyone has been talked to and the page loaded again;
  // ONLY=bits does all but the walking to stars, gems, pufflings and nets.
  // Enough stars to be let in, and then the balloon's own card.
  await W(() => window.__WONDER__.progress.setState((s) => {
    const progress = { ...s.progress };
    let left = 165;
    for (const id of Object.keys(progress)) { if (id === 'harbour' || left <= 0) continue; const n = Math.min(20, left); left -= n; progress[id] = { ...progress[id], stars: Array.from({ length: n }, (_, i) => `${id}-star-${i + 1}`) }; }
    return { progress };
  }));
  await page.locator('.menu__play').click({ force: true });
  await h.wait(2500);
  await clear();
  await W(() => window.__WONDER__.game.getState().openPanel('worlds'));
  await h.wait(1500);
  const ticket = page.locator('button.world__tile[value="harbour"]');
  h.log('ticket', await ticket.count(), (await ticket.innerText().catch(() => '')).replace(/\s+/g, ' '), 'usable', await ticket.isEnabled().catch(() => null));
  await ticket.scrollIntoViewIfNeeded().catch(() => {});
  await h.wait(400);
  await h.shot('world-ticket');
  if (touch) await ticket.tap(); else await ticket.click();
  await until(() => window.__WONDER__.world.id === 'harbour' && window.__WONDER__.game.getState().worldReady && window.__WONDER__.game.getState().phase === 'playing', null, 200000);
  await h.wait(3500);
  await h.shot('world-arrival');
  h.log('arrived', JSON.stringify(await wonder()));
  if (process.env.ONLY === 'ticket') return;
  const { stars, gems, little, nets, home, npcs, music, chimes, balloon } = await W(() => {
    const w = window.__WONDER__.world;
    const at = (o) => ({ id: o.id, x: o.x, y: o.y, z: o.z, yaw: o.yaw });
    return { stars: w.stars.map(at), gems: w.hunt.items.map(at), little: w.mission.littleOnes.map(at), nets: w.job.spots.map(at), home: at(w.home), npcs: w.npcs.map(at), music: at(w.music), chimes: w.chimes.map(at), balloon: at(w.balloon) };
  });

  // Marnie asks for help first.
  const marnie = npcs.find((n) => n.id === 'marnie');
  const beside = async (o, off = 2) => {
    for (const [dx, dz] of [[0, off], [off, 0], [0, -off], [-off, 0]]) { await put(o.x + dx, o.z + dz); const p = (await wonder()).player; if (!p.inWater && Math.abs(p.y - o.y) < 1.6) return [dx, dz]; }
    return null;
  };
  await beside(marnie, 2.2); await act(); await h.shot('world-marnie'); await clear();
  h.log('mission', (await wonder()).mission);
  // The six others each have something to say, and then their game begins; it is left again at once.
  for (const npc of npcs.filter((n) => n.id !== 'marnie')) {
    await beside(npc, 2.2); await act();
    const words = await W(() => { const d = window.__WONDER__.game.getState().dialog; return d && [d.script.speaker, ...d.script.lines]; });
    await clear();
    await h.wait(900);
    const begun = await W(() => { const g = window.__WONDER__.game.getState(); const id = g.activity && g.activity.id; if (id) g.leaveActivity(); return id; });
    h.log('talk', npc.id, JSON.stringify(words), 'begins', begun);
    await h.wait(900); await clear();
    // After the regatta Milo is still in his boat: out he hops.
    if (await W(() => window.__WONDER__.game.getState().drive?.mode === 'driving')) { await act(); await until(() => window.__WONDER__.game.getState().drive?.mode === 'parked', null, 20000); await h.wait(600); }
  }
  /** Loads the page again, and says whether everything was kept. */
  const again = async (before) => {
    await page.reload(); await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
    h.log('kept after loading the page again:', before === JSON.stringify(await W(() => window.__WONDER__.progress.getState().progress.harbour)), 'in', await W(() => window.__WONDER__.progress.getState().world));
  };
  if (process.env.ONLY === 'friends') { await again(JSON.stringify(await W(() => window.__WONDER__.progress.getState().progress.harbour))); return; }

  const collect = async (list, count, name) => {
    const missed = [];
    for (const o of list) {
      const before = (await wonder())[count];
      let got = false;
      for (const [dx, dz] of [[0, 2.4], [2.4, 0], [0, -2.4], [-2.4, 0]]) {
        await put(o.x + dx, o.z + dz);
        if ((await wonder()).player.inWater) continue;
        await walk(o.x, o.z, 0.3, 5);
        await h.wait(150);
        if ((await wonder())[count] > before) { got = true; break; }
      }
      if (!got) missed.push(o.id);
      await clear();
    }
    h.log(name, (await wonder())[count], 'of', list.length, 'missed on foot', JSON.stringify(missed));
    return missed;
  };
  // Two stars are not simply walked to: one hangs over the big life-ring, one stands on the crates.
  const ring = stars.find((s) => s.id === 'harbour-star-ring');
  const crate = stars.find((s) => s.id === 'harbour-star-crates');
  const had = (id) => W((i) => window.__WONDER__.progress.getState().progress.harbour.stars.includes(i), id);
  await put(ring.x, ring.z + 3);
  await W(({ x, z }) => window.__WONDER__.walkTo(x, z, { within: 0.3, timeout: 6, hop: true }), ring);
  for (let i = 0; i < 6 && !(await had(ring.id)); i++) { await W(() => window.__WONDER__.jump()); await h.wait(1500); await W(({ x, z }) => window.__WONDER__.walkTo(x, z, { within: 0.3, timeout: 2, hop: true }), ring); }
  h.log('bounced to the ring star', await had(ring.id)); await clear();
  await put(crate.x, crate.z - 7);
  for (const dz of [-4, -2, 0]) { await W(({ x, z }) => window.__WONDER__.walkTo(x, z, { within: 0.35, timeout: 8, hop: true, run: false }), { x: crate.x, z: crate.z + dz }); await h.wait(500); }
  h.log('hopped up to the crates star', await had(crate.id)); await clear();
  const wet = bits ? ['harbour-star-bay'] : (await collect(stars.filter((s) => s !== ring && s !== crate), 'stars', 'stars'));
  if (!bits) {
  await collect(gems, 'treasures', 'gems');
  await collect(little, 'found', 'pufflings');

  for (const net of nets) {
    const before = (await wonder()).jobs;
    for (const off of [1.2, 1.8]) {
      if ((await wonder()).jobs > before) break;
      for (const [dx, dz] of [[0, off], [off, 0], [0, -off], [-off, 0]]) {
        await put(net.x + dx, net.z + dz);
        if ((await wonder()).job === net.id) { await act(); await h.wait(600); if ((await wonder()).jobs > before) break; }
      }
    }
    if (net === nets[0]) await h.shot('world-net');
    await clear();
  }
  h.log('nets', (await wonder()).jobs, 'of', nets.length);

  // The pufflings follow Milo home.
  await beside(marnie, 2.2); await h.wait(1500); await act(); await clear(); await h.wait(1500); await clear();
  await h.shot('world-burrow');
  h.log('mission', (await wonder()).mission);

  }

  // The boat: in, out to the stars on the water, and back.
  const boat = await W(() => { const d = window.__WONDER__.game.getState().drive; return d && { x: d.kart.x, z: d.kart.z, yaw: d.kart.yaw }; });
  h.log('boat', JSON.stringify(boat));
  const stand = { x: 0, z: boat.z };
  await put(stand.x, stand.z);
  await act(); await h.wait(1500);
  h.log('drive', await W(() => window.__WONDER__.game.getState().drive.mode));
  await h.shot('world-boat');
  const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  for (const id of wet) {
    const star = stars.find((s) => s.id === id);
    const before = (await wonder()).stars;
    let keys = [];
    const hold = async (next) => { for (const k of keys) if (!next.includes(k)) await page.keyboard.up(k); for (const k of next) if (!keys.includes(k)) await page.keyboard.down(k); keys = next; };
    const began = Date.now();
    let still = 0;
    while (Date.now() - began < 90000 && (await wonder()).stars === before) {
      const b = await W(() => { const k = window.__WONDER__.game.getState().drive.kart; return { x: k.x, z: k.z, yaw: k.yaw, speed: k.speed }; });
      const way = turn(Math.atan2(star.x - b.x, star.z - b.z) - b.yaw);
      still = Math.abs(b.speed) < 0.3 ? still + 1 : 0;
      if (still > 20) { await hold(['ArrowDown', way > 0 ? 'ArrowRight' : 'ArrowLeft']); await h.wait(1600); still = 0; continue; }
      await hold([...(way > 0.12 ? ['ArrowLeft'] : way < -0.12 ? ['ArrowRight'] : []), ...(Math.abs(way) < 1.3 || Math.abs(b.speed) < 3 ? ['ArrowUp'] : [])]);
      await h.wait(90);
    }
    await hold([]);
    await clear();
    h.log('sailed to', id, (await wonder()).stars > before);
  }
  await h.shot('world-sailing');
  await act();
  await until(() => window.__WONDER__.game.getState().drive.mode === 'parked', null, 90000);
  h.log('out of the boat', await W(() => window.__WONDER__.game.getState().drive.mode), JSON.stringify((await wonder()).player));
  await clear();

  // The music box: it plays its three tunes one after another, and Milo copies each, float by float.
  await put(music.x, music.z + 2.2);
  if (!(await wonder()).music) await put(music.x + 2, music.z);
  h.log('by the music box', (await wonder()).music);
  await act();
  const from = Date.now();
  while (Date.now() - from < 240000 && (await wonder()).tunes < 3) {
    const t = (await wonder()).tune;
    if (!t) { await clear(); if (!(await wonder()).tune) { await put(music.x, music.z + 2.2); await act(); } continue; }
    if (t.phase !== 'copy') { await clear(); await h.wait(400); continue; }
    const stone = chimes[t.notes[t.index]];
    await walk(stone.x, stone.z, 0.3, 6);
    if (t.index === 1 && t.round === 0) await h.shot('world-music');
    await h.wait(500);
  }
  await h.wait(1500); await clear();
  h.log('tunes', (await wonder()).tunes);
  h.log('all of it', JSON.stringify(await wonder()));

  // To the forest and back, with everything kept.
  const kept = JSON.stringify(await W(() => window.__WONDER__.progress.getState().progress.harbour));
  await put(balloon.x + 2.5, balloon.z); h.log('by the balloon', (await wonder()).balloon);
  await act(); await h.wait(1200); await h.shot('world-balloon');
  const back = async (id) => {
    const t = page.locator(`button.world__tile[value="${id}"]`);
    await t.scrollIntoViewIfNeeded().catch(() => {});
    if (touch) await t.tap(); else await t.click();
    await until((w) => window.__WONDER__.world.id === w && window.__WONDER__.game.getState().worldReady && window.__WONDER__.game.getState().phase === 'playing', id, 200000);
    await h.wait(2500); await clear();
  };
  await back('forest');
  h.log('in', (await wonder()).world);
  await W(() => window.__WONDER__.game.getState().openPanel('worlds')); await h.wait(1200);
  await back('harbour');
  h.log('in', (await wonder()).world, 'kept', kept === JSON.stringify(await W(() => window.__WONDER__.progress.getState().progress.harbour)));
  await W(() => window.__WONDER__.game.getState().openPanel('goals')); await h.wait(1500); await h.shot('world-book');
  await again(kept);
};
