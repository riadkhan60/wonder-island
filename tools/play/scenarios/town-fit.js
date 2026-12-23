// Builder's Town's six games on many shapes of touch screen, each with the longest thing its friend says on the
// screen: does anything on the game's overlay (the plate, the friend's card, the words, the levers, the wheel and
// pedals, the Scoop, the planks, Leave and Pause) overlap anything else, leave the screen, or come out too small
// for a thumb? One line for each size with a fault, and a count for each game and round at the end; the run ends
// with an error if there was any.
//
//   TOUCH=1 node tools/play/play.js tools/play/scenarios/town-fit.js 960 540
//   GAMES=digging,bridging ROUNDS=1,3 TAG=a   (TAG is the suffix of the pictures taken of the first faults)
//   WIDTHS, HEIGHTS (upright phones: every width with every taller height) and OTHERS (WxH,WxH,…) pick the sizes.
//
// The heights are those phones really show: a phone's whole screen, and what a browser leaves of it with its own
// bars on the screen (a 375 by 667 phone shows the game 553 high, a 390 by 844 one 664 high).
module.exports = async (page, h) => {
  const { W, toWorld, start, state } = require('../common')(page, h);
  const tag = process.env.TAG || 'a';
  const games = (process.env.GAMES || 'stacking,bridging,weighing,rolling,piping,digging').split(',');
  const rounds = (process.env.ROUNDS || '1,3').split(',').map(Number);
  // As long as the longest line each friend has (see actionWords.ts).
  const LONGEST = {
    weighing: 'Six! Your side is heavier, so it went down. Take one off!',
    rolling: 'Set the ramp higher! Try the glowing button!',
    stacking: 'The picture has the red cylinder there. Look for the glow!',
    piping: 'Joined! Here comes the water!',
    digging: 'The bucket is empty. Follow the arrow to the sand pile!',
    bridging: 'That plank is a bit short. Look for the glowing plank!',
  };
  const upW = (process.env.WIDTHS || '320,360,375,390,412,430,540').split(',').map(Number);
  const upH = (process.env.HEIGHTS || '504,536,553,560,568,600,640,664,667,700,740,785,800,844,915').split(',').map(Number);
  const others = (process.env.OTHERS || '568x320,640x360,667x375,720x360,740x360,800x360,844x390,915x412,932x430,960x540,1024x600,1024x768,1280x720,768x1024,820x1180').split(',').filter(Boolean).map((s) => s.split('x').map(Number));
  const sizes = [];
  for (const w of upW) for (const hh of upH) if (hh > w) sizes.push([w, hh]);
  for (const s of others) sizes.push(s);
  await W(() => window.__WONDER__.settings.getState().update({ quality: 'low', voice: false, musicOn: false, soundOn: false }));
  await toWorld('town');
  // Puts the line on the screen as the game would (a long line is set smaller on a phone), then measures.
  const look = (line) => W((line) => {
    const said = document.querySelector('.said');
    if (said) {
      // The game's own line is written over. One is put up only while there is none, and goes again as soon as the game has one: two never stand together.
      const own = said.querySelector('span:not([data-added])');
      let span = own || said.querySelector('span[data-added]');
      if (own) said.querySelector('span[data-added]')?.remove();
      if (!span) { span = document.createElement('span'); span.setAttribute('data-added', ''); said.appendChild(span); }
      span.setAttribute('data-tone', 'oops');
      span.removeAttribute('data-fade');
      if (line.length > 40) span.setAttribute('data-long', ''); else span.removeAttribute('data-long');
      span.style.animation = 'none';
      span.style.opacity = '1';
      span.textContent = line;
    }
    const pick = (sel) => [...document.querySelectorAll(sel)].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    const name = (el) => (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 22);
    const groups = { plate: '.plate', card: '.activity__call > *', said: '.said span', lever: '.levers button', drive: '.drives button', plank: '.planks button', hud: '.hud button' };
    const all = [];
    for (const [kind, sel] of Object.entries(groups)) for (const el of pick(sel)) { const r = el.getBoundingClientRect(); all.push({ kind, name: name(el), l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }); }
    const R = Math.round;
    const flags = [];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), hh = Math.min(a.b, b.b) - Math.max(a.t, b.t);
      if (w > 0.5 && hh > 0.5) flags.push(`OVERLAP ${a.kind} "${a.name}" + ${b.kind} "${b.name}" ${R(w)}x${R(hh)}`);
    }
    for (const a of all) {
      if (['lever', 'drive', 'plank', 'hud'].includes(a.kind) && (a.w < 44 || a.h < 44)) flags.push(`SMALL ${a.kind} "${a.name}" ${R(a.w)}x${R(a.h)}`);
      if (a.l < -0.5 || a.t < -0.5 || a.r > innerWidth + 0.5 || a.b > innerHeight + 0.5) flags.push(`OFF ${a.kind} "${a.name}"`);
    }
    return { size: `${innerWidth}x${innerHeight}`, flags };
  }, line);
  const totals = [];
  let faulty = 0;
  for (const id of games) {
    for (const round of rounds) {
      await page.setViewportSize({ width: 960, height: 540 });
      await W(() => { const g = window.__WONDER__.game.getState(); if (g.activity) g.leaveActivity(); });
      await h.wait(900);
      await start(id);
      await h.wait(2500);
      for (let r = 1; r < round; r++) { await W(() => { const g = window.__WONDER__.game.getState(); g.activity && window.__WONDER__.game.setState({ activity: { ...g.activity, status: 'round-complete' } }); g.nextActivity(); }); await h.wait(1500); }
      // The digger's card is widest with the arrow on it (two presses that can do nothing light the way) and the last round's sum.
      if (id === 'digging') {
        await page.keyboard.press('Space'); await h.wait(600); await page.keyboard.press('Space'); await h.wait(700);
        if (round === 3) await W(() => { const w = window.__WONDER__; const a = w.game.getState().activity; w.game.setState({ activity: { ...a, game: { ...a.game, state: { ...a.game.state, truck: { boxes: 10, already: 4, load: 4, leaving: null } } } } }); });
      }
      // Bridge Builder has its planks to choose from only at a ditch: drive up to the first one.
      if (id === 'bridging') {
        await page.keyboard.down('ArrowUp');
        for (let i = 0; i < 400; i++) { const b = await state(id); if (!b || b.status !== 'playing' || b.phase !== 'drive') break; await h.wait(100); }
        await page.keyboard.up('ArrowUp');
        for (let i = 0; i < 150; i++) { const b = await state(id); if (!b || b.status !== 'playing' || b.phase === 'choose') break; await h.wait(100); }
        await h.wait(900);
        h.log(`bridging round ${round}: at a ditch with ${await W(() => document.querySelectorAll('.planks button').length)} planks to choose from`);
      }
      let bad = 0, shots = 0;
      const faults = {};
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await h.wait(330);
        await look(LONGEST[id]);
        await h.wait(120);
        const seen = await look(LONGEST[id]);
        if (!seen.flags.length) continue;
        bad += 1;
        h.log(`${id} round ${round} ${seen.size}: ${seen.flags.join('; ')}`);
        for (const f of seen.flags) { const key = f.replace(/ \d+x\d+$/, ''); faults[key] = (faults[key] || 0) + 1; }
        if (shots < 3) { shots += 1; await h.shot(`town-fit-${tag}-${id}-r${round}-${width}x${height}`); }
      }
      totals.push(`${id} round ${round}: ${bad} of ${sizes.length} sizes with a fault${bad ? ' — ' + Object.entries(faults).map(([k, n]) => `${k} (${n})`).join('; ') : ''}`);
      faulty += bad;
      h.log(totals[totals.length - 1]);
    }
  }
  h.log('=== totals');
  for (const t of totals) h.log(t);
  // A fault ends the run with an error, so a script that calls this can tell by how it ended.
  if (faulty) throw new Error(`${faulty} sizes with a fault`);
};
