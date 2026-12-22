// In each game of Whistle Junction, Puffin Harbour and Dewdrop Garden that asks for something, does something that was
// not asked for, with real key presses, and says what comes of it: what the friend says, that the game goes on, and
// that what was done before still counts. Where one thing can be done right first, it is, so that there is something
// to lose. (The three races ask for nothing, so there is nothing to get wrong in them. Where the friend has no need to
// speak, because a boat just sails on or a square just takes its paint, the game is marked quiet.)
//
//   WORLD=railway node tools/play/play.js tools/play/scenarios/other-tries.js 1280 720
//   WORLD=garden GAMES=planting,slicing node tools/play/play.js tools/play/scenarios/other-tries.js 1280 720
const KINDS = ['biscuit', 'shell', 'weed'];

module.exports = async (page, h) => {
  const { toWorld, start, state, tap, W } = require('../common')(page, h);
  const world = process.env.WORLD || 'railway';
  await toWorld(world);
  await W(() => window.__WONDER__.settings.getState().update({ voice: false, musicOn: false, soundOn: false }));

  /** Sets the machine as it should be, so that one press more gets it right. */
  const set = (change) => W((c) => window.__WONDER__.game.setState((s) => ({ activity: { ...s.activity, game: { ...s.activity.game, state: { ...s.activity.game.state, ...c } } } })), change);
  const press = async (key, times = 1) => { for (let i = 0; i < times; i++) { await tap(key, 110); await h.wait(260); } };
  const hold = async (key, ms) => { await page.keyboard.down(key); await h.wait(ms); await page.keyboard.up(key); };
  const marks = () => W(() => document.querySelectorAll('.plate .tally__one[data-done]').length);
  const said = () => W(() => (document.querySelector('.activity .said')?.textContent || '').trim());

  /** Coins, biggest first, that come to a price. */
  const coins = (price) => { const out = []; for (const c of [10, 5, 2, 1]) while (price >= c) { out.push(c); price -= c; } return out; };
  const GAMES = {
    railway: {
      coupling: { right: async (s) => { await set({ coaches: Math.floor(s.waiting / 10), trucks: s.waiting % 10 }); await press('Space'); }, other: async () => { await press('ArrowRight'); await press('Space'); } },
      stopping: { other: async (s) => { await hold('ArrowUp', 6500); await h.wait(500); } },
      shunting: { right: async (s) => { await set({ at: s.trucks.findIndex((n) => n + s.front === s.goal) }); await press('Space'); }, other: async (s) => { await set({ at: s.trucks.findIndex((n) => n + s.front !== s.goal) }); await press('Space'); } },
      chiming: { right: async (s) => { await set({ minutes: s.target }); await press('Space'); }, other: async () => { await press('ArrowUp'); await press('Space'); } },
      routing: { other: async () => { await press('ArrowUp', 4); await press('Space'); } },
    },
    harbour: {
      paying: { right: async (s) => { await set({ counter: coins(s.due) }); await press('Space'); }, other: async () => { await press('ArrowUp'); await press('Space'); } },
      sharing: { right: async (s) => { await set({ left: 0, boats: s.boats.map(() => s.crates / s.boats.length) }); await press('Space'); }, other: async () => { await press('ArrowUp'); await press('Space'); } },
      mooring: { right: async (s) => { await set({ laid: s.boats[s.boat] / s.unit.length || s.boats[s.boat] }); await press('Space'); }, other: async () => { await press('ArrowRight'); await press('Space'); } },
      tallying: { right: async (s) => { await W((i) => window.__WONDER__.game.getState().answerActivity(i), KINDS.indexOf(s.catch[s.marked])); }, other: async (s) => { await W((i) => window.__WONDER__.game.getState().answerActivity(i), (KINDS.indexOf(s.catch[s.marked]) + 1) % 3); } },
      charting: { quiet: true, other: async () => { await hold('ArrowUp', 2600); await hold('ArrowDown', 900); } },
    },
    garden: {
      planting: { right: async (s) => { await set({ rows: s.ask.rows, each: s.ask.each }); await press('Space'); }, other: async () => { await press('ArrowUp'); await press('Space'); } },
      doubling: { right: async (s) => { await set({ right: s.left }); await press('Space'); }, other: async () => { await press('ArrowUp'); await press('Space'); } },
      mirroring: { quiet: true, other: async (s) => { await set({ at: s.pattern.findIndex((c, i) => c === s.wing[i]) }); await press('Space'); } },
      slicing: { right: async (s) => { await set({ at: s.want }); await press('Space'); }, other: async (s) => { await press(s.at <= s.want ? 'ArrowLeft' : 'ArrowRight'); await press('Space'); } },
      drumming: { other: async () => { await press('Space'); await h.wait(700); for (let i = 0; i < 9; i++) await press('Space'); } },
    },
  }[world];

  /** Everything the friend says in the next moments. */
  const listen = async (ms) => {
    const heard = [];
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const line = await said();
      if (line && heard[heard.length - 1] !== line) heard.push(line);
      await h.wait(120);
    }
    return heard;
  };

  let wrong = 0;
  for (const id of (process.env.GAMES || Object.keys(GAMES).join(',')).split(',')) {
    const game = GAMES[id];
    await start(id);
    await h.wait(3200);
    if (game.right) { await game.right(await state(id)); const heard = await listen(Number(process.env.WAIT || 9000)); h.log(`${id}: right first: ${JSON.stringify(heard)}`); }
    const before = { marks: await marks(), ...(await W(() => { const a = window.__WONDER__.game.getState().activity; return { round: a?.round, status: a?.status }; })) };
    await game.other(await state(id));
    const heard = await listen(Number(process.env.WAIT || 9000));
    const after = { marks: await marks(), ...(await W(() => { const a = window.__WONDER__.game.getState().activity; return { round: a?.round, status: a?.status }; })) };
    await h.shot(`other-${id}`);
    const kept = after.marks >= before.marks && after.round === before.round && after.status === 'playing';
    if (!kept || (!heard.length && !game.quiet)) wrong += 1;
    h.log(`${id}: done something else: ${JSON.stringify(heard)}; done before ${before.marks}, after ${after.marks}; ${kept ? 'nothing lost, the game goes on' : `NOT KEPT ${JSON.stringify([before, after])}`}`);
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(2200);
  }
  if (wrong) throw new Error(`${wrong} games to look at`);
};
