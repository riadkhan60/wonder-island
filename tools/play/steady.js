// The game in a page of its own whose clock stands still until it is told to go on, and whose chance always falls the
// same way: the same keys at the same moments give the same play, to the last digit, and the same picture, to the last dot.
//
//   const steady = require('../steady');
//   const one = await steady(page, 'forest', { quality: 'high' });   the game from its very beginning, being played in that world
//   await one.go(500);                                half a second goes by, a frame every sixteen thousandths
//   await one.keys(['ArrowUp', 'ShiftLeft']);         these are held down from now on, and no others
//   await one.kept();                                 everything the game keeps while it runs, as text
//   await one.close();
const FRAME = 16;
module.exports = async (page, world, settings, url = page.url()) => {
  const context = await page.context().browser().newContext({ viewport: page.viewportSize() });
  const own = await context.newPage();
  const W = (fn, arg) => own.evaluate(fn, arg);
  const wrong = [];
  own.on('pageerror', (e) => wrong.push(e.message));
  own.on('console', (m) => { if (m.type() === 'error') wrong.push(m.text()); });
  // What the page is still waiting for from the server.
  let coming = 0;
  own.on('request', () => coming++);
  for (const over of ['requestfinished', 'requestfailed']) own.on(over, () => coming--);
  // And what the browser is still making ready beside the page: the physics and the simplifier are such modules.
  await own.addInitScript(() => {
    window.__making = 0;
    for (const name of ['compile', 'instantiate', 'compileStreaming', 'instantiateStreaming']) {
      const real = WebAssembly[name];
      WebAssembly[name] = (...args) => { window.__making++; const over = () => { window.__making--; }; const made = real.apply(WebAssembly, args); made.then(over, over); return made; };
    }
  });
  /** Waits until everything is there that has been asked for, and the page has nothing left to do. */
  const quiet = async () => {
    for (let still = 0; still < 3;) {
      const making = await W(() => new Promise((done) => scheduler.postTask(() => done(window.__making), { priority: 'background' })));
      await own.waitForTimeout(20);
      still = coming > 0 || making > 0 ? 0 : still + 1;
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
  coming = 0;
  await own.reload({ waitUntil: 'load' });
  await own.clock.pauseAt(600000);
  /** Always the same numbers in the same order, from the beginning again. */
  const chance = () => W(() => { let n = 1; Math.random = () => { n = (n * 48271) % 2147483647; return n / 2147483647; }; });
  await chance();
  // Nothing but loading takes real time now, and the clock waits for it: so the world is there after the same number of frames every time.
  for (let i = 0; i < 30; i++) { await quiet(); await own.clock.runFor(FRAME * 2); }
  if (!(await W((id) => window.__WONDER__?.world.id === id && window.__WONDER__.game.getState().worldReady, world))) throw new Error(`${world} was not ready in time`);
  let held = [];
  const go = async (ms) => { for (let left = Math.round(ms / FRAME); left > 0; left -= 10) { await quiet(); await own.clock.runFor(FRAME * Math.min(left, 10)); } };
  const keys = async (next) => {
    for (const key of held) if (!next.includes(key)) await own.keyboard.up(key);
    for (const key of next) if (!held.includes(key)) await own.keyboard.down(key);
    held = [...next];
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
    return JSON.stringify({ runtime, camera: camera(), phase, activity, celebrations, toasts, nearbyNpc, nearBalloon, nearbyJob, dialog, progress: progress.getState().progress }, plain, 1);
  });
  await chance();
  await W(() => { window.__WONDER__.runtime.time = 0; window.__WONDER__.game.getState().play(); });
  await go(3000);
  return { page: own, W, go, keys, kept, wrong, close: () => context.close() };
};
module.exports.FRAME = FRAME;
