// The game in a page of its own whose clock stands still until it is told to go on, and whose chance always falls the
// same way: the same keys at the same moments give the same play, to the last digit, and the same picture, to the last dot.
//
//   const steady = require('../steady');
//   const one = await steady(page, 'forest', { quality: 'high' });   the game from its very beginning, being played in that world
//   await one.go(500);                                half a second goes by, a frame every sixteen thousandths
//   await one.keys(['ArrowUp', 'ShiftLeft']);         these are held down from now on, and no others
//   await one.kept();                                 everything the game keeps while it runs, as text
//   await one.close();
const fs = require('fs');
const path = require('path');
const FRAME = 16;
const TAP = fs.readFileSync(path.join(__dirname, '..', '..', 'public', 'audio', 'tap.mp3'));
module.exports = async (page, world, settings, url = page.url()) => {
  const context = await page.context().browser().newContext({ viewport: page.viewportSize() });
  const own = await context.newPage();
  const W = (fn, arg) => own.evaluate(fn, arg);
  const wrong = [];
  own.on('pageerror', (e) => wrong.push(e.message));
  own.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  // What the page is still waiting for from the server. Of what the page before it had asked for nothing is heard any more.
  const coming = new Set();
  own.on('request', (request) => coming.add(request));
  own.on('framenavigated', (frame) => { if (frame === own.mainFrame()) for (const request of coming) if (!request.isNavigationRequest()) coming.delete(request); });
  for (const over of ['requestfinished', 'requestfailed']) own.on(over, (request) => coming.delete(request));
  // And what the browser is still making ready beside the page: the physics and the simplifier are such modules.
  await own.addInitScript(() => {
    window.__making = 0;
    for (const name of ['compile', 'instantiate', 'compileStreaming', 'instantiateStreaming']) {
      const real = WebAssembly[name];
      WebAssembly[name] = (...args) => { window.__making++; const over = () => { window.__making--; }; const made = real.apply(WebAssembly, args); made.then(over, over); return made; };
    }
  });
  // three tells whoever listens of every scene that is made: `window.__scenes`, for those who want to leave something out.
  await own.addInitScript(() => {
    window.__scenes = [];
    window.__THREE_DEVTOOLS__ = new EventTarget();
    window.__THREE_DEVTOOLS__.addEventListener('observe', ({ detail }) => { if (detail.isScene) window.__scenes.push(detail); });
  });
  // Whatever three makes gets a name made of chance, so a look drawn with more things would use up the chance the game goes
  // by: sparks would fly another way, and carts would stand elsewhere at the start. The names have a chance of their own here.
  let named = 0;
  await own.addInitScript(() => { let n = 1; window.__name = () => { n = (n * 48271) % 2147483647; return n / 2147483647; }; });
  await own.route(/\.js(\?|$)/, async (route) => {
    const response = await route.fetch();
    const text = await response.text();
    const body = text.replace(/\b(0xffffffff|4294967295)\*Math\.random\(\)/g, (_, most) => { named++; return `${most}*window.__name()`; });
    await route.fulfill({ response, body });
  });
  // Nothing is heard here, and three hundred files of sound take their time on a busy machine: each of them is the shortest,
  // and is there already. What a page has still asked for when it is loaded anew never comes, and was waited for in vain.
  await own.addInitScript((tap) => {
    const sound = Uint8Array.from(atob(tap), (letter) => letter.charCodeAt(0));
    const real = window.fetch;
    window.fetch = (what, how) => {
      if (!/\/audio\/.*\.mp3(\?|$)/.test(String(what))) return real.call(window, what, how);
      window.__making++;
      const answer = new Response(sound.slice(), { headers: { 'content-type': 'audio/mpeg' } });
      const read = answer.arrayBuffer.bind(answer);
      answer.arrayBuffer = () => read().finally(() => { window.__making--; });
      return Promise.resolve(answer);
    };
  }, TAP.toString('base64'));
  /** Waits until everything is there that has been asked for, and the page has nothing left to do. */
  const quiet = async () => {
    let since = Date.now();
    let before = -1;
    for (let still = 0; still < 3;) {
      const making = await W(() => new Promise((done) => scheduler.postTask(() => done(window.__making), { priority: 'background' })));
      await own.waitForTimeout(20);
      still = coming.size > 0 || making > 0 ? 0 : still + 1;
      if (coming.size + making !== before) [since, before] = [Date.now(), coming.size + making];
      if (Date.now() - since > 180000) throw new Error(`three minutes have gone by in which nothing came, and still to come are ${making} modules and ${[...coming].map((request) => request.url()).join(', ') || 'no files'}`);
    }
  };
  await own.clock.install({ time: 0 });
  await own.goto(url, { waitUntil: 'load' });
  await own.waitForFunction(() => window.__WONDER__?.game.getState().worldReady, null, { timeout: 120000 });
  // What is chosen is saved, and the page begins again with it, so that nothing of what went before is left.
  await W(({ world, settings }) => {
    const { progress, settings: set } = window.__WONDER__;
    set.getState().update({ openWorlds: true, voice: false, musicOn: false, soundOn: false, ...settings });
    progress.getState().travel(world);
  }, { world, settings });
  await own.waitForTimeout(500);
  coming.clear();
  await own.reload({ waitUntil: 'load' });
  await own.clock.pauseAt(600000);
  /** Always the same numbers in the same order, from the beginning again. */
  const chance = () => W(() => { let n = 1; Math.random = () => { n = (n * 48271) % 2147483647; return n / 2147483647; }; });
  await chance();
  // Nothing but loading takes real time now, and the clock waits for it. On a busy machine it may still come a few frames
  // late: so what counts is how many go by from when the world is there, and that is the same number every time.
  const ready = () => W((id) => window.__WONDER__?.world.id === id && window.__WONDER__.game.getState().worldReady, world);
  for (let i = 0; !(await ready()); i++) {
    if (i === 400) throw new Error(`${world} was not ready in time`);
    await quiet();
    await own.clock.runFor(FRAME);
  }
  if (!named) throw new Error('nothing in the built game makes the names of three the way it did: see where they come from now');
  let held = [];
  // One frame at a time, with all that follows from it done before the next: a note on the screen would otherwise count its
  // seconds from a frame later now and then.
  const settled = () => W(() => new Promise((done) => scheduler.postTask(done, { priority: 'background' })));
  const go = async (ms) => {
    for (let i = 0; i < Math.round(ms / FRAME); i++) {
      if (i % 10 === 0) await quiet();
      await own.clock.runFor(FRAME);
      await settled();
    }
  };
  // A card that is closed by a key tells the game so at the next real frame of the browser, and that one goes by no clock of
  // ours: it is waited for here. Somebody who watches what is on the screen is told only in such a frame.
  const shown = () => W(() => new Promise((done) => {
    const watcher = new IntersectionObserver(() => { watcher.disconnect(); done(); });
    watcher.observe(document.documentElement);
  }));
  const keys = async (next) => {
    for (const key of held) if (!next.includes(key)) await own.keyboard.up(key);
    for (const key of next) if (!held.includes(key)) await own.keyboard.down(key);
    held = [...next];
    await shown();
    await settled();
  };
  const kept = () => W(() => {
    const { runtime, game, progress, camera } = window.__WONDER__;
    const { activity, celebrations, toasts, nearbyNpc, nearBalloon, nearbyJob, dialog, phase } = game.getState();
    const within = [];
    // What refers back to where it stands is left out; everything else is written down as it is.
    const plain = function (key, value) {
      if (typeof value === 'function') return undefined;
      if (value instanceof Map || value instanceof Set) return [...value];
      if (value && typeof value === 'object') {
        while (within.length && within[within.length - 1] !== this) within.pop();
        if (within.includes(value)) return undefined;
        within.push(value);
      }
      return value;
    };
    // A note goes by a clock that starts a frame later now and then. So what counts is which notes there have been, not for how long.
    const notes = (window.__NOTES__ ??= {});
    for (const { id, icon, text } of toasts) notes[id] = `${icon} ${text}`;
    return JSON.stringify({ runtime, camera: camera(), phase, activity, celebrations, notes, nearbyNpc, nearBalloon, nearbyJob, dialog, progress: progress.getState().progress }, plain, 1);
  });
  await go(800);
  await chance();
  await W(() => { window.__WONDER__.runtime.time = 0; window.__WONDER__.game.getState().play(); });
  await go(3000);
  return { page: own, W, go, keys, kept, wrong, close: () => context.close() };
};
module.exports.FRAME = FRAME;
