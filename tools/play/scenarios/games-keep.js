// Starts the action games of a world one after another and moves on from round to round without playing them, so
// that copies of their screens can be kept for `games-fit.js` (see tools/play/hud-watch.js). It is quick, but it
// only sees what is up as a round begins, after a few seconds of the first key, and when a round is won; the
// scenarios that play the games see everything.
//
//   HUD=/tmp/canyon.json TOUCH=1 WORLD=canyon node tools/play/play.js tools/play/scenarios/games-keep.js 390 844 '?debug'
//   WORLD=peaks|canyon|town|railway|harbour|garden   whose games
//   GAMES=laps,gates                                 only these of them
const OF = {
  peaks: ['racing', 'flying', 'climbing', 'herding'],
  canyon: ['laps', 'gates', 'jumps', 'parcels', 'parking', 'skittles'],
  town: ['digging', 'stacking', 'bridging', 'weighing', 'rolling', 'piping'],
  railway: ['steaming', 'coupling', 'stopping', 'shunting', 'chiming', 'routing'],
  harbour: ['sailing', 'charting', 'paying', 'sharing', 'mooring', 'tallying'],
  garden: ['skimming', 'planting', 'doubling', 'mirroring', 'slicing', 'drumming'],
};
module.exports = async (page, h) => {
  const { W, toWorld, start } = require('../common')(page, h);
  const wanted = process.env.GAMES?.split(',');
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, musicOn: false, soundOn: false }));
  const world = process.env.WORLD || 'canyon';
  await toWorld(world);
  for (const id of OF[world].filter((game) => !wanted || wanted.includes(game))) {
    await start(id);
    for (let round = 1; round <= 3; round++) {
      await h.wait(2600);
      await page.keyboard.down('ArrowUp');
      await h.wait(3500);
      await page.keyboard.up('ArrowUp');
      await h.wait(1600);
      const on = await W(() => { const w = window.__WONDER__.game; const a = w.getState().activity; if (!a) return null; const over = { ...a.game, state: { ...a.game.state, phase: 'done' } }; w.setState({ activity: { ...a, game: over, status: 'round-complete' } }); return a.round; });
      await h.wait(1600);
      h.log(id, 'round', round, 'seen as round', on);
      if (round < 3) await W(() => window.__WONDER__.game.getState().nextActivity());
    }
    await W(() => { const g = window.__WONDER__.game.getState(); if (g.activity) g.leaveActivity(); });
    await h.wait(1200);
  }
};
