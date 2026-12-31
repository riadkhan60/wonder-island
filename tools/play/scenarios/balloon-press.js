// The balloon's card under a finger and under the keys: what flies, what stays, what is closed and says what opens it, and where the last chapter's ticket leads.
//
//   TOUCH=1 node tools/play/play.js tools/play/scenarios/balloon-press.js 390 844 '?debug'
//   node tools/play/play.js tools/play/scenarios/balloon-press.js 1280 720 '?debug'
//
// Ends with an error if anything does not do what it should.
module.exports = async (page, h) => {
  const touch = process.env.TOUCH === '1';
  const W = (fn, arg) => h.eval(fn, arg);
  const wrong = [];
  const should = (what, ok) => { h.log(ok ? 'yes ' : 'NO  ', what); if (!ok) wrong.push(what); };
  const now = () => W(() => ({ panel: window.__WONDER__.game.getState().panel, world: window.__WONDER__.world.id, open: !!document.querySelector('dialog.sheet--worlds[open]') }));
  const ready = async (world) => { await page.waitForFunction((id) => window.__WONDER__.world.id === id && window.__WONDER__.game.getState().worldReady, world, { timeout: 180000 }); await h.wait(1200); };
  const press = async (locator) => { const box = await locator.boundingBox(); const at = [box.x + box.width / 2, box.y + box.height / 2]; if (touch) await page.touchscreen.tap(...at); else await page.mouse.click(...at); };
  const place = (value) => page.locator(`button.world__tile[value="${value}"]`);
  const openCard = async (settle = 900) => { await press(page.getByRole('button', { name: 'Worlds' })); await page.waitForSelector('dialog.sheet--worlds[open]'); await h.wait(settle); };

  await W(() => { const { settings, progress } = window.__WONDER__; settings.getState().update({ quality: 'low', voice: false, musicOn: false, soundOn: false, openWorlds: false }); progress.getState().reset(); });
  await h.wait(1500);
  // Every star of the first three worlds, which opens a few more.
  const open = await W(() => {
    const { worlds, progress } = window.__WONDER__;
    const done = worlds.slice(0, 3);
    progress.getState().apply((before) => ({ ...before, ...Object.fromEntries(done.map(({ id, stars }) => [id, { ...before[id], stars: stars.map((star) => star.id) }])) }));
    const found = done.reduce((sum, { stars }) => sum + stars.length, 0);
    return worlds.filter(({ unlockStars }) => unlockStars <= found).map(({ id }) => id);
  });
  h.log('open:', open.join(', '));

  await openCard();
  const tiles = (closed) => page.locator(`.world${closed ? '' : ':not('}[data-state="closed"]${closed ? '' : ')'} button.world__tile`).evaluateAll((all) => all.map((one) => (one.type === 'submit' ? one.value : '-')));
  should('every open world is a button that flies there', JSON.stringify(await tiles(false)) === JSON.stringify(open.map((id, i) => (i ? id : 'stay'))));
  const closed = await tiles(true);
  should(`and every closed one, ${closed.length} of them, a button that flies nowhere`, closed.length > 0 && closed.every((value) => value === '-') && closed.length === (await page.locator('.world').count()) - open.length);
  await W(() => { window.__said = []; window.__WONDER__.events.on('say', ({ text }) => window.__said.push(text)); });
  await W(() => { const last = [...document.querySelectorAll('.world[data-state="closed"] button.world__tile')].at(-1); new MutationObserver(() => { if (last.hasAttribute('data-asked')) window.__shaken = true; }).observe(last, { attributes: true }); });
  await press(page.locator('.world[data-state="closed"]').last());
  await h.wait(500);
  const said = await W(() => window.__said);
  should(`pressing a closed world flies nowhere, shakes its lock and says what opens it ("${said.join(' ')}")`, (await now()).open && (await now()).world === 'forest' && said.length === 1 && (await W(() => window.__shaken === true)));
  await press(place('stay'));
  await h.wait(700);
  should('pressing the place Milo is in puts the card away', !(await now()).open && (await now()).world === 'forest' && !(await now()).panel);

  // A press that was already on its way when the card opened is not an answer to it. The page presses by itself, the
  // moment the button is there: on a busy machine this script's own finger comes too late to be such a press.
  await W((value) => {
    new MutationObserver((_, watch) => {
      const tile = document.querySelector(`dialog.sheet--worlds[open] button[value="${value}"]`);
      if (!tile) return;
      watch.disconnect();
      tile.click();
      window.__pressedEarly = true;
    }).observe(document.body, { childList: true, subtree: true, attributes: true });
  }, open[1]);
  await openCard(500);
  should('the page pressed as the card opened', await W(() => window.__pressedEarly === true));
  should('a press just as the card opens is not taken', (await now()).open);
  await h.wait(700);
  await press(place(open[1]));
  await ready(open[1]);
  should(`a press on ${open[1]} flies there`, (await now()).world === open[1] && !(await now()).open);

  if (!touch) {
    // The keys: the first world to fly to is ready to be chosen, Tab goes on to the next button, Escape puts the card away.
    await page.getByRole('button', { name: 'Worlds' }).focus();
    await page.keyboard.press('Enter');
    await page.waitForSelector('dialog.sheet--worlds[open]');
    await h.wait(900);
    const held = () => W(() => ({ value: document.activeElement.value, ring: getComputedStyle(document.activeElement).outlineStyle }));
    const stop = () => W(() => { const on = document.activeElement; return on.closest('.sheet__actions') ? 'below' : on.closest('.world[data-state="closed"]') ? 'closed' : on.value; });
    should('the first world to fly to is ready to be chosen, with a ring round it', JSON.stringify(await held()) === JSON.stringify({ value: 'forest', ring: 'solid' }));
    await h.shot('card-keys');
    const round = [];
    for (let i = 0; i < 40 && round.at(-1) !== 'below'; i++) { await page.keyboard.press('Tab'); round.push(await stop()); }
    should(`Tab goes on through the other worlds, the closed ones too, to the button below (${round.join(', ')})`, round.join() === ['stay', ...open.slice(2), ...closed.map(() => 'closed'), 'below'].join());
    await page.keyboard.press('Escape');
    await h.wait(600);
    should('Escape puts the card away', !(await now()).open && (await now()).world === open[1]);
  }

  // Pressing beside the card puts it away too. (On a small screen there is little of anything beside it.)
  await openCard();
  if (touch) await page.touchscreen.tap(4, 300); else await page.mouse.click(4, 300);
  await h.wait(600);
  should('pressing beside the card puts it away', !(await now()).open && (await now()).world === open[1]);

  // The last chapter's place, once Suki's gliders are home: from the title screen straight out over the sea, and later to the party.
  const chapter = () => W(() => { const { phase, flight, worldReady, chapter } = window.__WONDER__.game.getState(); return { phase, stage: flight === null && worldReady ? (chapter?.stage ?? null) : 'on the way' }; });
  const out = async (stage) => { await page.waitForFunction((stage) => { const { chapter, flight, worldReady } = window.__WONDER__.game.getState(); return (chapter?.stage ?? null) === stage && flight === null && worldReady; }, stage, { timeout: 180000 }); await h.wait(1200); };
  await W(() => window.__WONDER__.progress.getState().apply((before) => ({ ...before, airfield: { ...before.airfield, mission: 'complete', found: ['puff', 'gust', 'breeze', 'flit', 'drift'] } })));
  await openCard();
  await h.shot('card-rescue');
  await press(place('sea'));
  await out('sea');
  should('a press on the Big Rescue flies out over the sea, and the game is on', JSON.stringify(await chapter()) === JSON.stringify({ phase: 'playing', stage: 'sea' }) && !(await now()).open);
  await h.shot('card-rescue-sea');
  await W(() => { const { game, progress, worlds } = window.__WONDER__; game.getState().quitToMenu(); progress.getState().apply((before) => ({ ...before, chapter: { ...before.chapter, home: worlds.slice(0, -1).map(({ id }) => id) } })); });
  await page.waitForFunction(() => window.__WONDER__.game.getState().worldReady, null, { timeout: 180000 });
  await h.wait(1200);
  should('leaving the sea for the menu ends in Skylark Airfield', (await now()).world === 'airfield' && JSON.stringify(await chapter()) === JSON.stringify({ phase: 'menu', stage: null }));
  await openCard();
  await press(place('party'));
  await out('party');
  should('with everybody fetched it flies to the party', JSON.stringify(await chapter()) === JSON.stringify({ phase: 'playing', stage: 'party' }));
  // The card at the party itself: the party is the place to stay in, and the airfield a way out.
  await W(() => window.__WONDER__.game.getState().openPanel('worlds'));
  await page.waitForSelector('dialog.sheet--worlds[open]');
  await h.wait(900);
  await h.shot('card-party');
  should('the party is the place he is in', await page.locator('.world[data-state="here"] .world__name').allTextContents().then((all) => all.join() === 'Big Party'));
  await press(place('airfield'));
  await out(null);
  should('and the airfield is a way out of it', JSON.stringify(await chapter()) === JSON.stringify({ phase: 'playing', stage: null }));

  if (wrong.length) throw new Error(`the balloon's card: ${wrong.join('; ')}`);
  h.log('everything does what it should');
};
