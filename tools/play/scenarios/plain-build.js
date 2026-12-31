// The plain-files build (`pnpm build:standalone`) in a strict frame of another page: opens every world with the
// grown-ups' switch, looks that each has its place on the balloon's card, then flies to some of them, walks, starts the
// lap race, drives, and leaves. Ends with an error if anything is wrong or the page's console has an error of the game's.
//
//   node tools/play/frame-host.js dist
//   FRAME=1 URL=http://localhost:5800/ node tools/play/play.js tools/play/scenarios/plain-build.js 1280 720 '?q=debug'
//
//   WORLDS=railway,harbour,garden   the worlds to fly to, first to last (these are the default)
//   '?strict=1&q=debug'             in place of '?q=debug': a frame that is refused any storage
const RACES = { peaks: 'racing', canyon: 'laps', railway: 'steaming', harbour: 'sailing', garden: 'skimming', city: 'hovering', castle: 'galloping', funfair: 'marbling', airfield: 'zooming' };

module.exports = async (page, h) => {
  const W = (fn, arg) => h.eval(fn, arg);
  const until = async (fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
  const faults = [];
  const should = (what, ok, more = '') => { h.log(`${ok ? 'ok   ' : 'WRONG'} ${what} ${more}`); if (!ok) faults.push(what); };
  const where = () => W(() => { const p = window.__WONDER__.runtime.player; return { x: p.x, z: p.z }; });
  const moved = (a, b) => Math.hypot(b.x - a.x, b.z - a.z);

  await page.getByRole('button', { name: 'Grown-ups' }).click();
  await h.wait(800);
  await page.getByRole('switch', { name: 'Open every world now' }).check();
  await page.getByRole('button', { name: 'Done' }).click();
  await h.wait(800);
  await page.getByRole('button', { name: 'Worlds' }).click();
  await h.wait(1200);
  const places = await page.locator('dialog[open] button.world__tile').evaluateAll((all) => all.map((one) => one.value));
  const listed = await page.locator('dialog[open] .world__tile').count();
  should('every world has an open place on the card', places.length > 0 && places.length === listed, `${places.length} of ${listed}: ${places.join(' ')}`);
  await h.shot('plain-card');

  const worlds = (process.env.WORLDS || 'railway,harbour,garden').split(',');
  for (const [n, id] of worlds.entries()) {
    const began = Date.now();
    if (n === 0) await page.locator(`dialog[open] button.world__tile[value="${id}"]`).click();
    else await W((to) => window.__WONDER__.game.getState().takeOff(to), id);
    const there = await until((to) => { const g = window.__WONDER__.game.getState(); return window.__WONDER__.world.id === to && g.flight === null && g.worldReady; }, id, 120000);
    should(`landed in ${await W(() => window.__WONDER__.world.name)}`, there, `after ${((Date.now() - began) / 1000).toFixed(1)} s`);
    if (n === 0) { await h.wait(2000); await page.locator('.menu__play').click({ force: true }); }
    await h.wait(2500);

    const from = await where();
    await h.hold('ArrowUp', 1500);
    await h.wait(300);
    const walked = moved(from, await where());
    should('Milo walks', walked > 1.5, `${walked.toFixed(1)} m`);
    await h.shot(`plain-${id}`);
    // A star on the way brings a card that waits for the child.
    for (let i = 0; i < 4; i++) {
      const on = page.locator('dialog[open]').getByRole('button', { name: 'Keep playing' });
      if (await on.count()) { await on.first().click(); await h.wait(900); } else await h.wait(300);
    }

    const race = RACES[id];
    if (!race) continue;
    // In the canyon more than a hundred racers are got ready while Milo looks about. A race that is started sooner waits for them.
    if (race === 'laps') should('the racers are ready', await until(() => window.__WONDER__.breakdown().some((m) => m.name.startsWith('the field (')), null, 120000), `${((Date.now() - began) / 1000).toFixed(1)} s after the balloon left`);
    await W((game) => window.__WONDER__.game.getState().startMinigame(game), race);
    should(`${race} starts`, await until((game) => !!document.querySelector(`.activity[data-game="${game}"]`), race, 20000));
    await h.wait(7000); // "Ready… Go!"
    const start = await where();
    await page.keyboard.down('ArrowUp');
    await h.wait(4500);
    await h.shot(`plain-${race}`);
    const now = await where();
    await page.keyboard.up('ArrowUp');
    should('and Milo is on the way', moved(start, now) > 3, `${moved(start, now).toFixed(1)} m`);
    await page.getByRole('button', { name: 'Leave' }).click({ force: true });
    should('Leave leaves', await until((game) => !document.querySelector(`.activity[data-game="${game}"]`), race, 30000));
    await h.wait(800);
  }
  // Not the game's: a word of the host's own policy that the browser does not know and, in a frame without an origin
  // (`strict`), the font, which such a frame may not load: the device's own letters stand in for it.
  const notOurs = /strict/.test(process.argv[5] || '') ? /policy directive|permissions-policy|\.woff2|net::ERR_FAILED$/i : /policy directive|permissions-policy/i;
  const errors = h.logs.filter((line) => /^\[(error|pageerror|requestfailed)\]/.test(line) && !notOurs.test(line));
  should('the console has no error of the game\'s', errors.length === 0, errors.slice(0, 5).join(' | '));
  if (faults.length) throw new Error(`${faults.length} wrong: ${faults.join('; ')}`);
};
