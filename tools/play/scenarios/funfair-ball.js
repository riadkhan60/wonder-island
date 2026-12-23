// Rolls Milo's ball about Lantern Fair with the keys, and races it, and takes pictures as he goes.
//
//   DO=stand,roll,race QUALITY=high node tools/play/play.js tools/play/scenarios/funfair-ball.js 1280 720
//   DO=lap ROUND=2 EVERY=3 ...   a lap of the race with only Go held down, and a picture every so many seconds
//   DO=lap ROUND=2 AT=230,245 .. or one at so many metres from the starting line; STEER=ArrowRight holds that key too, from 8 metres before the fork
//   FAMILY=1 ...     with Vera's batlings all brought home, who then ride along in her ball
//   NAME=low- ...    puts this before the name of every picture
module.exports = async (page, h) => {
  const { toWorld, teleport, W, until, start, state } = require('../common')(page, h);
  const shot = h.shot;
  h.shot = (name) => shot((process.env.NAME || '') + name);
  const does = (process.env.DO || 'stand,roll,race').split(',');
  const cost = async (name) => {
    const { drawCalls, triangles } = await W(() => window.__WONDER__.stats());
    h.log(name.padEnd(12), String(drawCalls).padStart(4), 'calls', String(triangles).padStart(8), 'triangles');
  };
  const milo = () => W(() => {
    const w = window.__WONDER__;
    const f = (v) => +(+v).toFixed(2);
    const s = w.game.getState();
    const k = s.activity ? s.activity.game.state.milo && s.activity.game.state.milo.ball : s.drive && s.drive.kart;
    const p = w.runtime.player;
    return { milo: [f(p.x), f(p.y), f(p.z)], mode: s.drive && s.drive.mode, ball: k && [f(k.x), f(k.y), f(k.z)], speed: k && f(k.speed), legs: f(p.speed) };
  });
  await W((quality) => window.__WONDER__.settings.setState({ quality }), process.env.QUALITY || 'high');
  await toWorld('funfair');
  if (process.env.FAMILY) {
    await W(() => {
      const { progress, world } = window.__WONDER__;
      const all = progress.getState().progress;
      progress.setState({ progress: { ...all, funfair: { ...all.funfair, mission: 'complete', found: world.mission.littleOnes.map((one) => one.id) } } });
    });
  }
  if (does.includes('stand')) {
    await teleport(-8, 66, Math.PI + 0.4);
    await h.wait(1500);
    await h.shot('ball-stand');
    await cost('stand');
    h.log(JSON.stringify(await milo()));
    // Walking into it stops him.
    await W(() => window.__WONDER__.walkTo(-9.8, 62.1, { timeout: 2.5, within: 0.2 }));
    h.log('walked into it:', JSON.stringify(await milo()));
    await h.shot('ball-against');
  }
  if (does.includes('roll')) {
    await teleport(-9.8, 64.2, Math.PI);
    await h.wait(700);
    await W(() => window.__WONDER__.game.getState().hopKart());
    await h.wait(900);
    await h.shot('ball-in');
    h.log('in:', JSON.stringify(await milo()));
    await page.keyboard.down('ArrowUp');
    for (const [i, ms] of [500, 700, 1200, 1600].entries()) {
      await h.wait(ms);
      await h.shot(`ball-roll-${i + 1}`);
      h.log('rolling:', JSON.stringify(await milo()));
    }
    await page.keyboard.up('ArrowUp');
    await h.wait(2500);
    await h.shot('ball-still');
    h.log('still:', JSON.stringify(await milo()));
    await W(() => window.__WONDER__.game.getState().hopKart());
    await h.wait(1200);
    await h.shot('ball-out');
    h.log('out:', JSON.stringify(await milo()));
  }
  if (does.includes('race')) {
    await W(() => { const g = window.__WONDER__.game.getState(); if (g.drive && g.drive.mode !== 'parked') g.hopKart(); });
    await h.wait(800);
    await start('marbling');
    await h.shot('race-grid');
    await cost('grid');
    await until(() => window.__WONDER__.game.getState().activity.game.state.phase === 'race', null, 20000);
    await page.keyboard.down('ArrowUp');
    for (const [i, ms] of [900, 1200, 2000, 3000].entries()) {
      await h.wait(ms);
      await h.shot(`race-${i + 1}`);
      await cost(`race ${i + 1}`);
      h.log('racing:', JSON.stringify(await milo()));
    }
    await page.keyboard.up('ArrowUp');
    const s = await state('marbling');
    h.log('phase', s.phase, 'place', s.place);
  }
  if (does.includes('lap')) {
    const round = Number(process.env.ROUND || 1);
    await W((done) => {
      const { progress } = window.__WONDER__;
      const all = progress.getState().progress;
      progress.setState({ progress: { ...all, funfair: { ...all.funfair, puzzles: { ...all.funfair.puzzles, marbling: done } } } });
    }, round - 1);
    await start('marbling');
    await until(() => window.__WONDER__.game.getState().activity.game.state.phase === 'race', null, 20000);
    await page.keyboard.down('ArrowUp');
    const spots = process.env.AT ? process.env.AT.split(',').map(Number) : [];
    const reached = (far) => until((to) => { const a = window.__WONDER__.game.getState().activity; return !a || a.game.state.milo.far >= to; }, far, 90000);
    if (process.env.STEER) {
      await reached(243);
      await page.keyboard.down(process.env.STEER);
      await h.wait(Number(process.env.STEER_MS || 900));
      await page.keyboard.up(process.env.STEER);
    }
    for (let i = 1; i <= (spots.length || Number(process.env.SHOTS || 14)); i++) {
      if (spots.length) await reached(spots[i - 1]);
      else await h.wait(Number(process.env.EVERY || 3) * 1000);
      await h.shot(`lap${round}-${i}`);
      await cost(`lap ${i}`);
      const s = await state('marbling');
      h.log(`far ${s.milo.far.toFixed(0)} by ${s.milo.way}, place ${s.place}, words ${JSON.stringify(s.words)}`, JSON.stringify(await milo()));
    }
    await page.keyboard.up('ArrowUp');
  }
};
