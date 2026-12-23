// Plays Cogwheel City's games at the benches, all three rounds of each, and takes pictures of them.
//
//   GAMES=coding,gearing ROUNDS=1,2 node tools/play/play.js tools/play/scenarios/city-games.js 1280 720
//
// It plays with the arrow keys and Space, and does what the help would say. OTHER=1 first does
// something in each game that is not what was asked for, to see what is done and said then. QUIET=1
// first waits until the child is told what to do, to see what is lit. TURNS=1 looks at every turn and
// not only at the first of each round. REST=1 looks at the places of the games while nobody plays.
// QUALITY=low (or medium) looks at the other graphics settings.
module.exports = async (page, h) => {
  const { toWorld, start, state, tap, W, until, teleport } = require('../common')(page, h);
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('city');
  const KEY = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', go: 'Space' };
  const press = (button) => tap(KEY[button], 90);
  const size = `${page.viewportSize().width}`;
  const shot = (name) => h.shot(`city-${name}-${size}`);
  /** The button that moves what is picked out towards what is wanted. */
  const towards = (from, to) => press(to > from ? 'right' : 'left');
  // The next step in each game, by its rules' own state.
  const PLAY = {
    coding: async (s) => {
      const next = s.answers.find((answer) => s.row.every((card, i) => card === answer[i]));
      if (!next) return press('down');
      if (next.length === s.row.length) return press('go');
      const to = s.board.cards.indexOf(next[s.row.length]);
      return to === s.pick ? press('up') : towards(s.pick, to);
    },
    gearing: async (s) => {
      const { board } = s;
      if (s.round === 2) {
        const way = board.teeth.length % 2 ? board.way : -board.way;
        return press(s.guess === way ? 'go' : way === 1 ? 'right' : 'left');
      }
      const peg = board.open.find((i) => s.gears[i] !== board.right[i]);
      if (peg === undefined) return press('go');
      return peg === s.pick ? press(board.right[peg] > s.gears[peg] ? 'up' : 'down') : towards(s.pick, peg);
    },
  };
  // Something that does not come out: a row of two cards, a train as it is, the other way.
  const OTHER = {
    coding: async () => { await press('up'); await press('up'); await press('go'); },
    gearing: async (s) => { if (s.round === 2) await press((s.board.teeth.length % 2 ? s.board.way : -s.board.way) === 1 ? 'left' : 'right'); else for (let i = 0; i < 3; i++) await press('up'); await h.wait(300); await shot(`gearing-${s.round}-put`); await press('go'); },
  };
  const WHERE = { coding: [-33, -36.5, Math.PI], gearing: [-36, 4.4, Math.PI] };
  for (const id of (process.env.GAMES || 'coding,gearing').split(',')) {
    if (process.env.REST) {
      const [x, z, yaw] = WHERE[id];
      await teleport(x, z, yaw);
      await h.wait(2500);
      await shot(`${id}-rest`);
      h.log(id, 'at rest', JSON.stringify(await W(() => window.__WONDER__.stats())));
    }
    const rounds = (process.env.ROUNDS || '1,2,3').split(',').map(Number);
    if (rounds[0] === 0) continue;
    // The rounds before the first of these count as won already.
    await W(([game, won]) => window.__WONDER__.progress.getState().apply((all) => ({ ...all, city: { ...all.city, puzzles: { ...all.city.puzzles, [game]: won } } })), [id, rounds[0] - 1]);
    await start(id);
    for (const round of rounds) {
      if (!(await until(([game, wanted]) => { const a = window.__WONDER__.game.getState().activity; return a && a.id === game && a.round === wanted; }, [id, round], 8000))) h.log('no round', round, 'of', id);
      await h.wait(1500);
      let s = await state(id);
      h.log(id, 'round', s && s.round, JSON.stringify({ board: s.board, need: s.need }).slice(0, 300));
      h.log('cost', JSON.stringify(await W(() => window.__WONDER__.stats())));
      await shot(`${id}-${round}-a`);
      if (process.env.QUIET) { await until((game) => window.__WONDER__.game.getState().activity.game.state.lit, id, 25000); await h.wait(300); await shot(`${id}-${round}-lit`); }
      if (process.env.OTHER) { await OTHER[id](s); await h.wait(1500); await shot(`${id}-${round}-other`); await until(() => window.__WONDER__.game.getState().activity.game.state.phase === 'play', null, 20000); }
      let ran = -1;
      const end = Date.now() + 150000;
      while (Date.now() < end) {
        s = await state(id);
        if (!s || s.status !== 'playing') break;
        if (s.phase === 'play') { await PLAY[id](s); continue; }
        if (s.phase === 'run' && ran !== s.turn && (process.env.TURNS || s.turn === 0)) { ran = s.turn; await h.wait(1300); await shot(`${id}-${round}-run${s.turn}`); continue; }
        if (s.phase === 'finish' && ran < 99) { ran = 99; await h.wait(500); await shot(`${id}-${round}-end`); }
        await h.wait(120);
      }
      await h.wait(900);
      h.log(id, 'after round', round, JSON.stringify(await W(() => { const v = window.__WONDER__.game.getState().activity; return v && { status: v.status, round: v.round }; })));
      if (rounds.includes(round + 1)) await W(() => window.__WONDER__.game.getState().nextActivity());
    }
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(1500);
  }
};
