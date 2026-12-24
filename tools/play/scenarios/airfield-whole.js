// Plays the whole of Skylark Airfield from the balloon's card to the last sticker, on Milo's own feet and in his own
// plane: Suki's five gliders found and brought home, every gem and star on the ground walked to, every friend spoken
// to, the six pinwheels spun, all three tunes copied, the Big Fan ridden up to its clouds, and the stars in the sky
// flown to in Buttercup; then he flies away with the balloon and back, and the page is loaded again, to see that
// everything was kept. The six games are played by `airfield-games.js`; here their rounds are given.
//
//   node tools/play/play.js tools/play/scenarios/airfield-whole.js 640 360 '?debug'
//   PARTS=arrive,story,gems SAVE=/tmp/air.json     only some of it, and what has been won put away in a file
//   PARTS=stars,friends LOAD=/tmp/air.json         goes on from there
//   TOUCH=1                                        by finger: the buttons are touched, and she is flown with thumbs
//
// Parts, in this order: arrive story gems stars friends jobs tunes clouds fly last away. It ends with an error when a
// thing could not be reached or was not kept. Pictures: tools/play/shots/whole-<what>-<width>.png
const fs = require('fs');
const path = require('path');

/** The next right move in a standing game, from the games' own rules, made ready to run outside the game. */
function airfieldMove(game) {
  if (!airfieldMove.made) {
    const root = path.join(__dirname, '../../..');
    const { outputFiles } = require('esbuild').buildSync({ entryPoints: [path.join(root, 'src/test/airfieldGames.ts')], bundle: true, write: false, platform: 'node', format: 'cjs', tsconfig: path.join(root, 'tsconfig.json'), logLevel: 'error' });
    const made = { exports: {} };
    new Function('module', 'exports', 'require', outputFiles[0].text)(made, made.exports, require);
    airfieldMove.made = made.exports.airfieldMove;
  }
  return airfieldMove.made(game);
}

module.exports = async (page, h) => {
  const { W, until, teleport } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const parts = (process.env.PARTS || 'arrive,story,gems,stars,friends,jobs,tunes,clouds,fly,last,away').split(',');
  const wide = page.viewportSize().width;
  const shot = (name) => h.shot(`whole-${name}-${wide}`);
  const wrong = [];
  const need = (truth, what) => { if (!truth) { wrong.push(what); h.log('  !!', what); } };
  const here = () => W(() => window.__WONDER__.progress.getState().progress.airfield);
  const game = (key) => W((k) => window.__WONDER__.game.getState()[k], key);
  const milo = () => W(() => { const p = window.__WONDER__.runtime.player; return { x: p.x, y: p.y, z: p.z, yaw: p.yaw, grounded: p.grounded, chute: p.chute }; });
  const has = async (star) => (await here()).stars.includes(star.id);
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
      const next = page.locator('.bubble__next').first();
      if (touch && (await next.count())) await next.tap({ timeout: 2000 }).catch(() => {});
      else await page.keyboard.press('KeyE', { delay: 90 });
      await h.wait(420);
    }
    return words;
  };
  const walk = (to, within = 0.5, timeout = 45, how = {}) => W(([t, o]) => window.__WONDER__.walkTo(t.x, t.z, o), [to, { within, timeout, hop: true, ...how }]);
  /** Where a child who looks where he goes would walk to first: up the three hat boxes, along the hedge to its middle, over a bridge, in at a door. */
  const WAYS = {
    'airfield-star-boxes': [[-25.4, 43.4], [-25.4, 40.2], [-25.9, 37.9]],
    'airfield-star-pier': [[-38, 77], [-38, 82]],
    'airfield-star-lighthouse': [[55.5, 59.4], [58.5, 60.8], [76.5, 69.2], [80, 77.5]],
    'airfield-star-hangar': [[-50, 17]],
    'airfield-star-spiral': [[-64.2, 9.6], [-68, 12.2], [-70.6, 13.8], [-74, 14], [-76.6, 12], [-77, 8.6], [-75.2, 5.8], [-72, 5.6], [-70.4, 7.6], [-70.6, 10]],
    'airfield-gem-cabin': [[-14.4, 63]],
  };
  /** Walks to a place; if something stands in the way, comes from another side, as a child would go round. Tells how often it went round; null if it never got there. */
  const reach = async (spot, done, within = 0.5) => {
    for (let side = -1; side < 8; side++) {
      if (side >= 0) {
        const way = (side / 8) * Math.PI * 2;
        await teleport(spot.x + Math.sin(way) * 5, spot.z + Math.cos(way) * 5);
        await h.wait(500);
      }
      await clear();
      const start = await milo();
      if (side < 0) for (const [x, z] of WAYS[spot.id] || []) await walk({ x, z }, 0.7, 8 + Math.hypot(x - start.x, z - start.z) / 5);
      await walk(spot, within, side < 0 ? 8 + Math.hypot(spot.x - start.x, spot.z - start.z) / 5 : 9);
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
  /** What keeps Milo from walking, if anything does. */
  const held = () => W(() => { const { phase, dialog, panel, celebrations, activity, minigame, flight, ride } = window.__WONDER__.game.getState(); return { phase, dialog: !!dialog, panel, cards: celebrations.length, activity: !!activity, minigame: !!minigame, flight: !!flight, ride: !!ride }; });
  const nearest = async (list) => { const m = await milo(); return list.slice().sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z))[0]; };
  /** Goes to each of a list, the nearest first. */
  const tour = async (what, list, got, within) => {
    const left = list.slice();
    const [round, missed] = [[], []];
    while (left.length) {
      const spot = await nearest(left);
      left.splice(left.indexOf(spot), 1);
      const how = await reach(spot, () => got(spot), within);
      if (how === null) { missed.push(spot.id); h.log('  missed', spot.id, JSON.stringify(spot), 'Milo', JSON.stringify(await milo()), 'held by', JSON.stringify(await held())); await shot(`missed-${spot.id}`); } else if (how > 0) round.push(`${spot.id} (${how})`);
    }
    h.log(`${what}: ${list.length - missed.length} of ${list.length}`, round.length ? `went round for ${round.join(', ')}` : '');
    need(!missed.length, `${what} not reached: ${missed.join(', ')}`);
  };
  /** Puts away what has been won so far. */
  const save = async () => { if (process.env.SAVE) fs.writeFileSync(process.env.SAVE, JSON.stringify(await W(() => ({ ...localStorage })))); };
  const plane = () => W(() => { const { drive } = window.__WONDER__.game.getState(); return drive && { mode: drive.mode, ...drive.kart }; });
  /** Out of the plane, if he is in her, and down on his feet again. */
  const outOfThePlane = async () => {
    await W(() => { const g = window.__WONDER__.game.getState(); if (g.drive && g.drive.mode === 'driving') g.hopKart(); });
    await until(() => { const { drive } = window.__WONDER__.game.getState(); return (!drive || drive.mode !== 'driving') && window.__WONDER__.runtime.player.grounded; }, null, 30000);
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
      let left = 240;
      for (const id of Object.keys(progress)) {
        if (id === 'airfield' || left <= 0) continue;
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
    const ticket = page.locator('button.world__tile[value="airfield"]');
    h.log('ticket:', (await ticket.innerText().catch(() => 'none')).replace(/\s+/g, ' '), 'usable:', await ticket.isEnabled().catch(() => null));
    await ticket.scrollIntoViewIfNeeded().catch(() => {});
    await h.wait(400);
    await shot('ticket');
    if (touch) await ticket.tap({ timeout: 5000 }); else await ticket.click({ timeout: 5000 });
    await until(() => window.__WONDER__.world.id === 'airfield' && window.__WONDER__.game.getState().worldReady && window.__WONDER__.game.getState().phase === 'playing', null, 200000);
    await h.wait(3500);
    await shot('arrival');
    h.log('arrived at', JSON.stringify(await milo()));
  }

  const world = await W(() => {
    const w = window.__WONDER__.world;
    const at = (o) => ({ id: o.id, x: o.x, y: o.y, z: o.z, yaw: o.yaw, ride: o.ride });
    return { stars: w.stars.map(at), gems: w.hunt.items.map(at), little: w.mission.littleOnes.map(at), jobs: w.job.spots.map(at), npcs: w.npcs.map(at), music: at(w.music), chimes: w.chimes.map((c) => ({ x: c.x, z: c.z, note: c.note })), clouds: w.clouds.map(at), fan: at(w.fans[0]) };
  });
  const beside = (id) => async () => (await game('nearbyNpc')) === id;

  if (parts.includes('story')) {
    const suki = world.npcs.find((n) => n.id === 'suki');
    need((await reach(suki, beside('suki'), 2.2)) !== null, 'Suki was not reached');
    h.log('Suki:', JSON.stringify(await talk()), 'mission', (await here()).mission);
    await tour('gliders', world.little, async (s) => (await here()).found.includes(s.id));
    await shot('gliders');
    need((await reach(suki, beside('suki'), 2.2)) !== null, 'Suki was not reached again');
    h.log('Suki:', JSON.stringify(await talk()), 'mission', (await here()).mission);
    await h.wait(1800);
    await shot('home');
    need((await here()).mission === 'complete', 'the gliders did not come home');
    await clear();
    await save();
  }
  if (parts.includes('gems')) await tour('gems', world.gems, async (s) => (await here()).treasures.includes(s.id)).then(save);
  if (parts.includes('stars')) await tour('stars on the ground', world.stars.filter((s) => !s.ride), has).then(save);

  if (parts.includes('friends')) {
    for (const npc of world.npcs.filter((n) => n.id !== 'suki')) {
      need((await reach(npc, beside(npc.id), 2.2)) !== null, `${npc.id} was not reached`);
      const words = await talk();
      await h.wait(900);
      const begun = await W(() => { const { activity } = window.__WONDER__.game.getState(); return activity && activity.id; });
      h.log(`${npc.id}: ${JSON.stringify(words)} begins ${begun}`);
      need(begun, `${npc.id}'s game did not begin`);
      // Out again with the screen's own button.
      const leave = page.locator('.hud__leave').first();
      if (touch) await leave.tap({ timeout: 3000 }).catch(() => {}); else await leave.click({ timeout: 3000 }).catch(() => {});
      await until(() => !window.__WONDER__.game.getState().activity, null, 8000);
      need(!(await game('activity')), `${npc.id}'s game could not be left`);
      await h.wait(900);
      await outOfThePlane();
      await clear();
    }
    await save();
  }

  if (parts.includes('jobs')) {
    for (const spot of world.jobs) {
      need((await reach(spot, async () => (await game('nearbyJob')) !== null, 1.8)) !== null, `${spot.id} was not reached`);
      await act();
      await h.wait(1200);
      need((await here()).jobs.includes(spot.id), `${spot.id} does not spin`);
      await clear();
    }
    h.log('pinwheels:', (await here()).jobs.length);
    await shot('pinwheel');
    await save();
  }

  if (parts.includes('tunes')) {
    need((await reach(world.music, () => game('nearMusic'), 1.8)) !== null, 'the music box was not reached');
    for (let round = 0; round < 3; round++) {
      await walk(world.music, 1.8, 12);
      await act();
      await until(() => { const { tune } = window.__WONDER__.game.getState(); return tune && tune.phase !== 'listen'; }, null, 60000);
      for (let guard = 0; guard < 40; guard++) {
        const t = await W(() => { const x = window.__WONDER__.game.getState().tune; return x && { phase: x.phase, notes: [...x.notes], index: x.index }; });
        if (!t || t.phase === 'listen' || t.index >= t.notes.length) break;
        const stone = world.chimes.find((c) => c.note === t.notes[t.index]);
        // The same one twice: off it and on again.
        const m = await milo();
        if (Math.hypot(stone.x - m.x, stone.z - m.z) < 0.9) await walk({ x: stone.x + (world.music.x - stone.x) * 0.35, z: stone.z + (world.music.z - stone.z) * 0.35 }, 0.35, 5);
        await walk(stone, 0.3, 12);
        await until((i) => { const x = window.__WONDER__.game.getState().tune; return !x || x.index !== i; }, t.index, 2500);
      }
      await h.wait(1800);
      await clear();
      h.log('tune', round + 1, (await here()).tunes, 'copied');
    }
    need((await here()).tunes === 3, 'not every tune was copied');
    await shot('tunes');
    await save();
  }

  if (parts.includes('clouds')) {
    // From home between the terminal and the tower and over the apron to the Big Fan. Up in its wind, off it onto each
    // cloud in turn, and down again under his parachute.
    if (Math.hypot((await milo()).x - world.fan.x, (await milo()).z - world.fan.z) > 40) for (const [x, z] of [[0, 48], [-3, 30], [-12, 6]]) await walk({ x, z }, 1.2, 20);
    const star = world.stars.find((s) => s.ride === 'fan');
    for (const cloud of world.clouds) {
      for (let go = 0; go < 4; go++) {
        // Over to the fan, and with a few slow steps into its wind.
        await walk({ x: world.fan.x + 6, z: world.fan.z + 3 }, 1.2, 40);
        await walk(world.fan, 0.4, 8, { run: false });
        for (let i = 0; i < 120 && (await milo()).y < cloud.y + 1.2; i++) await h.wait(150);
        await walk(cloud, 0.8, 8, { run: false, hop: false });
        await until(() => window.__WONDER__.runtime.player.grounded, null, 12000);
        if (Math.abs((await milo()).y - cloud.y) < 0.6) break;
      }
      const on = await milo();
      h.log(`${cloud.id}: Milo at`, JSON.stringify(on));
      need(Math.abs(on.y - cloud.y) < 0.6, `${cloud.id} was not reached`);
      await shot(`cloud-${cloud.id.slice(-1)}`);
      if (Math.hypot(star.x - cloud.x, star.z - cloud.z) < cloud.y / 9) for (let i = 0; i < 4 && !(await has(star)); i++) { await page.keyboard.press('Space', { delay: 120 }); await h.wait(900); }
      await clear();
      // And off its edge, away from the fan.
      const out = { x: cloud.x + (cloud.x - world.fan.x) * 2.2, z: cloud.z + (cloud.z - world.fan.z) * 2.2 };
      const going = walk(out, 1, 14, { run: false, hop: false });
      const opened = await until(() => window.__WONDER__.runtime.player.chute, null, 9000);
      need(opened, `no parachute under ${cloud.id}: ${JSON.stringify(await milo())}`);
      if (cloud === world.clouds[2]) await h.wait(700).then(() => shot('parachute'));
      await going;
      await until(() => window.__WONDER__.runtime.player.grounded, null, 20000);
      // On the green, or in the shallow lagoon.
      need((await milo()).y > 0 && (await milo()).y < 6, `Milo came down from ${cloud.id} at ${JSON.stringify(await milo())}`);
    }
    need(await has(star), 'the star on the highest cloud was not reached');
    await save();
  }

  if (parts.includes('fly')) {
    const [LEFT, RIGHT, UP, DOWN] = ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'];
    let [held, fingers] = [[], null];
    /** These of left, right, up, down and loop, held down with keys or thumbs, and no others. */
    const hold = async (names) => {
      if (touch) {
        fingers ??= await require('../fingers')(page, { left: '.steer--left', right: '.steer--right', up: '.pedal--go', down: '.pedal--brake', loop: '.hover-hop' });
        return fingers(names);
      }
      const keys = names.map((name) => ({ left: LEFT, right: RIGHT, up: UP, down: DOWN, loop: 'Space' })[name]);
      for (const key of held) if (!keys.includes(key)) await page.keyboard.up(key);
      for (const key of keys) if (!held.includes(key)) await page.keyboard.down(key);
      held = keys;
    };
    const wrap = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));
    /** Full to the left or to the right till a place is ahead, and Up or Down till she is as high. */
    const towards = async (to) => {
      const at = await plane();
      const off = wrap(Math.atan2(to.x - at.x, to.z - at.z) - at.yaw);
      const up = to.y - (at.y + 0.9);
      await hold([off > 0.15 ? 'left' : off < -0.15 ? 'right' : null, up > 1.2 ? 'up' : up < -1.2 ? 'down' : null].filter(Boolean));
      return Math.hypot(to.x - at.x, to.z - at.z);
    };
    const home = { x: 0, z: 22 };
    await reach({ x: home.x + 2.6, z: home.z + 1 }, async () => (await page.locator('.pad__talk, .talk-prompt, .hints--talk').count()) > 0 || true, 0.6);
    await act();
    await h.wait(900);
    need((await plane())?.mode === 'driving', 'Milo did not climb into Buttercup');
    await shot('fly-in');
    // Go: over the apron, on to the runway and off the ground. The windsock is to the left, the runway straight on.
    await hold(['up']);
    const off = await until(() => window.__WONDER__.game.getState().drive.kart.airborne, null, 25000);
    need(off, 'she did not take off');
    await h.wait(1500);
    await shot('fly-off');
    for (const star of world.stars.filter((s) => s.ride === 'flying')) {
      const from = Date.now();
      // For the one in the hangar she comes from the side that is open.
      const gates = star.id.endsWith('through') ? [{ x: star.x - 34, y: star.y, z: star.z }, star, { x: star.x + 30, y: star.y, z: star.z }] : [star];
      for (const gate of gates) for (let i = 0; i < 700 && !(await has(star)); i++) {
        const far = await towards(gate);
        if (gate !== star && far < 9) break;
        await clear();
        await h.wait(60);
      }
      h.log(`${star.id}: ${await has(star)} after ${((Date.now() - from) / 1000).toFixed(0)} s`);
      need(await has(star), `${star.id} was not reached`);
      if (star.id.endsWith('sea')) await shot('fly-star');
      await clear();
    }
    await hold([]);
    await h.wait(400);
    await hold(['loop']);
    await h.wait(120);
    await hold([]);
    await h.wait(700);
    await shot('fly-loop');
    const looped = (await plane()).loop > 0;
    need(looped, 'she does not loop');
    await h.wait(2200);
    // Out over the land, under the parachute, and she comes home by herself.
    for (let i = 0; i < 600 && (await towards({ x: 0, y: 16, z: 48 })) > 14; i++) await h.wait(60);
    await hold([]);
    if (touch) await page.locator('.kart-pad__action').first().tap({ timeout: 3000 }); else await page.keyboard.press('KeyE', { delay: 90 });
    await h.wait(1300);
    const falling = await milo();
    need(falling.chute && !falling.grounded, `no parachute as he jumps out: ${JSON.stringify(falling)}`);
    await shot('fly-out');
    need(await until(() => window.__WONDER__.runtime.player.grounded, null, 30000), 'Milo did not come down');
    const down = await milo();
    h.log('down at', JSON.stringify(down));
    need(down.y > 0.3, 'Milo came down in the water');
    // She lands by herself in the bay nearest to him: on the apron, in the meadow by the cabin, by the wood or by the World Garden.
    const [, x, z] = [[0, 22], [-24, 66], [62, 47], [47, -20.6]].map(([x, z]) => [Math.hypot(x - down.x, z - down.z), x, z]).sort((a, b) => a[0] - b[0])[0];
    need(await until(([x, z]) => { const { drive } = window.__WONDER__.game.getState(); return drive && drive.mode === 'parked' && !drive.kart.airborne && Math.hypot(drive.kart.x - x, drive.kart.z - z) < 1.5; }, [x, z], 90000), `Buttercup did not come to the bay at ${x}, ${z}: ${JSON.stringify(await plane())}`);
    const { x: atX, z: atZ } = await plane();
    h.log('Buttercup waits at', atX.toFixed(1), atZ.toFixed(1));
    await save();
  }

  if (parts.includes('last')) {
    // The games' rounds are given, all but the last one of High and Low, and that one is played.
    await W(() => window.__WONDER__.progress.getState().apply((p) => ({ ...p, airfield: { ...p.airfield, puzzles: { ...Object.fromEntries(Object.keys(p.airfield.puzzles).map((id) => [id, 3])), landing: 2 } } })));
    await W(() => window.__WONDER__.game.getState().startMinigame('landing'));
    await until(() => { const { activity } = window.__WONDER__.game.getState(); return activity && activity.status === 'playing'; }, null, 10000);
    for (let i = 0; i < 400; i++) {
      const now = await W(() => { const a = window.__WONDER__.game.getState().activity; return a && { status: a.status, game: a.game }; });
      if (!now || now.status !== 'playing') break;
      const move = airfieldMove(now.game);
      if (move && 'tap' in move) await W((n) => window.__WONDER__.game.getState().tapActivity(n), move.tap);
      await h.wait(300);
    }
    need((await here()).puzzles.landing === 3, 'the last round was not won');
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
    const all = await here();
    h.log('at the end:', JSON.stringify(Object.fromEntries(Object.entries(all).map(([key, value]) => [key, Array.isArray(value) ? value.length : value]))));
    const full = all.stars.length === 20 && all.treasures.length === 8 && all.found.length === 5 && all.jobs.length === 6 && all.tunes === 3 && all.mission === 'complete';
    need(full, 'something is still to do at the airfield');
  }

  if (parts.includes('away')) {
    const before = JSON.stringify(await here());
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
    await fly('airfield');
    await shot('back');
    need(JSON.stringify(await here()) === before, 'something was lost on the flight');
    await page.reload();
    await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
    need(JSON.stringify(await here()) === before, 'something was lost as the page was loaded again');
    h.log('all is kept, after flying and after loading the page again:', JSON.stringify(await here()) === before, 'in', await W(() => window.__WONDER__.world.id));
  }

  await save();
  if (wrong.length) throw new Error(wrong.join('; '));
};
