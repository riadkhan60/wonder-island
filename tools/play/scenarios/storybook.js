// Plays with Everybody's Storybook as a child does: opens it on the title screen, leafs through it with buttons, keys and
// fingers, has pages read aloud, says hello, goes to a friend and to somebody in the list, closes it, finds it again on the pause
// card and after coming back another day, and has it forget everything again. And what can go wrong: there is no internet,
// a second picture cannot be drawn beside the island, or is taken away again. It takes about two minutes.
//
//   node tools/play/play.js tools/play/scenarios/storybook.js 390 664 '?debug'
//   TOUCH=1            buttons are tapped and pages are turned with a finger as well
//   PARTS=open,leaf,twice,read,hello,list,friends,whole,close,pause,taken,refused,still,again,offline,over     (all by default, in this
//                      order; "again" and "offline" load the page again, which cannot be done in a frame)
//   QUALITY=low        SLOW=4 for a slow processor        SHOTS=1 for pictures of it: tools/play/shots/storybook-<width>-<what>.png
//
// It ends with an error when anything is not as it should be.
module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const parts = (process.env.PARTS || 'open,leaf,twice,read,hello,list,friends,whole,close,pause,taken,refused,still,again,offline,over').split(',');
  const { width, height } = page.viewportSize();
  const shot = (name) => (process.env.SHOTS === '1' ? h.shot(`storybook-${width}-${name}`) : null);
  // In a frame it is the page around it that a finger touches.
  const client = touch || process.env.SLOW ? await page.context().newCDPSession(page.context().pages()[0]) : null;
  if (process.env.SLOW) await client.send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  const wrong = [];
  const check = (what, is) => { h.log(`  ${is ? 'ok   ' : 'WRONG'} ${what}`); if (!is) wrong.push(what); };

  // The biggest button of the title screen never stands quite still, which is what Playwright waits for unless it is told not to.
  const press = (selector) => page[touch ? 'tap' : 'click'](selector, { force: selector.startsWith('.menu') });
  /** What is seen of the book, and what the game knows of it. */
  const book = () => W(() => {
    const { game, progress } = window.__WONDER__;
    const text = (selector) => document.querySelector(selector)?.textContent.replace(/\s+/g, ' ').trim() ?? null;
    const focus = document.activeElement;
    return {
      open: game.getState().panel === 'storybook' && !!document.querySelector('dialog[open] .story'), phase: game.getState().phase, page: progress.getState().book.page, read: progress.getState().book.read,
      name: text('.story__name'), status: text('.story [role=status]'), number: +(text('.story__number')?.match(/\d+/)?.[0] ?? 0), listed: !!document.querySelector('.story__contents'),
      isle: text('.story__isle'), button: text('.story__read'), now: text('.story [data-now]'), ribbon: !!document.querySelector('.story__tale .story__ribbon'), cover: text('.story--closed'),
      portrait: !!document.querySelector('.story__portrait'), canvas: !!document.querySelector('.story__stage canvas'), focus: focus?.getAttribute('aria-label') ?? focus?.textContent.trim() ?? null,
    };
  });
  const there = (ms = 20000) => until(() => !!document.querySelector('dialog[open] .story__name'), null, ms);
  // The game hears of a closed window a moment after it is gone; no child is as quick as this.
  const gone = () => until(() => !document.querySelector('.story') && window.__WONDER__.game.getState().panel === null, null, 5000);
  const at = (who, ms = 5000) => until((one) => window.__WONDER__.progress.getState().book.page === one, who, ms);
  /** Every line that was said since the last time this was asked. */
  let heard = 0;
  const said = async () => { const all = await W(() => window.__SAID__); const news = all.slice(heard); heard = all.length; return news; };

  // Everything that is drawn and kept on each drawing surface, for as long as the page is there.
  const watch = () => W(() => {
    if (window.__SURFACES__) return;
    const all = (window.__SURFACES__ = new Map());
    const of = (gl) => { if (!all.has(gl.canvas)) all.set(gl.canvas, { draws: 0, last: 0, kept: {} }); return all.get(gl.canvas); };
    const { prototype } = WebGL2RenderingContext;
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const real = prototype[name];
      prototype[name] = function (...what) { const one = of(this); one.draws++; one.last = performance.now(); return real.apply(this, what); };
    }
    for (const thing of ['Buffer', 'Texture', 'Program', 'Framebuffer', 'VertexArray']) for (const [verb, by] of [['create', 1], ['delete', -1]]) {
      const real = prototype[verb + thing];
      prototype[verb + thing] = function (...what) { const { kept } = of(this); if (by > 0 || what[0]) kept[thing] = (kept[thing] ?? 0) + by; return real.apply(this, what); };
    }
  });
  const surface = () => W(() => { const one = window.__SURFACES__.get(document.querySelector('.story__stage canvas')); return one ? { ...one, kept: { ...one.kept }, rests: performance.now() - one.last } : null; });
  /** How much has been drawn on every surface but the book's own. */
  const world = () => W(() => [...window.__SURFACES__].filter(([canvas]) => !canvas.closest?.('.story__stage')).reduce((sum, [, { draws }]) => sum + draws, 0));
  /** Until the picture stands and nothing of it is drawn any more. */
  const stands = (ms = 30000) => until(() => { const one = window.__SURFACES__.get(document.querySelector('.story__stage canvas')); return !!one && one.draws > 20 && performance.now() - one.last > 400; }, null, ms);

  /** A finger that goes from one place to another within a quarter of a second. */
  const swipe = async (from, to) => {
    const point = (share) => [{ x: from[0] + (to[0] - from[0]) * share, y: from[1] + (to[1] - from[1]) * share }];
    await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: point(0) });
    for (const share of [0.2, 0.4, 0.6, 0.8, 1]) { await h.wait(30); await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: point(share) }); }
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await h.wait(380);
  };

  const fresh = async () => {
    await W((quality) => window.__WONDER__.settings.getState().update({ quality, voice: true }), process.env.QUALITY || 'medium');
    await require('../pretend-voice')(page, 8);
    heard = 0;
    await watch();
  };
  await fresh();
  const asked = [];
  page.on('request', (request) => { if (/\.js(\?|$)/.test(request.url())) asked.push(request.url()); });
  const openOnTitle = async () => { await press('.menu__stories'); return there(); };

  const play = {
    async open() {
      const before = asked.length;
      const start = Date.now();
      check('the title screen opens the book', await openOnTitle());
      h.log(`  it was there after ${Date.now() - start} ms, with ${asked.length - before} files`);
      await until(() => document.activeElement?.matches('.story__read'), null, 2000);
      const now = await book();
      check(`it begins with Milo: ${now.name}`, now.name === 'Milo the Bunny' && now.number === 1 && now.status === 'Page 1: Milo the Bunny');
      check(`the keyboard is at "${now.focus}"`, now.focus === 'Read to me');
      check('the picture stands up, and is not drawn any more after that', await stands());
      const { draws } = await surface();
      await h.wait(700);
      check('nothing is drawn while nothing moves', (await surface()).draws === draws);
      // The island may still be busy with the graphics that have just been chosen for it.
      check('and nothing of the island behind the book', await until(() => [...window.__SURFACES__].every(([, { last }]) => performance.now() - last > 700), null, 8000));
      await shot('milo');
    },

    async leaf() {
      // Whatever was played before this.
      await W(() => window.__WONDER__.progress.getState().openBookAt('milo'));
      await h.wait(400);
      const names = [];
      for (const button of ['next', 'next', 'back', 'back', 'back', 'next']) { await press(`.story__turn--${button}`); await h.wait(380); names.push((await book()).number); }
      check(`the arrows turn the pages, and go round: ${names.join(', ')}`, names.join() === '2,3,2,1,219,1');
      // Hammering on the button turns a page at a time.
      const quick = Date.now();
      await W(() => { for (let i = 0; i < 6; i++) document.querySelector('.story__turn--next').click(); });
      check(`six presses at once turn one page (${Date.now() - quick} ms)`, (await book()).number === 2);
      await h.wait(380);
      const key = async (name) => { await page.keyboard.press(name); await h.wait(380); return (await book()).number; };
      check('the arrow keys turn the page', (await key('ArrowRight')) === 3 && (await key('ArrowLeft')) === 2);
      const scrolled = () => W(() => Math.max(...[...document.querySelectorAll('.story__words, .story__tale')].map((box) => box.scrollTop)));
      await page.keyboard.press('ArrowDown');
      await h.wait(500);
      const down = await scrolled();
      await page.keyboard.press('ArrowUp');
      await h.wait(500);
      check(`and up and down move the words (by ${Math.round(down)})`, down > 20 && (await scrolled()) < 2);
      await key('ArrowRight');
      check('a new page begins at its top', (await scrolled()) === 0);
      // In a window of this shape the profile and the story scroll each on its own.
      await page.setViewportSize({ width: 700, height: 560 });
      await W(() => window.__WONDER__.progress.getState().openBookAt('nibble'));
      await h.wait(500);
      await W(() => document.querySelector('.story__profile').focus());
      await page.keyboard.press('ArrowDown');
      await h.wait(500);
      const moved = await W(() => ['.story__profile', '.story__tale'].map((one) => Math.round(document.querySelector(one).scrollTop)));
      check(`an arrow key moves the words that the keyboard is in (the profile by ${moved[0]}, the story by ${moved[1]})`, moved[0] > 10 && moved[1] === 0);
      const ring = await W(() => { const { outlineStyle, outlineWidth, width, height } = getComputedStyle(document.querySelector('.story__spread'), '::before'); return `${outlineStyle} ${outlineWidth}, ${Math.round(parseFloat(width))} x ${Math.round(parseFloat(height))}`; });
      check(`and a ring shows where that is (${ring})`, /^solid 4px, [23]\d\d x [23]\d\d$/.test(ring));
      await shot('ring');
      await page.setViewportSize({ width, height });
      await h.wait(400);
      if (!touch) return;
      const { number } = await book();
      const middle = await W(() => { const words = document.querySelector('.story__words').getBoundingClientRect(); return [words.left + words.width / 2, words.top + words.height / 2]; });
      await swipe([middle[0] + 60, middle[1]], [middle[0] - 60, middle[1] + 10]);
      check('a finger to the left turns to the next page', (await book()).number === number + 1);
      await swipe([middle[0] - 60, middle[1]], [middle[0] + 60, middle[1] + 10]);
      check('and to the right back again', (await book()).number === number);
      await swipe([middle[0], middle[1] + 50], [middle[0] + 8, middle[1] - 50]);
      check('up and down only moves the words', (await book()).number === number && (await scrolled()) > 10);
      const picture = await W(() => { const box = document.querySelector('.story__picture').getBoundingClientRect(); return [box.left + box.width / 2, box.top + box.height / 2]; });
      await said();
      await swipe([picture[0] + 60, picture[1]], [picture[0] - 60, picture[1]]);
      check('a finger that turns the page over the picture does not say hello as well', (await book()).number === number + 1 && (await said()).length === 0);
      await W(() => document.querySelector('.story__turn--next').focus());
      await page.keyboard.press('Enter');
      check('and after a finger a button can be pressed with a key at once', await until((n) => +document.querySelector('.story__number').textContent.match(/\d+/)[0] === n, number + 2, 1000));
    },

    // Small fingers tap twice where once was meant, and lie on a key for longer than they mean to.
    async twice() {
      /** Taps twice at the middle of something, the second time on whatever is there by then; how many milliseconds were between the two. */
      const tapTwice = (selector, which = 0) => W(async ([selector, which]) => {
        const box = document.querySelectorAll(selector)[which].getBoundingClientRect();
        const tap = () => document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)?.closest('button')?.click();
        const first = performance.now();
        tap();
        await new Promise((done) => setTimeout(done, 200));
        const between = performance.now() - first;
        tap();
        return between;
      }, [selector, which]);
      const quick = [];
      // The page before this may have been turned only just now.
      await h.wait(700);
      quick.push(await tapTwice('.story__list'));
      await h.wait(700);
      check('two quick taps on "Everybody" open the list, and do not close it again', (await book()).listed);
      const over = await W(async () => {
        [...document.querySelectorAll('.story [role=tab]')].find((tab) => tab.textContent.includes('Dino Valley')).click();
        await new Promise((done) => setTimeout(done, 200));
        const boxes = (selector) => [...document.querySelectorAll(selector)].map((one) => one.getBoundingClientRect());
        const buttons = boxes('.story__turn, .story__read, .story__circle .story__who');
        const middle = (box) => [box.left + box.width / 2, box.top + box.height / 2];
        const on = ([x, y]) => buttons.some((box) => x > box.left && x < box.right && y > box.top && y < box.bottom);
        return boxes('.story__crowd .story__who').flatMap((box, i) => (on(middle(box)) && middle(box)[1] < innerHeight ? [i] : [])).slice(0, 4);
      });
      let [stayed, tried] = [0, 0];
      for (const which of over.length ? over : [0]) {
        if (!(await book()).listed) { await press('.story__list'); await h.wait(700); }
        const name = await W((i) => document.querySelectorAll('.story__crowd .story__who')[i].querySelector('.story__called').textContent, which);
        quick.push(await tapTwice('.story__crowd .story__who', which));
        await h.wait(700);
        tried++;
        if ((await book()).name?.startsWith(name)) stayed++;
      }
      check(`and two on a face in it lead to its page and no further (${stayed} of ${tried}, ${over.length} of them over a button of the page)`, stayed === tried);
      quick.push(await tapTwice('.story__read'));
      await h.wait(400);
      check('two on "Read to me" do not stop it again', (await book()).button === 'Stop');
      await h.wait(400);
      await press('.story__read');
      h.log(`  between two taps were ${quick.map(Math.round).join(', ')} ms`);
      const { number } = await book();
      await h.wait(400);
      for (let i = 0; i < 14; i++) { await page.keyboard.down('ArrowRight'); await h.wait(60); }
      await page.keyboard.up('ArrowRight');
      check('a key that is held down turns one page', (await book()).number === number + 1);
      // A slow phone gets round to both of two taps late, and a third that is really meant is heard all the same.
      const late = await W(async () => {
        const next = document.querySelector('.story__turn--next');
        const number = () => +document.querySelector('.story__number').textContent.match(/\d+/)[0];
        const busy = (ms) => { for (const until = performance.now() + ms; performance.now() < until; ); };
        const before = number();
        next.click();
        const second = new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 });
        busy(700);
        next.dispatchEvent(second);
        await new Promise((done) => setTimeout(done, 60));
        const after = number();
        next.click();
        await new Promise((done) => setTimeout(done, 60));
        return [after - before, number() - after];
      });
      check(`a tap that was made at once and is heard late does not count (${late[0]} page turned), and the next one does (${late[1]})`, late.join() === '1,1');
      await said();
    },

    async read() {
      await W(() => window.__WONDER__.progress.getState().openBookAt('olive'));
      await h.wait(300);
      await said();
      check('nobody has read about Olive yet', !(await book()).ribbon);
      await press('.story__read');
      const seen = [];
      let hidden = 0;
      for (let i = 0; i < 400; i++) {
        const now = await W(() => {
          const one = document.querySelector('.story [data-now]');
          if (!one) return null;
          const [mark, box] = [one.getBoundingClientRect(), one.closest('.story__words, .story__profile, .story__tale').getBoundingClientRect()];
          return { id: one.dataset.piece, out: Math.max(0, box.top - mark.top, mark.bottom - Math.min(box.bottom, innerHeight)) };
        });
        if (now && seen[seen.length - 1] !== now.id) seen.push(now.id);
        if (now && now.out > 60) hidden++;
        if (i > 3 && (await book()).button === 'Read to me') break;
        await h.wait(60);
      }
      const lines = await said();
      check(`the whole page is read: ${lines.length} sentences, ${seen.length} of them marked as they were`, lines.length > 12 && seen.length >= lines.length - 2 && lines.every(({ cut }) => !cut));
      check(`it begins "${lines[0]?.text}"`, lines[0]?.text === 'Olive the Owl, from Rainbow Forest.');
      check(`what is read is in view (out of it at ${hidden} looks)`, hidden <= 3);
      check('and the story has a ribbon now', (await book()).ribbon && (await book()).read.includes('olive'));
      await shot('read');

      await press('.story__read');
      await h.wait(250);
      check('while it reads the button says Stop', (await book()).button === 'Stop');
      await press('.story__turn--next');
      await h.wait(400);
      const { name } = await book();
      check(`turning the page reads on there: ${name}`, await until((who) => window.__SAID__.some(({ text }) => text.startsWith(who)), name, 5000) && (await book()).button === 'Stop');
      await press('.story__read');
      await h.wait(200);
      await said();
      await h.wait(900);
      check('and Stop stops', (await said()).length === 0 && (await book()).now === null && (await book()).button === 'Read to me');
      // The screen goes off while the next page is about to be read.
      await press('.story__read');
      await h.wait(250);
      await press('.story__turn--next');
      await h.wait(100);
      const screen = (is) => W((is) => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => is }); document.dispatchEvent(new Event('visibilitychange')); }, is);
      await screen('hidden');
      await said();
      await h.wait(1800);
      check('nothing is said while the screen is off', (await said()).length === 0 && (await book()).button === 'Read to me');
      await screen('visible');
      await press('.story__read');
      await h.wait(300);
      await press('.story__list');
      await h.wait(100);
      await said();
      await h.wait(800);
      check('the list of everybody is quiet', (await said()).length === 0);
      await press('.story__list');
      check('and back at the page it is read again', await until((lines) => window.__SAID__.length > lines, heard, 5000));
      await press('.story__read');
      await h.wait(200);
      await said();
    },

    async hello() {
      await W(() => window.__WONDER__.progress.getState().openBookAt('olive'));
      await h.wait(400);
      await stands();
      const { draws } = await surface();
      await said();
      await page.locator('.story__hello')[touch ? 'tap' : 'click']();
      await h.wait(500);
      const lines = await said();
      check(`tapped, Olive says "${lines[0]?.text}" and hops`, lines.length === 1 && (await surface()).draws > draws + 20);
    },

    async list() {
      await press('.story__list');
      await until(() => !!document.querySelector('.story__contents'), null, 3000);
      const now = await book();
      const tabs = await W(() => [...document.querySelectorAll('.story [role=tab]')].map((tab) => tab.textContent.trim()));
      check(`the list has ${tabs.length} islands and is open at ${now.isle}`, tabs.length === 19 && now.isle === 'Rainbow Forest' && now.focus === 'Rainbow Forest');
      await page.keyboard.press('ArrowRight');
      await h.wait(120);
      const right = (await book()).isle;
      await page.keyboard.press('End');
      await h.wait(120);
      const end = await book();
      check(`the keys go along the islands: ${right}, ${end.isle}`, right === tabs[1] && end.isle === tabs[18] && end.focus === tabs[18]);
      const seen = await W(() => { const [tab, row] = [document.querySelector('.story [aria-selected=true]').getBoundingClientRect(), document.querySelector('.story__islands').getBoundingClientRect()]; return tab.left >= row.left - 1 && tab.right <= row.right + 1; });
      check('and the chosen one is in view', seen);
      await shot('list');
      await page.locator('.story [role=tab]', { hasText: 'Stardust Moon' }).first()[touch ? 'tap' : 'click']();
      await page.locator('.story__crowd .story__who', { hasText: 'Luna' }).first()[touch ? 'tap' : 'click']();
      check('somebody chosen there has their page opened', await at('luna'));
      await h.wait(300);
      const luna = await book();
      check(`the keyboard goes on from the name: ${luna.focus}`, luna.focus === luna.name && !luna.listed);
      await h.wait(400);
      await page.keyboard.press('ArrowRight');
      await h.wait(400);
      const after = await book();
      check(`and stays with the name as the page is turned: ${after.focus}`, after.focus === after.name && after.name !== luna.name);
      check('which nobody is told twice', luna.status === '' && after.status === '');
      await page.keyboard.press('ArrowLeft');
      await h.wait(400);
      await press('.story__list');
      await h.wait(700);
      check('the list opens where the book is', (await book()).isle === 'Stardust Moon');
      await press('.story__list');
      await h.wait(200);
      check('and its arrow leads back to the page', (await book()).page === 'luna' && !(await book()).listed);
    },

    async friends() {
      const friend = page.locator('.story__circle .story__who').first();
      // Nobody has turned a page yet where this is played first.
      const from = (await book()).page ?? 'milo';
      await friend[touch ? 'tap' : 'click']();
      await h.wait(400);
      const to = await book();
      check(`the best friend's face leads to their page: ${from}, ${to.page}`, to.page !== from && to.focus === to.name);
      await h.wait(400);
      await friend[touch ? 'tap' : 'click']();
      await h.wait(400);
      check('whose best friend it is, too', (await book()).page === from);
    },

    // The whole book, as fast as its pages can be turned: every picture is begun, most are never finished, and nothing of them stays.
    async whole() {
      await W(() => window.__WONDER__.progress.getState().openBookAt('milo'));
      await h.wait(400);
      await stands();
      const first = await surface();
      const start = Date.now();
      const names = await W(async () => {
        const seen = new Set();
        const { progress } = window.__WONDER__;
        for (let i = 0; i < 219; i++) {
          const from = progress.getState().book.page;
          while (progress.getState().book.page === from) { document.querySelector('.story__turn--next').click(); await new Promise((then) => setTimeout(then, 30)); }
          seen.add(document.querySelector('.story__name').textContent);
        }
        return seen.size;
      });
      check(`${names} different pages in ${Math.round((Date.now() - start) / 1000)} s, and back at Milo`, names === 219 && (await book()).page === 'milo');
      await stands();
      const last = await surface();
      h.log(`  kept for Milo's picture at first ${JSON.stringify(first.kept)}, after the whole book ${JSON.stringify(last.kept)}`);
      check('no picture leaves anything behind', ['Buffer', 'Texture', 'VertexArray', 'Framebuffer'].every((thing) => (last.kept[thing] ?? 0) <= (first.kept[thing] ?? 0) + 8));
    },

    async close() {
      await press('.story__close button');
      await gone();
      await page.focus('.menu__stories');
      await page.keyboard.press('Enter');
      await there();
      await h.wait(400);
      await press('.story__read');
      await h.wait(200);
      await press('.story__close button');
      check('the cross closes it', await gone());
      const behind = await world();
      check('and the island behind it goes on', await until((drawn) => [...window.__SURFACES__.values()].reduce((sum, { draws }) => sum + draws, 0) > drawn + 100, behind, 5000));
      await h.wait(150);
      await said();
      await h.wait(700);
      check('nothing more is said then', (await said()).length === 0);
      check(`and the keyboard is where it was: ${(await book()).focus}`, (await book()).focus === 'Storybook');
      await openOnTitle();
      await page.keyboard.press('Escape');
      check('so does Esc', await gone());
      const paper = await (async () => { await openOnTitle(); await h.wait(500); return W(() => { const [sheet, next] = ['dialog[open]', '.story__turn--next'].map((one) => document.querySelector(one).getBoundingClientRect()); return { left: sheet.left, right: sheet.right, next: [next.right - 8, next.top + next.height / 2] }; }); })();
      if (paper.left > 20) {
        const { number } = await book();
        if (paper.next[0] > paper.right) { await page.mouse.click(...paper.next); await h.wait(400); check('the arrow beyond the edge of the book turns the page', (await book()).number === (number % 219) + 1); }
        // Lower down than the arrows, which stand halfway up.
        await page.mouse.click(paper.left / 2, height * 0.8);
        check('and so does a tap beside the book', await gone());
      } else {
        await page.keyboard.press('Escape');
        await gone();
      }
    },

    async pause() {
      await W(() => window.__WONDER__.progress.getState().openBookAt('luna'));
      await press('.menu__play');
      await until(() => window.__WONDER__.game.getState().phase === 'playing', null, 30000);
      await h.wait(600);
      await page.keyboard.press('Escape');
      await until(() => !!document.querySelector('dialog[open] [value=storybook]'), null, 5000);
      await press('dialog[open] [value=storybook]');
      check('the pause card opens it as well, where it was', (await there()) && (await book()).page === 'luna');
      const time = await W(() => window.__WONDER__.runtime.time);
      await h.wait(600);
      check('the island waits meanwhile', (await W(() => window.__WONDER__.runtime.time)) === time);
      await press('.story__close button');
      await gone();
      check('and the pause card is there again after it', await until(() => !!document.querySelector('dialog[open] [value=storybook]'), null, 5000));
      await press('dialog[open] [value=menu]');
      await until(() => !!document.querySelector('.menu__stories'), null, 5000);
      await h.wait(500);
    },

    async taken() {
      await openOnTitle();
      await stands();
      await W(() => document.querySelector('.story__stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      check('a picture that the browser takes away gives way to a portrait', await until(() => !!document.querySelector('.story__portrait') && !document.querySelector('.story__stage canvas'), null, 5000));
      await press('.story__turn--next');
      await h.wait(400);
      check('and the book goes on', (await book()).portrait && (await book()).name !== null);
      await shot('portrait');
      await page.keyboard.press('Escape');
      await gone();
      await openOnTitle();
      check('the next time there is a picture again', await stands());
      await page.keyboard.press('Escape');
      await gone();
    },

    async refused() {
      await W(() => {
        const real = HTMLCanvasElement.prototype.getContext;
        window.__GIVE_BACK__ = () => { HTMLCanvasElement.prototype.getContext = real; };
        HTMLCanvasElement.prototype.getContext = function (kind, ...more) { return String(kind).startsWith('webgl') && this.closest('.story') ? null : real.call(this, kind, ...more); };
      });
      await openOnTitle();
      check('where no second picture can be drawn there is a portrait', await until(() => !!document.querySelector('.story__portrait'), null, 5000));
      const now = await book();
      check(`and everything else: ${now.name}`, now.name !== null && now.button === 'Read to me');
      await W(() => window.__GIVE_BACK__());
      await page.keyboard.press('Escape');
      await gone();
    },

    async still() {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await openOnTitle();
      await stands();
      const { draws } = await surface();
      await press('.story__turn--next');
      await h.wait(60);
      const moving = await W(() => document.querySelector('.story').getAnimations({ subtree: true }).filter((one) => one.animationName?.startsWith('story-turn')).length);
      await stands();
      check(`with "reduce motion" the page does not slide in (${moving}), and the picture is there at once (${(await surface()).draws - draws} pieces drawn)`, moving === 0);
      await page.keyboard.press('Escape');
      await gone();
      await page.emulateMedia({ reducedMotion: 'no-preference' });
    },

    async again() {
      // Whether or not the part that reads about Olive was played before this one.
      await W(() => window.__WONDER__.progress.getState().readStory('olive'));
      const before = await book();
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__WONDER__?.game.getState().worldReady, null, { timeout: 120000 });
      await fresh();
      await openOnTitle();
      const now = await book();
      check(`another day the book opens where it was closed: ${now.page}`, now.page === before.page && now.name !== null);
      check(`and knows the ${now.read.length} stories that were read`, now.read.join() === before.read.join() && now.read.includes('olive'));
      await W(() => window.__WONDER__.progress.getState().openBookAt('mimi'));
      await h.wait(6500);
      check('a page that is only looked at is not read at once', !(await book()).read.includes('mimi'));
      check('but after eight seconds it is', await until(() => window.__WONDER__.progress.getState().book.read.includes('mimi'), null, 5000));
    },

    async offline() {
      await page.reload({ waitUntil: 'load' });
      await page.waitForFunction(() => window.__WONDER__?.game.getState().worldReady, null, { timeout: 120000 });
      await fresh();
      await h.wait(1500);
      await page.context().setOffline(true);
      await press('.menu__stories');
      check('the book opens without internet too', await there());
      const at = (await book()).page;
      await page.keyboard.press('ArrowRight');
      check('and is leafed through', await until((before) => { const now = document.querySelector('.story__name')?.textContent; return !!now && window.__WONDER__.progress.getState().book.page !== before; }, at, 5000));
      check('with its pictures', await stands());
      await page.keyboard.press('Escape');
      await gone();
      await page.context().setOffline(false);
    },

    // Last of all, since nothing is left after it.
    async over() {
      await W(() => { const { game, progress } = window.__WONDER__; game.getState().resetProgress(); progress.getState().readStory('olive'); game.getState().openPanel('grownups'); });
      const startOver = () => W(() => { const button = [...document.querySelectorAll('dialog[open] .sheet__body button')].find((one) => one.textContent.trim() === 'Start over'); const can = !!button && !button.disabled; button?.click(); return can; });
      await until(() => !!document.querySelector('dialog[open] .sheet__body'), null, 5000);
      check('whoever has only read can start over as well', await startOver());
      await until(() => !!document.querySelector('dialog[open] [value=reset]'), null, 5000);
      await press('dialog[open] [value=reset]');
      check('and nobody has been read about then', await until(() => window.__WONDER__.progress.getState().book.read.length === 0, null, 5000));
      await until(() => !!document.querySelector('.menu__stories') && !document.querySelector('dialog[open]'), null, 5000);
      await openOnTitle();
      check(`and the book opens at its first page: ${(await book()).name}`, (await book()).number === 1);
      await page.keyboard.press('Escape');
      await gone();
    },
  };

  for (const part of parts) {
    h.log(`${part}:`);
    // Whatever part is played first finds the book open, but for those that open it themselves.
    if (!['open', 'pause', 'taken', 'refused', 'still', 'again', 'offline', 'over'].includes(part) && !(await book()).open) await openOnTitle();
    await play[part]();
  }
  if (wrong.length) throw new Error(`${wrong.length} not as it should be: ${wrong.join('; ')}`);
};
