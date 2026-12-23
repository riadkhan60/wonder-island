// Plays the whole of Lantern Fair from the balloon's card to the last sticker, on Milo's own feet: Vera's five
// batlings found and brought home, every star and gem walked to, every friend spoken to, the six soft animals pumped
// up and bounced on, all three tunes copied; then he flies away and back, and the page is loaded again, to see that
// everything was kept. The six games are played by `funfair-games.js` and `funfair-race.js`; here their rounds are given.
//
//   node tools/play/play.js tools/play/scenarios/funfair-whole.js 640 360 '?debug'
//   PARTS=arrive,story,gems SAVE=/tmp/fair.json     only some of it, and what has been won put away in a file
//   PARTS=stars,friends LOAD=/tmp/fair.json         goes on from there
//   TOUCH=1                                         by finger: the buttons and tiles are touched
//
// Parts, in this order: arrive story gems stars friends jobs tunes last away. It ends with an error when a thing
// could not be reached or was not kept. Pictures: tools/play/shots/whole-<what>-<width>.png
const fs = require('fs');
const path = require('path');

/** The next right move in a standing game, from the games' own rules, made ready to run outside the game. */
function fairMove(game) {
  if (!fairMove.made) {
    const root = path.join(__dirname, '../../..');
    const { outputFiles } = require('esbuild').buildSync({ entryPoints: [path.join(root, 'src/test/fairGames.ts')], bundle: true, write: false, platform: 'node', format: 'cjs', tsconfig: path.join(root, 'tsconfig.json'), logLevel: 'error' });
    const made = { exports: {} };
    new Function('module', 'exports', 'require', outputFiles[0].text)(made, made.exports, require);
    fairMove.made = made.exports.fairMove;
  }
  return fairMove.made(game);
}

module.exports = async (page, h) => {
  const { W, until, teleport } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const parts = (process.env.PARTS || 'arrive,story,gems,stars,friends,jobs,tunes,last,away').split(',');
  const wide = page.viewportSize().width;
  const shot = (name) => h.shot(`whole-${name}-${wide}`);
  const wrong = [];
  const need = (truth, what) => { if (!truth) { wrong.push(what); h.log('  !!', what); } };
  const fair = () => W(() => window.__WONDER__.progress.getState().progress.funfair);
  const game = (key) => W((k) => window.__WONDER__.game.getState()[k], key);
  const milo = () => W(() => { const p = window.__WONDER__.runtime.player; return { x: p.x, y: p.y, z: p.z }; });
  /** Presses the button that is there for whatever Milo stands at. */
  const act = async () => {
    const button = page.locator('.pad__talk, .talk-prompt').first();
    if (touch && (await button.count())) await button.tap({ timeout: 3000 }).catch(() => {});
    else await page.keyboard.press('KeyE', { delay: 90 });
    await h.wait(450);
  };
  /** Thanks for a card, and stays: some offer a flight to a world that has just opened. */
  const clear = async () => {
    for (let i = 0; i < 12; i++) {
      const more = await page.evaluate(() => {
        const all = [...document.querySelectorAll('dialog[open].sheet--party button')];
        const button = all.find((one) => /keep playing|stay|not now/i.test(one.textContent)) || all[all.length - 1];
        if (button) button.click();
        return !!button;
      });
      if (!more) return;
      await h.wait(500);
    }
  };
  /** Reads what a friend says to the end, and tells it. */
  const talk = async () => {
    await act();
    const words = await W(() => { const d = window.__WONDER__.game.getState().dialog; return d && [d.script.speaker, ...d.script.lines]; });
    for (let i = 0; i < 16 && (await game('dialog')); i++) {
      const page1 = page.locator('dialog[open] button, .dialogue button').last();
      if (touch && (await page1.count())) await page1.tap({ timeout: 2000 }).catch(() => {});
      else await page.keyboard.press('KeyE', { delay: 90 });
      await h.wait(420);
    }
    return words;
  };
  const walk = (to, within = 0.5, timeout = 45) => W(([t, w, s]) => window.__WONDER__.walkTo(t.x, t.z, { within: w, timeout: s, hop: true }), [to, within, timeout]);
  /** Walks to a place; if something stands in the way, comes from another side, as a child would go round. Tells how often it went round; null if it never got there. */
  const reach = async (spot, done, within = 0.5) => {
    for (let side = -1; side < 8; side++) {
      if (side >= 0) {
        const way = (side / 8) * Math.PI * 2;
        await teleport(spot.x + Math.sin(way) * 5, spot.z + Math.cos(way) * 5);
        await h.wait(500);
      }
      await clear();
      await walk(spot, within, side < 0 ? 45 : 9);
      // What hangs high up takes a jump, or a bounce that grows.
      for (let i = 0; i < 7; i++) {
        if (await done()) return side + 1;
        if (i > 1) await page.keyboard.press('Space', { delay: 120 });
        await h.wait(320);
        await clear();
      }
    }
    return null;
  };
  const nearest = async (list) => { const m = await milo(); return list.slice().sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; };
  /** Goes to each of a list, the nearest first. */
  const tour = async (what, list, got, within) => {
    const left = list.slice();
    const [round, missed] = [[], []];
    while (left.length) {
      const spot = await nearest(left);
      left.splice(left.indexOf(spot), 1);
      const how = await reach(spot, () => got(spot), within);
      if (how === null) { missed.push(spot.id); h.log('  missed', spot.id, JSON.stringify(spot), 'Milo', JSON.stringify(await milo())); } else if (how > 0) round.push(`${spot.id} (${how})`);
    }
    h.log(`${what}: ${list.length - missed.length} of ${list.length}`, round.length ? `went round for ${round.join(', ')}` : '');
    need(!missed.length, `${what} not reached: ${missed.join(', ')}`);
  };
  const outOfTheBall = async () => {
    await W(() => { const g = window.__WONDER__.game.getState(); if (g.drive && g.drive.mode !== 'parked') g.hopKart(); });
    await until(() => { const { drive } = window.__WONDER__.game.getState(); return !drive || drive.mode === 'parked'; }, null, 15000);
    await h.wait(600);
  };

  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'low');
  if (process.env.LOAD) {
    await W((kept) => { for (const [key, value] of Object.entries(kept)) localStorage.setItem(key, value); }, JSON.parse(fs.readFileSync(process.env.LOAD, 'utf8')));
    await page.reload();
    await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
    await h.wait(1500);
    await page.locator('.menu__play').click({ force: true });
    await h.wait(2500);
    h.log('goes on in', await W(() => window.__WONDER__.world.id));
  }

  if (parts.includes('arrive')) {
    // Enough stars to be let in, and then the balloon's own card.
    await W(() => window.__WONDER__.progress.setState((s) => {
      const progress = { ...s.progress };
      let left = 225;
      for (const id of Object.keys(progress)) {
        if (id === 'funfair' || left <= 0) continue;
        const stars = window.__WONDER__.worlds.find((w) => w.id === id).stars.slice(0, left).map((star) => star.id);
        left -= stars.length;
        progress[id] = { ...progress[id], stars };
      }
      return { progress };
    }));
    await page.locator('.menu__play').click({ force: true });
    await h.wait(2500);
    await clear();
    await W(() => window.__WONDER__.game.getState().openPanel('worlds'));
    await h.wait(1500);
    const ticket = page.locator('button.world__tile[value="funfair"]');
    h.log('ticket:', (await ticket.innerText().catch(() => 'none')).replace(/\s+/g, ' '), 'usable:', await ticket.isEnabled().catch(() => null));
    await ticket.scrollIntoViewIfNeeded().catch(() => {});
    await h.wait(400);
    await shot('ticket');
    if (touch) await ticket.tap({ timeout: 5000 }); else await ticket.click({ timeout: 5000 });
    await until(() => window.__WONDER__.world.id === 'funfair' && window.__WONDER__.game.getState().worldReady && window.__WONDER__.game.getState().phase === 'playing', null, 200000);
    await h.wait(3500);
    await shot('arrival');
    h.log('arrived at', JSON.stringify(await milo()));
  }

  const world = await W(() => {
    const w = window.__WONDER__.world;
    const at = (o) => ({ id: o.id, x: o.x, y: o.y, z: o.z, yaw: o.yaw });
    return { stars: w.stars.map(at), gems: w.hunt.items.map(at), little: w.mission.littleOnes.map(at), jobs: w.job.spots.map(at), npcs: w.npcs.map(at), music: at(w.music), chimes: w.chimes.map((c) => ({ x: c.x, z: c.z, note: c.note })) };
  });
  const beside = (id) => async () => (await game('nearbyNpc')) === id;

  if (parts.includes('story')) {
    const vera = world.npcs.find((n) => n.id === 'vera');
    need((await reach(vera, beside('vera'), 2.2)) !== null, 'Vera was not reached');
    h.log('Vera:', JSON.stringify(await talk()), 'mission', (await fair()).mission);
    await tour('batlings', world.little, async (s) => (await fair()).found.includes(s.id));
    await shot('batlings');
    need((await reach(vera, beside('vera'), 2.2)) !== null, 'Vera was not reached again');
    h.log('Vera:', JSON.stringify(await talk()), 'mission', (await fair()).mission);
    await h.wait(1800);
    await shot('home');
    need((await fair()).mission === 'complete', 'the batlings did not come home');
    await clear();
  }
  if (parts.includes('gems')) await tour('gems', world.gems, async (s) => (await fair()).treasures.includes(s.id));
  if (parts.includes('stars')) await tour('stars', world.stars, async (s) => (await fair()).stars.includes(s.id));

  if (parts.includes('friends')) {
    for (const npc of world.npcs.filter((n) => n.id !== 'vera')) {
      const there = await reach(npc, beside(npc.id), 2.2);
      need(there !== null, `${npc.id} was not reached`);
      const words = await talk();
      await h.wait(900);
      const begun = await W(() => { const g = window.__WONDER__.game.getState(); const id = g.activity && g.activity.id; if (id) g.leaveActivity(); return id; });
      h.log(`${npc.id}: ${JSON.stringify(words)} begins ${begun}`);
      need(begun, `${npc.id}'s game did not begin`);
      await h.wait(900);
      await outOfTheBall();
      await clear();
    }
  }

  if (parts.includes('jobs')) {
    await W(() => { window.__bounces = 0; window.__WONDER__.events.on('bounce', () => { window.__bounces++; }); });
    const bounces = () => W(() => window.__bounces);
    for (const spot of world.jobs) {
      const there = await reach(spot, async () => (await game('nearbyJob')) !== null, 1.8);
      need(there !== null, `${spot.id} was not reached`);
      await act();
      await h.wait(2600);
      need((await fair()).jobs.includes(spot.id), `${spot.id} was not pumped up`);
      await clear();
      // And now it can be bounced on. A run at it can carry Milo right over its back: then he turns round and has another go.
      const before = await bounces();
      let [top, tries] = [0, 0];
      while (tries < 8 && (await bounces()) === before) {
        tries++;
        await walk(spot, 0.6, 6);
        for (let i = 0; i < 14; i++) { top = Math.max(top, (await milo()).y - spot.y); await h.wait(150); }
      }
      h.log(`${spot.id}: pumped up; bounced ${top.toFixed(1)} m high at try ${tries}`);
      need((await bounces()) > before && top > 2.5, `${spot.id} does not bounce`);
    }
    await shot('animal');
  }

  if (parts.includes('tunes')) {
    need((await reach(world.music, () => W(() => window.__WONDER__.game.getState().nearMusic), 1.8)) !== null, 'the organ was not reached');
    for (let round = 0; round < 3; round++) {
      await walk(world.music, 1.8, 12);
      await act();
      await until(() => { const { tune } = window.__WONDER__.game.getState(); return tune && tune.phase !== 'listen'; }, null, 60000);
      for (let guard = 0; guard < 40; guard++) {
        const t = await W(() => { const x = window.__WONDER__.game.getState().tune; return x && { phase: x.phase, notes: [...x.notes], index: x.index }; });
        if (!t || t.phase === 'listen' || t.index >= t.notes.length) break;
        const stone = world.chimes.find((c) => c.note === t.notes[t.index]);
        // The same stone twice: off it and on again.
        const m = await milo();
        if (Math.hypot(stone.x - m.x, stone.z - m.z) < 0.9) await walk({ x: stone.x + (world.music.x - stone.x) * 0.35, z: stone.z + (world.music.z - stone.z) * 0.35 }, 0.35, 5);
        await walk(stone, 0.3, 12);
        await until((i) => { const x = window.__WONDER__.game.getState().tune; return !x || x.index !== i; }, t.index, 2500);
      }
      await h.wait(1800);
      await clear();
      h.log('tune', round + 1, (await fair()).tunes, 'copied');
    }
    need((await fair()).tunes === 3, 'not every tune was copied');
    await shot('tunes');
  }

  if (parts.includes('last')) {
    // The games' rounds are given, all but the last one of the hoops, and that one is played.
    await W(() => window.__WONDER__.progress.getState().apply((p) => ({ ...p, funfair: { ...p.funfair, puzzles: { ...Object.fromEntries(Object.keys(p.funfair.puzzles).map((id) => [id, 3])), tossing: 2 } } })));
    await W(() => window.__WONDER__.game.getState().startMinigame('tossing'));
    await until(() => {
      const { activity } = window.__WONDER__.game.getState();
      return activity && activity.status === 'playing';
    }, null, 10000);
    for (let i = 0; i < 400; i++) {
      const now = await W(() => { const a = window.__WONDER__.game.getState().activity; return a && { status: a.status, game: a.game }; });
      if (!now || now.status !== 'playing') break;
      const move = fairMove(now.game);
      if (move) await W((m) => { const g = window.__WONDER__.game.getState(); if ('tap' in m) g.tapActivity(m.tap); else g.pressActivity(m.press); }, move);
      await h.wait(300);
    }
    need((await fair()).puzzles.tossing === 3, 'the last round was not won');
    await h.wait(900);
    await shot('last-round');
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(1200);
    h.log('cards:', JSON.stringify(await W(() => window.__WONDER__.game.getState().celebrations.map((card) => `${card.kind}: ${card.title} ${card.subtitle}`))));
    for (let i = 0; i < 10 && (await W(() => window.__WONDER__.game.getState().celebrations.length)); i++) {
      if (i < 3) await shot(`card-${i}`);
      await clear();
    }
    await W(() => window.__WONDER__.game.getState().openPanel('goals'));
    await h.wait(1500);
    await shot('stickers');
    await W(() => window.__WONDER__.game.getState().closePanel());
    const all = await fair();
    h.log('at the end:', JSON.stringify(Object.fromEntries(Object.entries(all).map(([key, value]) => [key, Array.isArray(value) ? value.length : value]))));
    const full = all.stars.length === 20 && all.treasures.length === 8 && all.found.length === 5 && all.jobs.length === 6 && all.tunes === 3 && all.mission === 'complete';
    need(full, 'something is still to do at the fair');
  }

  if (parts.includes('away')) {
    const before = JSON.stringify(await fair());
    const fly = async (id) => {
      const balloon = await W(() => { const { balloon: b } = window.__WONDER__.world; return { x: b.x, z: b.z }; });
      need((await reach(balloon, () => game('nearBalloon'), 2.4)) !== null, 'the balloon was not reached');
      await act();
      await h.wait(1500);
      await shot(`to-${id}`);
      const tile = page.locator(`button.world__tile[value="${id}"]`);
      await tile.scrollIntoViewIfNeeded().catch(() => {});
      if (touch) await tile.tap({ timeout: 5000 }); else await tile.click({ timeout: 5000 });
      const there = await until((to) => { const w = window.__WONDER__; const g = w.game.getState(); return w.world.id === to && g.worldReady && g.phase === 'playing'; }, id, 200000);
      await h.wait(3000);
      await clear();
      h.log('flew to', id, there);
      need(there, `never landed in ${id}`);
    };
    await fly('forest');
    await fly('funfair');
    await shot('back');
    need(JSON.stringify(await fair()) === before, 'something was lost on the flight');
    await page.reload();
    await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
    need(JSON.stringify(await fair()) === before, 'something was lost as the page was loaded again');
    h.log('all is kept, after flying and after loading the page again:', JSON.stringify(await fair()) === before, 'in', await W(() => window.__WONDER__.world.id));
  }

  if (process.env.SAVE) fs.writeFileSync(process.env.SAVE, JSON.stringify(await W(() => ({ ...localStorage }))));
  if (wrong.length) throw new Error(wrong.join('; '));
};
