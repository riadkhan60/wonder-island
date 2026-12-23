// Plays Cogwheel City's games at the benches, all three rounds of each, and takes pictures of them.
//
//   GAMES=coding,wiring ROUNDS=1,2 node tools/play/play.js tools/play/scenarios/city-games.js 1280 720
//
// It plays with the arrow keys and Space, and does what the help would say. OTHER=1 first does
// something in each game that is not what was asked for, to see what is done and said then. QUIET=1
// first waits until the child is told what to do, to see what is lit. TURNS=1 looks at every turn and
// not only at the first of each round. REST=1 looks at the places of the games while nobody plays.
// QUALITY=low (or medium) looks at the other graphics settings.

/** The stretches of wire on Greta's board, by the knots at their ends, as its rules have them. */
const WIRES = [...Array.from({ length: 9 }, (_, i) => [Math.floor(i / 3) * 4 + (i % 3), Math.floor(i / 3) * 4 + (i % 3) + 1]), ...Array.from({ length: 8 }, (_, i) => [i, i + 4])];
/** The lamps that light with these of the board's places closed. */
function litBy(board, closed) {
  const home = WIRES[board.battery].find((knot) => knot !== board.plus);
  return board.lamps
    .filter((lamp) => {
      const whole = [...board.wires, ...board.places.filter((_, i) => closed[i]), lamp.edge];
      const walk = (at, been, through) => at === home ? through : whole.some((edge) => { const [p, q] = WIRES[edge]; const to = p === at ? q : q === at ? p : -1; return to >= 0 && !been.includes(to) && walk(to, [...been, to], through || edge === lamp.edge); });
      return walk(board.plus, [board.plus], false);
    })
    .map((lamp) => lamp.id);
}
/** How the gaps or switches of a board are to be for the lamps that are wished for: the way with the fewest closed. */
function closing({ board, closed }) {
  const all = Array.from({ length: 1 << closed.length }, (_, bits) => closed.map((_, i) => ((bits >> i) & 1) === 1)).sort((a, b) => a.filter(Boolean).length - b.filter(Boolean).length);
  return all.find((setting) => litBy(board, setting).join() === (board.wish || ['lamp']).join());
}
const METAL = ['spoon', 'key', 'coin', 'clip', 'foil'];
/** Whether a thing on Pascal's belt goes by a rule. */
const fits = (rule, thing) => rule.every(({ is, not }) => (is === 'bow' ? thing.bow : [thing.shape, thing.coat, thing.size].includes(is)) !== not);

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
    wiring: async (s) => {
      if (s.round === 2) {
        const wanted = (i) => METAL.includes(s.board.things[i]) !== s.board.dark;
        if (s.slots.some((i) => i !== null && !wanted(i))) return press('down');
        if (!s.slots.includes(null)) return press('go');
        const to = s.board.things.findIndex((_, i) => wanted(i) && !s.slots.includes(i));
        return to === s.pick ? press('up') : towards(s.pick, to);
      }
      const want = closing(s);
      const place = want.findIndex((on, i) => on !== s.closed[i]);
      if (place < 0) return press('go');
      return place === s.pick ? press(want[place] ? 'up' : 'down') : towards(s.pick, place);
    },
    beaming: async (s) => {
      // The first mirror on the light's way that stands wrong, or in the first round the nearest flower that sleeps.
      const by = ({ mirror, angle }) => { const d = (angle - s.angles[mirror]) % Math.PI; return d > Math.PI / 2 ? d - Math.PI : d <= -Math.PI / 2 ? d + Math.PI : d; };
      const steps = s.round === 1 ? s.board.plan.filter((step) => !s.awake[step.flower]).sort((a, b) => Math.abs(by(a)) - Math.abs(by(b))) : s.board.plan.filter((step) => Math.abs(by(step)) > 0.001);
      const step = steps[0];
      if (!step || Math.abs(by(step)) < 0.001) return h.wait(150);
      if (step.mirror !== s.pick) return press('go');
      const key = by(step) > 0 ? KEY.right : KEY.left;
      // Held until the light has all but come there; it settles by itself.
      await page.keyboard.down(key);
      const mirror = step.mirror;
      await until(([m, angle]) => { const a = window.__WONDER__.game.getState().activity; const now = a && a.game.state; if (!now || now.phase !== 'play') return true; const d = Math.abs(((angle - now.angles[m]) % Math.PI + Math.PI * 1.5) % Math.PI - Math.PI / 2); return d < 0.06; }, [mirror, step.angle], 15000);
      await page.keyboard.up(key);
      return h.wait(700);
    },
    sifting: async ({ round, board, at, pick }) => {
      if (round < 3) return press(fits(board.rule, board.things[at]) ? 'left' : 'right');
      // The lever, until what has gone through leaves only one of the cards.
      const seen = board.things.slice(0, at);
      const can = board.cards.filter((card) => seen.every((thing) => fits(card, thing) === fits(board.rule, thing)));
      if (can.length > 1 || at < 3) return press('go');
      const to = board.cards.indexOf(can[0]);
      return to === pick ? press('up') : towards(pick, to);
    },
  };
  // Something that does not come out: a row of two cards, a train as it is, the other way, the wires as they are.
  const OTHER = {
    coding: async () => { await press('up'); await press('up'); await press('go'); },
    gearing: async (s) => { if (s.round === 2) await press((s.board.teeth.length % 2 ? s.board.way : -s.board.way) === 1 ? 'left' : 'right'); else for (let i = 0; i < 3; i++) await press('up'); await h.wait(300); await shot(`gearing-${s.round}-put`); await press('go'); },
    wiring: async (s) => {
      if (s.round === 2) {
        const wrong = s.board.things.findIndex((thing) => METAL.includes(thing) === s.board.dark);
        for (let i = 0; i < wrong; i++) await press('right');
        await press('up');
        await h.wait(300);
        await shot('wiring-2-put');
      }
      await press('go');
    },
  };
  OTHER.beaming = async () => { await page.keyboard.down(KEY.right); await h.wait(1500); await page.keyboard.up(KEY.right); };
  OTHER.sifting = async (s) => {
    if (s.round < 3) return press(fits(s.board.rule, s.board.things[s.at]) ? 'right' : 'left');
    for (let i = 0; i < 4; i++) { await press('go'); await h.wait(1300); }
    const wrong = s.board.cards.findIndex((card) => s.board.things.slice(0, 4).some((thing) => fits(card, thing) !== fits(s.board.rule, thing)));
    for (let i = 0; i < wrong; i++) await press('right');
    await press('up');
    await h.wait(400);
    await shot('sifting-3-look');
  };
  const WHERE = { coding: [-33, -36.5, Math.PI], gearing: [-36, 4.4, Math.PI], wiring: [0.7, 7, Math.PI], beaming: [0, -33, Math.PI], sifting: [31.4, 4, Math.PI] };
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
      if (process.env.QUIET) { await until((game) => window.__WONDER__.game.getState().activity.game.state.lit, id, 60000); await h.wait(300); await shot(`${id}-${round}-lit`); }
      if (process.env.OTHER) { await OTHER[id](s); await h.wait(1500); await shot(`${id}-${round}-other`); await until(() => window.__WONDER__.game.getState().activity.game.state.phase === 'play', null, 20000); }
      let ran = -1;
      const end = Date.now() + 150000;
      while (Date.now() < end) {
        s = await state(id);
        if (!s || s.status !== 'playing') break;
        if (s.phase === 'play') { await PLAY[id](s); if (id === 'beaming' && process.env.TURNS) await shot(`${id}-${round}-turn${s.turn}`); continue; }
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
