// Looks at riding Domino: how she stands, Milo in her saddle in each gait, a leap over a hedge with a star, and the apple afterwards.
//
//   PARTS=stand,ride,leap,apple node tools/play/play.js tools/play/scenarios/castle-ride.js 1280 720
//   TOUCH=1 PARTS=thumbs node tools/play/play.js tools/play/scenarios/castle-ride.js 640 360
//
// The part "thumbs" gets on, rides, steers, leaps and gets down with touches on the buttons alone, two at a time.
// QUALITY=low|medium|high chooses the graphics (high by itself).
module.exports = async (page, h) => {
  const { W, toWorld, teleport, until } = require('../common')(page, h);
  const parts = (process.env.PARTS || 'stand,ride,leap,apple').split(',');
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('castle');
  const pony = () => W(() => {
    const { drive } = window.__WONDER__.game.getState();
    const f = (v) => +(+v).toFixed(2);
    return drive && { mode: drive.mode, x: f(drive.kart.x), z: f(drive.kart.z), yaw: f(drive.kart.yaw), speed: f(drive.kart.speed), gait: drive.pony && drive.pony.gait };
  });
  const stats = () => W(() => window.__WONDER__.stats());
  // Puts Domino somewhere, facing a way, with Milo beside her or on her back.
  const put = async (x, z, yaw, riding) => {
    await W(({ x, z, yaw, riding }) => window.__WONDER__.game.setState((s) => ({ drive: { ...s.drive, mode: riding ? 'driving' : 'parked', kart: { ...s.drive.kart, x, z, yaw, speed: 0 }, pony: undefined } })), { x, z, yaw, riding });
    if (!riding) await teleport(x + Math.cos(yaw) * 1.6, z - Math.sin(yaw) * 1.6, yaw);
    await h.wait(300);
  };
  if (parts.includes('thumbs')) {
    const { width } = page.viewportSize();
    const cdp = await page.context().newCDPSession(page);
    /** Puts the thumbs down on the named buttons and nowhere else; one that was down already stays where it is. */
    const down = new Map();
    const thumbs = async (...names) => {
      const places = { go: '.reins .pedal--go', whoa: '.reins .pedal--brake', left: '.reins [aria-label="Steer left"]', right: '.reins [aria-label="Steer right"]', jump: '.reins__jump' };
      const lifted = [...down.keys()].filter((name) => !names.includes(name));
      for (const name of lifted) down.delete(name);
      // One thumb is lifted by leaving it out of the next move of the others; the last one by an end with none.
      if (lifted.length) await cdp.send('Input.dispatchTouchEvent', { type: down.size ? 'touchMove' : 'touchEnd', touchPoints: [...down.values()] });
      for (const name of names) {
        if (down.has(name)) continue;
        const box = await page.locator(places[name]).boundingBox();
        down.set(name, { x: box.x + box.width / 2, y: box.y + box.height / 2, id: Object.keys(places).indexOf(name) + 1 });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [...down.values()] });
      }
    };
    const leaping = () => W(() => { const { drive } = window.__WONDER__.game.getState(); return drive?.pony?.leap != null; });
    // Beside her, and up into the saddle with the round button.
    await put(-6, 57.5, Math.PI / 2, false);
    await h.wait(900);
    await h.shot(`thumbs-${width}-1`);
    await page.locator('.pad__talk').tap();
    await h.wait(1600);
    await h.shot(`thumbs-${width}-2`);
    h.log('up', JSON.stringify(await pony()));
    await thumbs('go');
    await h.wait(2200);
    h.log('going', JSON.stringify(await pony()));
    await thumbs('go', 'left');
    await h.wait(400);
    await h.shot(`thumbs-${width}-3`);
    h.log('steering', JSON.stringify(await pony()));
    await thumbs('go');
    await h.wait(300);
    await thumbs('go', 'jump');
    let leapt = false;
    for (let i = 0; i < 12 && !leapt; i++) { await h.wait(60); leapt = await leaping(); }
    await h.shot(`thumbs-${width}-4`);
    h.log('leapt with go still held', leapt, JSON.stringify(await pony()));
    await thumbs('go');
    await h.wait(1200);
    h.log('and on', JSON.stringify(await pony()));
    await thumbs('whoa');
    await until(() => window.__WONDER__.game.getState().drive.kart.speed < 0.2, null, 6000);
    await thumbs();
    h.log('stands', JSON.stringify(await pony()));
    await page.locator('.kart-pad__action').tap();
    await h.wait(1500);
    await h.shot(`thumbs-${width}-5`);
    h.log('down', JSON.stringify(await pony()));
  }
  if (parts.includes('stand')) {
    await teleport(17.2, 47.6, 2.4);
    await h.wait(3500);
    await h.shot('ride-stand');
    h.log('stand', JSON.stringify(await pony()), JSON.stringify(await stats()));
  }
  if (parts.includes('ride')) {
    await put(0, 57.5, Math.PI / 2, true);
    await h.wait(900);
    await h.shot('ride-up');
    for (const [name, ms] of [['walk', 500], ['trot', 700], ['canter', 1100], ['gallop', 1900]]) {
      await page.keyboard.down('ArrowUp');
      await h.wait(ms);
      await h.shot(`ride-${name}`);
      h.log(name, JSON.stringify(await pony()));
      await page.keyboard.up('ArrowUp');
    }
    h.log('riding', JSON.stringify(await stats()));
  }
  if (parts.includes('leap')) {
    // The hedge with a star west of the moat, from 14 m before it. The star is marked as found, so that no card comes up in the middle of the leap.
    if (!process.env.STAR) await W(() => window.__WONDER__.progress.setState((s) => ({ progress: { ...s.progress, castle: { ...s.progress.castle, stars: ['castle-star-hedge-west'] } } })));
    await put(-45.5, -38, 0, true);
    await page.keyboard.down('ArrowUp');
    await until(() => window.__WONDER__.game.getState().drive.kart.z > -30.5, null, 6000);
    await page.keyboard.down('Space');
    await until(() => window.__WONDER__.game.getState().drive.pony.leap !== null, null, 4000);
    await page.keyboard.up('Space');
    await h.shot('ride-leap-a');
    await h.wait(120);
    await h.shot('ride-leap-b');
    await h.wait(120);
    await h.shot('ride-leap-c');
    await page.keyboard.up('ArrowUp');
    await h.wait(2500);
    h.log('leapt', JSON.stringify(await pony()), 'stars', JSON.stringify(await W(() => window.__WONDER__.progress.getState().progress.castle.stars)));
  }
  if (parts.includes('apple')) {
    // A first star brings a card, which waits to be put away.
    await W(() => window.__WONDER__.game.getState().dismissCelebration());
    await put(16, 50, Math.PI / 2, true);
    await W(() => window.__WONDER__.game.getState().hopKart());
    // The camera looks at them from in front of her, and a little to the side.
    await W((to) => {
      const { runtime, input } = window.__WONDER__;
      const left = Math.atan2(Math.sin(to - runtime.camera.yaw), Math.cos(to - runtime.camera.yaw));
      input.cameraDragX = -left / 0.006;
      runtime.camera.yaw = to;
    }, -Math.PI / 2 - 0.75);
    await h.wait(750);
    await h.shot('ride-apple-a');
    await h.wait(700);
    await h.shot('ride-apple-b');
    await h.wait(6000);
    await h.shot('ride-apple-c');
    h.log('down', JSON.stringify(await pony()));
  }
};
