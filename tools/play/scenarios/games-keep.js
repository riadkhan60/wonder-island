// Starts the action games of a world one after another and moves on from round to round without playing them, so
// that copies of their screens can be kept for `games-fit.js` (see tools/play/hud-watch.js). It is quick, but it
// only sees what is up as a round begins, after a few seconds of the first key, and when a round is won, and in
// the games named under FIRST and FURTHER what comes up later on; the scenarios that play the games see everything.
//
//   HUD=/tmp/canyon.json TOUCH=1 WORLD=canyon node tools/play/play.js tools/play/scenarios/games-keep.js 390 844 '?debug'
//   WORLD=peaks|canyon|town|railway|harbour|garden|city|castle|funfair|airfield   whose games
//   GAMES=laps,gates                                 only these of them
const OF = {
  peaks: ['racing', 'flying', 'climbing', 'herding'],
  canyon: ['laps', 'gates', 'jumps', 'parcels', 'parking', 'skittles'],
  town: ['digging', 'stacking', 'bridging', 'weighing', 'rolling', 'piping'],
  railway: ['steaming', 'coupling', 'stopping', 'shunting', 'chiming', 'routing'],
  harbour: ['sailing', 'charting', 'paying', 'sharing', 'mooring', 'tallying'],
  garden: ['skimming', 'planting', 'doubling', 'mirroring', 'slicing', 'drumming'],
  city: ['hovering', 'coding', 'gearing', 'wiring', 'beaming', 'sifting'],
  castle: ['galloping', 'reading', 'spelling', 'rhyming', 'telling', 'shelving'],
  funfair: ['marbling', 'coasting', 'putting', 'tossing', 'wheeling', 'tiling'],
  airfield: ['zooming', 'drawing', 'posting', 'spotting', 'landing', 'balancing'],
};
module.exports = async (page, h) => {
  const { W, until, toWorld, start, tap } = require('../common')(page, h);
  const wanted = process.env.GAMES?.split(',');
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, musicOn: false, soundOn: false }));
  /** Changes something the running game's rules hold, as a child would have brought it about in the end. */
  const change = (what) => W((what) => { const w = window.__WONDER__.game; const a = w.getState().activity; w.setState({ activity: { ...a, game: { ...a.game, state: { ...a.game.state, ...what } } } }); }, what);
  /** Before the first key: the arrow to Hazel's first ditch, which the digger has reached after a few seconds of driving. */
  const FIRST = {
    bridging: async () => { await change({ lit: true }); },
  };
  /** What these games put up only after a while, or further along: the arrow on the friend's card, and Hazel's planks. */
  const FURTHER = {
    parcels: async () => { await change({ stops: 3 }); },
    charting: async () => { await change({ stops: 3 }); },
    digging: async () => { await change({ lit: true }); await h.wait(1600); await tap('Space'); },
    bridging: async () => {
      await page.keyboard.down('ArrowUp');
      const there = await until(() => document.querySelectorAll('.planks button').length > 0, null, 45000);
      await page.keyboard.up('ArrowUp');
      if (!there) throw new Error('the digger never came to a ditch');
    },
  };
  const world = process.env.WORLD || 'canyon';
  await toWorld(world);
  for (const id of OF[world].filter((game) => !wanted || wanted.includes(game))) {
    await start(id);
    for (let round = 1; round <= 3; round++) {
      await h.wait(2600);
      if (FIRST[id]) { await FIRST[id](); await h.wait(1600); }
      await page.keyboard.down('ArrowUp');
      await h.wait(3500);
      await page.keyboard.up('ArrowUp');
      await h.wait(1600);
      if (FURTHER[id]) { await FURTHER[id](); await h.wait(1600); }
      const on = await W(() => { const w = window.__WONDER__.game; const a = w.getState().activity; if (!a) return null; const over = { ...a.game, state: { ...a.game.state, phase: 'done' } }; w.setState({ activity: { ...a, game: over, status: 'round-complete' } }); return a.round; });
      await h.wait(1600);
      h.log(id, 'round', round, 'seen as round', on);
      if (round < 3) await W(() => window.__WONDER__.game.getState().nextActivity());
    }
    await W(() => { const g = window.__WONDER__.game.getState(); if (g.activity) g.leaveActivity(); });
    await h.wait(1200);
  }
};
