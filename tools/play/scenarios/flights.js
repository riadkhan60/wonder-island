// Round and round all the islands with the balloon: does anything pile up?
//
//   node tools/play/play.js tools/play/scenarios/flights.js 640 360 '?debug'
//
//   ROUNDS=3                    how many times round (three unless told otherwise)
//   ROUTE=valley,forest,…       a way of your own instead; sea and party on it are the two places of the last chapter. There
//                               everybody is got ready one family after another, so what they hold at a moment says little:
//                               it is only printed, and what they leave behind shows on the island that comes next
//   LEVEL=medium                the graphics quality
//
// After every landing it looks all the way round, so that what is there has been drawn once, and reads what the
// renderer holds. The models of friends, little ones and game pieces are kept once they have been made, so a world may
// hold more on its second visit than on its first, but from then on every visit should find the same. A few models
// more or less mean nothing: they are what happened to swim or fly past while it looked. What piles up shows at every
// island: a single model left behind anywhere on the way round is one more at each of them the next time. So it ends
// with an error if the islands hold more from one round to the next, taken all together, than chance can explain, or
// any texture more. The more islands and the more rounds, the less is left to chance: a model left behind at every
// landing stands out in three rounds, one that a single island leaves behind takes about five.
const again = (held) => [...held.values()].filter((visits) => visits.length > 2);

/** How many models more an island holds on each further visit after its second, on the average of all that were visited again. */
function modelsMore(held) {
  const each = again(held).map((visits) => (visits[visits.length - 1].geometries - visits[1].geometries) / (visits.length - 2));
  return each.length ? each.reduce((all, one) => all + one, 0) / each.length : 0;
}
/** What chance does to a single island from one visit to another, in models more or less: measured on 57 flights with nothing left behind. */
const CHANCE = 1.5;
/** How many more, on the same average, are more than chance: three times as many as it usually makes of it. */
function tooMany(held) {
  const each = again(held).map((visits) => (CHANCE / (visits.length - 2)) ** 2);
  return each.length ? (3 * Math.sqrt(each.reduce((all, one) => all + one, 0))) / each.length : Infinity;
}

/** How many ways it looks after a landing, a sixth of a turn apart, and how many pictures of each it waits for, so that a slow machine has drawn everything there as well. */
const VIEWS = 6;
const PICTURES = 12;

module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  await W((quality) => window.__WONDER__.settings.getState().update({ quality, openWorlds: true, voice: false, musicOn: false, soundOn: false }), process.env.LEVEL || 'medium');
  await W(() => window.__WONDER__.progress.getState().reset());
  // To the party one flies only with everybody aboard.
  if ((process.env.ROUTE || '').split(',').includes('party')) await W(() => {
    const { progress, worlds } = window.__WONDER__;
    progress.setState((s) => ({ progress: { ...s.progress, chapter: { ...s.progress.chapter, home: worlds.map(({ id }) => id).filter((id) => id !== 'airfield'), photo: true } } }));
  });
  await h.wait(800);
  await page.locator('.menu__play').click({ force: true });
  await h.wait(3000);
  const worlds = await W(() => window.__WONDER__.worlds.map((world) => world.id));
  const round = [...worlds.slice(1), worlds[0]];
  const route = process.env.ROUTE ? process.env.ROUTE.split(',') : Array.from({ length: Number(process.env.ROUNDS || 3) }, () => round).flat();
  const look = () => W(() => { const { drawCalls, triangles, geometries, textures } = window.__WONDER__.stats(); return { drawCalls, triangles, geometries, textures, canvases: document.querySelectorAll('canvas').length, heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e5) / 10 : null }; });
  /** What each world held, visit by visit. */
  const held = new Map();
  const chapter = ['sea', 'party'];
  let texturesMore = 0;
  for (const [i, to] of route.entries()) {
    await W((id) => window.__WONDER__.game.getState().takeOff(id), to);
    await h.wait(300);
    if (!(await until((id) => { const w = window.__WONDER__; const g = w.game.getState(); return (g.chapter ? g.chapter.stage : w.world.id) === id && g.flight === null && g.worldReady; }, to, 90000))) throw new Error(`the balloon never landed in ${to}`);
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
    const more = !chapter.includes(to) && visits.length > 1 && now.textures > Math.max(...visits.map(({ textures }) => textures));
    if (more) texturesMore++;
    visits.push(now);
    const since = visits.length > 2 ? now.geometries - visits[1].geometries : 0;
    h.log(`flight ${i + 1} to ${to}, visit ${visits.length}${visits.length > 2 ? `, ${since > 0 ? '+' : ''}${since} models since the second` : ''}${more ? ', MORE TEXTURES THAN EVER' : ''}`, JSON.stringify(now));
  }
  for (const place of chapter) held.delete(place);
  const [models, most] = [modelsMore(held), tooMany(held)];
  h.log(`${route.length} flights; an island holds ${models.toFixed(2)} models more each time round, on the average (chance alone: up to ${most.toFixed(2)}); ${texturesMore} landings found a texture more`);
  if (models > most || texturesMore) throw new Error('something piles up');
};
Object.assign(module.exports, { modelsMore, tooMany });
