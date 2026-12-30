// What a busy thumb, a second tab and a bad line do to the game: nothing may be lost, and a child must not be thrown out.
//
//   TOUCH=1 node tools/play/play.js tools/play/scenarios/sturdy.js 844 390 '?debug'
//
//   PARTS=back,tabs,line    plays only some of it
//
// back: Back in the middle of the game pauses it, in a learning game too, and leaves from the pause card. tabs: a tab that
// was opened earlier keeps the stars that were found in a later one. line: the game's own script breaks off three times and
// the game still comes; when it never comes there is a card with a button (that part takes about half a minute).
// Ends with an error if anything is otherwise.
module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  const parts = (process.env.PARTS || 'back,tabs,line').split(',');
  const address = page.url();
  let faults = 0;
  const check = (what, right, seen) => { if (!right) faults++; h.log(right ? 'good ' : 'FAULT', what, right ? '' : JSON.stringify(seen)); };
  const phase = (tab = page) => tab.evaluate(() => window.__WONDER__?.game.getState().phase ?? null).catch(() => null);
  const ready = (tab = page) => tab.waitForFunction(() => window.__WONDER__?.game.getState().worldReady, null, { timeout: 120000 });
  const press = async (name) => { await page.getByRole('button', { name }).first().click({ force: true }); await h.wait(700); };
  const back = async () => { await page.goBack({ timeout: 8000 }).catch(() => {}); await h.wait(900); };
  const quiet = () => W(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, musicOn: false, soundOn: false }));

  if (parts.includes('back')) {
    await quiet();
    await W(() => { window.__same = document.querySelector('canvas'); });
    await page.locator('.menu__play').click({ force: true });
    await h.wait(900);
    await back();
    check('Back pauses the game', (await phase()) === 'paused', [await phase(), page.url()]);
    check('and nothing was built again', await W(() => window.__same === document.querySelector('canvas')).catch(() => false));
    await press(/keep playing/i);
    await W(() => window.__WONDER__.game.getState().startMinigame('colors'));
    await h.wait(1200);
    await back();
    check('Back pauses a learning game', (await phase()) === 'paused', await phase());
    await press(/keep playing/i);
    check('which goes on where it was', await W(() => window.__WONDER__.game.getState().minigame?.id === 'colors').catch(() => false));
    await back();
    await back();
    check('Back leaves from the pause card', page.url() !== address, page.url());
    await page.goto(address, { waitUntil: 'load' });
    await ready();
  }

  if (parts.includes('tabs')) {
    await quiet();
    await W(() => window.__WONDER__.progress.getState().reset());
    const second = await page.context().newPage();
    await second.goto(address, { waitUntil: 'load' });
    await ready(second);
    const find = (tab, count) => tab.evaluate((n) => { const w = window.__WONDER__; const world = w.worlds[0]; w.progress.getState().apply((p) => ({ ...p, [world.id]: { ...p[world.id], stars: [...new Set([...p[world.id].stars, ...world.stars.slice(0, n).map((s) => s.id)])] } })); }, count);
    const stars = (tab) => tab.evaluate(() => { const w = window.__WONDER__; return w.progress.getState().progress[w.worlds[0].id].stars.length; });
    await find(second, 6);
    await second.waitForTimeout(500);
    check('a tab that was open before knows the new stars', (await stars(page)) === 6, await stars(page));
    await find(page, 7);
    await second.waitForTimeout(500);
    check('and adds to them', (await stars(page)) === 7 && (await stars(second)) === 7, [await stars(page), await stars(second)]);
    await second.close();
    await W(() => window.__WONDER__.progress.getState().reset());
  }

  if (parts.includes('line')) {
    // The script that holds the game is the one that knows the mark of the Back button.
    const script = await W(async () => {
      for (const entry of performance.getEntriesByType('resource')) if (/\.js(\?|$)/.test(entry.name) && (await (await fetch(entry.name)).text()).includes('wonderIsland')) return new URL(entry.name).pathname;
      return null;
    });
    check('the script with the game was found', script !== null);
    let left = 3;
    await page.route((url) => url.pathname === script, (route) => (left-- > 0 ? route.abort('connectionreset') : route.continue()));
    await page.goto(address, { waitUntil: 'load' });
    check('the game comes although its script broke off three times', await until(() => window.__WONDER__?.game.getState().worldReady, null, 90000));
    left = Infinity;
    await page.goto(address, { waitUntil: 'load' });
    const card = await until(() => document.querySelector('[role=alert] button') !== null, null, 40000);
    const words = await W(() => document.body.innerText.replace(/\s+/g, ' '));
    check('a card speaks of the internet when it never comes', card && words.includes('internet'), words.slice(0, 220));
    left = 0;
    await page.locator('[role=alert] button').click();
    check('and its button brings the game', await until(() => window.__WONDER__?.game.getState().worldReady, null, 90000));
  }
  if (faults) throw new Error(`${faults} faults`);
  h.log('all as it should be');
};
