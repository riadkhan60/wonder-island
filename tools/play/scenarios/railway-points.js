// The points in front of the engine, driven about between the games: the
// arrow on the track and the lit button say which way it will go.
module.exports = async (page, h) => {
  const { toWorld, W, teleport } = require('../common')(page, h);
  await toWorld('railway');
  await teleport(-9, 40.6); await h.wait(1500);
  await W(() => window.__WONDER__.game.getState().hopKart()); await h.wait(2500); await h.shot('rp-straight');
  await page.keyboard.press('ArrowLeft', { delay: 150 }); await h.wait(900); await h.shot('rp-left');
  h.log('set', await W(() => { const d = window.__WONDER__.game.getState().drive; return `${d.mode} lever ${d.engine.lever} on ${d.engine.edge}`; }));
  await page.keyboard.down('ArrowUp'); await h.wait(9000); await h.shot('rp-gone'); await page.keyboard.up('ArrowUp');
  h.log('went', await W(() => window.__WONDER__.game.getState().drive.engine.edge));
};
