// Round and round all the islands with the balloon: does anything pile up?
//
//   node tools/play/play.js tools/play/scenarios/flights.js 640 360 '?debug'
//
//   ROUNDS=3                    how many times round (three unless told otherwise)
//   ROUTE=valley,forest,…       a way of your own instead
//   LEVEL=medium                the graphics quality
//
// After every landing it looks all the way round, so that everything there has been drawn once, whatever swims past
// just then, and reads what the renderer holds. The models of friends, little ones and game pieces are kept once they
// have been made, so a world may hold more on its second visit than on its first, but from then on no visit may find
// more than the ones before it found. Ends with an error if one does.
/** How many ways it looks after a landing, a sixth of a turn apart, and how many pictures of each it waits for, so that a slow machine has drawn everything there as well. */
const VIEWS = 6;
const PICTURES = 12;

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
  const look = () => W(() => { const { drawCalls, triangles, geometries, textures } = window.__WONDER__.stats(); return { drawCalls, triangles, geometries, textures, canvases: document.querySelectorAll('canvas').length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null }; });
  /** What each world held, visit by visit. */
  const held = new Map();
  let grown = 0;
  for (const [i, to] of route.entries()) {
    await W((id) => window.__WONDER__.game.getState().takeOff(id), to);
    await h.wait(300);
    if (!(await until((id) => { const w = window.__WONDER__; const g = w.game.getState(); return w.world.id === id && g.flight === null && g.worldReady; }, to, 90000))) throw new Error(`the balloon never landed in ${to}`);
    await h.wait(1500);
    for (let view = 0; view < VIEWS; view++) {
      await W((turn) => { window.__WONDER__.input.cameraDragX = turn / 0.006; }, (2 * Math.PI) / VIEWS);
      await W((pictures) => new Promise((done) => {
        const drawn = () => (pictures-- > 0 ? requestAnimationFrame(drawn) : done());
        requestAnimationFrame(drawn);
      }), PICTURES);
      await h.wait(200);
    }
    const now = await look();
    const visits = held.get(to) ?? held.set(to, []).get(to);
    const most = (what) => Math.max(...visits.map((visit) => visit[what]));
    const more = visits.length > 1 && (now.geometries > most('geometries') || now.textures > most('textures'));
    if (more) grown++;
    visits.push(now);
    h.log(`flight ${i + 1} to ${to}, visit ${visits.length}${more ? ' HOLDS MORE THAN EVER' : ''}`, JSON.stringify(now));
  }
  h.log(`${route.length} flights; ${grown} landings found more than any visit before`);
  if (grown) throw new Error('something piles up');
};
