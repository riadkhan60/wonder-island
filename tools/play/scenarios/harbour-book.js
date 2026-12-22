// The harbour's page of the sticker book, before anything is won and after everything is, and a torn net close to.
module.exports = async (page, h) => {
  const { W, toWorld } = require('../common')(page, h);
  await toWorld('harbour');
  for (const [name, all] of [['empty', false], ['full', true]]) {
    if (all) await W(() => { const w = window.__WONDER__.world; window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, harbour: { ...s.progress.harbour, stars: w.stars.map((x) => x.id), treasures: w.hunt.items.map((x) => x.id), found: w.mission.littleOnes.map((x) => x.id), mission: 'complete', jobs: w.job.spots.map((x) => x.id), tunes: 3, puzzles: Object.fromEntries(Object.keys(s.progress.harbour.puzzles).map((k) => [k, 3])) } } })); });
    await W(() => window.__WONDER__.game.getState().openPanel('goals')); await h.wait(1800);
    await h.shot(`book-${name}`);
    await W(() => document.querySelectorAll('.modal *, dialog *').forEach((el) => { if (el.scrollHeight > el.clientHeight + 20) el.scrollTop = el.scrollHeight; }));
    await h.wait(500); await h.shot(`book-${name}-end`);
    await W(() => window.__WONDER__.game.getState().closePanel()); await h.wait(700);
  }
};
