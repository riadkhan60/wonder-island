// What the storybook costs: how long it takes to open, how long a page's picture takes to stand up, the longest picture of the
// screen meanwhile, and what is drawn for it.
//
//   SLOW=4 QUALITY=low node tools/play/play.js tools/play/scenarios/storybook-cost.js 390 664 '?debug'
//   WHO=milo,rufus,…     whose pages (a few of the simplest and of the heaviest by default)
module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  // The book opens at Milo's page.
  const who = (process.env.WHO || 'olive,suki,esme,luna,lola,nibble,ember,hugo,mimi,milo').split(',');
  if (process.env.SLOW) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: +process.env.SLOW });
  await W((quality) => window.__WONDER__.settings.getState().update({ quality, voice: false }), process.env.QUALITY || 'medium');
  await h.wait(2500);
  await W(() => {
    const seen = (window.__COST__ = { frames: [], surfaces: new Map() });
    let before = performance.now();
    const next = (now) => { seen.frames.push([now, now - before]); before = now; requestAnimationFrame(next); };
    requestAnimationFrame(next);
    const { prototype } = WebGL2RenderingContext;
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const real = prototype[name];
      prototype[name] = function (...what) {
        const all = seen.surfaces;
        if (!all.has(this.canvas)) all.set(this.canvas, { calls: [], first: performance.now() });
        const corners = (name.startsWith('drawElements') ? what[1] : what[2]) * (name === 'drawElementsInstanced' ? what[4] : name === 'drawArraysInstanced' ? what[3] : 1);
        all.get(this.canvas).calls.push([performance.now(), corners / 3]);
        return real.apply(this, what);
      };
    }
  });
  const rests = () => until(() => { const one = window.__COST__.surfaces.get(document.querySelector('.story__stage canvas')); return !!one && one.calls.length > 20 && performance.now() - one.calls[one.calls.length - 1][0] > 500; }, null, 60000);
  /** From then on: until its last picture, the longest one meanwhile, and the most that was drawn for one of them. */
  const since = (start) => W((from) => {
    const { frames, surfaces } = window.__COST__;
    const { calls } = surfaces.get(document.querySelector('.story__stage canvas'));
    const mine = calls.filter(([at]) => at >= from);
    const end = mine[mine.length - 1][0];
    const during = frames.filter(([at]) => at > from && at < end + 50);
    let [most, corners] = [0, 0];
    for (let i = 0; i < during.length; i++) { const [at, long] = during[i]; const drawn = mine.filter(([when]) => when > at - long && when <= at); if (drawn.length > most) [most, corners] = [drawn.length, drawn.reduce((sum, [, n]) => sum + n, 0)]; }
    const longest = during.map(([, long]) => long).sort((a, b) => b - a);
    return { stands: Math.round(end - from), first: Math.round(mine[0][0] - from), longest: longest.slice(0, 3).map(Math.round), pictures: during.length, calls: most, triangles: Math.round(corners) };
  }, start);

  const pressed = await W(() => { const now = performance.now(); document.querySelector('.menu__stories').click(); return now; });
  await until(() => !!document.querySelector('.story__name'), null, 60000);
  const words = await W((from) => Math.round(performance.now() - from), pressed);
  await rests();
  h.log(`opens: the words after about ${words} ms; the picture ${JSON.stringify(await since(pressed))}`);
  for (const one of who) {
    const start = await W((id) => { const now = performance.now(); window.__WONDER__.progress.getState().openBookAt(id); return now; }, one);
    await h.wait(300);
    await rests();
    h.log(`${one.padEnd(10)} ${JSON.stringify(await since(start))}`);
  }
  // Leafing on without waiting for the pictures.
  const start = await W(() => performance.now());
  await W(async () => { for (let i = 0; i < 12; i++) { document.querySelector('.story__turn--next').click(); await new Promise((then) => setTimeout(then, 380)); } });
  await rests();
  h.log(`twelve pages one after another: ${JSON.stringify(await since(start))}`);
};
