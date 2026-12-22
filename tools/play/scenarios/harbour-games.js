// Pictures of Puffin Harbour's games as they are played: GAMES=paying,sharing... ROUND=1..3, a few pictures of each.
// PLAY=1 plays the round to its end with the game's own buttons, and says how it came out.
module.exports = async (page, h) => {
  const { W, toWorld, start, state, view } = require('../common')(page, h);
  await toWorld('harbour');
  const games = (process.env.GAMES || 'paying,sharing,mooring,tallying,sailing,charting').split(',');
  const round = Number(process.env.ROUND || 1);
  const press = async (...keys) => { for (const key of keys) { await W((k) => window.__WONDER__.game.getState().pressActivity(k), key); await h.wait(120); } };
  const answer = (n) => W((x) => window.__WONDER__.game.getState().answerActivity(x), n);
  const drive = async (ms, keys) => { for (const k of keys) await page.keyboard.down(k); await h.wait(ms); for (const k of keys) await page.keyboard.up(k); };
  for (const id of games) {
    // Rounds before the one wanted are marked as done, so that it starts there.
    await W(({ game, before }) => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, harbour: { ...s.progress.harbour, puzzles: { ...s.progress.harbour.puzzles, [game]: before } } } })), { game: id, before: round - 1 });
    await start(id);
    h.log(id, JSON.stringify(await state(id)).slice(0, 300));
    await h.wait(900);
    await h.shot(`${id}-${round}-a`);
    if (id === 'paying') { await answer(1); await answer(2); await answer(2); await answer(1); await h.wait(700); }
    if (id === 'sharing') { await press('up', 'up', 'right', 'up', 'up', 'up'); await h.wait(700); }
    if (id === 'mooring') { await press('right', 'right', 'right', 'right'); await h.wait(700); }
    if (id === 'tallying') {
      for (let i = 0; i < Number(process.env.MARKS || 40); i++) {
        const s = await state(id);
        if (!s || s.asking !== null) break;
        await answer(['biscuit', 'shell', 'weed'].indexOf(s.catch[s.marked]));
        if (s.marked === 7) { await h.wait(500); await h.shot(`${id}-${round}-marks`); }
        await h.wait(560);
      }
    }
    if (id === 'sailing') { await h.wait(2600); await drive(3500, ['ArrowUp']); }
    if (id === 'charting') await drive(3500, ['ArrowUp']);
    await h.shot(`${id}-${round}-b`);
    h.log(JSON.stringify(await view()), 'stats', JSON.stringify(await W(() => window.__WONDER__.stats())));
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(800);
  }
};
