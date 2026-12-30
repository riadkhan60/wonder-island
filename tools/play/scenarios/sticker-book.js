// Milo's sticker book in a child's hands: it opens at a new sticker, is leafed through with the arrows, the keys, the
// small pictures and a finger, its stickers answer a touch, and it opens quickly on a slow machine.
//
//   TOUCH=1 node tools/play/play.js tools/play/scenarios/sticker-book.js 390 664 ''
//
// Ends with an error if anything of it goes wrong. Pictures: tools/play/shots/book-*.png
module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  let faults = 0;
  const check = (what, is, wanted) => {
    const good = JSON.stringify(is) === JSON.stringify(wanted);
    if (!good) faults += 1;
    h.log(`${good ? 'good ' : 'FAULT'} ${what}: ${JSON.stringify(is)}${good ? '' : `, wanted ${JSON.stringify(wanted)}`}`);
  };
  await until(() => window.__WONDER__.game.getState().worldReady, null, 120000);
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, music: false, sound: 0 }));
  const name = () => W(() => document.querySelector('.stickerbook__name')?.textContent);
  const open = async () => { await W(() => window.__WONDER__.game.setState({ phase: 'playing', panel: 'goals', celebrations: [] })); await h.wait(700); };
  const close = async () => { await page.locator('[aria-label="Close the book"]').click(); await h.wait(500); };
  const colors = (rounds) => W((n) => { window.__WONDER__.progress.getState().apply((p) => ({ ...p, forest: { ...p.forest, puzzles: { ...p.forest.puzzles, colors: n } } })); }, rounds);

  // A new sticker: the book opens there, whichever island Milo is on.
  await W(() => window.__WONDER__.progress.setState({ world: 'snow' }));
  await colors(3);
  await open();
  check('it opens at the new sticker', await name(), 'Rainbow Forest');
  const glowing = () => W(() => [...document.querySelectorAll('.stickerbook__spot[data-fresh] .stickerbook__called')].map((e) => e.textContent));
  check('which glows', await glowing(), ['Color Wizard']);
  await h.shot('book-new');
  await page.locator('.stickerbook__spot[data-fresh]').click(); await h.wait(700);
  check('until it is touched', await glowing(), []);
  check('and says what it was for', await W(() => document.querySelector('.stickerbook__said').innerText.replace(/\s+/g, ' ').trim().startsWith('Color Wizard')), true);
  await h.shot('book-touched');
  await close();
  await open();
  check('the next time it opens where Milo is', await name(), 'Snowflake Hills');

  // A sticker still to come says how to get it, and a clue is shown big.
  await page.locator('.stickerbook__spot').first().click(); await h.wait(600);
  check('a sticker still to come says how', await W(() => document.querySelector('.stickerbook__said span:last-child').textContent.startsWith('Find the stars!')), true);
  const clue = page.locator('.stickerbook__clue').first();
  await clue.scrollIntoViewIfNeeded(); await clue.click(); await h.wait(300);
  check('a clue is shown big', await W(() => document.querySelector('.stickerbook__said p').textContent.trim() === document.querySelector('.stickerbook__hint').textContent), true);

  // Leafing.
  await page.locator('[aria-label="Next page"]').click(); await h.wait(600);
  check('the arrow turns a page', await name(), 'Seashell Bay');
  await page.keyboard.press('ArrowLeft'); await h.wait(600);
  check('so does a key', await name(), 'Snowflake Hills');
  const box = await page.locator('.stickerbook__page').boundingBox();
  const swipe = async (from, to) => {
    const y = box.y + box.height / 2;
    const at = (part) => box.x + box.width * part;
    // A real finger, so that whatever a browser makes of it afterwards comes too.
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: at(from), y }] });
    for (let i = 1; i <= 5; i++) await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: at(from + ((to - from) * i) / 5), y }] });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach(); await h.wait(700);
  };
  await swipe(0.8, 0.2);
  check('so does a finger', await name(), 'Seashell Bay');
  check('which presses nothing on its way', await W(() => document.querySelector('.stickerbook__said').hasAttribute('data-touched')), false);
  await swipe(0.2, 0.8);
  check('and back', await name(), 'Snowflake Hills');
  await page.locator('.stickerbook__tab').first().click(); await h.wait(600);
  check('a small picture leads there', await name(), "Milo's sticker book");
  check('with the keyboard on it still', await W(() => document.activeElement.getAttribute('aria-selected')), 'true');
  await page.keyboard.press('ArrowLeft'); await h.wait(600);
  check('the book goes round', await name(), 'The Big Rescue');
  await W(() => document.querySelector('.stickerbook__tab').focus()); await page.keyboard.press('Home'); await h.wait(600);
  check('Home leads to the first page', await name(), "Milo's sticker book");
  const milo = await W(() => { const { x, z } = window.__WONDER__.runtime.player; return [x, z]; });
  await page.keyboard.press('ArrowDown'); await h.wait(300);
  check('the keys are not Milo\'s meanwhile', await W(() => { const { x, z } = window.__WONDER__.runtime.player; return [x, z]; }), milo);

  // Every page: nothing cut off at the sides, no word outside its place.
  const bad = [];
  for (let i = 0; i < 21; i++) {
    bad.push(...(await W(async () => {
      const paper = document.querySelector('.stickerbook__page');
      const name = document.querySelector('.stickerbook__name').textContent;
      const out = [...document.querySelectorAll('.stickerbook__called, .stickerbook__name, .stickerbook__hint')].filter((e) => e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline').map((e) => e.textContent);
      if (paper.scrollWidth > paper.clientWidth + 1) out.push(`the page of ${name}`);
      // Whatever is touched, its words have room.
      for (const one of document.querySelectorAll('.stickerbook__head, .stickerbook__spot, .stickerbook__clue')) {
        one.click();
        await new Promise((next) => setTimeout(next, 20));
        const plate = document.querySelector('.stickerbook__said');
        if (plate.scrollHeight > plate.clientHeight + 1) out.push(plate.textContent);
        const { bottom } = plate.getBoundingClientRect();
        if (bottom > innerHeight || paper.clientHeight < 110) out.push(`no room for the page beside: ${plate.textContent}`);
      }
      return out;
    })));
    await page.locator('[aria-label="Next page"]').click(); await h.wait(420);
  }
  check('all 21 pages fit, and whatever is said of them', bad, []);
  await close();
  check('closed, it leaves nothing behind', await W(() => document.querySelectorAll('.stickerbook').length), 0);

  // How long it takes on a machine four times as slow.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const times = [];
  for (let i = 0; i < 5; i++) {
    times.push(await W(async () => {
      const from = performance.now();
      window.__WONDER__.game.setState({ panel: 'goals' });
      document.querySelector('.stickerbook')?.getBoundingClientRect();
      while (!document.querySelector('.stickerbook')) await new Promise((next) => setTimeout(next));
      document.querySelector('.stickerbook').getBoundingClientRect();
      const took = performance.now() - from;
      await new Promise((next) => setTimeout(next, 500));
      window.__WONDER__.game.setState({ panel: null });
      await new Promise((next) => setTimeout(next, 500));
      return Math.round(took);
    }));
  }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  h.log(`opening it, four times as slow: ${times.join(', ')} ms; elements ${await W(async () => { window.__WONDER__.game.setState({ panel: 'goals' }); await new Promise((next) => setTimeout(next, 300)); return document.querySelectorAll('.stickerbook *').length; })}`);

  // For whoever wants it still.
  await page.emulateMedia({ reducedMotion: 'reduce' }); await h.wait(300);
  await page.locator('[aria-label="Next page"]').click(); await h.wait(50);
  check('nothing moves for whoever wants it still', await W(() => document.querySelector('.stickerbook').getAnimations({ subtree: true }).filter((one) => one instanceof CSSAnimation).length), 0);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  if (faults > 0) throw new Error(`${faults} faults`);
};
