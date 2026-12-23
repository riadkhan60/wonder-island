// The bar along the top, what Milo has found and Pause, at 22 sizes of phone: does it fit, whatever it has to count?
//
//   WORLD=garden TOUCH=1 node tools/play/play.js tools/play/scenarios/counters-fit.js 390 844 '?debug'
//
//   WIDTHS=280,320,…            upright phones, each 700 px high
//   SIDEWAYS=568x320,667x375    phones held sideways
//   STATES=one,two,gems,three   what is counted: stars; little ones too; gems and no little ones; all three
//   SHOTS=320,390               pictures of the bar at these widths: tools/play/shots/counters-<state>-<size>.png
//
// Every count stands at its fullest ("20 / 20"). Ends with an error if anything leaves the screen, touches Pause, is
// cut off, breaks onto two lines or is too small to read or to press.
module.exports = async (page, h) => {
  const { W } = require('../common')(page, h);
  const path = require('path');
  const touch = process.env.TOUCH === '1';
  const press = async (l) => { if (touch) await l.tap({ force: true }); else await l.click({ force: true }); };
  const widths = (process.env.WIDTHS || '280,300,320,344,360,375,379,380,384,385,390,412,430,480,487,489,540,600,768').split(',').map(Number);
  const sideways = (process.env.SIDEWAYS || '568x320,667x375,844x390').split(',').filter(Boolean).map((s) => s.split('x').map(Number));
  const states = (process.env.STATES || 'one,two,gems,three').split(',');
  const shots = (process.env.SHOTS || '').split(',').map(Number);
  const WORLD = process.env.WORLD || 'valley';
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', openWorlds: true, voice: false, musicOn: false, soundOn: false }));
  if ((await W(() => window.__WONDER__.snapshot().world)) !== WORLD) await W((id) => window.__WONDER__.game.getState().takeOff(id), WORLD);
  await page.waitForFunction(() => { const g = window.__WONDER__.game.getState(); return g.flight === null && g.worldReady; }, null, { timeout: 90000 });
  await h.wait(800);
  await press(page.locator('.menu__play'));
  await h.wait(2000);
  let bad = 0;
  for (const state of states) {
    await W(([id, state]) => {
      const w = window.__WONDER__; const world = w.world;
      const all = (list) => list.map((s) => s.id);
      const mission = state === 'one' ? 'not-started' : state === 'gems' ? 'complete' : 'active';
      const found = state === 'one' ? [] : all(world.mission.littleOnes);
      const treasures = (state === 'gems' || state === 'three') && world.hunt ? all(world.hunt.items) : [];
      w.progress.getState().apply((p) => ({ ...p, [id]: { ...p[id], stars: all(world.stars), mission, found, treasures } }));
    }, [WORLD, state]);
    await h.wait(700);
    const sizes = [...widths.map((w) => [w, 700]), ...sideways];
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height });
      await h.wait(350);
      const info = await W(() => {
        const px = (v) => Math.round(parseFloat(v) * 10) / 10;
        const pill = document.querySelector('.pill');
        const p = pill.getBoundingClientRect();
        const edge = 11.5;   // the strip's own side padding is 12 px
        const problems = [];
        for (const b of document.querySelectorAll('.hud button')) {
          const r = b.getBoundingClientRect();
          const name = b === pill ? 'the pill' : `"${b.getAttribute('aria-label') || b.textContent.trim()}"`;
          if (r.left < edge || r.right > window.innerWidth - edge) problems.push(`${name} is outside the screen: ${Math.round(r.left)}..${Math.round(r.right)} of ${window.innerWidth}`);
          if (b !== pill && r.left - p.right < 6) problems.push(`${name} is ${Math.round(r.left - p.right)} px from the pill`);
          if (b !== pill && (r.width < 48 || r.height < 48)) problems.push(`${name} is small: ${Math.round(r.width)}x${Math.round(r.height)}`);
        }
        if (pill.scrollWidth > pill.clientWidth + 1) problems.push(`the pill cuts its content: ${pill.scrollWidth} > ${pill.clientWidth}`);
        if (p.height < 48) problems.push(`the pill is low: ${Math.round(p.height)}`);
        const counts = [...pill.querySelectorAll('.pill__count')].map((c) => {
          const r = c.getBoundingClientRect();
          const b = c.querySelector('b'); const of = c.querySelector('.pill__of'); const st = c.querySelector('.sticker');
          const ofBox = of.getBoundingClientRect();
          const ofShown = ofBox.width > 2 && ofBox.height > 2;
          if (r.right > p.right + 0.5 || r.left < p.left - 0.5) problems.push(`a counter sticks out: "${c.textContent.trim()}"`);
          if (r.height > 44) problems.push(`a counter wraps: "${c.textContent.trim()}" ${Math.round(r.height)}`);
          const digits = px(getComputedStyle(b).fontSize); const total = px(getComputedStyle(of).fontSize);
          if (digits < 19) problems.push(`small numbers: ${digits}px`);
          if (ofShown && total < 14) problems.push(`small totals: ${total}px`);
          return { text: c.innerText.replace(/\s+/g, ' ').trim(), digits, total: ofShown ? total : 0, sticker: px(st.getBoundingClientRect().width) };
        });
        const ring = pill.querySelector('.level-ring');
        const pause = [...document.querySelectorAll('.hud button')].find((b) => b !== pill).getBoundingClientRect();
        return { pill: Math.round(p.width), room: Math.round(pause.left - p.right), spare: Math.round(window.innerWidth - 12 - pause.right), ring: ring ? px(ring.getBoundingClientRect().width) : 0, counts, label: pill.getAttribute('aria-label'), problems };
      });
      if (info.problems.length) bad += 1;
      const c = info.counts.map((x) => `${x.text}[${x.digits}/${x.total}/${x.sticker}]`).join(' ');
      h.log(`${state} ${width}x${height} pill ${info.pill} room ${info.room} ring ${info.ring} ${c}${info.problems.length ? ' PROBLEMS: ' + info.problems.join('; ') : ''}`);
      if (shots.includes(width)) await page.screenshot({ path: path.join(__dirname, '..', 'shots', `counters-${state}-${width}x${height}.png`), clip: { x: 0, y: 0, width, height: 96 } });
    }
    const label = await W(() => document.querySelector('.pill').getAttribute('aria-label'));
    h.log(`${state} label: ${label}`);
  }
  h.log(bad ? `${bad} sizes with problems` : 'no problems');
  if (bad) throw new Error('the bar along the top does not fit everywhere');
};
