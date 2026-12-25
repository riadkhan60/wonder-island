// Stops the last chapter at every awkward moment, in the running game: nothing that was won may be lost, and Milo has to stand on firm ground and be able to walk.
//
//   node tools/play/play.js tools/play/scenarios/rescue-stops.js 640 360 '?debug'
//   HOW=menu,reload    through the pause card to the main menu and back in, or by loading the page again (both by default)
//   AT=flying,waking,together,round,opening,arrival,gathering,missing,smile,end      the moments (all of them by default)
//   SAVES=1            loads old, damaged and complete saves instead, and a game that a grown-up has opened all of with nothing done in it
//   SLOW=6             the processor is so many times slower
const ISLANDS = ['forest', 'snow', 'beach', 'meadow', 'valley', 'savanna', 'jungle', 'moon', 'reef', 'peaks', 'canyon', 'town', 'railway', 'harbour', 'garden', 'city', 'castle', 'funfair'];
const GLIDERS = ['puff', 'gust', 'breeze', 'flit', 'drift'];
const PROGRESS = 'wonder-island/progress';
const SETTINGS = 'wonder-island/settings';

module.exports = async (page, h) => {
  const { W, until, cards } = require('../common')(page, h);
  if (process.env.SLOW) { const client = await page.context().newCDPSession(page); await client.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW }); }
  const wrong = [];
  const oops = (...words) => { wrong.push(words.join(' ')); h.log('  WRONG:', ...words); };
  const saved = () => W(() => window.__WONDER__.progress.getState().progress.chapter);
  const arrives = (at, most = 120000) => until((to) => { const { chapter, flight, worldReady } = window.__WONDER__.game.getState(); return worldReady && flight === null && (chapter ? chapter.stage : window.__WONDER__.world.id) === to; }, at, most);
  /** Presses a button in its middle, where it is: some of them never quite stand still. */
  const press = async (selector, text) => {
    const button = (text ? page.locator(selector, { hasText: text }) : page.locator(selector)).first();
    for (const last = Date.now() + 8000; Date.now() < last; await h.wait(120)) {
      const at = await button.evaluate((el) => {
        const { left, top, width, height } = el.getBoundingClientRect();
        const [x, y] = [left + width / 2, top + height / 2];
        return !el.disabled && width > 0 && el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
      }, null, { timeout: 1000 }).catch(() => null);
      if (at) { await page.mouse.click(at.x, at.y); return true; }
    }
    return false;
  };
  const loads = async () => {
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
  };
  /** He stands on firm ground at the airfield, with nothing of the chapter about him, and walks where he is steered. */
  const stands = async (after) => {
    await h.wait(700);
    await cards();
    const at = await W(() => { const { world, runtime, game } = window.__WONDER__; const { x, y, z } = runtime.player; const { chapter, phase, flight } = game.getState(); return { world: world.id, x, y, z, ground: world.supportHeight(x, z), chapter: chapter?.stage ?? null, phase, flight, shot: runtime.shot !== null }; });
    if (at.world !== 'airfield' || at.chapter !== null || at.phase !== 'playing' || at.flight !== null || at.shot) oops(after, 'he is not simply at the airfield:', JSON.stringify(at));
    if (Math.abs(at.y - at.ground) > 0.4) oops(after, `he does not stand on the ground: ${at.y.toFixed(2)} over ${at.ground.toFixed(2)}`);
    const walked = await W(([x, z]) => window.__WONDER__.walkTo(x, z, { within: 0.8, timeout: 12, run: true }), [at.x, at.z - 6]);
    if (!walked) oops(after, 'he cannot walk');
  };

  if (process.env.SAVES) {
    /** The game with this in the browser's storage. `null` for a page where nobody has played yet. */
    const opens = async (progress, settings = null) => {
      await W(([p, s, keys]) => {
        for (const [key, value] of [[keys[0], p], [keys[1], s]]) if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
      }, [progress, settings, [PROGRESS, SETTINGS]]);
      await loads();
      await h.wait(1200);
    };
    /** What the title screen's card says of the chapter, and the flight there, if it can be pressed. */
    const place = async () => {
      await press('.menu__worlds');
      await h.wait(900);
      const tile = page.locator('.sheet--worlds .world', { hasText: /Big (Rescue|Party)/ }).first();
      const there = (await tile.count()) ? { name: (await tile.locator('.world__name').innerText()).replace(/\s+/g, ' '), state: await tile.getAttribute('data-state') } : null;
      return there;
    };
    const flies = async (name, to) => {
      if (!(await press('.sheet--worlds .world__tile', name))) return false;
      return arrives(to);
    };
    // A real save to go by, as the game writes it.
    await W((found) => { const { progress } = window.__WONDER__; progress.setState((s) => ({ progress: { ...s.progress, airfield: { ...s.progress.airfield, mission: 'complete', found } } })); return progress.getState().travel('airfield'); }, GLIDERS);
    await arrives('airfield');
    await h.wait(800);
    const own = await W((key) => JSON.parse(localStorage.getItem(key)), PROGRESS);
    h.log('the save says', JSON.stringify(Object.keys(own.state.progress)), 'and of the chapter', JSON.stringify(own.state.progress.chapter));
    const like = (change) => { const copy = structuredClone(own); change(copy.state.progress); return copy; };

    await opens(like((save) => { delete save.chapter; }));
    h.log('a save from before the chapter, with the gliders home:', JSON.stringify(await place()), JSON.stringify(await saved()));
    if (!(await flies('Big Rescue', 'sea'))) oops('an old save does not get to the sea');
    if ((await W(() => Object.values(window.__WONDER__.game.getState().chapter.sea.islands).filter(({ stage }) => stage === 'asleep').length)) !== 18) oops('not every cloud is asleep for an old save');

    await opens(like((save) => { delete save.chapter; save.airfield.mission = 'none'; save.airfield.found = []; }));
    const early = await place();
    h.log('one that has not met Suki yet:', JSON.stringify(early));
    if (early && early.state === 'open') oops('the chapter is open too early');

    for (const [what, chapter, home, photo] of [
      ['nonsense', 'pancakes', 0, false],
      ['a list of nonsense', { home: ['forest', 'forest', 'nowhere', 7, null, 'airfield', 'snow'], photo: 'yes' }, 2, false],
      ['a photograph without everybody', { home: ['forest'], photo: true }, 1, false],
      ['nothing in it', {}, 0, false],
      ['everything', { home: ISLANDS, photo: true }, 18, true],
    ]) {
      await opens(like((save) => { save.chapter = chapter; }));
      const now = await saved();
      h.log(`a chapter with ${what}:`, now.home.length, 'home, photograph', now.photo, JSON.stringify(await place()));
      if (now.home.length !== home || now.photo !== photo) oops(`a chapter with ${what} came out as ${JSON.stringify(now)}`);
    }
    if (!(await flies('Big Party', 'party'))) oops('a complete save does not get to the party');

    await opens('{"state":{"progress":{"forest":', null);
    h.log('a save that is cut off:', JSON.stringify(await saved()), JSON.stringify(await place()));

    // A grown-up has opened everything, and nothing has been done: from the title screen straight to the sea, and home again.
    await opens(null, null);
    await W(() => window.__WONDER__.settings.setState({ openWorlds: true, quality: 'low' }));
    await h.wait(600);
    h.log('opened by a grown-up, nothing done:', JSON.stringify(await place()));
    if (!(await flies('Big Rescue', 'sea'))) oops('not to the sea though everything is open');
    await h.wait(4000);
    await h.shot('rescue-stops-open');
    await press('.hud__leave');
    h.log('  home again:', await arrives('airfield'));
    await stands('opened by a grown-up,');
  } else {
    const how = (process.env.HOW || 'menu,reload').split(',');
    const all = { flying: 'sea', waking: 'sea', together: 'sea', round: 'sea', opening: 'sea', arrival: 'party', gathering: 'party', missing: 'party', smile: 'party', end: 'party' };
    const moments = (process.env.AT || Object.keys(all).join(',')).split(',');
    for (const way of how) {
      for (const moment of moments) {
        const at = all[moment];
        const begun = Date.now();
        // Two are missing for the moments at an island, and one that comes along of itself for the great cloud.
        const home = at === 'party' ? ISLANDS : ISLANDS.slice(moment === 'round' || moment === 'opening' ? 1 : 2);
        await W(([islands, found]) => {
          const { progress, settings } = window.__WONDER__;
          settings.setState({ quality: 'low' });
          progress.setState((s) => ({ progress: { ...s.progress, airfield: { ...s.progress.airfield, mission: 'complete', found }, chapter: { home: islands, photo: false } } }));
          if (window.__WONDER__.world.id !== 'airfield') progress.getState().travel('airfield');
        }, [home, GLIDERS]);
        await arrives('airfield');
        await h.wait(500);
        if (await W(() => window.__WONDER__.game.getState().phase === 'menu')) { await press('.menu__play'); await h.wait(700); }
        await cards();
        await W((to) => window.__WONDER__.game.getState().takeOff(to), at);
        if (!(await arrives(at))) { oops(moment, 'he does not get there'); continue; }
        const is = (test, most = 90000) => until(test, moment, most);
        if (at === 'sea') {
          // The one that is still asleep for the great cloud is taken along by hand: with everybody home the flight would begin anew.
          if (moment === 'round' || moment === 'opening') await W((last) => {
            const { game } = window.__WONDER__;
            const { chapter } = game.getState();
            const { sea } = chapter;
            const like = Object.values(sea.islands).find((one) => one.stage === 'following');
            const mine = sea.islands[last];
            game.setState({ chapter: { ...chapter, sea: { ...sea, target: 'airfield', plane: { ...sea.plane, x: 10, y: 20, z: 120, yaw: Math.PI }, islands: { ...sea.islands, [last]: { ...like, across: mine.across.map(() => 0), caught: mine.caught.map(() => 0), popped: mine.popped.map(() => 0) } } } } });
          }, ISLANDS[0]);
          await is((name) => { const { sea } = window.__WONDER__.game.getState().chapter ?? {}; return sea && (name === 'round' || name === 'opening' ? sea.phase === name : name === 'flying' ? sea.show === null : sea.show?.kind === (name === 'waking' ? 'waking' : 'joining')); });
        } else {
          if (moment !== 'arrival') {
            await is(() => window.__WONDER__.game.getState().chapter?.party?.stage === 'party');
            // Quinn is asked in the way her talk does it.
            await W(() => window.__WONDER__.walkTo(1.6, 13.4, { within: 0.7, timeout: 25, run: true }));
            for (let i = 0; i < 12 && (await W(() => window.__WONDER__.game.getState().chapter?.party?.stage)) === 'party'; i++) { await page.keyboard.press('KeyE', { delay: 90 }); await h.wait(700); }
          }
          if (moment !== 'arrival') await is((name) => { const { stage } = window.__WONDER__.game.getState().chapter?.party ?? {}; return stage === name; });
        }
        const before = await W(() => { const { chapter, phase } = window.__WONDER__.game.getState(); return { phase, at: chapter?.sea ? `${chapter.sea.phase} ${chapter.sea.show?.kind ?? ''}` : chapter?.party?.stage, home: window.__WONDER__.progress.getState().progress.chapter.home.length }; });
        if (way === 'menu') {
          await page.keyboard.press('Escape');
          await h.wait(500);
          if ((await W(() => window.__WONDER__.game.getState().phase)) !== 'paused') {
            // Nothing can be paused under the last card: its own button is the way out.
            h.log(`${way} ${moment}: ${JSON.stringify(before)} cannot be paused here`);
            if (moment !== 'end') oops(moment, 'cannot be paused');
            continue;
          }
          await press('dialog[open] button', 'Main menu');
          await until(() => { const g = window.__WONDER__.game.getState(); return g.phase === 'menu' && g.worldReady; }, null, 90000);
        } else await loads();
        const after = await W(() => { const { game, progress, world, runtime } = window.__WONDER__; const g = game.getState(); return { phase: g.phase, world: world.id, chapter: g.chapter, kept: g.kept.length, home: progress.getState().progress.chapter.home.length, shot: runtime.shot !== null }; });
        if (after.phase !== 'menu' || after.world !== 'airfield' || after.chapter !== null || after.kept > 0 || after.shot) oops(way, moment, JSON.stringify(after));
        if (after.home < before.home) oops(way, moment, `${before.home} islands were home, and now ${after.home}`);
        await press('.menu__play');
        await h.wait(900);
        await stands(`${way} ${moment}:`);
        h.log(`${way} ${moment}: ${JSON.stringify(before)} then ${after.home} home (${Math.round((Date.now() - begun) / 1000)} s)`);
      }
    }
  }
  h.log(wrong.length ? `${wrong.length} WRONG: ${wrong.join('; ')}` : 'nothing wrong');
  if (wrong.length) throw new Error('something is lost, or Milo is stuck');
};
