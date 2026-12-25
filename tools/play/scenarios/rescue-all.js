// Plays the whole last chapter as a child does: Suki's invitation by her trees, the flight over the wide sea to all eighteen
// islands, the great cloud, the party, Quinn's photograph, the last card, and away and back again. It takes about 25 minutes.
//
//   node tools/play/play.js tools/play/scenarios/rescue-all.js 640 360 '?debug'
//   TOUCH=1            everything is pressed with a finger
//   PARTS=invite,sea,great,party,photo,after     (all of them by default; a later one starts where the one before it ends)
//   HOMES=forest,snow  these islands are home already; HOMES=17 all but the first
//   PILOT=arrow        over the sea he holds the button that the arrow asks for, and no other (the default)
//   PILOT=nobody       nobody touches anything there, nor at the party until The End
//   PILOT=left         he holds this one all the time (or right, up, down)
//   PILOT=tap          he only ever taps, one button after another, each for a quarter of a second
//   BREAKS=leave:3,reload:5,away:7,pause:9       what he does in between, and with how many islands home
//   SLOW=4             the processor is so many times slower
//   SPENT=1            tells for each part what the triangles were spent on in the picture that had the most
//
// He knows only what is on the screen: he steers by the arrow, and presses the buttons of the cards. It ends with an error when an
// island or a friend who was home is not home any more, when he gets nowhere for three minutes, or when the picture whips round.
const ISLANDS = ['forest', 'snow', 'beach', 'meadow', 'valley', 'savanna', 'jungle', 'moon', 'reef', 'peaks', 'canyon', 'town', 'railway', 'harbour', 'garden', 'city', 'castle', 'funfair'];
const KEYS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };

module.exports = async (page, h) => {
  const { W, until, cards, teleport } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const parts = (process.env.PARTS || 'invite,sea,great,party,photo,after').split(',');
  const pilot = process.env.PILOT || 'arrow';
  const breaks = Object.fromEntries((process.env.BREAKS ?? 'leave:3,reload:5,away:7,pause:9').split(',').filter(Boolean).map((one) => one.split(':')).map(([what, at]) => [+at, what]));
  const homes = process.env.HOMES || '';
  const home = /^\d+$/.test(homes) ? ISLANDS.slice(1, 1 + +homes) : homes.split(',').filter(Boolean);
  const tag = `rescue-all-${page.viewportSize().width}`;
  const begun = Date.now();
  const minutes = () => `${((Date.now() - begun) / 60000).toFixed(1)} min`;
  const wrong = [];
  const oops = (...words) => { wrong.push(words.join(' ')); h.log('  WRONG:', ...words); };
  if (process.env.SLOW) { const client = await page.context().newCDPSession(page); await client.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW }); }

  /** Presses a button of the page as a child does: in its middle, where it is, once it is there and nothing lies over it. Some of them never quite stand still, and Playwright's own click waits for that. */
  const press = async (selector, { text, wait = 8000 } = {}) => {
    const button = (text ? page.locator(selector, { hasText: text }) : page.locator(selector)).first();
    for (const until = Date.now() + wait; Date.now() < until; await h.wait(120)) {
      const at = await button.evaluate((el) => {
        if (el.disabled) return null;
        el.scrollIntoView({ block: 'nearest' });
        const { left, top, width, height } = el.getBoundingClientRect();
        const [x, y] = [left + width / 2, top + height / 2];
        return width > 0 && el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
      }, null, { timeout: 1000 }).catch(() => null);
      if (!at) continue;
      if (touch) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
      return true;
    }
    return false;
  };
  const act = async () => { if (touch) await press('.pad__talk', { wait: 4000 }); else await page.keyboard.press('KeyE', { delay: 90 }); await h.wait(500); };
  /** Listens to a friend to the end and says yes. */
  const listen = async (who) => {
    await until((id) => window.__WONDER__.game.getState().nearbyNpc === id, who, 6000);
    await act();
    const lines = [];
    for (let i = 0; i < 12; i++) {
      const line = await W(() => { const { dialog } = window.__WONDER__.game.getState(); return dialog && dialog.script.lines[dialog.index]; });
      if (!line) break;
      if (lines.at(-1) !== line) lines.push(line);
      await h.wait(700);
      await press('.bubble__next', { wait: 3000 });
      await h.wait(500);
    }
    h.log(`  ${who}: ${lines.join(' / ') || 'SAYS NOTHING'}`);
    return lines.length > 0;
  };
  const walk = (x, z, within = 0.8, timeout = 25) => W(([a, b, w, t]) => window.__WONDER__.walkTo(a, b, { within: w, timeout: t, run: true, hop: true }), [x, z, within, timeout]);
  const where = () => W(() => { const { chapter, phase, flight, worldReady } = window.__WONDER__.game.getState(); return { at: chapter ? chapter.stage : window.__WONDER__.world.id, phase, there: worldReady && flight === null }; });
  const arrives = (at, most = 90000) => until((to) => { const { chapter, flight, worldReady } = window.__WONDER__.game.getState(); return worldReady && flight === null && (chapter ? chapter.stage : window.__WONDER__.world.id) === to; }, at, most);
  const saved = () => W(() => window.__WONDER__.progress.getState().progress.chapter);
  /** From the balloon's card, wherever that is opened from, to another place. */
  const ticket = async (name) => {
    if (!(await press('.sheet--worlds .world__tile', { text: name }))) oops('no ticket to', name);
  };
  /** What the page itself keeps an eye on in every frame: what happens, how fast the picture turns, and how much is drawn. After the page has been loaded again it has to be told once more. */
  const watch = () => W((spent) => {
    const { runtime, events, game } = window.__WONDER__;
    const seen = (window.__SEEN__ = { events: [], quick: 0, over: 0, cuts: 0, calls: 0, triangles: 0, where: '', most: '', spent: [], counted: 0 });
    const place = (chapter) => `${chapter.stage} ${chapter.sea ? `${chapter.sea.phase} ${chapter.sea.show?.kind ?? ''} ${chapter.sea.target}` : chapter.party.stage}`;
    for (const kind of ['sea-event', 'party-event', 'chapter']) events.on(kind, (event) => seen.events.push({ ...event, kind, at: runtime.time }));
    let last = null;
    let before = 0;
    const look = () => {
      requestAnimationFrame(look);
      const now = window.__WONDER__.camera();
      if (!now || last?.t === runtime.time) return;
      const { chapter, flight, phase } = game.getState();
      const open = chapter && flight === null && phase === 'playing';
      if (open && last?.open && runtime.time - last.t < 0.099) {
        const dt = runtime.time - last.t;
        const yaw = Math.atan2(Math.sin(now.yaw - last.yaw), Math.cos(now.yaw - last.yaw));
        const quick = Math.hypot(yaw, now.down - last.down) / dt;
        const move = Math.hypot(now.x - last.x, now.y - last.y, now.z - last.z) / dt;
        // Somewhere else from one frame to the next is a cut, and no whipping round.
        if (move > 90 && move > 8 * before) seen.cuts++;
        else if (quick > seen.quick) { seen.quick = quick; seen.where = place(chapter); }
        if (move <= 90 && quick > Math.PI) seen.over += dt;
        before = move;
      }
      last = { ...now, t: runtime.time, open };
      if (!open) return;
      const { drawCalls, triangles } = window.__WONDER__.stats();
      seen.calls = Math.max(seen.calls, drawCalls);
      if (triangles <= seen.triangles) return;
      // Counted anew when there is a hundredth more than in the picture that was counted last, or a slow rise would go by unseen.
      if (spent && triangles > 1.01 * seen.counted) {
        seen.counted = triangles;
        seen.spent = window.__WONDER__.breakdown().filter(({ picture }) => picture > 0).sort((a, b) => b.picture - a.picture).slice(0, 14).map(({ name, picture }) => `${name || '?'} ${Math.round(picture)}`);
      }
      seen.triangles = triangles;
      seen.most = place(chapter);
    };
    requestAnimationFrame(look);
  }, process.env.SPENT === '1');
  /** What was seen since the last report. */
  const report = async (what) => {
    const { quick, over, cuts, calls, triangles, where: at, most, spent } = await W(() => {
      const seen = window.__SEEN__;
      const now = { ...seen, events: null };
      Object.assign(seen, { quick: 0, over: 0, cuts: 0, calls: 0, triangles: 0, where: '', most: '', spent: [], counted: 0 });
      return now;
    });
    h.log(`${what}: the picture turns at ${Math.round((quick * 180) / Math.PI)} degrees a second at the most (${at}), ${cuts} cuts, up to ${calls} draw calls and ${Math.round(triangles)} triangles (${most})`);
    if (spent.length) h.log(`  ${spent.join(', ')}`);
    if (over > 0) oops(`the picture whips round for ${over.toFixed(2)} s in ${at}`);
  };

  // Everybody is home at the airfield but for the thanks: so Suki has something to say.
  const early = parts.includes('invite');
  await W(([islands, talked, quality]) => {
    const { progress, settings } = window.__WONDER__;
    settings.setState({ quality });
    progress.setState((s) => ({ progress: { ...s.progress, airfield: { ...s.progress.airfield, mission: talked ? 'complete' : 'active', found: ['puff', 'gust', 'breeze', 'flit', 'drift'] }, chapter: { ...s.progress.chapter, home: islands, photo: false } } }));
    return progress.getState().travel('airfield');
  }, [parts.includes('sea') || !parts.some((part) => ['party', 'photo', 'after'].includes(part)) ? home : ISLANDS, !early, process.env.QUALITY || 'low']);
  await arrives('airfield');
  await h.wait(1500);
  await press('.menu__play');
  await h.wait(1500);
  await watch();

  if (early) {
    const suki = await W(() => { const { x, z, yaw } = window.__WONDER__.world.npc('suki'); return { x: x + Math.sin(yaw) * 2, z: z + Math.cos(yaw) * 2 }; });
    h.log('to Suki:', await walk(suki.x, suki.z, 1, 60));
    await listen('suki');
    await h.wait(900);
    const news = await W(() => window.__WONDER__.game.getState().celebrations.map(({ title, subtitle }) => `${title} ${subtitle}`));
    h.log('  cards:', JSON.stringify(news));
    await h.shot(`${tag}-invite`);
    if (!news.some((one) => /big rescue/i.test(one))) oops('nobody is told that the last chapter is open');
    await cards();
    // She asks him herself as he talks to her again, and he says yes.
    await listen('suki');
  } else if (parts.includes('sea') || parts.includes('great')) await W(() => window.__WONDER__.game.getState().takeOff('sea'));

  if (parts.includes('sea') || parts.includes('great')) {
    h.log('over the sea:', await arrives('sea'), minutes());
    const hold = touch ? await require('../fingers')(page, { left: '.steer--left', right: '.steer--right', up: '.pedal--go', down: '.pedal--brake' }) : null;
    let down = null;
    const keep = async (way) => {
      if (way === down) return;
      if (touch) await hold(way ? [way] : []);
      else { if (down) await page.keyboard.up(KEYS[down]); if (way) await page.keyboard.down(KEYS[way]); }
      down = way;
    };
    let was = (await saved()).home.length;
    let moved = Date.now();
    let told = 0;
    let shots = 0;
    let taps = 0;
    const done = {};
    for (;;) {
      const now = await W(() => {
        const { game, progress } = window.__WONDER__;
        const { chapter, celebrations } = game.getState();
        const arrow = document.querySelector('.lead-arrow');
        const pad = document.querySelector('.drives');
        return { stage: chapter?.stage, phase: chapter?.sea?.phase, show: chapter?.sea?.show?.kind ?? null, home: progress.getState().progress.chapter.home.length, cards: celebrations.length, way: arrow?.dataset.press !== undefined ? arrow.dataset.way : null, pad: !!pad, events: window.__SEEN__.events.length };
      });
      if (now.stage !== 'sea' || now.phase === 'round' || now.phase === 'opening' || now.phase === 'done') break;
      if (now.events !== told) { told = now.events; moved = Date.now(); }
      if (Date.now() - moved > 180000) { oops('nothing has happened for three minutes'); await h.shot(`${tag}-stuck`); break; }
      if (now.home < was) oops(`${was} islands were home, and now ${now.home}`);
      if (now.home > was) {
        h.log(`  ${now.home} islands home, ${await W(() => document.querySelector('.sea__count')?.getAttribute('aria-label'))} (${minutes()})`);
        was = now.home;
        if (shots++ % 4 === 0) await h.shot(`${tag}-sea-${was}`);
      }
      const pause = !done[was] && breaks[was];
      if (pause && now.show === null) {
        done[was] = true;
        await keep(null);
        if (pause === 'pause') {
          if (touch) await press('[aria-label="Pause"]'); else await page.keyboard.press('Escape');
          await h.wait(900);
          const held = await W(() => ({ phase: window.__WONDER__.game.getState().phase, at: window.__WONDER__.game.getState().chapter.sea.now }));
          await h.shot(`${tag}-paused`);
          await h.wait(1500);
          if (held.phase !== 'paused' || (await W(() => window.__WONDER__.game.getState().chapter.sea.now)) !== held.at) oops('the sea does not stand still while the game is paused', JSON.stringify(held));
          await press('dialog[open] button', { text: 'Keep playing' });
          const on = await until(() => window.__WONDER__.game.getState().phase === 'playing', null, 5000);
          h.log('  paused, and on again:', on);
          if (!on) oops('it does not go on after the pause');
        } else if (pause === 'leave') {
          await press('.hud__leave');
          h.log('  left:', await arrives('airfield'), JSON.stringify(await saved()));
          await h.wait(1200);
          await cards();
          const spot = await W(() => { const { x, z, yaw } = window.__WONDER__.world.npc('suki'); return { x: x + Math.sin(yaw) * 2, z: z + Math.cos(yaw) * 2 }; });
          h.log('  to Suki:', await walk(spot.x, spot.z, 1, 60));
          await listen('suki');
          h.log('  over the sea again:', await arrives('sea'));
        } else if (pause === 'reload') {
          await page.reload({ waitUntil: 'load' });
          await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
          h.log('  the page was loaded again:', JSON.stringify(await saved()), 'the title shows', JSON.stringify(await where()));
          await h.wait(1500);
          await h.shot(`${tag}-title`);
          await watch();
          await press('.menu__worlds');
          await h.wait(900);
          await h.shot(`${tag}-card`);
          await ticket('Big Rescue');
          h.log('  over the sea again:', await arrives('sea'));
        } else if (pause === 'away') {
          await press('.hud__leave');
          await arrives('airfield');
          await h.wait(1200);
          await cards();
          // To the first island by the balloon, a look about there, and from its balloon straight back over the sea.
          const fly = async (name, to) => {
            const { x, z, radius } = await W(() => ({ ...window.__WONDER__.world.balloon }));
            // From another side of it if something stands in the way.
            let near = false;
            for (let side = 0; side < 6 && !near; side++) {
              const way = (side / 6) * Math.PI * 2;
              await teleport(x + Math.sin(way) * (radius + 3), z + Math.cos(way) * (radius + 3), way + Math.PI);
              await h.wait(600);
              await walk(x, z, radius * 0.8, 6);
              near = await until(() => window.__WONDER__.game.getState().nearBalloon, null, 1500);
            }
            if (!near) oops('not at the balloon');
            await act();
            await h.wait(900);
            await ticket(name);
            h.log(`  to ${to}:`, await arrives(to));
            await h.wait(1500);
            await cards();
          };
          await fly('Rainbow Forest', 'forest');
          await fly('Big Rescue', 'sea');
        }
        if ((await saved()).home.length < was) oops('an island is not home any more after', pause);
        told = 0;
        moved = Date.now();
        continue;
      }
      if (pilot === 'tap' && now.pad) {
        await keep(Object.keys(KEYS)[taps++ % 4]);
        await h.wait(230);
        await keep(null);
        await h.wait(700);
        continue;
      }
      await keep(!now.pad ? null : pilot === 'arrow' ? now.way : pilot === 'nobody' ? null : pilot);
      await h.wait(60);
    }
    await keep(null);
    h.log('all islands:', was, minutes());
    if (was !== 18) oops(`only ${was} islands are home`);
    await report('over the sea');
  }

  if (parts.includes('sea') || parts.includes('great')) {
    // Everybody together: as often as he likes.
    for (let i = 0; i < 40 && (await W(() => window.__WONDER__.game.getState().chapter?.sea?.phase)) === 'round'; i++) {
      if (i === 1) await h.shot(`${tag}-great`);
      if (touch) await press('.sea__hooray', { wait: 1500 }); else await page.keyboard.press('Space', { delay: 90 });
      await h.wait(420);
    }
    h.log('the great cloud wakes:', await until(() => window.__SEEN__.events.some(({ type }) => type === 'opens'), null, 30000), minutes());
    h.log('down to the party:', await arrives('party', 60000));
  } else if (parts.includes('party') || parts.includes('photo')) {
    await W(() => window.__WONDER__.game.getState().takeOff('party'));
    h.log('at the party:', await arrives('party'));
  }

  const stage = () => W(() => window.__WONDER__.game.getState().chapter?.party?.stage ?? null);
  const atStage = (name, most = 60000) => until((n) => window.__WONDER__.game.getState().chapter?.party?.stage === n, name, most);
  if (parts.includes('party')) {
    await cards();
    h.log('he may walk:', await atStage('party', 40000));
    // On a slow device it takes a while until the last family is there. He walks up and down meanwhile, as a child does: for one who touches nothing for 45 seconds the photograph begins by itself.
    const all = () => W(() => window.__SEEN__.events.some(({ type }) => type === 'all-here'));
    for (let i = 0; pilot !== 'nobody' && i < 50 && !(await all()); i++) await walk(i % 2 ? -3 : 3, 20, 0.8, 4);
    h.log('everybody is there:', await until(() => window.__SEEN__.events.some(({ type }) => type === 'all-here'), null, pilot === 'nobody' ? 60000 : 1000), minutes());
    await cards();
    await h.shot(`${tag}-party`);
  }
  if (parts.includes('party') && pilot !== 'nobody') {
    // The card with everything that was won on the way comes up as soon as they are all there: he reads it and closes it.
    const reads = async () => {
      const card = await W(() => document.querySelector('dialog[open].sheet--party')?.innerText.replace(/\s+/g, ' ') ?? null);
      if (card) { h.log('  a card:', card); await h.shot(`${tag}-card`); }
      await cards();
    };
    const greeted = () => { const near = window.__WONDER__.game.getState().chapter?.party?.near ?? null; return near !== null && window.__SEEN__.events.some(({ type, who }) => type === 'hello' && who === near); };
    // Once round the place, between the families, with six stops right beside somebody: whoever is nearest says who they are. (If the card comes up on the way he stands still until he has closed it, and walks on.)
    for (const [x, z, stops] of [[-9.9, 12.4, true], [-16.6, 12, true], [-16.6, 4, true], [-8, -4], [8, -4], [15.7, 3.4, true], [14.9, 12, true], [15.8, 19.7, true], [9, 17]]) {
      let said = false;
      for (const wait of [5000, 15000]) {
        if (said) break;
        await reads();
        await walk(x, z, 0.8, 9);
        said = !stops || (await until(greeted, null, wait));
      }
      if (!said) oops('nobody says who they are at', x, z);
    }
    const met = await W(() => window.__SEEN__.events.filter(({ type }) => type === 'hello').map(({ who }) => who));
    h.log(`  met ${met.length}: ${[...new Set(met)].join(', ')}`);
    await cards();
    await report('at the party');
  }

  if (parts.includes('photo')) {
    if (pilot === 'nobody') {
      // Whoever touches nothing gets everything all the same: they gather by themselves, and he is fetched to the star.
      // (Only the card with what was won waits for its button, as every card of the game does.)
      for (const last = Date.now() + 120000; Date.now() < last && (await stage()) === 'party'; await h.wait(500)) await cards();
      h.log('everybody gathers by themselves:', (await stage()) !== 'party', 'he is missing:', await atStage('missing', 60000), minutes());
      await h.shot(`${tag}-missing`);
      h.log('he is fetched:', await atStage('fetched', 60000));
    } else {
      h.log('to Quinn:', await walk(1.6, 13.4, 0.7, 25));
      for (let i = 0; i < 3 && (await stage()) === 'party'; i++) await listen('quinn');
      h.log('everybody gathers:', (await stage()) !== 'party', 'he is missing:', await atStage('missing', 60000), minutes());
      await h.shot(`${tag}-missing`);
      h.log('to the star:', await walk(0, -2.4, 0.6, 30));
    }
    h.log('the end:', await atStage('end', 60000));
    await h.wait(2500);
    await h.shot(`${tag}-end`);
    // The names are put in family by family while the first ones are read.
    const all = await until(() => document.querySelectorAll('.finale__credits button').length === 213, null, 20000);
    h.log('  names on the last card:', await page.locator('.finale__credits button').count(), 'the picture:', await W(() => !!document.querySelector('.finale img, .finale canvas')));
    if (!all) oops('not everybody is named on the last card');
    await press('.finale__back .btn');
    h.log('back at the party:', await atStage('party', 40000), JSON.stringify(await saved()));
    if (!(await saved()).photo) oops('the photograph is not kept');
    await h.wait(6000);
    const thanks = await W(() => window.__WONDER__.game.getState().celebrations.map(({ title, subtitle }) => `${title} ${subtitle}`));
    h.log('  cards:', JSON.stringify(thanks));
    await h.shot(`${tag}-thanks`);
    await cards();
    await report('the photograph');
  }

  if (parts.includes('after')) {
    // Away by the balloon, and back to the party by its ticket; and over the sea once more for fun, with every cloud asleep again, and nothing is lost by it.
    if ((await where()).at !== 'party') { await W(() => window.__WONDER__.game.getState().takeOff('party')); await arrives('party'); await atStage('party', 40000); }
    h.log('to Suki:', await walk(-6.4, 9.6, 0.9, 30));
    await listen('suki');
    h.log('once more over the sea:', await arrives('sea'), 'asleep again:', await W(() => Object.values(window.__WONDER__.game.getState().chapter.sea.islands).filter(({ stage: how }) => how === 'asleep').length), 'and still home:', (await saved()).home.length);
    await h.wait(4000);
    await h.shot(`${tag}-again`);
    await press('.hud__leave');
    h.log('left:', await arrives('airfield'));
    await h.wait(1500);
    if ((await saved()).home.length !== 18 || !(await saved()).photo) oops('something is lost after flying it again', JSON.stringify(await saved()));
    await page.reload({ waitUntil: 'load' });
    await page.waitForFunction(() => window.__WONDER__ && window.__WONDER__.game.getState().worldReady, null, { timeout: 120000 });
    h.log('loaded again:', JSON.stringify(await saved()));
    if ((await saved()).home.length !== 18 || !(await saved()).photo) oops('something is lost after the page was loaded again');
  }
  h.log(wrong.length ? `${wrong.length} WRONG: ${wrong.join('; ')}` : `nothing wrong, ${minutes()}`);
  if (wrong.length) throw new Error('the last chapter does not play as it should');
};
