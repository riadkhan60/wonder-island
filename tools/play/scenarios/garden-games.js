// Plays Dewdrop Garden's five standing games, all three rounds of each, and takes pictures of them.
//
//   GAMES=planting,slicing ROUNDS=1,2 node tools/play/play.js tools/play/scenarios/garden-games.js 1280 720
//
// It plays with the arrow keys and Space, and chooses numbers by the buttons on the screen. OTHER=1
// first does something in each game that is not what was asked for, to see what is said then.
module.exports = async (page, h) => {
  const { toWorld, start, state, tap, W, until } = require('../common')(page, h);
  await toWorld('garden');
  const KEY = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', go: 'Space' };
  const press = (button) => tap(KEY[button], 120);
  const size = `${page.viewportSize().width}`;
  const shot = (name) => h.shot(`garden-${name}-${size}`);
  const phase = async (id, not, ms = 30000) => {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      const s = await state(id);
      if (!s || s.status !== 'playing' || !not.includes(s.phase)) return s;
      await h.wait(150);
    }
    return state(id);
  };
  const number = async (n) => {
    const button = page.locator('button', { hasText: new RegExp(`^\\s*${n}\\s*$`) }).first();
    if (await button.count()) await button.click({ timeout: 4000 }).catch((e) => h.log('no button', n, e.message.split('\n')[0]));
    else { h.log('no button for', n); await W((x) => window.__WONDER__.game.getState().answerActivity(x), n); }
  };
  const PLAY = {
    planting: async (s) => {
      if (s.round === 2) return number(s.rows * s.each);
      if (s.rows !== s.ask.rows) return press(s.rows < s.ask.rows ? 'up' : 'down');
      if (s.each !== s.ask.each) return press(s.each < s.ask.each ? 'right' : 'left');
      return press('go');
    },
    doubling: async (s) => {
      if (s.choices.length && s.round === 2) return number(s.left * 2);
      if (s.right !== s.left) return press(s.round === 3 ? 'right' : s.right < s.left ? 'up' : 'down');
      return press('go');
    },
    mirroring: async (s) => {
      const cell = s.pattern.findIndex((c, i) => c !== s.wing[i]);
      const [r, c, ar, ac] = [Math.floor(cell / s.cols), cell % s.cols, Math.floor(s.at / s.cols), s.at % s.cols];
      if (r !== ar) return press(r > ar ? 'down' : 'up');
      if (c !== ac) return press(c > ac ? 'right' : 'left');
      return press('go');
    },
    slicing: async (s) => {
      if (s.at === s.want) return press('go');
      const more = s.at < s.want;
      return press(s.round === 3 ? (more ? 'up' : 'down') : more ? 'right' : 'left');
    },
  };
  const BUSY = { planting: ['count', 'rest'], doubling: ['shine'], mirroring: ['flap'], slicing: ['show'], drumming: ['rest', 'band'] };
  const drum = async (s, id) => {
    if (s.round === 3) {
      if (s.phase !== 'make') return h.wait(200);
      const want = [1, 0, 1, 1, 1, 0, 1, 0];
      const at = want.findIndex((beat, i) => !!beat !== s.row[i]);
      if (at < 0) return press('up');
      await W((i) => window.__WONDER__.game.getState().tapActivity(i), at);
      return h.wait(60);
    }
    if (s.phase !== 'turn') return h.wait(150);
    if (s.going === null) return press('go');
    // Taps on each beat as the light comes to it, by the game's own clock.
    return W(() => {
      const { game } = window.__WONDER__.game.getState().activity;
      const st = game.state;
      const into = (st.played - st.going) / st.step;
      const next = st.row.findIndex((beat, i) => beat && !st.tapped.includes(i) && Math.abs(into - i) < 0.35);
      if (next >= 0) window.__WONDER__.game.getState().pressActivity('go');
    });
  };
  for (const id of (process.env.GAMES || 'planting,doubling,mirroring,slicing,drumming').split(',')) {
    await start(id);
    for (const round of (process.env.ROUNDS || '1,2,3').split(',').map(Number)) {
      await h.wait(1500);
      let s = await state(id);
      h.log(id, 'round', s && s.round, JSON.stringify(s).slice(0, 260));
      if (round === 1) h.log('cost', JSON.stringify(await W(() => window.__WONDER__.stats())));
      await shot(`${id}-${round}-a`);
      if (process.env.OTHER) { await press('go'); await h.wait(1300); await shot(`${id}-${round}-other`); await phase(id, BUSY[id]); }
      let mid = 0;
      let busy = 0;
      const end = Date.now() + 150000;
      while (Date.now() < end) {
        s = await state(id);
        if (!s || s.status !== 'playing') break;
        if (s.phase === 'finish' || s.phase === 'done') { if (mid < 99) { mid = 99; await h.wait(700); await shot(`${id}-${round}-end`); } await h.wait(200); continue; }
        if (BUSY[id].includes(s.phase)) { if (!busy++) { await h.wait(1100); await shot(`${id}-${round}-b`); } await phase(id, BUSY[id]); continue; }
        if (id === 'drumming') { if (s.phase === 'turn' && s.at === 2 && !mid) { mid = 1; await shot(`${id}-${round}-turn`); } await drum(s, id); }
        else { if (++mid === 4) await shot(`${id}-${round}-mid`); await PLAY[id](s); }
      }
      await h.wait(900);
      const a = await W(() => { const v = window.__WONDER__.game.getState().activity; return v && { status: v.status, round: v.round }; });
      h.log(id, 'after round', round, JSON.stringify(a));
      await shot(`${id}-${round}-card`);
      if (round < 3) await W(() => window.__WONDER__.game.getState().nextActivity());
    }
    await W(() => window.__WONDER__.game.getState().leaveActivity());
    await h.wait(1500);
  }
};
