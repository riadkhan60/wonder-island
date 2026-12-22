// Plays Puffin Harbour's games through with real key presses, or with real touches on the buttons when TOUCH=1.
// GAMES=paying,sharing... and ROUNDS=3. Says how every round came out, and what the progress holds at the end.
module.exports = async (page, h) => {
  const { W, toWorld, start, state } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const games = (process.env.GAMES || 'sailing,charting,paying,sharing,mooring,tallying').split(',');
  const rounds = Number(process.env.ROUNDS || 3);
  const cdp = touch ? await page.context().newCDPSession(page) : null;
  await toWorld('harbour');

  // Fingers (or keys) held down: 'left', 'right', 'go', 'brake'.
  const KEYS = { left: 'ArrowLeft', right: 'ArrowRight', go: 'ArrowUp', brake: 'ArrowDown' };
  const NAMES = { left: '.drives__wheel button >> nth=0', right: '.drives__wheel button >> nth=1', brake: '.pedal--brake', go: '.pedal--go' };
  const spots = {};
  let held = [];
  const point = async (name) => {
    const box = await page.locator(NAMES[name]).boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, id: Object.keys(NAMES).indexOf(name) };
  };
  const hold = async (names) => {
    const off = held.filter((n) => !names.includes(n));
    const on = names.filter((n) => !held.includes(n));
    if (!touch) {
      for (const n of off) await page.keyboard.up(KEYS[n]);
      for (const n of on) await page.keyboard.down(KEYS[n]);
    } else {
      for (const n of on) spots[n] = await point(n);
      // Lifting one finger of two cannot be said in one message, so all are lifted and those still wanted put down again.
      if (off.length) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      if (names.length && (on.length || off.length)) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: names.map((n) => spots[n]) });
    }
    held = names;
  };
  // The arrow on the friend's card, as a child sees it: which way to turn, from straight on. Null while there is none.
  const arrow = () => W(() => { const el = document.querySelector('.task__way'); const v = el && parseFloat(el.style.getPropertyValue('--turn')); return Number.isFinite(v) ? v : null; });
  const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let stuck = 0;
  let last = null;
  const steerTo = async (boat, to, stop) => {
    const shown = await arrow();
    const way = shown === null ? turn(Math.atan2(to.x - boat.x, to.z - boat.z) - boat.yaw) : -turn(shown);
    const far = Math.hypot(to.x - boat.x, to.z - boat.z);
    if (last && Math.hypot(last.x - boat.x, last.z - boat.z) < 0.08) stuck++; else stuck = Math.max(0, stuck - 1);
    last = { x: boat.x, z: boat.z };
    if (stuck > 14) { await hold(['brake', way > 0 ? 'right' : 'left']); await h.wait(1500); stuck = 0; return; }
    const names = [];
    if (way > 0.12) names.push('left');
    if (way < -0.12) names.push('right');
    if (stop && far < 5) { await hold(Math.abs(boat.speed) > 1 ? ['brake'] : []); return; }
    if (Math.abs(way) < 1.2 || Math.abs(boat.speed) < 3) names.push('go');
    await hold(names);
  };

  // The button that would glow, were help wanted: pressed by a finger, or by the keys that do the same.
  const pressGlow = async (id) => {
    await W((game) => {
      const store = window.__WONDER__.game;
      const a = store.getState().activity;
      if (a && a.game.id === game && !a.game.state.lit) store.setState({ activity: { ...a, game: { ...a.game, state: { ...a.game.state, lit: true } } } });
    }, id);
    const glow = page.locator('.quay [data-hint]').first();
    if (!(await glow.count())) return false;
    // A glowing button never keeps still, so it is touched where it is.
    if (touch) { const box = await glow.boundingBox().catch(() => null); if (box) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); return true; }
    const kind = await glow.getAttribute('data-kind').catch(() => null);
    if (kind === null) return false;
    const go = async (key) => { await page.keyboard.press(key, { delay: 60 }); await h.wait(70); };
    if (kind === 'coin' || kind === 'number' || kind === 'item') {
      for (let i = 0; i < 8; i++) {
        const where = await page.evaluate(() => {
          const all = [...document.querySelectorAll('.quay__pick:is([data-kind="coin"],[data-kind="number"],[data-kind="item"])')];
          return { at: all.findIndex((b) => b.hasAttribute('data-picked')), to: all.findIndex((b) => b.hasAttribute('data-hint')) };
        });
        if (where.to < 0 || where.at === where.to) break;
        await go(where.at < where.to ? 'ArrowRight' : 'ArrowLeft');
      }
      await go(kind === 'coin' ? 'ArrowUp' : 'Space');
    } else if (kind === 'back') await go('ArrowDown');
    else if (kind === 'left' || (kind === 'out' && id === 'mooring')) await go('ArrowLeft');
    else if (kind === 'right' || (kind === 'in' && id === 'mooring')) await go('ArrowRight');
    else if (kind === 'in') await go('ArrowUp');
    else if (kind === 'out') await go('ArrowDown');
    else await go('Space');
    return true;
  };

  const course = require('./harbour-course.json');
  for (const id of games) {
    await start(id);
    for (let round = 1; round <= rounds; round++) {
      const began = Date.now();
      let presses = 0;
      let out = null;
      const seen = new Set();
      while (Date.now() - began < 420000) {
        const s = await state(id);
        if (!s) { out = 'the game closed'; break; }
        for (const t of await page.locator('.said span').allTextContents()) if (t.trim()) { if (process.env.SEEN && /This is/.test(t) && !seen.has(t.trim())) await h.shot(`said-${id}`); seen.add(t.trim()); }
        if (s.status !== 'playing') { out = s.status; break; }
        if (id === 'sailing') {
          if (s.phase !== 'race') { await hold(s.phase === 'ready' ? [] : held); await h.wait(150); continue; }
          const buoys = course.regatta[round - 1];
          const b = buoys[s.milo.rounded % buoys.length];
          await steerTo(s.milo.boat, b, false);
          await h.wait(90);
        } else if (id === 'charting') {
          if (s.phase === 'sail') await steerTo(s.boat, { x: course.columns[s.clue.square.col], z: course.rows[s.clue.square.row] }, true);
          else await hold([]);
          await h.wait(90);
        } else {
          if (s.phase === 'play') { if (await pressGlow(id)) presses++; }
          await h.wait(240);
        }
      }
      await hold([]);
      await h.wait(1200);
      await h.shot(`play-${id}-${round}${touch ? '-touch' : ''}`);
      // A reward card on top goes first, by its own button.
      for (let i = 0; i < 6; i++) {
        const card = page.locator('.sheet--party button').last();
        if (!(await card.count())) break;
        h.log('card:', (await page.locator('.sheet--party').first().innerText()).replace(/\s+/g, ' ').slice(0, 160));
        if (i === 0) await h.shot(`play-${id}-${round}-card${touch ? '-touch' : ''}`);
        if (touch) await card.tap({ timeout: 4000 }).catch(() => {}); else await card.click({ timeout: 4000 }).catch(() => {});
        await h.wait(1300);
      }
      const choices = await page.locator('.choices__pick').allTextContents();
      h.log(`${id} round ${round}: ${out}, ${presses} presses, ${Math.round((Date.now() - began) / 1000)} s; choices ${JSON.stringify(choices)}; said ${JSON.stringify([...seen].slice(0, 60))}`);
      if (choices.length) {
        const first = page.locator('.choices__pick').first();
        if (touch) await first.tap(); else await first.click();
        await h.wait(1500);
      }
    }
    // Whatever cards came up are put away, and the game with them.
    await h.wait(2500);
    await h.shot(`play-${id}-after${touch ? '-touch' : ''}`);
    await W(() => { const g = window.__WONDER__.game.getState(); if (g.activity) g.leaveActivity(); });
    await h.wait(700);
    h.log(id, 'kept', JSON.stringify(await W((game) => window.__WONDER__.progress.getState().progress.harbour.puzzles[game], id)), 'phase', await W(() => window.__WONDER__.game.getState().phase));
  }
};
