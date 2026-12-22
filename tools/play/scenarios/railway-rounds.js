// Plays Whistle Junction's six games right through, three rounds each, with
// what a child has: the buttons on the screen when TOUCH=1, the keys if not.
//
//   TOUCH=1 node tools/play/play.js tools/play/scenarios/railway-rounds.js 360 640
//   ONLY=coupling node tools/play/play.js tools/play/scenarios/railway-rounds.js 1280 720
const KEYS = { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', go: 'Space' };
const LEVERS = { go: '.pedal--go', brake: '.pedal--brake', whistle: '.steer--whistle' };
const LEVER_KEYS = { go: 'ArrowUp', brake: 'ArrowDown', whistle: 'Space' };
const NAMES = {
  coupling: { up: 'Add a coach of ten', down: 'Take a coach of ten off', right: 'Add a truck of one', left: 'Take a truck of one off', go: 'Blow the whistle' },
  shunting: { left: 'The truck on the left', right: 'The truck on the right', go: 'Send it' },
  chiming: { up: 'On one hour', down: 'Back one hour', right: 'On ', left: 'Back ', go: 'Ring the bell' },
};

module.exports = async (page, h) => {
  const { toWorld, start, state, W } = require('../common')(page, h);
  const touch = process.env.TOUCH === '1';
  const cdp = await page.context().newCDPSession(page);
  await toWorld('railway');
  const status = () => W(() => window.__WONDER__.game.getState().activity?.status ?? null);

  /** Presses the button for a press of one of the four games beside the line. */
  const press = async (id, what) => {
    if (!touch) { await page.keyboard.press(KEYS[what], { delay: 90 }); return; }
    const name = NAMES[id][what];
    const buttons = page.locator('.presses__one');
    const at = await buttons.evaluateAll((all, [name, minutes]) => all.findIndex((b) => {
      const said = b.getAttribute('aria-label') || b.textContent.trim();
      return minutes ? said.startsWith(name) && said.endsWith('minutes') : said === name;
    }), [name, id === 'chiming' && (what === 'left' || what === 'right')]);
    if (at < 0) throw new Error(`no button for ${id} ${what}`);
    await buttons.nth(at).tap({ force: true });
  };

  // The levers held down now, and holding others instead.
  let held = [];
  const hold = async (levers) => {
    if (levers.join() === held.join()) return;
    if (touch) {
      const points = [];
      for (const lever of levers) {
        const box = await page.locator(LEVERS[lever]).boundingBox();
        if (box) points.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, id: Object.keys(LEVERS).indexOf(lever) });
      }
      // Fingers come up before others go down, as a finger moved to a button does not press it.
      if (held.length) await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      if (points.length) await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points });
    } else {
      for (const lever of held) if (!levers.includes(lever)) await page.keyboard.up(LEVER_KEYS[lever]);
      for (const lever of levers) if (!held.includes(lever)) await page.keyboard.down(LEVER_KEYS[lever]);
    }
    held = levers;
  };

  /** One thing done in each game, looking only at what stands on the screen. */
  const zero = {};
  const turns = {
    coupling: async (s) => {
      const want = s.waiting + s.aboard;
      const tens = Math.floor(want / 10), ones = want % 10;
      await press('coupling', s.coaches < tens ? 'up' : s.coaches > tens ? 'down' : s.trucks < ones ? 'right' : s.trucks > ones ? 'left' : 'go');
    },
    shunting: async (s) => {
      const at = s.trucks.findIndex((one) => one + s.front === s.goal);
      await press('shunting', at > s.at ? 'right' : at < s.at ? 'left' : 'go');
    },
    chiming: async (s) => {
      const turn = [60, 30, 15][s.round - 1];
      const off = (((s.target - s.minutes) % 720) + 720) % 720;
      await press('chiming', off === 0 ? 'go' : off % 60 !== 0 ? 'right' : off >= 60 ? 'up' : 'go');
    },
    routing: async () => {
      // The plan is left to the help, lit at once: an arrow is pressed as it lights up.
      await W(() => window.__WONDER__.game.setState((s) => (s.activity.game.state.lit ? s : { activity: { ...s.activity, game: { ...s.activity.game, state: { ...s.activity.game.state, lit: true } } } })));
      const glow = page.locator('.presses__one[data-hint]');
      if (!(await glow.count())) return;
      if (touch) { await glow.first().tap({ force: true }); return; }
      const name = await glow.first().getAttribute('aria-label');
      await page.keyboard.press(/left/.test(name) ? KEYS.left : /right/.test(name) ? KEYS.right : /straight/.test(name) ? KEYS.up : /back/.test(name) ? KEYS.down : KEYS.go, { delay: 90 });
    },
    stopping: async (s) => {
      if (zero.along === undefined) zero.along = s.engine.along;
      const at = (zero.along - s.engine.along) / STEP;
      const off = s.target - at;
      const want = Math.sign(off) * Math.min(3.5, Math.abs(off) * 0.3);
      if (Math.abs(off) < 1.2) { await hold(s.engine.speed > 0.3 ? ['brake'] : s.engine.speed < -0.3 ? ['go'] : []); return; }
      await hold(s.engine.speed < want - 0.3 ? ['go'] : s.engine.speed > want + 0.3 ? ['brake'] : []);
    },
    steaming: async () => {
      // Go, but for what lights up.
      const glow = await page.locator('.pedal[data-glow], .steer[data-glow]').evaluateAll((all) => all.map((one) => (one.className.includes('whistle') ? 'whistle' : one.className.includes('brake') ? 'brake' : 'go')));
      await hold(glow[0] === 'brake' ? ['brake'] : glow[0] === 'whistle' ? ['go', 'whistle'] : ['go']);
    },
  };
  // How far apart two numbers of the number line are, as in the world's `NUMBER_STEP`.
  const STEP = 0.72;
  const only = process.env.ONLY ? process.env.ONLY.split(',') : Object.keys(turns);
  for (const id of only) {
    zero.along = undefined;
    await start(id);
    for (let round = 1; round <= 3; round++) {
      const began = Date.now();
      let shown = false;
      while (Date.now() - began < 240000) {
        const now = await status();
        if (now === 'round-complete' || now === 'finished' || now === null) break;
        const s = await state(id);
        if (s && !shown && s.right === 1) { shown = true; await h.shot(`rr-${id}-${round}`); }
        const asks = s && ['build', 'choose', 'set', 'plan', 'drive', 'ready', 'race'].includes(s.phase);
        if (now === 'playing' && asks) await turns[id](s);
        await h.wait(id === 'steaming' || id === 'stopping' ? 60 : 260);
      }
      await hold([]);
      await h.wait(1200);
      const s = await state(id);
      h.log(id, 'round', round, await status(), `right ${s?.right}/${s?.need} tries ${s?.tries}`, `${Math.round((Date.now() - began) / 1000)} s`, 'choices:', JSON.stringify(await page.locator('.choices__pick').allInnerTexts()));
      await h.shot(`rr-${id}-${round}-over`);
      // A new level or a sticker opens its card over the game: Keep playing closes it.
      for (let i = 0; i < 4; i++) {
        const party = page.locator('dialog[open] .btn--leaf').first();
        if (!(await party.count())) break;
        if (touch) await party.tap(); else await party.click();
        await h.wait(1200);
      }
      await h.shot(`rr-${id}-${round}-pick`);
      const pick = page.locator('.choices__pick').first();
      if (touch) await pick.tap(); else await page.keyboard.press('e', { delay: 90 });
      await h.wait(1500);
    }
    h.log(id, 'after:', JSON.stringify(await W(() => ({ activity: window.__WONDER__.game.getState().activity, phase: window.__WONDER__.game.getState().phase }))).slice(0, 200));
    await h.wait(1500);
  }
};
