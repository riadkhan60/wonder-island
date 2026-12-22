// Flies Shimmer about Dewdrop Garden and lands, then plays Pond Laps, and takes pictures.
//
//   ROUNDS=1,2,3 node tools/play/play.js tools/play/scenarios/garden-fly.js 1280 720
//
// Between the games it hops on with E (or the button, with TOUCH=1), flies with the keys (or the stick
// and the two buttons) and hops off. In the race it steers for the next ring by the game's own state.
// FREE=0 leaves the free flying out.
module.exports = async (page, h) => {
  const { toWorld, start, state, tap, W, until, teleport } = require('../common')(page, h);
  await toWorld('garden');
  const size = `${page.viewportSize().width}`;
  const touch = process.env.TOUCH === '1';
  const shot = (name) => h.shot(`garden-${name}-${size}`);
  const shimmer = () => W(() => { const s = window.__WONDER__.game.getState().shimmer; return s && { mode: s.mode, x: +s.x.toFixed(1), y: +s.y.toFixed(1), z: +s.z.toFixed(1), yaw: +s.yaw.toFixed(2) }; });
  const milo = () => W(() => { const p = window.__WONDER__.runtime.player; return [p.x, p.y, p.z].map((v) => +v.toFixed(1)); });
  const holdOn = async (name, ms) => {
    const box = await page.locator(`button[aria-label="${name}"]`).first().boundingBox();
    if (!box) return h.log('no button', name);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down(); await h.wait(ms); await page.mouse.up();
  };
  const pushStick = async (dx, dy, ms) => {
    const box = await page.locator('.stick__base').first().boundingBox();
    if (!box) return h.log('no stick');
    const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(x + dx, y + dy, { steps: 3 });
    await h.wait(ms); await page.mouse.up();
  };
  if (process.env.FREE !== '0') {
    const leaf = await shimmer();
    h.log('shimmer waits', JSON.stringify(leaf));
    await teleport(leaf.x + 2.4, leaf.z + 1.2, -Math.PI / 2);
    await h.wait(2500);
    await shot('fly-0-leaf');
    if (touch) await page.locator('.pad button, .pad__talk').filter({ has: page.locator('svg') }).first().click().catch(() => {});
    else await tap('KeyE');
    await h.wait(2500);
    if ((await shimmer()).mode === 'parked') { h.log('hopped on by the store'); await W(() => window.__WONDER__.game.getState().hopShimmer()); await h.wait(1500); }
    h.log('on', JSON.stringify(await shimmer()));
    await shot('fly-1-on');
    if (touch) { await holdOn('Fly up', 2500); await pushStick(0, -60, 3500); } else { await h.hold('Space', 2500); await h.hold('ArrowUp', 3500); }
    h.log('up', JSON.stringify(await shimmer()));
    await shot('fly-2-up');
    h.log('cost', JSON.stringify(await W(() => window.__WONDER__.stats())));
    if (touch) { await pushStick(50, -40, 2500); await holdOn('Fly down', 2500); } else { await page.keyboard.down('ArrowRight'); await h.hold('ArrowUp', 2500); await page.keyboard.up('ArrowRight'); await h.hold('ArrowDown', 2500); }
    h.log('round', JSON.stringify(await shimmer()));
    await shot('fly-3-round');
    if (touch) await page.locator('button[aria-label="Land"]').click(); else await tap('KeyE');
    await h.wait(700);
    await shot('fly-4-landing');
    await until(() => window.__WONDER__.game.getState().shimmer.mode === 'parked', null, 20000);
    await h.wait(1500);
    h.log('landed', JSON.stringify(await shimmer()), 'milo', JSON.stringify(await milo()));
    await shot('fly-5-off');
  }
  // Where the rings hang (see ringsOf in src/game/logic/pondLaps.ts), round by round.
  const flat = [[7.8, -19.9], [15.1, -30.3], [11.2, -42.9], [1.3, -51.5], [-11.1, -48.2], [-18.3, -36.9], [-17, -24], [-5.4, -18.2]];
  const up = [[3, 3, 3, 3, 3, 3, 3, 3], [2.4, 5.6, 2.4, 5.6, 3.4, 6.4, 3.4, 5.6], [2.4, 5, 7.6, 5, 2.4, 5.8, 7.6, 4.4]];
  const rounds = (process.env.ROUNDS || '1').split(',').map(Number);
  await start('skimming');
  for (let round = 1; round <= rounds[rounds.length - 1]; round++) {
    await h.wait(1200);
    await shot(`laps-${round}-a`);
    await W(({ flat, up }) => {
      const keys = {};
      const set = (code, down) => { if (!!keys[code] === down) return; keys[code] = down; window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true })); };
      clearInterval(window.__pilot);
      window.__pilot = setInterval(() => {
        const a = window.__WONDER__.game.getState().activity;
        const s = a && a.game.state;
        if (!s || a.status !== 'playing' || s.phase !== 'race') { for (const k of Object.keys(keys)) set(k, false); return; }
        const i = s.next % 8;
        const [x, z] = flat[i];
        const f = s.flyer;
        let turn = Math.atan2(x - f.x, z - f.z) - f.yaw;
        turn = Math.atan2(Math.sin(turn), Math.cos(turn));
        set('ArrowUp', true);
        set('ArrowLeft', turn > 0.12);
        set('ArrowRight', turn < -0.12);
        set('Space', up[i] - f.y > 0.5);
        set('ArrowDown', up[i] - f.y < -0.5);
      }, 40);
    }, { flat, up: up[round - 1] });
    let shots = 0;
    const end = Date.now() + 200000;
    let last = null;
    while (Date.now() < end) {
      const s = await state('skimming');
      if (!s || s.status !== 'playing') break;
      if (s.phase !== last) { h.log('phase', s.phase); last = s.phase; }
      if (shots < 3 && s.through >= [1, 4, 9][shots]) { shots++; await shot(`laps-${round}-${shots}`); if (shots === 1) h.log('cost', JSON.stringify(await W(() => window.__WONDER__.stats()))); }
      if (s.phase === 'finish' && shots < 9) { shots = 9; await h.wait(600); await shot(`laps-${round}-end`); h.log('home: place', s.place, 'rings', s.through, 'misses', s.misses); }
      await h.wait(200);
    }
    await h.wait(900);
    h.log('after round', round, JSON.stringify(await W(() => { const a = window.__WONDER__.game.getState().activity; return a && { status: a.status, round: a.round }; })));
    await shot(`laps-${round}-card`);
    if (round < rounds[rounds.length - 1]) await W(() => window.__WONDER__.game.getState().nextActivity());
  }
  await W(() => clearInterval(window.__pilot));
  await W(() => window.__WONDER__.game.getState().leaveActivity());
  await h.wait(2500);
  h.log('left', JSON.stringify(await shimmer()), 'milo', JSON.stringify(await milo()));
  await shot('laps-left');
};
