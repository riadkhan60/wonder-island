// Races the Canyon Cup from the grid to the finish against the whole field, with every family riding.
//
//   ROUNDS=1,2,3 LEVEL=low node tools/play/play.js tools/play/scenarios/canyon-cup-race.js 960 540
//
// A driver in the page works out, twenty-five times a second, which arrow keys a child would hold to follow the road
// (canyon-course.json: its middle, a metre at a time), and presses them through the game's own key listener. BOLD says
// how hard it drives (1.5 unless given; 1 is a careful child). Each race's grid, place, laps and choices are logged,
// and how often the driver had to back away from something; a race that ends off the podium is raced again, as a child
// would, up to TRIES times (4 unless given).
const { line } = require('./canyon-course.json');
module.exports = async (page, h) => {
  const W = (fn, arg) => h.eval(fn, arg);
  const until = async (fn, arg, ms) => { try { await page.waitForFunction(fn, arg, { timeout: ms, polling: 100 }); return true; } catch { return false; } };
  const closeCards = async () => {
    for (let i = 0; i < 8; i++) {
      await h.wait(400);
      if (!(await page.locator('dialog[open].sheet--party').count())) return;
      await h.wait(900);
      await page.locator('dialog[open].sheet--party').getByRole('button').last().click({ force: true });
      await h.wait(700);
    }
  };
  await W((quality) => window.__WONDER__.settings.getState().update({ quality, openWorlds: true, voice: false, musicOn: false, soundOn: false }), process.env.LEVEL || 'low');
  await W(() => window.__WONDER__.progress.getState().reset());
  // Every world's little ones are home, so every family rides along.
  await W(() => window.__WONDER__.progress.getState().apply((all) => Object.fromEntries(Object.entries(all).map(([id, world]) => [id, { ...world, mission: 'complete' }]))));
  await h.wait(800);
  await page.locator('.menu__play').click({ force: true });
  await h.wait(3000);
  await W(() => window.__WONDER__.game.getState().takeOff('canyon'));
  await h.wait(300);
  await page.waitForFunction(() => { const g = window.__WONDER__.game.getState(); return g.flight === null && g.worldReady; }, null, { timeout: 120000 });
  await closeCards();
  await W(({ line: L, bold }) => {
    const game = window.__WONDER__.game;
    const N = L.length;
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const along = (i) => { const a = L[(i - 1 + N) % N], b = L[(i + 1) % N]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
    const nearest = (x, z, hint) => {
      let best = 0, least = Infinity;
      const look = (i) => { const d = (L[i][0] - x) ** 2 + (L[i][1] - z) ** 2; if (d < least) { least = d; best = i; } };
      if (hint !== null) for (let j = -12; j <= 30; j++) look((hint + j + N) % N);
      if (hint === null || least > 64) for (let i = 0; i < N; i++) look(i);
      return best;
    };
    const CODES = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown' };
    const held = { left: false, right: false, up: false, down: false };
    const key = (name, down) => {
      if (held[name] === down) return;
      held[name] = down;
      if (down) window.__driver.presses++;
      (document.activeElement || document.body).dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: CODES[name], key: CODES[name], bubbles: true, cancelable: true }));
    };
    const keys = (x, y) => { key('left', x < -0.18); key('right', x > 0.18); key('up', y > 0.3); key('down', y < -0.3); };
    const driver = (window.__driver = { presses: 0, unstuck: 0, at: null, stuckSince: null, backUntil: 0, backSteer: 0 });
    setInterval(() => {
      const g = game.getState(), a = g.activity;
      if (g.phase !== 'playing' || !a || a.id !== 'laps' || a.status !== 'playing' || a.game.state.phase !== 'race') { keys(0, 0); return; }
      const kart = a.game.state.milo.kart, now = performance.now();
      if (now < driver.backUntil) { keys(driver.backSteer, -1); return; }
      const at = (driver.at = nearest(kart.x, kart.z, driver.at));
      const aim = L[(at + Math.round(5 + 0.45 * Math.max(0, kart.speed))) % N];
      const x = Math.max(-1, Math.min(1, -2.2 * wrap(Math.atan2(aim[0] - kart.x, aim[1] - kart.z) - kart.yaw)));
      const bend = Math.max(...[10, 20, 30].map((m) => Math.abs(wrap(along((at + m) % N) - along(at)))));
      const want = bold * (bend > 1.2 ? 7 : bend > 0.7 ? 10 : bend > 0.35 ? 13 : 20);
      const y = kart.speed < want - 0.5 ? 1 : kart.speed > want + 1.5 ? -1 : 0;
      // Up against something: away from it backwards, with the wheel the other way.
      if (y > 0 && Math.abs(kart.speed) < 0.6) {
        driver.stuckSince ??= now;
        if (now - driver.stuckSince > 1500) { driver.backUntil = now + 1300; driver.backSteer = -Math.sign(x || 1); driver.stuckSince = null; driver.unstuck++; }
      } else driver.stuckSince = null;
      keys(x, y);
    }, 40);
  }, { line, bold: +(process.env.BOLD || 1.5) });
  const choices = () => W(() => [...document.querySelectorAll('.choices__pick')].map((b) => b.textContent.trim()));
  const said = () => W(() => document.querySelector('.said')?.textContent?.trim() || null);
  for (const round of (process.env.ROUNDS || '1').split(',').map(Number)) {
    await W((id) => window.__WONDER__.progress.getState().apply((all) => ({ ...all, canyon: { ...all.canyon, puzzles: { ...all.canyon.puzzles, laps: id - 1 } } })), round);
    await W(() => window.__WONDER__.game.getState().startMinigame('laps'));
    if (!(await until(() => window.__WONDER__.game.getState().activity?.id === 'laps', null, 15000))) throw new Error('the Cup did not start');
    for (let tries = 1; tries <= +(process.env.TRIES || 4); tries++) {
      await until(() => window.__WONDER__.game.getState().activity?.game.state.rivals?.length > 0, null, 30000);
      const grid = await W(() => { const a = window.__WONDER__.game.getState().activity, s = a.game.state; return { round: a.round, place: s.place, of: s.rivals.length + 1 }; });
      const began = Date.now();
      await until(() => window.__WONDER__.game.getState().activity?.game.state.phase === 'race', null, 60000);
      await h.wait(6000);
      await h.shot(`cup-race-${round}-${tries}`);
      const over = await until(() => window.__WONDER__.game.getState().activity?.status !== 'playing', null, 900000);
      const end = await W(() => { const a = window.__WONDER__.game.getState().activity, s = a.game.state; return { status: a.status, placing: s.placing, place: s.place, laps: s.laps, played: Math.round(s.played ?? 0) }; });
      await h.wait(2500);
      await closeCards();
      h.log(`round ${grid.round}, race ${tries}: from ${grid.place} of ${grid.of}, ${over ? 'finished' : 'NEVER FINISHED'}: ${JSON.stringify(end)} in ${Math.round((Date.now() - began) / 1000)} s; keys pressed ${await W(() => window.__driver.presses)}, backed away ${await W(() => window.__driver.unstuck)} times; "${await said()}" ${JSON.stringify(await choices())}`);
      await h.shot(`cup-race-${round}-${tries}-end`);
      if (end.status !== 'again') break;
      await page.locator('.choices__pick', { hasText: 'Try again' }).first().click();
      await until(() => window.__WONDER__.game.getState().activity?.status === 'playing', null, 20000);
      await W(() => { window.__driver.at = null; });
    }
    await W(() => { const g = window.__WONDER__.game.getState(); if (g.activity) g.leaveActivity(); });
    await h.wait(2500);
    await W(() => { window.__driver.at = null; });
  }
};
