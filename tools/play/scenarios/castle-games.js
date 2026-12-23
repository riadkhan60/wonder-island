// Pictures of the castle's games as they are played: GAMES=galloping,reading,... ROUND=1..3.
//
//   GAMES=galloping ROUND=1 node tools/play/play.js tools/play/scenarios/castle-games.js 1280 720
//
// HOME=1 has the dragonets home with Esme. QUALITY=low|medium|high chooses the graphics (high by itself).
module.exports = async (page, h) => {
  const { W, toWorld, start, state } = require('../common')(page, h);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('castle');
  const games = (process.env.GAMES || 'galloping,reading').split(',');
  const round = Number(process.env.ROUND || 1);
  if (process.env.HOME) await W(() => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, mission: 'complete', found: window.__WONDER__.world.mission.littleOnes.map((little) => little.id) } } })));
  const stats = () => W(() => window.__WONDER__.stats());
  for (const id of games) {
    // Rounds before the one wanted are marked as done, so that it starts there.
    await W(({ game, before }) => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, puzzles: { ...s.progress.castle.puzzles, [game]: before } } } })), { game: id, before: round - 1 });
    await start(id);
    h.log(id, JSON.stringify(await state(id)).slice(0, 300));
    await h.shot(`${id}-${round}-a`);
    h.log('at the start', JSON.stringify(await stats()));
    if (id === 'galloping') {
      const race = () => W(() => { const { state } = window.__WONDER__.game.getState().activity.game; return { phase: state.phase, x: +state.pony.kart.x.toFixed(1), z: +state.pony.kart.z.toFixed(1), speed: +state.pony.kart.speed.toFixed(1), progress: +state.progress.toFixed(1), riders: state.riders.map((r) => `${r.id} ${r.progress.toFixed(0)} ${r.gait}`) }; });
      await h.wait(2500);
      await h.shot(`${id}-${round}-b`);
      h.log(JSON.stringify(await race()));
      await page.waitForFunction(() => window.__WONDER__.game.getState().activity.game.state.phase === 'race', null, { timeout: 30000 });
      // Half the pace of a gallop, so that the others are all round him.
      await page.keyboard.down('ArrowUp');
      for (const name of ['c', 'd', 'e', 'f']) {
        await h.wait(name === 'c' ? 1500 : 1300);
        await h.shot(`${id}-${round}-${name}`);
        h.log(name, JSON.stringify(await race()), JSON.stringify(await stats()));
      }
      await page.keyboard.up('ArrowUp');
    }
    if (id === 'reading') {
      await h.wait(3000);
      await h.shot(`${id}-${round}-b`);
      await page.keyboard.down('ArrowUp');
      await h.wait(1500);
      await h.shot(`${id}-${round}-c`);
      await page.keyboard.up('ArrowUp');
      h.log(JSON.stringify(await stats()));
    }
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(800);
  }
};
