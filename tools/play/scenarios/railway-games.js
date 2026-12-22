// Starts each of Whistle Junction's six games and takes pictures as it is played.
//
//   node tools/play/play.js tools/play/scenarios/railway-games.js 1280 720
//   ONLY=coupling,routing node tools/play/play.js ...
module.exports = async (page, h) => {
  const { toWorld, start, state, tap, W } = require('../common')(page, h);
  await toWorld('railway');
  const cost = () => W(() => window.__WONDER__.stats());
  /** Changes what a game's rules hold, to look at a harder moment at once. */
  const set = (change) => W((c) => window.__WONDER__.game.setState((s) => ({ activity: { ...s.activity, game: { ...s.activity.game, state: { ...s.activity.game.state, ...c } } } })), change);
  const plays = {
    steaming: async (shot) => {
      await shot('ready');
      await page.keyboard.down('ArrowUp'); await h.wait(6000); await shot('going');
      await h.wait(6000); await shot('later'); await page.keyboard.up('ArrowUp');
    },
    stopping: async (shot) => {
      await shot('ask');
      await page.keyboard.down('ArrowUp'); await h.wait(4000); await shot('going'); await page.keyboard.up('ArrowUp');
      await set({ round: 3, lit: true, target: 45 }); await h.wait(600); await shot('round3');
    },
    coupling: async (shot) => {
      await shot('ask');
      await tap('ArrowUp'); await h.wait(500); await tap('ArrowRight'); await h.wait(500); await tap('ArrowRight'); await h.wait(700); await shot('coupled');
      await set({ round: 3, waiting: 43, aboard: 24, coaches: 6, trucks: 7 }); await h.wait(1500); await shot('long');
      await tap('Space'); await h.wait(1300); await shot('away');
    },
    shunting: async (shot) => {
      await shot('ask');
      await tap('ArrowRight'); await h.wait(400); await tap('Space'); await h.wait(700); await shot('rolling'); await h.wait(1200); await shot('there');
      await set({ round: 3, goal: 20, front: 13, trucks: [4, 7, 2, 6], phase: 'choose', lit: true }); await h.wait(600); await shot('round3');
    },
    chiming: async (shot) => {
      await shot('ask');
      await tap('ArrowRight'); await h.wait(700); await shot('turned');
      await set({ phase: 'train' }); await h.wait(1600); await shot('train');
    },
    routing: async (shot) => {
      await shot('ask');
      await tap('ArrowUp'); await h.wait(400); await tap('ArrowLeft'); await h.wait(400); await shot('laid');
      await tap('ArrowUp'); await h.wait(300); await tap('ArrowUp'); await h.wait(300); await tap('Space'); await h.wait(3000); await shot('running');
    },
  };
  const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(plays);
  for (const id of only) {
    await start(id);
    await h.wait(1500);
    await plays[id]((name) => h.shot(`rg-${id}-${name}`));
    h.log(id, JSON.stringify(await state(id)).slice(0, 420), JSON.stringify(await cost()));
    await W(() => window.__WONDER__.game.getState().closeMinigame?.());
    await h.wait(800);
  }
};
