// How much longer a picture takes with the new look than with the old one. The two take turns, a few seconds each, so
// that whatever else the machine is busy with slows both of them down alike. There is no graphics chip here: what is
// done for every dot of the picture weighs far more than it does on a phone.
//
//   WORLDS=forest LEVELS=medium,high node tools/play/play.js tools/play/scenarios/look-cost.js 960 540 '?debug'
//
//   ONLY    these upgrades are switched on for the new look, and no others; all ten unless said
//   AT      x,z,yaw: where Milo stands; where he lands unless said
//   TURNS   how often each has its turn: 4 unless said
const UPGRADES = ['displacement', 'scannedTextures', 'alphaFoliage', 'instancing', 'softShadows', 'subsurface', 'planarReflection', 'animatedNormals', 'volumetricFog', 'emissiveBloom'];
module.exports = async (page, h) => {
  const { W, toWorld, teleport, settled } = require('../common')(page, h);
  const only = process.env.ONLY ? process.env.ONLY.split(',') : UPGRADES;
  const looks = [{ newLook: false, off: [] }, { newLook: true, off: UPGRADES.filter((name) => !only.includes(name)) }];
  const levels = (process.env.LEVELS || 'medium,high').split(',');
  const middle = (all) => [...all].sort((a, b) => a - b)[all.length >> 1];
  await W((quality) => window.__WONDER__.settings.getState().update({ quality, openWorlds: true, voice: false, musicOn: false, soundOn: false }), levels[0]);
  for (const [n, world] of (process.env.WORLDS || 'forest').split(',').entries()) {
    if (n) await W(() => window.__WONDER__.game.getState().quitToMenu());
    await toWorld(world);
    if (process.env.AT) await teleport(...process.env.AT.split(',').map(Number));
    await h.wait(2500);
    await settled();
    for (const quality of levels) {
      const times = [[], []], costs = [];
      await W((quality) => window.__WONDER__.settings.getState().update({ quality }), quality);
      for (let turn = 0; turn < 2 * +(process.env.TURNS || 4); turn++) {
        const side = turn % 2;
        await W((graphics) => window.__WONDER__.settings.getState().update({ graphics }), looks[side]);
        // What a look needs is got ready beside the game the first time, which takes time of its own.
        await (turn < 2 ? settled() : h.wait(700));
        times[side].push(...await W(() => new Promise((done) => {
          const all = [];
          let last = performance.now();
          const from = last;
          const next = () => { const now = performance.now(); all.push(now - last); last = now; if (now - from < 2200) requestAnimationFrame(next); else done(all.slice(1)); };
          requestAnimationFrame(next);
        })));
        costs[side] = await W(() => { const { drawCalls, triangles } = window.__WONDER__.stats(); return `${drawCalls} calls, ${triangles} triangles`; });
      }
      const [before, now] = times.map(middle);
      h.log(`${world} ${quality}: ${before.toFixed(1)} ms before (${costs[0]}), ${now.toFixed(1)} ms now (${costs[1]}): ${now >= before ? '+' : ''}${((now / before - 1) * 100).toFixed(0)} %`);
    }
  }
};
