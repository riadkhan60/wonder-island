// Fair Shares: taps each boat on the screen, and says how many crates each has after every tap.
module.exports = async (page, h) => {
  const { W, toWorld, start } = require('../common')(page, h);
  await toWorld('harbour');
  await W(() => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, harbour: { ...s.progress.harbour, puzzles: { ...s.progress.harbour.puzzles, sharing: 1 } } } })));
  await start('sharing');
  await h.wait(3500);
  const boats = () => W(() => window.__WONDER__.game.getState().activity.game.state.boats);
  const count = (await boats()).length;
  for (let b = 0; b < count; b++) {
    const at = await W(({ b, count }) => window.__WONDER__.project(window.__WONDER__.runtime.shot.lookX + (b - (count - 1) / 2) * 4.4, 0.7, 18.5), { b, count });
    if (process.env.TOUCH) await page.touchscreen.tap(at.x, at.y); else await page.mouse.click(at.x, at.y);
    await h.wait(800);
    h.log('tapped', b, JSON.stringify(at), 'boats', JSON.stringify(await boats()));
  }
  await h.shot('sharing-tapped');
};
