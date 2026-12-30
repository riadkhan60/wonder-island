// Plays the whole of Cogwheel City from the balloon to the last sticker: arrives by the balloon's own card, talks to
// all seven friends, brings the five joeys home, gets every star (on his feet, off the big spring, up the reels of
// wire, up the letter tube and hopping in the racer), every gem, winds the six robots, copies the three tunes, flies
// away and back, and loads the page again, to see that everything was kept. The six games are played by city-games.js
// and city-race.js; here their rounds are given, just before the last robot.
//
//   PARTS=arrive,friends,joeys,stars,gems,robots,tunes,racer,last,trip node tools/play/play.js tools/play/scenarios/city-all.js 1280 720
//
// He walks from one thing to the next by the joystick; where something is in the way he starts again from another side
// of it, and the log says so. With TOUCH=1 every button is pressed with a finger, the racer is driven with fingers held
// down, and FINGER=1 first walks and hops with a finger on the joystick itself. HIGH=1 with PARTS=stars gets only the
// stars that are up high. WAY=1 tells every few seconds where the racer is and what is held, OVER=<id>[,<id>] goes for
// those of the stars over the road only, and UNDER=1 stops beneath it and hops straight up. After each such star every
// pass by it is told: how near and how far beside and above he came, how fast, and where he was to hop and did hop, in
// metres before it. QUALITY sets the graphics: low is what a slow machine steers best on.
const { line, edge } = require('./city-course.json');
module.exports = async (page, h) => {
  const { W, until, teleport } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const parts = (process.env.PARTS || 'arrive,friends,joeys,stars,gems,robots,tunes,racer,last,trip').split(',');
  const size = `${page.viewportSize().width}`;
  const shot = (name) => h.shot(`city-all-${name}-${size}`);
  const f = (v) => +(+v).toFixed(1);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  const progress = () => W(() => window.__WONDER__.progress.getState().progress.city);
  const milo = () => W(() => { const p = window.__WONDER__.runtime.player; return { x: p.x, y: p.y, z: p.z }; });
  /** Presses the button that offers something, or its key. */
  const act = async () => {
    const button = page.locator('.kart-pad__action, .pad__talk').first();
    if (touch) await button.tap({ timeout: 4000 }).catch(() => h.log('  NO BUTTON to press'));
    else await page.keyboard.press('KeyE', { delay: 90 });
    await h.wait(500);
  };
  /** Puts away reward cards and turns the pages of what a friend says; says how many of each. */
  const clear = async () => {
    const seen = { cards: 0, lines: 0 };
    for (let i = 0; i < 30; i++) {
      const up = await W(() => { const g = window.__WONDER__.game.getState(); return { cards: g.celebrations.length, talk: !!g.dialog, card: !!document.querySelector('dialog[open].sheet--party') }; });
      if (up.card) {
        seen.cards++;
        // Some cards offer a flight to a world that has just opened: he stays.
        const stay = page.locator('dialog[open].sheet--party button', { hasText: /keep playing|stay|not now/i }).first();
        const button = (await stay.count()) ? stay : page.locator('dialog[open].sheet--party button').last();
        await h.wait(500);
        if (touch) await button.tap({ timeout: 3000 }).catch(() => {}); else await button.click({ timeout: 3000 }).catch(() => {});
        await h.wait(700);
      } else if (up.talk) { seen.lines++; if (touch) await page.locator('.talk button, dialog[open] button').last().tap({ timeout: 3000 }).catch(() => page.keyboard.press('KeyE', { delay: 90 })); else await page.keyboard.press('KeyE', { delay: 90 }); await h.wait(450); }
      else if (up.cards) await h.wait(400);
      else return seen;
    }
    h.log('  something stays up');
    return seen;
  };
  const walk = (to, within = 0.5, timeout = 40, hop = true) => W(([t, w, s, j]) => window.__WONDER__.walkTo(t.x, t.z, { within: w, timeout: s, hop: j }), [{ x: to.x, z: to.z }, within, timeout, hop]);
  /** Walks to a place; if something stands in the way, starts again from another side of it. Says how often he had to. */
  const reach = async (spot, done, within = 0.5, off = 6) => {
    for (let side = -1; side < 6; side++) {
      if (side >= 0) { const a = (side / 6) * Math.PI * 2; await teleport(spot.x + Math.sin(a) * off, spot.z + Math.cos(a) * off); await h.wait(500); }
      await clear();
      await walk(spot, within, side < 0 ? 30 : 10);
      for (let i = 0; i < 4; i++) { await h.wait(300); await clear(); if (await done()) return side; }
    }
    return null;
  };
  const tour = async (what, list, got, doing, within = 0.5) => {
    const left = list.slice(), round = [], missed = [];
    while (left.length) {
      const at = await milo();
      const spot = left.sort((a, b) => Math.hypot(a.x - at.x, a.z - at.z) - Math.hypot(b.x - at.x, b.z - at.z)).shift();
      const how = await reach(spot, async () => { if (doing) await doing(spot); return got(spot); }, within);
      if (how === null) { missed.push(spot.id); const p = await milo(); h.log('  missed', spot.id, 'at', f(spot.x), f(spot.z), 'Milo', f(p.x), f(p.y), f(p.z)); await shot(`missed-${spot.id}`); }
      else if (how >= 0) round.push(spot.id);
    }
    h.log(`${what}: ${list.length - missed.length} of ${list.length}`, round.length ? `from another side: ${round.join(', ')}` : '', missed.length ? `MISSED ${missed.join(', ')}` : '');
  };

  // Enough stars to be let in, and then the balloon in the first world and its card.
  if (parts.includes('arrive')) {
    await W(() => window.__WONDER__.progress.setState((s) => {
      const all = { ...s.progress };
      let left = 195;
      for (const id of Object.keys(all)) { if (id === 'city' || left <= 0) continue; const n = Math.min(20, left); left -= n; all[id] = { ...all[id], stars: Array.from({ length: n }, (_, i) => `given-${id}-${i}`) }; }
      return { progress: all };
    }));
    await page.locator('.menu__play').click({ force: true });
    await h.wait(2500); await clear();
    const balloon = await W(() => ({ x: window.__WONDER__.world.balloon.x, z: window.__WONDER__.world.balloon.z }));
    await reach(balloon, () => W(() => window.__WONDER__.game.getState().nearBalloon), 2.6);
    await act(); await h.wait(1200);
    const ticket = page.locator('button.world__tile[value="city"]');
    h.log('ticket', (await ticket.innerText().catch(() => 'NONE')).replace(/\s+/g, ' '), 'usable', await ticket.isEnabled().catch(() => null));
    await ticket.scrollIntoViewIfNeeded().catch(() => {});
    await h.wait(400); await shot('ticket');
    if (touch) await ticket.tap(); else await ticket.click();
  } else {
    await W(() => window.__WONDER__.progress.getState().travel('city'));
    await until(() => window.__WONDER__.world.id === 'city' && window.__WONDER__.game.getState().worldReady, null, 180000);
    await h.wait(2500);
    await page.locator('.menu__play').click({ force: true });
  }
  h.log('arrived', await until(() => { const g = window.__WONDER__.game.getState(); return window.__WONDER__.world.id === 'city' && g.worldReady && g.phase === 'playing' && !g.flight; }, null, 200000));
  await h.wait(3000); await shot('arrival'); await clear();
  const world = await W(() => {
    const w = window.__WONDER__.world;
    const at = (list) => list.map((o) => ({ id: o.id, x: o.x, y: o.y, z: o.z, ride: o.ride ?? null }));
    return { stars: at(w.stars), gems: at(w.hunt.items), joeys: at(w.mission.littleOnes), npcs: at(w.npcs), robots: at(w.job.spots), cogs: w.chimes.map((c) => ({ x: c.x, z: c.z, note: c.note })), music: { x: w.music.x, z: w.music.z }, balloon: { x: w.balloon.x, z: w.balloon.z } };
  });
  h.log('to do:', Object.entries(world).filter(([, v]) => Array.isArray(v)).map(([k, v]) => `${k} ${v.length}`).join(', '));

  if (process.env.FINGER && touch) {
    const cdp = await page.context().newCDPSession(page);
    const box = await page.locator('.stick').boundingBox();
    const from = { x: box.x + box.width * 0.5, y: box.y + box.height * 0.6 };
    const start = await milo();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...from, id: 1 }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x, y: from.y - 60, id: 1 }] });
    await h.wait(1500); await shot('finger');
    const walked = await milo();
    // A second finger on Hop while the first still walks.
    const hop = await page.locator('.pad__jump').boundingBox();
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: from.x, y: from.y - 60, id: 1 }, { x: hop.x + hop.width / 2, y: hop.y + hop.height / 2, id: 2 }] });
    let high = 0;
    for (let i = 0; i < 8; i++) { await h.wait(80); high = Math.max(high, (await milo()).y - walked.y); }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await h.wait(600);
    const end = await milo();
    h.log('with a finger he walked', f(Math.hypot(walked.x - start.x, walked.z - start.z)), 'm, hopped', f(high), 'm high, and walked on', f(Math.hypot(end.x - walked.x, end.z - walked.z)), 'm');
  }

  const talked = (id) => async () => (await W(() => window.__WONDER__.game.getState().nearbyNpc)) === id;
  const kora = world.npcs.find((n) => n.id === 'kora');
  if (parts.includes('joeys')) {
    h.log('to Kora', await reach(kora, talked('kora'), 2.2));
    await act(); await shot('kora');
    h.log('she asks:', JSON.stringify(await W(() => window.__WONDER__.game.getState().dialog?.script.lines)));
    await clear();
    h.log('mission', (await progress()).mission);
    await tour('joeys', world.joeys, async (o) => (await progress()).found.includes(o.id));
    await shot('joeys');
    await reach(kora, async () => (await progress()).mission === 'complete' || talked('kora')(), 2);
    if ((await progress()).mission !== 'complete') await act();
    await h.wait(600); await shot('home');
    await clear(); await h.wait(1500); await clear(); await shot('home-after');
    h.log('mission', (await progress()).mission, 'found', (await progress()).found.length);
  }
  if (parts.includes('friends')) for (const npc of world.npcs.filter((n) => n !== kora)) {
    const how = await reach(npc, talked(npc.id), 2.2);
    await act(); await h.wait(400);
    const words = await W(() => { const d = window.__WONDER__.game.getState().dialog; return d && [d.script.speaker, ...d.script.lines]; });
    await shot(`talk-${npc.id}`);
    await clear(); await h.wait(1200);
    const begun = await W(() => window.__WONDER__.game.getState().activity?.id ?? null);
    await shot(`begins-${npc.id}`);
    // Out by the button that is there for it.
    const out = page.locator('.hud__leave').first();
    if (await out.count()) { if (touch) await out.tap({ timeout: 4000 }).catch(() => h.log('  could not press the way out')); else await out.click({ timeout: 4000 }).catch(() => h.log('  could not press the way out')); } else h.log('  NO WAY OUT to press');
    await h.wait(900);
    const still = await W(() => window.__WONDER__.game.getState().activity?.id ?? null);
    if (still) { h.log('  still in', still); await W(() => window.__WONDER__.game.getState().leaveActivity()); await h.wait(600); }
    await clear();
    if (await W(() => window.__WONDER__.game.getState().drive?.mode === 'driving')) { await act(); await until(() => window.__WONDER__.game.getState().drive?.mode === 'parked', null, 15000); }
    h.log('talk', npc.id, how === null ? 'NOT REACHED' : how < 0 ? 'walked to' : 'walked to from another side', JSON.stringify(words), 'begins', begun);
  }

  const isStar = async (o) => (await progress()).stars.includes(o.id);
  if (parts.includes('stars')) {
    const special = ['city-star-coil', 'city-star-tower', 'city-star-roofs'];
    // HIGH=1 goes for the special ones alone.
    if (!process.env.HIGH) await tour('stars on his feet', world.stars.filter((o) => o.ride !== 'driving' && !special.includes(o.id)), isStar);
    // Off the big spring: on to it, and up again and again while he steers for the middle.
    const coil = world.stars.find((o) => o.id === 'city-star-coil');
    await teleport(coil.x, coil.z + 5, Math.PI); await h.wait(600);
    for (let i = 0; i < 12 && !(await isStar(coil)); i++) { await walk(coil, 0.3, 4); if (i === 1) await shot('coil'); if (!touch) await page.keyboard.press('Space', { delay: 80 }); else await page.locator('.pad__jump').tap({ timeout: 2000 }).catch(() => {}); await h.wait(500); }
    h.log('the star over the spring', await isStar(coil)); await clear();
    // Up the reels of wire on to the roofs, reel by reel, and over the bridges to the gem on the last of them.
    const steps = await W(() => window.__WONDER__.world.steps.map((s) => ({ id: s.id, x: s.x, z: s.z, top: s.y + (s.height ?? s.capHeight ?? 0) })));
    h.log('things to stand on:', steps.map((s) => `${s.id} ${f(s.x)},${f(s.z)}`).join('; '));
    const roof = world.stars.find((o) => o.id === 'city-star-roofs');
    const reels = steps.filter((s) => /reel/.test(s.id));
    if (reels.length) {
      /** Hops on to something from where he stands, as a child does: Hop, and the joystick towards it. */
      const button = touch ? await page.locator('.pad__jump').boundingBox() : null;
      const hopOn = async (to, top) => {
        const up = async () => (await milo()).y > top - 0.15;
        for (let i = 0; i < 3; i++) {
          // Hop and the joystick at the same moment, as two thumbs do it. (Not `tap`, which first waits for the button to keep still.)
          const hop = touch ? page.touchscreen.tap(button.x + button.width / 2, button.y + button.height / 2) : page.keyboard.press('Space', { delay: 70 });
          const going = walk(to, 0.3, 1.6, false);
          await hop; await going; await h.wait(350);
          if (await up()) return i + 1;
        }
        return null;
      };
      const first = await W(() => window.__WONDER__.world.bridges.filter((b) => /roof-\d/.test(b.id)).map((b) => ({ x: b.x, z: b.z, top: b.startHeight, half: b.length / 2 })));
      const tries = [];
      // One that falls down begins again at the bottom, as a child would.
      for (let go = 0; go < 4; go++) {
        await teleport(reels[0].x + 0.4, reels[0].z + 2.6, Math.PI); await h.wait(700);
        tries.length = 0;
        for (const reel of reels) { const how = await hopOn(reel, reel.top); tries.push(how); if (how === null) break; }
        if (!tries.includes(null)) break;
        h.log('fell down at', tries.length);
      }
      await shot('reels');
      tries.push(await hopOn({ x: first[0].x - first[0].half + 0.9, z: reels[reels.length - 1].z }, first[0].top));
      h.log('hops for each reel and for the roof', JSON.stringify(tries), JSON.stringify(await milo()));
      await walk({ x: first[0].x, z: first[0].z }, 0.4, 6); await shot('roof-first');
      await walk(roof, 0.4, 8); await h.wait(500); await shot('roofs');
      h.log('up on the roofs', JSON.stringify(await milo()), 'star', await isStar(roof)); await clear();
      const gem = world.gems.find((o) => o.id === 'city-gem-roof');
      await walk(gem, 0.3, 10); await h.wait(500);
      h.log('the gem on the last roof', (await progress()).treasures.includes(gem.id)); await clear();
    }
    // Up the letter tube, round the balcony, and down again.
    const tower = world.stars.find((o) => o.id === 'city-star-tower');
    const stop = await W(() => window.__WONDER__.world.cable?.stops ?? null).catch(() => null);
    h.log('tube', JSON.stringify(stop));
    await teleport(-8.2, 32.6, -Math.PI / 2); await h.wait(1200);
    await act(); await h.wait(2000); await shot('tube');
    h.log('up in the tube', await until(() => window.__WONDER__.game.getState().ride === null, null, 60000));
    await h.wait(600); await shot('balcony');
    await walk(tower, 0.4, 8, false); await h.wait(500); h.log('the star on the tower', await isStar(tower)); await clear();
    const back = world.gems.find((o) => o.id === 'city-gem-tower');
    const middle = { x: tower.x, z: tower.z - 3.8 };
    for (const a of [0.9, 1.6, 2.3, 3.14]) await walk({ x: middle.x + Math.sin(a) * 3.8, z: middle.z + Math.cos(a) * 3.8 }, 0.5, 5, false);
    await h.wait(500); h.log('the gem behind it', (await progress()).treasures.includes(back.id)); await shot('balcony-back'); await clear();
    for (const a of [2.3, 1.6, 0.9, 0]) await walk({ x: middle.x + Math.sin(a) * 3.8, z: middle.z + Math.cos(a) * 3.8 }, 0.5, 5, false);
    const near = () => W(() => window.__WONDER__.game.getState().nearCable);
    for (let i = 0; i < 12 && !(await near()); i++) await walk({ x: middle.x + Math.sin(i * 0.52) * 3.8, z: middle.z + Math.cos(i * 0.52) * 3.8 }, 0.5, 4, false);
    h.log('at the top of the tube', await near());
    await act(); h.log('down again', await until(() => window.__WONDER__.game.getState().ride === null, null, 60000), JSON.stringify(await milo()));
    await clear();
  }
  if (parts.includes('gems')) await tour('gems', world.gems.filter((o) => !['city-gem-roof', 'city-gem-tower'].includes(o.id)), async (o) => (await progress()).treasures.includes(o.id));

  const windUp = async (o) => { if ((await W(() => window.__WONDER__.game.getState().nearbyJob)) === o.id) { await act(); await h.wait(700); } };
  const wound = async (o) => (await progress()).jobs.includes(o.id);
  const lastRobot = world.robots[world.robots.length - 1];
  if (parts.includes('robots')) {
    await reach(world.robots[0], async () => W(() => !!window.__WONDER__.game.getState().nearbyJob), 1.7); await shot('robot-before');
    await tour('robots', world.robots.slice(0, -1), wound, windUp, 1.7);
    await shot('robot-after');
  }
  if (parts.includes('tunes')) {
    h.log('to the music box', await reach(world.music, () => W(() => window.__WONDER__.game.getState().nearMusic), 1.8));
    await act(); await h.wait(600); await shot('tune');
    // The three rounds come one after another: he waits while the box plays, and goes to the next cog while it is his turn.
    const end = Date.now() + 240000;
    let rounds = 0;
    while (Date.now() < end) {
      // A star stands by the box: whatever card he wins on the way is put away before he goes on.
      if (await W(() => !!document.querySelector('dialog[open].sheet--party'))) await clear();
      const t = await W(() => { const x = window.__WONDER__.game.getState().tune; return x && { phase: x.phase, notes: [...x.notes], index: x.index, round: x.round }; });
      if (!t) break;
      if (t.round > rounds) { rounds = t.round; h.log('round', rounds, 'cogs', t.notes.join()); if (rounds > 1) await shot(`tune-${rounds}`); }
      if (t.phase !== 'copy') { await h.wait(300); continue; }
      const cog = world.cogs.find((c) => c.note === t.notes[t.index]);
      const at = await milo();
      // The same cog twice: off it and on again.
      if (Math.hypot(cog.x - at.x, cog.z - at.z) < 1.2) await walk({ x: cog.x + 1.4 * Math.sign(world.music.x - cog.x || 1), z: cog.z + 1.4 }, 0.35, 5);
      await walk(cog, 0.3, 12);
      await until((i) => { const x = window.__WONDER__.game.getState().tune; return !x || x.index !== i; }, t.index, 2500);
    }
    await h.wait(1500); await shot('tune-done'); h.log('cards', JSON.stringify(await clear()));
    h.log('tunes', (await progress()).tunes, 'copied');
  }
  if (parts.includes('racer')) {
    const inIt = () => W(() => window.__WONDER__.game.getState().drive?.mode);
    const bay = await W(() => { const d = window.__WONDER__.game.getState().drive; return { x: d.kart.x, z: d.kart.z }; });
    await reach(bay, () => W(() => window.__WONDER__.game.getState().nearKart), 2.4);
    await act(); h.log('in the racer', await until(() => window.__WONDER__.game.getState().drive?.mode === 'driving', null, 8000)); await h.wait(900);
    const hold = touch ? await require('../fingers')(page, { left: '.steer--left', right: '.steer--right', up: '.pedal--go', down: '.pedal--brake', hop: '.hover-hop' }) : null;
    await W(({ L, E, tap, late }) => {
      const N = L.length, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
      const CODES = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', hop: 'Space' };
      const held = {};
      const key = (name, down) => { if (!!held[name] === down) return; held[name] = down; window.__held = Object.keys(held).filter((one) => held[one]); if (!tap) (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: CODES[name], key: CODES[name], bubbles: true, cancelable: true })); };
      const nearest = (p) => L.reduce((best, q, i) => { const d = Math.hypot(q[0] - p.x, q[1] - p.z); return d < best[0] ? [d, i] : best; }, [Infinity, 0])[1];
      // Where to: round the road, or straight at a point; hopping so that the top of the hop is at the star that is wanted.
      window.__drive = { to: null, star: null, pace: 15, stop: false };
      const way = [];
      clearInterval(window.__pilot);
      window.__pilot = setInterval(() => {
        const g = window.__WONDER__.game.getState(), d = g.drive, plan = window.__drive;
        if (!d || d.mode !== 'driving' || g.celebrations.length || plan.stop) { for (const name of Object.keys(CODES)) key(name, false); if (d && d.mode === 'driving' && plan.stop && d.kart.speed > 0.6) key('down', true); return; }
        const k = d.kart;
        let aim = plan.to;
        if (!aim) { const at = nearest(k); const p = L[(at + Math.round(6 + 0.5 * Math.max(0, k.speed))) % N]; aim = { x: p[0], z: p[1] }; }
        const star = plan.star, far = star ? Math.hypot(star.x - k.x, star.z - k.z) : Infinity;
        // Every pass by the star is written down: how near he came to it, how far to one side and how high, and where the hop began.
        if (star) {
          const passes = (window.__passes = window.__passes || []);
          let pass = passes[passes.length - 1];
          if (far < 16 && (!pass || pass.over)) passes.push((pass = { near: Infinity, hop: null, over: false }));
          if (pass && !pass.over) {
            const near = Math.hypot(far, star.y - k.y - 0.95);
            if (near < pass.near) Object.assign(pass, { near: +near.toFixed(2), aside: +far.toFixed(2), high: +(k.y - 1.6).toFixed(2), speed: +k.speed.toFixed(1) });
            if (pass.hop === null && k.y > 1.75) pass.hop = +far.toFixed(1);
            if (held.hop && pass.asked === undefined) pass.asked = +far.toFixed(1);
            if (far > 18) pass.over = true;
          }
        }
        if (star && far < 16 && Math.abs(wrap(Math.atan2(star.x - k.x, star.z - k.z) - k.yaw)) < 0.9) aim = star;
        // A press that arrives late is made for the way he will be facing by then.
        const now = performance.now();
        way.push([now, k.yaw]); while (way.length > 2 && now - way[0][0] > 350) way.shift();
        const swing = way.length > 1 && now > way[0][0] ? wrap(k.yaw - way[0][1]) / (now - way[0][0]) : 0;
        const turn = wrap(Math.atan2(aim.x - k.x, aim.z - k.z) - k.yaw - swing * late * 1800);
        const x = -2.4 * turn;
        key('left', x < -0.2); key('right', x > 0.2);
        // `under` is how a child does it who finds that too quick: he stops beneath the star and hops straight up.
        const want = plan.under && far < 16 ? (far < 0.9 ? 0 : Math.max(1.2, Math.min(5, far * 0.5))) : Math.abs(turn) > 0.7 ? 6 : plan.pace;
        key('up', k.speed < want - 0.5); key('down', k.speed > want + (plan.under && far < 16 ? 0.4 : 2));
        if (plan.under) { key('hop', far < 0.9 && Math.abs(k.speed) < 1.2 && now % 1600 < 500); return; }
        // The top of a hop comes 0.62 seconds after the button. A finger's press takes a frame or two longer to arrive, and frames are long here.
        // Over the canal he hops from the bank, five metres before the star, however slowly he comes: there a press is kept until he is at it.
        const lead = Math.max(1, k.speed) * (0.62 + late) + 0.4;
        key('hop', !!star && far < (star.id === 'city-star-canal' ? Math.max(lead, 6.5 + 0.5 * k.speed) : lead) && far > 0.8);
      }, 40);
    }, { L: line, E: edge, tap: touch, late: touch ? 0.2 : 0 });
    const drive = async (plan, done, ms = 90000) => {
      await W((p) => { Object.assign(window.__drive, { to: null, star: null, pace: 15, stop: false, under: false }, p); }, plan);
      const end = Date.now() + ms;
      let ok = false, told = Date.now();
      while (Date.now() < end && !(ok = await done())) {
        if (process.env.WAY && Date.now() - told > 4000) { told = Date.now(); h.log('  ', JSON.stringify(await where()), JSON.stringify(await W(() => window.__held))); }
        // A card that comes up lets go of everything, so whoever has put it away lifts his fingers and presses again.
        if ((await clear()).cards > 0 && hold) await hold([]);
        if (hold) await hold((await W(() => window.__held)) || []);
        await h.wait(touch ? 25 : 80);
      }
      return ok;
    };
    const hopStars = world.stars.filter((o) => o.ride === 'driving');
    const where = () => W(() => { const k = window.__WONDER__.game.getState().drive.kart; return { x: k.x, z: k.z, y: k.y, speed: k.speed }; });
    for (const id of (process.env.OVER || 'city-star-canal,city-star-north-road').split(',')) {
      const star = hopStars.find((o) => o.id === id);
      let ok = !process.env.UNDER && (await drive({ star, pace: touch ? 10 : 15 }, () => isStar(star), 120000));
      if (!ok && id !== 'city-star-canal') { h.log('  not in passing: he stops beneath it'); ok = await drive({ star, pace: 9, under: true }, () => isStar(star), 200000); }
      await shot(id); h.log(id, ok, JSON.stringify(await where())); await clear();
      h.log('  passes', JSON.stringify(await W(() => { const passes = window.__passes; window.__passes = []; return passes; })));
    }
    // Round to where the avenue crosses the road, up the avenue and at the star over it.
    const avenue = hopStars.find((o) => o.id === 'city-star-avenue');
    await drive({}, async () => { const p = await where(); return Math.abs(p.x) < 14 && p.z > 40 && p.z < 56; }, 120000);
    await drive({ to: { x: avenue.x, z: 52 }, pace: 7 }, async () => { const p = await where(); return Math.hypot(p.x - avenue.x, p.z - 52) < 2.5; }, 40000);
    const ok = await drive({ to: avenue, star: avenue, pace: 10 }, () => isStar(avenue), 40000);
    await shot('city-star-avenue'); h.log('city-star-avenue', ok, JSON.stringify(await where())); await clear();
    await drive({ stop: true }, async () => Math.abs((await where()).speed) < 0.8, 8000);
    if (hold) await hold([]);
    await W(() => clearInterval(window.__pilot));
    await act(); await until(() => window.__WONDER__.game.getState().drive?.mode === 'parked', null, 8000);
    h.log('out of the racer', await inIt(), JSON.stringify(await milo())); await h.wait(800); await shot('racer-left');
  }
  h.log('stars', (await progress()).stars.length, 'gems', (await progress()).treasures.length, 'robots', (await progress()).jobs.length, 'tunes', (await progress()).tunes);
  if (parts.includes('last')) {
    await W(() => window.__WONDER__.progress.getState().apply((p) => ({ ...p, city: { ...p.city, puzzles: Object.fromEntries(Object.keys(p.city.puzzles).map((id) => [id, 3])) } })));
    await h.wait(1200); h.log('cards for the games', JSON.stringify(await clear()));
    await reach(lastRobot, async () => { await windUp(lastRobot); return wound(lastRobot); }, 1.7);
    await h.wait(900); await shot('last');
    await clear();
// The sticker book, opened at the city's page: what is still to do, and its stickers.
    await W(() => window.__WONDER__.game.getState().openPanel('goals')); await h.wait(1500); await shot('book');
    h.log('still to do:', JSON.stringify(await W(() => [...document.querySelectorAll('.stickerbook__spot:not([data-earned])')].map((e) => e.innerText.replace(/\s+/g, ' ')))), 'done:', await W(() => document.querySelectorAll('.stickerbook__spot[data-earned]').length));
    await W(() => document.querySelectorAll('dialog *').forEach((el) => { if (el.scrollHeight > el.clientHeight + 20) el.scrollTop = el.scrollHeight; })); await h.wait(500); await shot('book-end');
    await W(() => window.__WONDER__.game.getState().closePanel()); await h.wait(700);
  }
  const all = JSON.stringify(await progress());
  h.log('at the end:', all);
  if (parts.includes('trip')) {
    await W(() => window.__WONDER__.settings.setState({ openWorlds: true }));
    const fly = async (id) => {
      const b = await W(() => ({ x: window.__WONDER__.world.balloon.x, z: window.__WONDER__.world.balloon.z }));
      await reach(b, () => W(() => window.__WONDER__.game.getState().nearBalloon), 2.6);
      await act(); await h.wait(1300);
      const tile = page.locator(`button.world__tile[value="${id}"]`);
      await tile.scrollIntoViewIfNeeded().catch(() => {});
      if (touch) await tile.tap({ timeout: 5000 }); else await tile.click({ timeout: 5000 });
      const there = await until((to) => { const g = window.__WONDER__.game.getState(); return window.__WONDER__.world.id === to && g.worldReady && g.phase === 'playing' && !g.flight; }, id, 200000);
      await h.wait(2500); await clear(); await shot(`flew-${id}`);
      h.log('flew to', id, there);
    };
    await fly('forest'); await fly('city');
    h.log('kept after flying:', JSON.stringify(await progress()) === all);
    await page.reload(); await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
    h.log('kept after loading the page again:', JSON.stringify(await progress()) === all, 'in', await W(() => window.__WONDER__.progress.getState().world));
  }
};
