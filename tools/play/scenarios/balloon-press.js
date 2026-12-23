// The balloon's card under a finger and under the keys: what flies, what stays, and what does nothing.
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
  should('every open world is a button, and only those', JSON.stringify(await page.locator('button.world__tile').evaluateAll((all) => all.map((one) => one.value))) === JSON.stringify(open.map((id, i) => (i ? id : 'stay'))));
  await press(page.locator('.world[data-state="closed"]').last());
  await h.wait(500);
  should('pressing a closed world does nothing', (await now()).open && (await now()).world === 'forest');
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
    should('the first world to fly to is ready to be chosen, with a ring round it', JSON.stringify(await held()) === JSON.stringify({ value: 'forest', ring: 'solid' }));
    await h.shot('card-keys');
    const round = [];
    for (let i = 0; i < open.length; i++) { await page.keyboard.press('Tab'); round.push((await held()).value); }
    should(`Tab goes on through the other worlds to the button below (${round.join(', ')})`, round.join() === ['stay', ...open.slice(2), 'stay'].join());
    await page.keyboard.press('Escape');
    await h.wait(600);
    should('Escape puts the card away', !(await now()).open && (await now()).world === open[1]);
  }

  // Pressing beside the card puts it away too. (On a small screen there is little of anything beside it.)
  await openCard();
  if (touch) await page.touchscreen.tap(4, 300); else await page.mouse.click(4, 300);
  await h.wait(600);
  should('pressing beside the card puts it away', !(await now()).open && (await now()).world === open[1]);

  if (wrong.length) throw new Error(`the balloon's card: ${wrong.join('; ')}`);
  h.log('everything does what it should');
};
