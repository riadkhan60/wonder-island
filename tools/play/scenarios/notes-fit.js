// The note for something just found ("Cheddar found! 5 / 5"): does it keep clear of the counters and of Pause?
//
//   WORLDS=railway,harbour TOUCH=1 node tools/play/play.js tools/play/scenarios/notes-fit.js 844 390 '?debug'
//
//   SIZES=844x390,932x430       39 sizes unless told otherwise: phones, tablets and laptops, and every 16 px from 832 to
//                               1,200 px wide, where the note begins to sit beside the counters
//   STATES=one,two,three        how many things are counted: stars; little ones too; gems as well
//   SAFE=47                     what a notch keeps free at both ends of a phone held sideways
//   SHOTS=1                     a picture of each fault: tools/play/shots/note-<world>-<state>-<size>-<which>.png
//
// The longest name of each world and a full count of stars are shown at every size. Ends with an error at any fault.
module.exports = async (page, h) => {
  const { W } = require('../common')(page, h);
  const path = require('path');
  const touch = process.env.TOUCH === '1';
  const press = async (l) => { if (touch) await l.tap({ force: true }); else await l.click({ force: true }); };
  const worlds = (process.env.WORLDS || 'moon').split(',');
  // Every 16 px from 832 to 1,200 px wide, where the note begins to sit beside the counters; and phones, tablets and laptops.
  const beside = Array.from({ length: 24 }, (_, i) => `${832 + 16 * i}x400`).join(',');
  const sizes = (process.env.SIZES || `${beside},280x653,320x568,390x844,568x320,667x375,800x360,844x390,896x414,915x412,932x430,1024x768,1180x820,1280x720,1366x768,1920x1080`).split(',').map((s) => s.split('x').map(Number));
  const states = (process.env.STATES || 'one,two,three').split(',');
  const shots = process.env.SHOTS === '1';
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', openWorlds: true, voice: false, musicOn: false, soundOn: false }));
  // A phone with a notch held sideways keeps this much of each side free.
  if (process.env.SAFE) await W((px) => { for (const side of ['left', 'right']) document.documentElement.style.setProperty(`--safe-${side}`, `${px}px`); }, +process.env.SAFE);
  let started = false;
  let bad = 0, seen = 0;
  for (const WORLD of worlds) {
    if ((await W(() => window.__WONDER__.snapshot().world)) !== WORLD) await W((id) => window.__WONDER__.game.getState().takeOff(id), WORLD);
    await page.waitForFunction(() => { const g = window.__WONDER__.game.getState(); return g.flight === null && g.worldReady; }, null, { timeout: 90000 });
    await h.wait(800);
    if (!started) { await press(page.locator('.menu__play')); await h.wait(2000); started = true; }
    for (const state of states) {
      const texts = await W(([id, state]) => {
        const w = window.__WONDER__; const world = w.world;
        const all = (list) => list.map((s) => s.id);
        const mission = state === 'one' ? 'not-started' : 'active';
        const found = state === 'one' ? [] : all(world.mission.littleOnes);
        const treasures = state === 'three' && world.hunt ? all(world.hunt.items) : [];
        w.progress.getState().apply((p) => ({ ...p, [id]: { ...p[id], stars: all(world.stars), mission, found, treasures } }));
        // The widest name as the note draws it, not the one with the most letters.
        const ctx = document.createElement('canvas').getContext('2d');
        ctx.font = `700 ${1.35 * parseFloat(getComputedStyle(document.documentElement).fontSize)}px ${getComputedStyle(document.querySelector('.pill')).fontFamily}`;
        const names = world.mission.littleOnes.map((l) => l.name).sort((a, b) => ctx.measureText(b).width - ctx.measureText(a).width);
        const n = world.mission.littleOnes.length;
        return { little: [world.mission.littleOnes[0].kind ?? world.mission.kind, `${names[0]} found!  ${n} / ${n}`], star: ['star', `${world.stars.length} / ${world.stars.length}`] };
      }, [WORLD, state]);
      await h.wait(600);
      // Any cards the full counts bring up are closed first: notes wait behind them.
      for (let i = 0; i < 8; i++) {
        if (!(await page.locator('dialog[open].sheet--party').count())) break;
        await h.wait(700);
        await press(page.locator('dialog[open].sheet--party').getByRole('button', { name: /keep playing/i }).first());
        await h.wait(600);
      }
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await h.wait(250);
        for (const which of ['little', 'star']) {
          const [icon, text] = texts[which];
          await W(([icon, text]) => window.__WONDER__.game.setState({ toasts: [{ id: 900000 + Math.floor(performance.now()), icon, text }] }), [icon, text]);
          await h.wait(450);
          // It slides in: measured once it has arrived, however long that takes on a busy machine.
          await W(() => Promise.race([Promise.all((document.querySelector('.toast')?.getAnimations() ?? []).map((one) => one.finished.catch(() => {}))), new Promise((done) => setTimeout(done, 5000))]).then(() => {}));
          const info = await W(() => {
            const t = document.querySelector('.toast');
            if (!t) return null;
            const r = t.getBoundingClientRect();
            const pill = document.querySelector('.pill').getBoundingClientRect();
            const pause = [...document.querySelectorAll('.hud button')].find((b) => !b.classList.contains('pill')).getBoundingClientRect();
            const cross = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
            return { toast: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], pill: [Math.round(pill.left), Math.round(pill.top), Math.round(pill.right), Math.round(pill.bottom)], pause: Math.round(pause.left), overPill: cross(r, pill) ? Math.round(Math.min(r.right, pill.right) - Math.max(r.left, pill.left)) : 0, overPause: cross(r, pause) ? Math.round(Math.min(r.right, pause.right) - Math.max(r.left, pause.left)) : 0, gapPill: Math.round(r.left - pill.right), gapPause: Math.round(pause.left - r.right), below: r.top >= pill.bottom, off: r.left < 0 || r.right > window.innerWidth };
          });
          seen += 1;
          if (!info) { h.log(`${WORLD} ${state} ${width}x${height} ${which}: NO NOTE`); bad += 1; continue; }
          const wrong = info.overPill || info.overPause || info.off;
          if (wrong) bad += 1;
          h.log(`${WORLD} ${state} ${width}x${height} ${which} "${text}": note ${info.toast.join(',')} pill ..${info.pill[2]} pause ${info.pause}.. ${info.below ? 'below the bar' : `beside: ${info.gapPill} px from the pill, ${info.gapPause} px from Pause`}${info.overPill ? ` OVER THE PILL by ${info.overPill}px` : ''}${info.overPause ? ` OVER PAUSE by ${info.overPause}px` : ''}${info.off ? ' OFF SCREEN' : ''}`);
          if (shots && (wrong || process.env.ALLSHOTS === '1')) await page.screenshot({ path: path.join(__dirname, '..', 'shots', `note-${WORLD}-${state}-${width}x${height}-${which}.png`), clip: { x: 0, y: 0, width, height: Math.min(height, 180) } });
          await W(() => window.__WONDER__.game.setState({ toasts: [] }));
          await h.wait(120);
        }
      }
    }
  }
  h.log(`${seen} notes measured, ${bad} with a problem`);
  if (bad) throw new Error('a note lies over something');
};
