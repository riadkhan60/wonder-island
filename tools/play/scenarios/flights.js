// Round and round all the islands with the balloon: does anything pile up?
//
//   node tools/play/play.js tools/play/scenarios/flights.js 640 360 '?debug'
//
//   ROUNDS=3                    how many times round (three unless told otherwise)
//   ROUTE=valley,forest,…       a way of your own instead
//   LEVEL=medium                the graphics quality
//
// After every landing it reads what the renderer holds. The models of friends, little ones and game pieces are kept
// once they have been made, so a world may hold more on its second visit than on its first, but from then on every
// visit must find just what the one before it found. Ends with an error if one does not.
module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  await W((quality) => window.__WONDER__.settings.getState().update({ quality, openWorlds: true, voice: false, musicOn: false, soundOn: false }), process.env.LEVEL || 'medium');
  await W(() => window.__WONDER__.progress.getState().reset());
  await h.wait(800);
  await page.locator('.menu__play').click({ force: true });
  await h.wait(3000);
  const worlds = await W(() => window.__WONDER__.worlds.map((world) => world.id));
  const round = [...worlds.slice(1), worlds[0]];
  const route = process.env.ROUTE ? process.env.ROUTE.split(',') : Array.from({ length: Number(process.env.ROUNDS || 3) }, () => round).flat();
  /** What each world held, visit by visit. */
  const held = new Map();
  let grown = 0;
  for (const [i, to] of route.entries()) {
    await W((id) => window.__WONDER__.game.getState().takeOff(id), to);
    await h.wait(300);
    if (!(await until((id) => { const w = window.__WONDER__; const g = w.game.getState(); return w.world.id === id && g.flight === null && g.worldReady; }, to, 90000))) throw new Error(`the balloon never landed in ${to}`);
    await h.wait(2500);
    const now = await W(() => { const { drawCalls, triangles, geometries, textures } = window.__WONDER__.stats(); return { drawCalls, triangles, geometries, textures, canvases: document.querySelectorAll('canvas').length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null }; });
    const visits = held.get(to) ?? held.set(to, []).get(to);
    const last = visits.length > 1 ? visits[visits.length - 1] : null;
    const more = last && (now.geometries !== last.geometries || now.textures !== last.textures);
    if (more) grown++;
    visits.push(now);
    h.log(`flight ${i + 1} to ${to}, visit ${visits.length}${more ? ' HOLDS SOMETHING ELSE THAN LAST TIME' : ''}`, JSON.stringify(now));
  }
  h.log(`${route.length} flights; ${grown} landings found something else than the visit before`);
  if (grown) throw new Error('something piles up');
};
