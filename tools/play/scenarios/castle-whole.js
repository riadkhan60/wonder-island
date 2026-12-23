// Goes through the whole of Storybook Castle but for its six games (castle-play.js plays those), on Milo's own feet and
// on Domino's back: Esme's five dragonets found and brought home, every star and gem, all the windows, all three tunes,
// a talk with every friend, a ride in Esme's bubble from each of its three places, up on Domino and down again; then
// away by balloon and back, and the page loaded again, to see that everything was kept.
//
//   PARTS=story,stars,books,gems,friends,windows,tunes,bubble,ride,end node tools/play/play.js tools/play/scenarios/castle-whole.js 1280 720
//
// Every part one after another, unless PARTS says which. KEEP=<file> goes on from what castle-play.js saved there (see
// keep-save.js), so that the two together go through everything there is. SHOTS=1 takes a picture of each thing that is done (whole-<width>-<part>-<n>).
// What cannot be reached is named, with where Milo was.
const path = require('path');
const { buildSync } = require('esbuild');

const ROOT = path.join(__dirname, '../../..');
/** Where the hedges stand that have a star over them, and the stair of giant books, from the layout itself. */
const layout = () =>
  buildSync({
    stdin: { contents: 'export { STAR_HURDLES, BOOK_STACKS, PONY_PLACE, BUBBLE_STOPS } from "@/game/world/castle/layout"; export * from "@/game/logic/progression";', resolveDir: ROOT, loader: 'ts' },
    bundle: true, format: 'iife', globalName: '__LAYOUT__', write: false, tsconfig: path.join(ROOT, 'tsconfig.json'),
  }).outputFiles[0].text;

module.exports = async (page, h) => {
  const { toWorld, W, teleport, until } = require('../common')(page, h);
  const parts = (process.env.PARTS || 'story,stars,books,gems,friends,windows,tunes,bubble,ride,end').split(',');
  const { width } = page.viewportSize();
  const keep = await require('../keep-save')(page);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'low');
  await toWorld('castle');
  await page.addScriptTag({ content: layout() });
  const world = await W(() => {
    const w = window.__WONDER__.world;
    const spots = (list) => list.map(({ id, x, y, z, yaw }) => ({ id, x, y: y ?? 0, z, yaw }));
    const { STAR_HURDLES, BOOK_STACKS, PONY_PLACE, BUBBLE_STOPS } = window.__LAYOUT__;
    return { stars: spots(w.stars), gems: spots(w.hunt.items), little: spots(w.mission.littleOnes), windows: spots(w.job.spots), chimes: w.chimes.map(({ x, z, note }) => ({ x, z, note })), music: { x: w.music.x, z: w.music.z }, npcs: spots(w.npcs), hedges: spots(STAR_HURDLES), books: spots(BOOK_STACKS), pony: PONY_PLACE, stops: spots(BUBBLE_STOPS) };
  });
  const progress = () => W(() => window.__WONDER__.progress.getState().progress.castle);
  const game = (key) => W((what) => window.__WONDER__.game.getState()[what], key);
  let shots = 0;
  const shot = async (what) => { if (process.env.SHOTS) await h.shot(`whole-${width}-${what}-${++shots}`); };
  /** Puts every card away, and stays where he is: some offer a flight to a world that has just opened. */
  const clear = async () => {
    for (let i = 0; i < 8; i++) {
      const more = await page.evaluate(() => {
        const all = [...document.querySelectorAll('dialog[open].sheet--party button')];
        const b = all.find((one) => /keep playing|stay|not now/i.test(one.textContent)) ?? all.find((one) => !/fly/i.test(one.textContent));
        if (b) b.click();
        return !!b;
      });
      if (!more) return;
      await h.wait(450);
    }
  };
  const milo = () => W(() => { const { x, y, z } = window.__WONDER__.runtime.player; return { x, y, z }; });
  const key = (name) => page.keyboard.press(name, { delay: 90 });
  const walk = (to, within = 0.5, timeout = 10) => W(([t, w, s]) => window.__WONDER__.walkTo(t.x, t.z, { within: w, timeout: s, hop: true }), [to, within, timeout]);
  /** The last steps to a place on his own feet, from one side of it after another until it is reached; null if it never is. */
  const reach = async (spot, done, within = 0.5) => {
    for (let side = 0; side < 8; side++) {
      const a = (side / 8) * Math.PI * 2;
      await teleport(spot.x + Math.sin(a) * 5, spot.z + Math.cos(a) * 5, a + Math.PI);
      await h.wait(400);
      await clear();
      await walk(spot, within);
      for (let i = 0; i < 6; i++) {
        await h.wait(300);
        await clear();
        if (await done()) return side;
      }
    }
    return null;
  };
  const tour = async (what, list, got, act) => {
    const missed = [];
    for (const spot of list) {
      const how = await reach(spot, async () => { if (act) await act(spot); return got(spot); }, act ? 1.4 : 0.5);
      if (how === null) { missed.push(spot.id); h.log('  missed', spot.id, 'at', spot.x.toFixed(1), spot.y.toFixed(1), spot.z.toFixed(1), 'Milo at', JSON.stringify(await milo())); }
      await shot(what);
    }
    h.log(`${what}: ${list.length - missed.length} of ${list.length}`, missed.length ? `MISSED ${missed.join(', ')}` : '');
  };
  /** Talks to whoever is near until they have done: how many lines it took. */
  const chat = async (what) => {
    await key('e');
    await h.wait(600);
    let lines = 0;
    while (lines < 16 && (await game('dialog')) !== null) { lines++; if (what) await shot(what); await key('e'); await h.wait(550); }
    return lines;
  };
  /** Domino put somewhere with Milo on her back. */
  const mounted = (x, z, yaw) => W((to) => window.__WONDER__.game.setState((s) => ({ drive: { ...s.drive, mode: 'driving', kart: { ...s.drive.kart, ...to, speed: 0 }, pony: undefined } })), { x, z, yaw });
  const down = async () => { if ((await game('drive'))?.mode === 'driving') { await W(() => window.__WONDER__.game.getState().hopKart()); await h.wait(1600); } };
  const nearby = (id) => reach(world.npcs.find((n) => n.id === id), async () => (await game('nearbyNpc')) === id, 2.2);

  if (parts.includes('story')) {
    await nearby('esme');
    h.log('Esme asks:', await chat('story'), 'lines; mission', (await progress()).mission);
    await tour('dragonets', world.little, async (s) => (await progress()).found.includes(s.id));
    await nearby('esme');
    h.log('all home:', await chat('home'), 'lines; mission', (await progress()).mission);
    await h.wait(1500);
    await shot('home');
    await clear();
  }
  if (parts.includes('stars')) {
    await tour('stars', world.stars.filter((s) => !/-hedge-|-books$/.test(s.id)), async (s) => (await progress()).stars.includes(s.id));
    for (const star of world.stars.filter((s) => /-hedge-/.test(s.id))) {
      const hedge = world.hedges.slice().sort((a, b) => Math.hypot(a.x - star.x, a.z - star.z) - Math.hypot(b.x - star.x, b.z - star.z))[0];
      await clear();
      await mounted(hedge.x - Math.sin(hedge.yaw) * 14, hedge.z - Math.cos(hedge.yaw) * 14, hedge.yaw);
      await h.wait(300);
      await page.keyboard.down('ArrowUp');
      await until(({ x, z }) => { const { kart } = window.__WONDER__.game.getState().drive; return Math.hypot(kart.x - x, kart.z - z) < 7; }, hedge, 8000);
      await page.keyboard.down('Space');
      await h.wait(250);
      await shot('leap');
      await page.keyboard.up('Space');
      await page.keyboard.up('ArrowUp');
      await h.wait(1800);
      h.log(star.id, (await progress()).stars.includes(star.id) ? 'found with a leap' : 'MISSED', JSON.stringify(await milo()));
      await clear();
      await down();
    }
  }
  if (parts.includes('books')) {
    // Up the stair of giant books, a hop to each, to the star over the last.
    await teleport(world.books[0].x - 3, world.books[0].z, Math.PI / 2);
    await h.wait(500);
    for (const stack of world.books) h.log('  up on', stack.id, await walk(stack, 0.3, 8), 'at a height of', (await milo()).y.toFixed(1));
    await h.wait(900);
    await shot('books');
    h.log('castle-star-books', (await progress()).stars.includes('castle-star-books') ? 'found at the top' : 'MISSED', JSON.stringify(await milo()));
    await clear();
  }
  if (parts.includes('gems')) await tour('gems', world.gems, async (s) => (await progress()).treasures.includes(s.id));
  if (parts.includes('friends')) for (const { id } of world.npcs) {
    const there = await nearby(id);
    const lines = await chat(`talk-${id}`);
    await h.wait(900);
    const began = (await game('activity'))?.id ?? null;
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(900);
    const after = await W(() => { const { drive, phase } = window.__WONDER__.game.getState(); return { phase, drive: drive?.mode }; });
    await down();
    h.log(id, there === null ? 'NOT REACHED' : 'spoken to:', lines, 'lines; begins', began, 'and, left at once,', JSON.stringify(after));
    await clear();
  }
  if (parts.includes('windows')) await tour('windows', world.windows, async (s) => (await progress()).jobs.includes(s.id), async () => { await shot('window'); await key('e'); await h.wait(1200); await shot('window'); await key('e'); await h.wait(1200); });
  if (parts.includes('tunes')) for (let round = 0; round < 3; round++) {
    await reach(world.music, async () => game('nearMusic'), 1.6);
    await key('e');
    await until(() => ['copy', 'turn'].includes(window.__WONDER__.game.getState().tune?.phase), null, 60000);
    for (let guard = 0; guard < 40; guard++) {
      const tune = await W(() => { const t = window.__WONDER__.game.getState().tune; return t && { phase: t.phase, notes: [...t.notes], index: t.index }; });
      if (!tune || !['copy', 'turn'].includes(tune.phase)) break;
      const stone = world.chimes.find((c) => c.note === tune.notes[tune.index]);
      const at = await milo();
      // The same cushion twice: off it and on again.
      if (Math.hypot(stone.x - at.x, stone.z - at.z) < 0.9) await walk({ x: stone.x + 0.9 * Math.sign(world.music.x - stone.x || 1), z: stone.z + 0.9 }, 0.35, 5);
      await walk(stone, 0.3, 12);
      await until((i) => { const t = window.__WONDER__.game.getState().tune; return !t || t.index !== i; }, tune.index, 2500);
    }
    await h.wait(1800);
    await shot('tune');
    await clear();
    h.log('tune', round + 1, (await progress()).tunes, 'copied');
  }
  if (parts.includes('bubble')) for (const stop of world.stops) {
    await reach(stop, async () => (await game('nearBubble')) !== null, 1);
    await key('e');
    const up = await until(() => window.__WONDER__.game.getState().bubble !== null, null, 6000);
    await h.wait(4000);
    await shot('bubble');
    const over = await until(() => window.__WONDER__.game.getState().bubble === null, null, 90000);
    await h.wait(1200);
    h.log('bubble from', stop.id, { up, over }, JSON.stringify(await milo()));
  }
  if (parts.includes('ride')) {
    const { x, z, yaw } = (await game('drive')).kart;
    await teleport(x + Math.cos(yaw) * 1.8, z - Math.sin(yaw) * 1.8, yaw);
    await h.wait(800);
    await key('e');
    const up = await until(() => window.__WONDER__.game.getState().drive.mode === 'driving', null, 4000);
    await page.keyboard.down('ArrowUp');
    await h.wait(2500);
    const rode = await W(() => window.__WONDER__.game.getState().drive.kart.speed);
    await shot('ride');
    await key('e');
    await page.keyboard.up('ArrowUp');
    const off = await until(() => window.__WONDER__.game.getState().drive.mode !== 'driving', null, 6000);
    await h.wait(2000);
    await shot('apple');
    h.log('Domino:', { up, rode: +rode.toFixed(1), off });
  }
  if (!parts.includes('end')) return;
  const all = JSON.stringify(await progress());
  h.log('at the end:', all.slice(0, 1200));
  const fly = async (id) => {
    const at = await W(() => { const { x, z } = window.__WONDER__.world.balloon; return { x, z }; });
    await reach(at, async () => game('nearBalloon'), 2.4);
    await key('e');
    await h.wait(1500);
    await shot(`ticket-${id}`);
    await page.locator(`button.world__tile[value="${id}"]`).click({ timeout: 5000 }).catch(() => W((to) => { const g = window.__WONDER__.game.getState(); g.closePanel(); return g.takeOff(to); }, id));
    const there = await until((to) => { const { worldReady, phase, flight } = window.__WONDER__.game.getState(); return window.__WONDER__.world.id === to && worldReady && phase === 'playing' && !flight; }, id, 120000);
    await h.wait(2500);
    await clear();
    h.log('flew to', id, there);
  };
  await W(() => window.__WONDER__.settings.setState({ openWorlds: true }));
  await fly('forest');
  await fly('castle');
  await shot('back');
  h.log('kept after flying:', JSON.stringify(await progress()) === all);
  await page.reload();
  await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
  h.log('kept after loading the page again:', JSON.stringify(await progress()) === all, 'in', await W(() => window.__WONDER__.progress.getState().world));
  await page.addScriptTag({ content: layout() });
  h.log('what is left to do and the stickers:', JSON.stringify(await W(() => {
    const { progress: mine } = window.__WONDER__.progress.getState();
    const { goals, earnedBadges, isWorldComplete, levelForXp, computeXp } = window.__LAYOUT__;
    return { left: goals(mine, 'castle').filter((goal) => !goal.done).map((goal) => goal.id ?? goal.label), complete: isWorldComplete(mine, 'castle'), stickers: earnedBadges(mine), level: levelForXp(computeXp(mine)).level };
  })));
  await keep();
};
