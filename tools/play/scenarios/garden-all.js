// Plays Dewdrop Garden from the balloon to the last sticker, the learning games apart (garden-games.js and
// garden-fly.js play those), and takes pictures: every friend is talked to, every little one found and
// brought home, every star and gem reached on Milo's feet or on Shimmer's back, every seedling propped,
// every tune copied, and another world visited, the garden come back to and the page loaded again with
// everything kept.
//
//   PARTS=talk,rescue,stars,jobs,tunes,trip,screens node tools/play/play.js tools/play/scenarios/garden-all.js 1280 720
module.exports = async (page, h) => {
  const { toWorld, tap, W, until, teleport } = require('../common')(page, h);
  await toWorld('garden');
  const size = `${page.viewportSize().width}`;
  const shot = (name) => h.shot(`garden-all-${name}-${size}`);
  const parts = (process.env.PARTS || 'talk,rescue,stars,jobs,tunes,trip,screens').split(',');
  const world = await W(() => {
    const w = window.__WONDER__.world;
    const at = (list) => (list || []).map((o) => ({ id: o.id, x: o.x, y: o.y, z: o.z, ground: w.groundHeight(o.x, o.z) }));
    return { npcs: at(w.npcs), stars: at(w.stars), gems: at(w.hunt && w.hunt.items), little: at(w.mission.littleOnes), host: w.mission.host, jobs: at(w.job.spots), chimes: at(w.chimes), music: w.music, balloon: w.balloon || null, keys: Object.keys(w) };
  });
  h.log('world', world.keys.join(' '), 'stars', world.stars.length, 'gems', world.gems.length, 'jobs', world.jobs.length, 'stones', world.chimes.length);
  const got = () => W(() => { const p = window.__WONDER__.progress.getState().progress.garden; return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Array.isArray(v) ? v.length : v])); });
  /** Shuts any reward card, line of talk or game that is up. */
  const clear = async () => {
    for (let i = 0; i < 14; i++) {
      const up = await W(() => { const g = window.__WONDER__.game.getState(); return { cards: g.celebrations.length, talk: !!g.dialog, game: !!g.activity }; });
      if (up.game) await W(() => window.__WONDER__.game.getState().leaveActivity());
      else if (up.cards) await W(() => window.__WONDER__.game.getState().dismissCelebration?.());
      else if (up.talk) await tap('KeyE', 80);
      else return;
      await h.wait(500);
    }
    h.log('something stays up', JSON.stringify(await W(() => { const g = window.__WONDER__.game.getState(); return [g.celebrations.length, !!g.dialog, !!g.activity]; })));
  };
  const beside = async (o, off = 1.7) => { await teleport(o.x, o.z + off, Math.PI); await h.wait(1300); };
  // FRIENDS=anton,bert talks to those friends alone.
  const chosen = process.env.FRIENDS ? process.env.FRIENDS.split(',') : null;
  if (parts.includes('talk')) for (const npc of world.npcs.filter((n) => !chosen || chosen.includes(n.id))) {
    await beside(npc, 2);
    await tap('KeyE', 80);
    await h.wait(900);
    const words = await W(() => { const d = window.__WONDER__.game.getState().dialog; return d && [d.script.speaker, ...d.script.lines]; });
    h.log('talk', npc.id, JSON.stringify(words));
    await shot(`talk-${npc.id}`);
    await clear();
    await h.wait(600);
  }
  if (parts.includes('rescue')) {
    const host = world.npcs.find((n) => n.id === world.host);
    if (!parts.includes('talk')) { await beside(host, 2); await tap('KeyE', 80); await clear(); }
    for (const little of world.little) {
      await teleport(little.x + 2.2, little.z, -Math.PI / 2); await h.wait(700);
      if (little === world.little[0]) await shot('little');
      await W((o) => window.__WONDER__.walkTo(o.x, o.z, { within: 0.4, timeout: 6 }), little);
      await h.wait(800); await clear();
    }
    h.log('found', JSON.stringify(await got()));
    await beside(host, 2.4);
    await h.wait(1500); await tap('KeyE', 80); await h.wait(800); await shot('home'); await clear(); await h.wait(1500); await shot('home-after');
    h.log('home', JSON.stringify(await got()));
  }
  if (parts.includes('stars')) {
    const missing = () => W(() => { const p = window.__WONDER__.progress.getState().progress.garden; const w = window.__WONDER__.world; const have = new Set([...(p.stars || []), ...(p.treasures || p.treasure || [])]); return [...w.stars, ...(w.hunt ? w.hunt.items : [])].filter((o) => !have.has(o.id)).map((o) => ({ id: o.id, x: o.x, y: o.y, z: o.z })); });
    for (const o of [...world.stars, ...world.gems]) if (o.y - o.ground < 2) {
      await teleport(o.x + 1.6, o.z + 1.6, 0); await h.wait(250);
      await W((to) => window.__WONDER__.walkTo(to.x, to.z, { within: 0.3, timeout: 5, hop: true }), o);
      await h.wait(250); await clear();
    }
    const left = await missing();
    h.log('on foot', JSON.stringify(await got()), 'left for Shimmer', JSON.stringify(left.map((o) => [o.id, +o.x.toFixed(1), +o.y.toFixed(1), +o.z.toFixed(1)])));
    const mode = () => W(() => window.__WONDER__.game.getState().shimmer?.mode);
    // She may be on her way to a leaf nearer to him: she is hopped on once she has landed.
    for (let tries = 0; tries < 3 && (await mode()) !== 'flying'; tries++) {
      await until(() => window.__WONDER__.game.getState().shimmer?.mode === 'parked', null, 40000);
      const s = await W(() => { const q = window.__WONDER__.game.getState().shimmer; return { x: q.x, z: q.z }; });
      await teleport(s.x + 2.2, s.z + 1, -Math.PI / 2); await h.wait(1200);
      await tap('KeyE'); await h.wait(1800);
    }
    h.log('on her back:', await mode());
    for (const o of left) {
      await W((to) => {
        const keys = {};
        const set = (code, down) => { if (!!keys[code] === down) return; keys[code] = down; window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
        clearInterval(window.__pilot);
        window.__pilot = setInterval(() => {
          const f = window.__WONDER__.game.getState().shimmer;
          if (window.__landed) { for (const k of Object.keys(keys)) set(k, false); return; }
          // First up over the flowers, then across, then down on to it.
          const away = Math.hypot(to.x - f.x, to.z - f.z);
          const high = away > 7 ? Math.max(to.y + 2, 14) : to.y - 0.6;
          let turn = Math.atan2(to.x - f.x, to.z - f.z) - f.yaw;
          turn = Math.atan2(Math.sin(turn), Math.cos(turn));
          set('ArrowLeft', away > 0.6 && turn > 0.15); set('ArrowRight', away > 0.6 && turn < -0.15);
          set('ArrowUp', away > 0.5 && Math.abs(turn) < (away < 9 ? 0.35 : 1) && (away > 7 ? f.y > 9 : true));
          set('Space', high - f.y > 0.3); set('ArrowDown', high - f.y < -0.3);
        }, 30);
      }, o);
      const ok = await until((id) => { const p = window.__WONDER__.progress.getState().progress.garden; return [...(p.stars || []), ...(p.treasures || p.treasure || [])].includes(id); }, o.id, 45000);
      if (o === left[0]) await shot('star-in-the-air');
      await W(() => clearInterval(window.__pilot));
      for (const k of ['ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'Space']) await W((code) => window.dispatchEvent(new KeyboardEvent('keyup', { code })), k);
      h.log('flown to', o.id, ok, ok ? '' : JSON.stringify(await W(() => { const f = window.__WONDER__.game.getState().shimmer; return [f.x, f.y, f.z, f.yaw]; })));
      await clear();
    }
    await tap('KeyE'); await until(() => window.__WONDER__.game.getState().shimmer.mode === 'parked', null, 20000);
    h.log('stars and gems', JSON.stringify(await got()));
  }
  if (parts.includes('jobs')) {
    for (const [i, job] of world.jobs.entries()) {
      await beside(job, 1.3);
      if (i === 0) await shot('job-before');
      await tap('KeyE', 80); await h.wait(900);
      if (i === 0) { await h.wait(900); await shot('job-after'); }
      await clear();
    }
    h.log('jobs', JSON.stringify(await got()));
  }
  if (parts.includes('tunes')) {
    const box = world.music;
    for (let t = 0; t < 3; t++) {
      await teleport(box.x, box.z + 1.6, Math.PI); await h.wait(1200);
      await tap('KeyE', 80); await h.wait(700);
      if (t === 0) await shot('tune');
      const end = Date.now() + 60000;
      let last = '';
      while (Date.now() < end) {
        const tune = (await h.snap()).tune;
        if (!tune) break;
        if (tune.phase !== 'copy') { last = ''; await h.wait(250); continue; }
        const key = `${tune.round}/${tune.index}`;
        const stone = world.chimes[tune.notes[tune.index]];
        if (key !== last) { last = key; await teleport(stone.x, stone.z, 0); await h.wait(350); await W((o) => window.__WONDER__.walkTo(o.x, o.z, { within: 0.2, timeout: 2 }), stone); }
        await h.wait(350);
        if ((await h.snap()).tune?.index === tune.index) last = '';
        // The same stone twice in a row is stepped off first.
        else if ((await h.snap()).tune?.notes[tune.index + 1] === tune.notes[tune.index]) { await teleport(stone.x, stone.z + 2.5, 0); await h.wait(300); }
      }
      await clear();
      h.log('tune', t + 1, JSON.stringify(await got()));
    }
  }
  if (parts.includes('trip')) {
    const before = JSON.stringify(await got());
    for (const to of ['forest', 'garden']) {
      await W((id) => window.__WONDER__.progress.getState().travel(id), to);
      await until((id) => window.__WONDER__.world.id === id && window.__WONDER__.game.getState().worldReady, to, 180000);
      await h.wait(2500);
    }
    h.log('everything kept after a trip:', before === JSON.stringify(await got()));
    await shot('back');
    await page.reload(); await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
    h.log('everything kept after loading the page again:', before === JSON.stringify(await got()));
    await page.locator('.menu__play').click({ force: true }); await h.wait(2500);
  }
  if (parts.includes('screens')) {
    await clear();
    await W(() => window.__WONDER__.game.getState().openPanel('worlds'));
    await h.wait(1500); await shot('ticket-top');
    const ticket = page.locator('button', { hasText: 'Dewdrop Garden' }).first();
    if (await ticket.count()) { await ticket.scrollIntoViewIfNeeded().catch(() => {}); await h.wait(600); h.log('ticket', JSON.stringify(await ticket.boundingBox())); await shot('ticket'); } else h.log('no ticket');
    await W(() => window.__WONDER__.game.getState().openPanel("goals"));
    await h.wait(1500); await shot('stickers');
    for (const [i, y] of [600, 1400, 3000, 9000].entries()) { await W((top) => { for (const el of document.querySelectorAll('*')) if (el.scrollHeight > el.clientHeight + 40 && getComputedStyle(el).overflowY !== 'visible') el.scrollTop = top; }, y); await h.wait(500); await shot(`stickers-${i}`); }
    await W(() => window.__WONDER__.game.getState().openPanel(null));
  }
};
