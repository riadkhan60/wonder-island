// Shared by scenarios: fly to a world, start playing, start one of its games, press keys.
//
//   const { toWorld, start, state, tap, view, W, until, settled, cards } = require('../common')(page, h);
module.exports = (page, h) => {
  /** Runs a function in the page. */
  const W = (fn, arg) => h.eval(fn, arg);
  /** Waits until a function in the page says yes; false if it never does. */
  const until = async (fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms }); return true; } catch { return false; } };
  /**
   * Waits until nothing more is got ready beside the game: after a landing, leaves, grass and brush strokes come one
   * after another, and what a picture costs is only told once they are all there. False if it takes longer than `ms`.
   */
  const settled = async (ms = 120000) => { await h.wait(1500); return until(() => !window.__WONDER__.busy?.(), null, ms); };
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
  /**
   * Closes the reward cards that are due, one after another: thanks for a star, a sticker or a level. The game's own list
   * says whether one is due, for on a slow page a card comes up a good while after what it is for, and as long as it is
   * up no key does anything but close it.
   */
  const cards = async () => {
    const due = () => W(() => { const { celebrations, activity } = window.__WONDER__.game.getState(); return celebrations.length > 0 && activity?.status !== 'playing'; });
    for (let i = 0; i < 24 && await due(); i++) {
      const keep = page.locator('dialog[open].sheet--party').getByRole('button', { name: /keep playing/i }).first();
      // A card takes no press in its first moments; one that came too soon is simply given again.
      if (await keep.count()) await keep.click({ force: true, timeout: 3000 }).catch(() => {});
      await h.wait(600);
    }
    await until(() => !document.querySelector('dialog[open].sheet--party'), null, 4000);
  };
  return { W, until, settled, toWorld, start, state, tap, view, teleport, cards };
};
