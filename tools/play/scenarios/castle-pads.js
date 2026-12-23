// The cards and buttons of the castle's games, at one size of the screen: a picture of each round once it has been asked
// about (-1), with the help lit (-2), and after a wrong try, with what the friend says to it (-3).
//
//   TOUCH=1 GAMES=spelling,rhyming ROUNDS=1,2,3 node tools/play/play.js tools/play/scenarios/castle-pads.js 640 360
//
// MUTE=1 for a device without a voice (no speaker). The pictures are called pads-<width>-<game>-<round>-<1..3>.
const PONY = ['galloping', 'reading'];
module.exports = async (page, h) => {
  const { W, toWorld, start, until } = require('../common')(page, h);
  const { width } = page.viewportSize();
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'low');
  if (!process.env.MUTE) await require('../pretend-voice')(page);
  await toWorld('castle');
  const change = (what) => W((more) => window.__WONDER__.game.setState((s) => ({ activity: { ...s.activity, game: { ...s.activity.game, state: { ...s.activity.game.state, ...more } } } })), what);
  for (const id of (process.env.GAMES || 'spelling,rhyming,telling,shelving,reading,galloping').split(',')) {
    for (const round of (process.env.ROUNDS || '1,2,3').split(',').map(Number)) {
      await W(({ game, before }) => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, puzzles: { ...s.progress.castle.puzzles, [game]: before } } } })), { game: id, before: round - 1 });
      await start(id);
      const shot = (n) => h.shot(`pads-${width}-${id}-${round}-${n}`);
      await until(() => window.__WONDER__.game.getState().activity.game.state.said, null, 20000);
      await h.wait(id === 'galloping' ? 5000 : 700);
      await shot(1);
      if (id === 'galloping') await change({ astray: true, offSince: 0, calling: true });
      else await change({ lit: true });
      await h.wait(500);
      await shot(2);
      if (!PONY.includes(id)) {
        // Something that is not it: the last of the buttons that is not lit.
        const press = async (button) => {
          await button.dispatchEvent('pointerdown', { pointerType: 'touch', button: 0 });
          await button.dispatchEvent('pointerup', { pointerType: 'touch', button: 0 });
        };
        const wrong = page.locator('.castle-pad__pick:not([data-hint]):not([data-look="away"])').last();
        if (await wrong.count()) {
          await press(wrong);
          if (id === 'telling') {
            await h.wait(900);
            await press(wrong);
          }
        } else await press(page.locator('.castle-pad__go').first());
        await h.wait(500);
        await shot(3);
      }
      await W(() => window.__WONDER__.game.getState().leaveActivity());
      await h.wait(500);
    }
  }
};
