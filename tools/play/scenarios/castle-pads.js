// The cards and buttons of the castle's games, at one size of the screen: a picture of each round once it has been asked
// about (-1), with the help lit or the way lost (-2), after a wrong try, with what the friend says to it (-3), when a
// turn is won: the verse, the story told, the word spelled (-4), and at the round's end (-5). The library's second round
// also has the widest shelf there can be (-6).
//
//   TOUCH=1 GAMES=spelling,rhyming ROUNDS=1,2,3 node tools/play/play.js tools/play/scenarios/castle-pads.js 640 360
//
// MUTE=1 for a device without a voice (no speaker). The pictures are called pads-<width>-<game>-<round>-<1..5>.
// With HUD=<file.json> it waits a little longer everywhere, so that every screen is kept for games-fit.js.
const PONY = ['galloping', 'reading'];
module.exports = async (page, h) => {
  const { W, toWorld, start, until } = require('../common')(page, h);
  const { width } = page.viewportSize();
  const slow = process.env.HUD ? 1500 : 0;
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'low');
  if (!process.env.MUTE) await require('../pretend-voice')(page);
  await toWorld('castle');
  const change = (what) => W((more) => window.__WONDER__.game.setState((s) => ({ activity: { ...s.activity, game: { ...s.activity.game, state: { ...s.activity.game.state, ...more } } } })), what);
  const now = () => W(() => { const { phase, right } = window.__WONDER__.game.getState().activity.game.state; return { phase, right }; });
  /** A press of one button: held on to, because what is found by its glow stops glowing as it is pressed. */
  const press = async (which) => {
    const button = await which.elementHandle({ timeout: 2000 });
    await button.dispatchEvent('pointerdown', { pointerType: 'touch', button: 0 });
    await button.dispatchEvent('pointerup', { pointerType: 'touch', button: 0 });
  };
  /** Presses whatever glows until a turn is won. */
  const winTurn = async () => {
    const { right } = await now();
    for (let i = 0; i < 24; i++) {
      await change({ lit: true });
      await h.wait(120);
      const glowing = page.locator('.castle-pad [data-hint]').first();
      if (await glowing.count()) await press(glowing);
      await h.wait(480);
      if ((await now()).right > right) return;
    }
    throw new Error('the turn was not won by pressing what glows');
  };
  for (const id of (process.env.GAMES || 'spelling,rhyming,telling,shelving,reading,galloping').split(',')) {
    for (const round of (process.env.ROUNDS || '1,2,3').split(',').map(Number)) {
      await W(({ game, before }) => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, puzzles: { ...s.progress.castle.puzzles, [game]: before } } } })), { game: id, before: round - 1 });
      await start(id);
      const shot = async (n) => { await h.wait(slow); await h.shot(`pads-${width}-${id}-${round}-${n}`); };
      if (id === 'galloping') await until(() => window.__WONDER__.game.getState().activity.game.state.phase === 'race', null, 30000);
      else await until(() => window.__WONDER__.game.getState().activity.game.state.said, null, 20000);
      await h.wait(700);
      await shot(1);
      if (id === 'galloping') {
        // Off the course, by the way to the gate.
        await W(() => window.__WONDER__.game.setState((s) => { const { game } = s.activity; const { pony } = game.state; return { activity: { ...s.activity, game: { ...game, state: { ...game.state, pony: { ...pony, kart: { ...pony.kart, x: 0, z: 30 } } } } } }; }));
        await until(() => window.__WONDER__.game.getState().activity.game.state.astray, null, 20000);
      } else await change({ lit: true });
      await h.wait(500);
      await shot(2);
      if (id === 'shelving' && round === 2) {
        const { shelf, trolley, pick } = await W(() => window.__WONDER__.game.getState().activity.game.state);
        await change({ shelf: ['spoon', 'umbrella', 'wheel', 'zebra'], trolley: ['apple'], pick: 2 });
        await h.wait(700);
        await shot(6);
        await change({ shelf, trolley, pick });
        await h.wait(200);
      }
      if (!PONY.includes(id)) {
        // Something that is not it: the last of the buttons that is not lit.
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
        await winTurn();
        await h.wait(id === 'telling' ? 2600 : 900);
        await shot(4);
      }
      await W(() => window.__WONDER__.game.setState((s) => ({ activity: { ...s.activity, game: { ...s.activity.game, state: { ...s.activity.game.state, phase: 'done' } }, status: 'round-complete' } })));
      await h.wait(700);
      await shot(5);
      await W(() => window.__WONDER__.game.getState().leaveActivity());
      await h.wait(500);
    }
  }
};
