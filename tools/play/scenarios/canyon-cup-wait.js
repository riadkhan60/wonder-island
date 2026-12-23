// The start of the Canyon Cup for a child who runs straight to it on a slow phone: the others' shapes are not all
// ready yet, so the start waits, says why, and each of them pops up on the grid as soon as they can.
//
//   SLOW=6 node tools/play/play.js tools/play/scenarios/canyon-cup-wait.js 844 390 '?debug'
//
// SLOW is how many times slower than this computer the page is made to run (6 unless given), LEVEL the graphics
// setting (low unless given), and EVERY how many milliseconds go by between two pictures (1200).
// Pictures: tools/play/shots/cup-wait-1.png and so on, up to "Go!".
module.exports = async (page, h) => {
  const { W, until } = require('../common')(page, h);
  const slow = Number(process.env.SLOW || 6);
  const every = Number(process.env.EVERY || 1200);
  await W((quality) => window.__WONDER__.settings.getState().update({ quality, openWorlds: true, voice: false, musicOn: false, soundOn: false }), process.env.LEVEL || 'low');
  await W(() => window.__WONDER__.progress.getState().reset());
  // Every family rides along.
  await W(() => window.__WONDER__.progress.getState().apply((all) => Object.fromEntries(Object.entries(all).map(([id, world]) => [id, { ...world, mission: 'complete' }]))));
  await h.wait(500);
  await page.locator('.menu__play').click({ force: true });
  await h.wait(1500);
  const client = await page.context().newCDPSession(page);
  await client.send('Emulation.setCPUThrottlingRate', { rate: slow });
  await W(() => window.__WONDER__.game.getState().takeOff('canyon'));
  await until(() => { const g = window.__WONDER__.game.getState(); return g.flight === null && window.__WONDER__.world.id === 'canyon' && g.worldReady; }, null, 180000);
  await W(() => window.__WONDER__.game.getState().startMinigame('laps'));
  const begun = Date.now();
  /** What is drawn of the field, what is said, and how far the start has got. */
  const look = () => W(() => {
    const w = window.__WONDER__;
    const cup = w.game.getState().activity?.game?.state;
    const drawn = w.breakdown().filter((mesh) => /^(the field|kart shadows)/.test(mesh.name));
    return { phase: cup?.phase, said: cup?.said, waited: cup && Math.round(cup.waited * 10) / 10, words: document.querySelector('.said')?.textContent ?? null, drawn: drawn.map((mesh) => `${mesh.meshes} x ${mesh.name}`) };
  });
  for (let shot = 1; shot <= 30; shot++) {
    const seen = await look();
    await h.shot(`cup-wait-${shot}`);
    h.log(`${((Date.now() - begun) / 1000).toFixed(1)} s, picture ${shot}:`, JSON.stringify(seen));
    if (seen.phase !== 'ready') break;
    await h.wait(every);
  }
  await client.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  h.log('errors on the page:', JSON.stringify(await W(() => (window.__errors || []).slice(0, 5))));
};
