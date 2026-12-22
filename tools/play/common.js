// Shared by scenarios: fly to a world, start playing, start one of its games, press keys.
//
//   const { toWorld, start, state, tap, view, W, until } = require('../common')(page, h);
module.exports = (page, h) => {
  /** Runs a function in the page. */
  const W = (fn, arg) => h.eval(fn, arg);
  /** Waits until a function in the page says yes; false if it never does. */
  const until = async (fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
  /** Flies to a world by its id (it need not be unlocked), waits for it to be built, and presses Play. */
  const toWorld = async (id) => {
    await W((world) => window.__WONDER__.progress.getState().travel(world), id);
    const there = await until((world) => window.__WONDER__.world.id === world && window.__WONDER__.game.getState().worldReady, id, 180000);
    await h.wait(2500);
    await page.locator('.menu__play').click({ force: true });
    await h.wait(2500);
    h.log('in', id + ':', there, 'phase:', await W(() => window.__WONDER__.game.getState().phase));
    return there;
  };
  /** Starts a game by its id, wherever Milo is standing. */
  const start = async (id) => {
    await W((game) => window.__WONDER__.game.getState().startMinigame(game), id);
    await h.wait(1500);
    h.log('started', id, JSON.stringify(await W(() => { const a = window.__WONDER__.game.getState().activity; return a && { id: a.id, round: a.round, status: a.status }; })));
  };
  /** What a running action game's rules hold now, or null if that game is not running. */
  const state = (id) => W((game) => { const a = window.__WONDER__.game.getState().activity; if (!a || !a.game || a.game.id !== game) return null; return { status: a.status, round: a.round, ...a.game.state }; }, id);
  /** A short press of a key. */
  const tap = async (key, ms = 220) => { await page.keyboard.down(key); await h.wait(ms); await page.keyboard.up(key); await h.wait(60); };
  /** Where the game's camera is and what it looks at, when a game has set a fixed shot. */
  const view = () => W(() => {
    const r = window.__WONDER__.runtime;
    const f = (v) => +(+v).toFixed(2);
    return { shot: r.shot && { x: f(r.shot.x), y: f(r.shot.y), z: f(r.shot.z), lookX: f(r.shot.lookX), lookY: f(r.shot.lookY), lookZ: f(r.shot.lookZ) }, keepsMilo: r.shotKeepsMilo };
  });
  /** Puts Milo somewhere, facing a way (radians; 0 looks along +z). */
  const teleport = (x, z, yaw = 0) => W((to) => window.__WONDER__.teleport(to), { x, z, yaw });
  return { W, until, toWorld, start, state, tap, view, teleport };
};
